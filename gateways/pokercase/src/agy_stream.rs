//! Text-only Antigravity streamGenerateContent SSE → Chat Completions SSE.
use std::time::Duration;

use axum::body::{Body, Bytes};
use axum::response::{IntoResponse, Response};
use futures_util::StreamExt;
use serde_json::{json, Value};

use crate::stream_usage::StreamAttempt;

const MAX_FRAME: usize = 16 * 1024 * 1024;
const DONE: &str = "data: [DONE]\n\n";

#[derive(Clone, Copy, PartialEq, Debug)]
enum Finish {
    Stop,
    Length,
}

#[derive(Default)]
struct Frames {
    bytes: Vec<u8>,
    line_start: usize,
    first: bool,
}

impl Frames {
    // `part` is at most one line and can end inside a UTF-8 code point.
    // Do not accept even a valid STOP payload before its SSE blank line.
    fn push(&mut self, part: &[u8]) -> Result<Option<Value>, ()> {
        if part.len() > MAX_FRAME - self.bytes.len() {
            return Err(());
        }
        self.bytes.extend_from_slice(part);
        if !part.ends_with(b"\n") {
            return Ok(None);
        }
        let line = &self.bytes[self.line_start..];
        self.line_start = self.bytes.len();
        if line != b"\n" && line != b"\r\n" {
            return Ok(None);
        }
        let frame = std::str::from_utf8(&self.bytes).map_err(|_| ())?;
        let frame = if self.first {
            frame.strip_prefix('\u{feff}').unwrap_or(frame)
        } else {
            frame
        };
        let mut data = String::new();
        let mut any_data = false;
        for line in frame.lines() {
            let (key, value) = line.split_once(':').unwrap_or((line, ""));
            let value = value.strip_prefix(' ').unwrap_or(value);
            match key {
                "data" => {
                    if any_data {
                        data.push('\n');
                    }
                    data.push_str(value);
                    any_data = true;
                }
                "event" if value == "error" => return Err(()),
                _ => {}
            }
        }
        self.first = false;
        self.line_start = 0;
        self.bytes.clear();
        any_data
            .then(|| serde_json::from_str(&data).map_err(|_| ()))
            .transpose()
    }
}

fn envelope(value: &Value) -> Result<&Value, ()> {
    let obj = value.as_object().ok_or(())?;
    if let Some(response) = obj.get("response") {
        if !response.is_object()
            || ["candidates", "usageMetadata", "promptFeedback"]
                .iter()
                .any(|key| obj.contains_key(*key))
        {
            return Err(());
        }
        Ok(response)
    } else {
        Ok(value)
    }
}

#[derive(Debug, PartialEq)]
struct ToolCall {
    id: String,
    name: String,
    arguments: String,
}

fn text_and_finish(
    value: &Value,
    allowed_tool: Option<&str>,
) -> Result<(String, Option<Finish>, Option<ToolCall>), ()> {
    if value.get("error").is_some_and(|e| !e.is_null())
        || value
            .pointer("/promptFeedback/blockReason")
            .is_some_and(|r| !r.is_null())
    {
        return Err(());
    }
    let Some(candidates) = value.get("candidates") else {
        return Ok((String::new(), None, None));
    };
    let candidates = candidates.as_array().ok_or(())?;
    let candidate = match candidates.as_slice() {
        [] => return Ok((String::new(), None, None)),
        [candidate]
            if candidate.is_object()
                && candidate.get("index").is_none_or(|i| i.as_u64() == Some(0)) =>
        {
            candidate
        }
        _ => return Err(()),
    };
    let finish = match candidate.get("finishReason") {
        None | Some(Value::Null) => None,
        Some(reason) => match reason.as_str() {
            Some("STOP") => Some(Finish::Stop),
            Some("MAX_TOKENS") => Some(Finish::Length),
            Some("FINISH_REASON_UNSPECIFIED") => None,
            _ => return Err(()),
        },
    };
    let mut text = String::new();
    let mut tool_call = None;
    if let Some(content) = candidate.get("content") {
        if !content.is_object()
            || content
                .get("role")
                .is_some_and(|r| r.as_str() != Some("model"))
        {
            return Err(());
        }
        if let Some(parts) = content.get("parts") {
            for part in parts.as_array().ok_or(())? {
                let part = part.as_object().ok_or(())?;
                if let Some(call) = part.get("functionCall") {
                    // No lossy replay of signed metadata, partial args, or a second call.
                    if part.len() != 1 || tool_call.is_some() {
                        return Err(());
                    }
                    let id = call["id"]
                        .as_str()
                        .filter(|id| super::valid_call_id(id))
                        .ok_or(())?;
                    let name = call["name"]
                        .as_str()
                        .filter(|name| Some(*name) == allowed_tool)
                        .ok_or(())?;
                    let args = &call["args"];
                    if !args.is_object() || call.as_object().is_none_or(|o| o.len() != 3) {
                        return Err(());
                    }
                    tool_call = Some(ToolCall {
                        id: id.into(),
                        name: name.into(),
                        arguments: args.to_string(),
                    });
                    continue;
                }
                if part
                    .keys()
                    .any(|k| !matches!(k.as_str(), "text" | "thought" | "thoughtSignature"))
                {
                    return Err(());
                }
                let fragment = part.get("text").and_then(Value::as_str).ok_or(())?;
                match part.get("thought") {
                    None | Some(Value::Bool(false)) => text.push_str(fragment),
                    Some(Value::Bool(true)) => {}
                    _ => return Err(()),
                }
            }
        }
    }
    Ok((text, finish, tool_call))
}

fn record(value: Value) -> String {
    format!("data: {value}\n\n")
}

fn chunk(id: &str, model: &str, created: i64, delta: Value, finish: Option<&str>) -> String {
    record(
        json!({"id":id,"object":"chat.completion.chunk","created":created,"model":model,
        "choices":[{"index":0,"delta":delta,"finish_reason":finish}]}),
    )
}

pub(crate) fn stream_text_response(
    response: reqwest::Response,
    model: String,
    stall_secs: u64,
    allowed_tool: Option<String>,
    mut attempt: StreamAttempt,
) -> Response {
    let mut upstream = Box::pin(response.bytes_stream());
    let stall = Duration::from_secs(stall_secs.max(5));
    let id = format!("chatcmpl-agy-{}", uuid::Uuid::new_v4());
    let created = chrono::Utc::now().timestamp();
    let stream = async_stream::stream! {
        let mut frames = Frames { first: true, ..Frames::default() };
        let mut saw_text = false;
        let mut pending_tool = None;
        let (outcome, reason, message) = 'read: loop {
            let bytes = match tokio::time::timeout(stall, upstream.next()).await {
                Ok(Some(Ok(bytes))) => bytes,
                Ok(Some(Err(_))) => break ("failed", "upstream_transport_error", crate::error::READ_FAILED_STREAM_MESSAGE),
                Ok(None) => break ("failed", "stream_incomplete", crate::error::INCOMPLETE_STREAM_MESSAGE),
                Err(_) => break ("timeout", "stream_timeout", crate::error::STALLED_STREAM_MESSAGE),
            };
            let invalid = ("failed", "stream_conversion_failed", "Invalid Antigravity text stream");
            for part in bytes.split_inclusive(|b| *b == b'\n') {
                let value = match frames.push(part) {
                    Ok(Some(value)) => value,
                    Ok(None) => continue,
                    Err(()) => break 'read invalid,
                };
                if value.get("error").is_some_and(|e| !e.is_null()) {
                    break 'read invalid;
                }
                let Ok(value) = envelope(&value) else { break 'read invalid; };
                let decoded = text_and_finish(value, allowed_tool.as_deref());
                let has_text = decoded.as_ref().is_ok_and(|(text, _, _)| !text.is_empty());
                // Do not clock a tool call that has not yet been released to Pi.
                attempt.observe_antigravity_stream(value.get("usageMetadata"), has_text);
                let Ok((text, finish, tool_call)) = decoded else { break 'read invalid; };
                if let Some(call) = tool_call {
                    if pending_tool.replace(call).is_some() { break 'read invalid; }
                }
                let mut out = String::new();
                if has_text {
                    let delta = if saw_text { json!({"content":text}) } else { json!({"role":"assistant","content":text}) };
                    out.push_str(&chunk(&id, &model, created, delta, None));
                    saw_text = true;
                }
                if let Some(finish) = finish {
                    let limited = finish == Finish::Length;
                    let reason = if let Some(call) = pending_tool.take() {
                        if limited { break 'read invalid; }
                        attempt.observe_antigravity_stream(None, true);
                        out.push_str(&chunk(&id, &model, created, json!({"role":"assistant","tool_calls":[{
                            "index":0,"id":call.id,"type":"function","function":{"name":call.name,"arguments":call.arguments}
                        }]}), None));
                        "tool_calls"
                    } else if limited { "length" }
                    else if saw_text { "stop" }
                    else { break 'read invalid; };
                    attempt.complete_antigravity_stream(limited);
                    drop(upstream);
                    out.push_str(&chunk(&id, &model, created, json!({}), Some(reason)));
                    out.push_str(DONE);
                    yield Ok::<_, std::io::Error>(Bytes::from(out));
                    return;
                }
                if !out.is_empty() { yield Ok(Bytes::from(out)); }
            }
        };
        attempt.stop(outcome, reason);
        drop(upstream);
        let out = record(json!({"error":{"message":message,"type":"api_error","code":reason}}));
        yield Ok(Bytes::from(out));
    };
    (
        [
            ("content-type", "text/event-stream"),
            ("cache-control", "no-cache"),
        ],
        Body::from_stream(stream),
    )
        .into_response()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn waits_for_complete_sse_frame_even_with_parseable_terminal_line() {
        let mut frames = Frames::default();
        let line = b"data: {\"candidates\":[{\"finishReason\":\"STOP\"}]}\r\n";
        assert_eq!(frames.push(line).unwrap(), None);
        let terminal = frames.push(b"\r\n").unwrap().unwrap();
        assert_eq!(
            text_and_finish(&terminal, None),
            Ok((String::new(), Some(Finish::Stop), None))
        );
    }

    #[test]
    fn rejects_ambiguous_unsupported_or_error_terminals() {
        for candidate in [
            json!({"index":1,"finishReason":"STOP"}),
            json!({"finishReason":"SAFETY"}),
            json!({"content":{"parts":[{"functionCall":{"name":"fixture"}}]},"finishReason":"STOP"}),
        ] {
            assert!(text_and_finish(&json!({"candidates":[candidate]}), None).is_err());
        }
        assert!(envelope(&json!({"response":{},"candidates":[]})).is_err());
        assert!(text_and_finish(
            &json!({"error":{},"candidates":[{"finishReason":"STOP"}]}),
            None
        )
        .is_err());
    }
}
