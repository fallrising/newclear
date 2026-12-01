//! Single-session ACP v1 wire building blocks for the AGY text-only route (#1322).
//! Test-compiled until an explicit provider owns process launch and settlement.

use serde_json::{json, Value};
use tokio::io::{AsyncBufRead, AsyncBufReadExt};

const MAX_FRAME: usize = 1024 * 1024;

#[derive(Debug, PartialEq, Eq)]
pub(super) enum WireError {
    Io,
    Eof,
    FrameTooLarge,
    InvalidFrame,
    WrongResponse,
    WrongSession,
    ReverseCall,
    RemoteError,
    UnsupportedUpdate,
    UnexpectedStop,
}

pub(super) enum Event {
    Reply(Value),
    Text(String),
    Metadata,
}

pub(super) fn request(id: u64, method: &str, params: Value) -> Value {
    json!({"jsonrpc":"2.0","id":id,"method":method,"params":params})
}

pub(super) async fn read_frame<R: AsyncBufRead + Unpin>(input: &mut R) -> Result<Value, WireError> {
    let mut frame = Vec::new();
    loop {
        let buf = input.fill_buf().await.map_err(|_| WireError::Io)?;
        if buf.is_empty() {
            return Err(WireError::Eof);
        }
        let newline = buf.iter().position(|&b| b == b'\n');
        let len = newline.unwrap_or(buf.len());
        if len > MAX_FRAME - frame.len() {
            return Err(WireError::FrameTooLarge);
        }
        frame.extend_from_slice(&buf[..len]);
        input.consume(len + usize::from(newline.is_some()));
        if newline.is_some() {
            return serde_json::from_slice(&frame).map_err(|_| WireError::InvalidFrame);
        }
    }
}

pub(super) fn event(frame: Value, id: u64, session: Option<&str>) -> Result<Event, WireError> {
    if frame["jsonrpc"] != "2.0" {
        return Err(WireError::InvalidFrame);
    }
    if let Some(method) = frame.get("method") {
        // JSON-RPC ids are bidirectional: no provider call may impersonate a reply.
        if frame.get("id").is_some() {
            return Err(WireError::ReverseCall);
        }
        if method != "session/update" {
            return Err(WireError::UnsupportedUpdate);
        }
        let params = &frame["params"];
        if session.is_none() || params["sessionId"].as_str() != session {
            return Err(WireError::WrongSession);
        }
        let update = &params["update"];
        return match update["sessionUpdate"].as_str() {
            Some("agent_message_chunk") if update["content"]["type"] == "text" => {
                let text = update["content"]["text"]
                    .as_str()
                    .ok_or(WireError::InvalidFrame)?;
                Ok(Event::Text(text.to_owned()))
            }
            Some(
                "available_commands_update"
                | "config_option_update"
                | "session_info_update"
                | "usage_update",
            ) => Ok(Event::Metadata),
            // No client tools, permission calls or non-text content in this slice.
            _ => Err(WireError::UnsupportedUpdate),
        };
    }
    if frame["id"].as_u64() != Some(id) {
        return Err(WireError::WrongResponse);
    }
    match (frame.get("result"), frame.get("error")) {
        (Some(result), None) if result.is_object() => Ok(Event::Reply(result.clone())),
        (None, Some(error)) if error.is_object() => Err(WireError::RemoteError),
        _ => Err(WireError::InvalidFrame),
    }
}

pub(super) fn advertised(session_new: &Value, model: &str) -> bool {
    !model.is_empty()
        && session_new["models"]["availableModels"]
            .as_array()
            .is_some_and(|models| models.iter().any(|m| m["modelId"].as_str() == Some(model)))
}

pub(super) fn terminal(result: &Value, saw_text: bool) -> Result<(), WireError> {
    if saw_text && result["stopReason"] == "end_turn" {
        Ok(())
    } else {
        Err(WireError::UnexpectedStop)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::io::BufReader;

    const FIXTURE_MODEL: &str = "fixture-medium";

    #[tokio::test]
    async fn selected_model_text_and_terminal() {
        let set_model = request(
            3,
            "session/set_model",
            json!({"sessionId":"fixture","modelId":FIXTURE_MODEL}),
        );
        assert_eq!(set_model["params"]["modelId"], FIXTURE_MODEL);
        let models = json!({"models":{"currentModelId":"fixture-high","availableModels":[{"modelId":"fixture-high"},{"modelId":FIXTURE_MODEL}]}});
        assert!(advertised(&models, FIXTURE_MODEL));
        assert!(!advertised(&models, "fixture"));
        assert!(matches!(
            event(
                json!({"jsonrpc":"2.0","id":3,"result":{}}),
                3,
                Some("fixture")
            ),
            Ok(Event::Reply(_))
        ));
        // Tiny buffering splits records; multiple frames share the same stream.
        let fixture = b"{\"jsonrpc\":\"2.0\",\"method\":\"session/update\",\"params\":{\"sessionId\":\"fixture\",\"update\":{\"sessionUpdate\":\"usage_update\"}}}\n{\"jsonrpc\":\"2.0\",\"method\":\"session/update\",\"params\":{\"sessionId\":\"fixture\",\"update\":{\"sessionUpdate\":\"agent_message_chunk\",\"content\":{\"type\":\"text\",\"text\":\"fixture OK\"}}}}\r\n{\"jsonrpc\":\"2.0\",\"id\":4,\"result\":{\"stopReason\":\"end_turn\"}}\n";
        let mut input = BufReader::with_capacity(7, &fixture[..]);
        assert!(matches!(
            event(read_frame(&mut input).await.unwrap(), 4, Some("fixture")),
            Ok(Event::Metadata)
        ));
        let Ok(Event::Text(text)) =
            event(read_frame(&mut input).await.unwrap(), 4, Some("fixture"))
        else {
            panic!("missing text")
        };
        assert_eq!(text, "fixture OK");
        let Ok(Event::Reply(reply)) =
            event(read_frame(&mut input).await.unwrap(), 4, Some("fixture"))
        else {
            panic!("missing terminal")
        };
        assert_eq!(terminal(&reply, true), Ok(()));
        assert_eq!(terminal(&reply, false), Err(WireError::UnexpectedStop));
    }

    #[tokio::test]
    async fn invalid_truncated_and_oversized_frames_are_not_terminals() {
        let mut incomplete = BufReader::new(
            &b"{\"jsonrpc\":\"2.0\",\"id\":4,\"result\":{\"stopReason\":\"end_turn\"}}"[..],
        );
        assert_eq!(read_frame(&mut incomplete).await, Err(WireError::Eof));
        let mut invalid = BufReader::new(&b"garbage\n"[..]);
        assert_eq!(read_frame(&mut invalid).await, Err(WireError::InvalidFrame));
        let mut oversized = BufReader::with_capacity(113, tokio::io::repeat(b' '));
        assert_eq!(
            read_frame(&mut oversized).await,
            Err(WireError::FrameTooLarge)
        );
    }

    #[test]
    fn rejects_mismatched_reply_reverse_calls_and_non_text_events() {
        let cases = [
            (
                json!({"jsonrpc":"2.0","id":3,"result":{"stopReason":"end_turn"}}),
                WireError::WrongResponse,
            ),
            (
                json!({"jsonrpc":"2.0","id":4,"method":"session/request_permission","params":{}}),
                WireError::ReverseCall,
            ),
            (
                json!({"jsonrpc":"2.0","id":4,"error":{"code":-32603,"message":"not printed"}}),
                WireError::RemoteError,
            ),
            (
                json!({"jsonrpc":"2.0","method":"session/update","params":{"sessionId":"other","update":{"sessionUpdate":"usage_update"}}}),
                WireError::WrongSession,
            ),
            (
                json!({"jsonrpc":"2.0","method":"session/update","params":{"sessionId":"fixture","update":{"sessionUpdate":"tool_call"}}}),
                WireError::UnsupportedUpdate,
            ),
        ];
        for (frame, error) in cases {
            assert_eq!(event(frame, 4, Some("fixture")).err(), Some(error));
        }
        for reason in ["cancelled", "refusal", "max_tokens", "unknown"] {
            assert_eq!(
                terminal(&json!({"stopReason":reason}), true),
                Err(WireError::UnexpectedStop)
            );
        }
    }
}
