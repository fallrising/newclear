//! Antigravity (Google Code Assist) generateContent adapter.

use bytes::Bytes;
use serde_json::{json, Value};
use tracing::info;
use uuid::Uuid;

use crate::error::{AppError, AppResult};
use crate::http_client;

#[path = "agy_stream.rs"]
mod stream;
pub(crate) use stream::stream_text_response;

pub(crate) const STREAM_URL: &str =
    "https://cloudcode-pa.googleapis.com/v1internal:streamGenerateContent?alt=sse";

pub(crate) fn valid_call_id(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= 64
        && id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"_-".contains(&b))
}

pub(crate) fn prepare_native_request(body: &[u8]) -> AppResult<(Value, Option<String>)> {
    let invalid = || {
        AppError::BadRequest(
            "Antigravity streaming supports text and one correlated function call/result".into(),
        )
    };
    let value: Value = serde_json::from_slice(body)?;
    if value.get("n").is_some_and(|n| n.as_u64() != Some(1))
        || value
            .get("functions")
            .is_some_and(|v| !v.is_null() && !v.as_array().is_some_and(Vec::is_empty))
        || value
            .get("tool_choice")
            .is_some_and(|v| !v.is_null() && v != "auto")
    {
        return Err(invalid());
    }
    let declaration = match &value["tools"] {
        Value::Null => None,
        Value::Array(tools) => match tools.as_slice() {
            [] => None,
            [tool] if tool["type"] == "function" => {
                let f = &tool["function"];
                let name = f["name"]
                    .as_str()
                    .filter(|name| valid_call_id(name))
                    .ok_or_else(invalid)?;
                let schema = &f["parameters"];
                if !schema.is_object()
                    || schema["type"] != "object"
                    || f.get("strict").is_some_and(|v| !v.is_null() && v != false)
                {
                    return Err(invalid());
                }
                let mut d = json!({"name":name,"parameters":schema});
                if let Some(description) = f.get("description") {
                    d["description"] = json!(description.as_str().ok_or_else(invalid)?);
                }
                Some((name, d))
            }
            _ => return Err(invalid()),
        },
        _ => return Err(invalid()),
    };
    let name = declaration.as_ref().map(|(name, _)| *name);
    let mut contents = Vec::new();
    let mut instructions = Vec::new();
    let mut pending = None;
    let mut completed = false;
    for message in value["messages"].as_array().ok_or_else(invalid)? {
        if message.get("function_call").is_some()
            || message.get("reasoning_details").is_some()
            || message.get("reasoning_opaque").is_some()
        {
            return Err(invalid());
        }
        let role = message["role"].as_str().ok_or_else(invalid)?;
        if let Some(id) = pending.take() {
            if role != "tool"
                || message["tool_call_id"] != id
                || message.get("tool_calls").is_some()
            {
                return Err(invalid());
            }
            let output = message["content"].as_str().ok_or_else(invalid)?;
            contents.push(json!({"role":"user","parts":[{"functionResponse":{
                "id":id,"name":name,"response":{"output":output}
            }}]}));
            completed = true;
            continue;
        }
        if !matches!(role, "system" | "user" | "assistant") {
            return Err(invalid());
        }
        let mut parts = Vec::new();
        let calls = message.get("tool_calls");
        let content = &message["content"];
        if content.is_string()
            || content.as_array().is_some_and(|parts| {
                parts
                    .iter()
                    .all(|p| p["type"] == "text" && p["text"].is_string())
            })
        {
            let text = message_text(message);
            if role == "system" {
                if calls.is_some() {
                    return Err(invalid());
                }
                instructions.push(text);
                continue;
            }
            if !text.is_empty() || calls.is_none() {
                parts.push(json!({"text":text}));
            }
        } else if !(role == "assistant" && calls.is_some() && content.is_null()) {
            return Err(invalid());
        }
        if let Some(calls) = calls {
            let [call] = calls.as_array().map(Vec::as_slice).ok_or_else(invalid)? else {
                return Err(invalid());
            };
            let tool = name.ok_or_else(invalid)?;
            if role != "assistant"
                || completed
                || call["type"] != "function"
                || call["function"]["name"] != tool
                || call.as_object().is_none_or(|o| {
                    o.keys()
                        .any(|k| !matches!(k.as_str(), "id" | "type" | "function"))
                })
            {
                return Err(invalid());
            }
            let id = call["id"]
                .as_str()
                .filter(|id| valid_call_id(id))
                .ok_or_else(invalid)?;
            let args: Value =
                serde_json::from_str(call["function"]["arguments"].as_str().ok_or_else(invalid)?)
                    .map_err(|_| invalid())?;
            if !args.is_object() {
                return Err(invalid());
            }
            parts.push(json!({"functionCall":{"id":id,"name":tool,"args":args}}));
            pending = Some(id);
        }
        contents.push(json!({"role":if role == "assistant" {"model"} else {"user"},"parts":parts}));
    }
    if pending.is_some() || contents.is_empty() {
        return Err(invalid());
    }
    let mut request = native_body(&value, contents, instructions);
    let tool = if let Some((name, d)) = declaration {
        request["tools"] = json!([{"functionDeclarations":[d]}]);
        if completed {
            request["toolConfig"] = json!({"functionCallingConfig":{"mode":"NONE"}});
        }
        (!completed).then(|| name.to_owned())
    } else {
        None
    };
    Ok((request, tool))
}

const LOAD_URL: &str = "https://cloudcode-pa.googleapis.com/v1internal:loadCodeAssist";

/// Discover `cloudaicompanionProject` via loadCodeAssist.
pub async fn fetch_project_id(access_token: &str) -> AppResult<String> {
    let client = http_client::build_http_client().map_err(AppError::Internal)?;
    fetch_project_id_using(client.post(LOAD_URL), access_token).await
}

#[cfg(test)]
pub(crate) async fn fetch_project_id_for_test(
    access_token: &str,
    transport: &crate::antigravity_test_transport::AntigravityTestTransport,
) -> AppResult<String> {
    let request = transport
        .request(reqwest::Method::POST, LOAD_URL)
        .map_err(AppError::BadRequest)?;
    fetch_project_id_using(request, access_token).await
}

async fn fetch_project_id_using(
    request: reqwest::RequestBuilder,
    access_token: &str,
) -> AppResult<String> {
    let resp = request
        .header("authorization", format!("Bearer {access_token}"))
        .header("content-type", "application/json")
        .header("user-agent", "antigravity/ide/1.0 darwin/arm64")
        .json(&json!({"metadata": {"ideType": "ANTIGRAVITY"}}))
        .send()
        .await
        .map_err(|e| AppError::Internal(anyhow::anyhow!("loadCodeAssist: {e}")))?;
    if !resp.status().is_success() {
        let t = resp.text().await.unwrap_or_default();
        return Err(AppError::Upstream {
            status: 502,
            body: format!("loadCodeAssist failed: {t}"),
        });
    }
    let v: Value = resp
        .json()
        .await
        .map_err(|e| AppError::Internal(anyhow::anyhow!("loadCodeAssist json: {e}")))?;
    let project = v
        .get("cloudaicompanionProject")
        .and_then(|p| p.as_str())
        .ok_or_else(|| {
            AppError::Internal(anyhow::anyhow!(
                "no cloudaicompanionProject in loadCodeAssist"
            ))
        })?;
    info!(%project, "antigravity project resolved");
    Ok(project.to_string())
}

/// Convert OpenAI chat-completions JSON → Antigravity generateContent envelope.
pub fn chat_to_agy_request(body: &Bytes, project: &str, upstream_model: &str) -> AppResult<Bytes> {
    let v: Value = serde_json::from_slice(body)
        .map_err(|e| AppError::BadRequest(format!("invalid JSON: {e}")))?;
    let obj = v
        .as_object()
        .ok_or_else(|| AppError::BadRequest("body must be object".into()))?;

    let mut contents: Vec<Value> = Vec::new();
    let mut system_parts: Vec<String> = Vec::new();

    if let Some(msgs) = obj.get("messages").and_then(|m| m.as_array()) {
        for m in msgs {
            let role = m.get("role").and_then(|r| r.as_str()).unwrap_or("user");
            let text = message_text(m);
            if role == "system" {
                system_parts.push(text);
                continue;
            }
            let g_role = if role == "assistant" { "model" } else { "user" };
            contents.push(json!({
                "role": g_role,
                "parts": [{"text": text}]
            }));
        }
    }
    if contents.is_empty() {
        return Err(AppError::BadRequest("messages required".into()));
    }

    agy_envelope(
        native_body(&v, contents, system_parts),
        project,
        upstream_model,
    )
}

fn native_body(value: &Value, contents: Vec<Value>, system_parts: Vec<String>) -> Value {
    let max_tokens = value
        .get("max_tokens")
        .and_then(|n| n.as_u64())
        .unwrap_or(2048)
        .min(64000);

    let mut request = json!({
        "contents": contents,
        "generationConfig": {
            "maxOutputTokens": max_tokens,
        },
        "sessionId": Uuid::new_v4().to_string(),
    });
    if !system_parts.is_empty() {
        request.as_object_mut().unwrap().insert(
            "systemInstruction".into(),
            json!({"parts": [{"text": system_parts.join("\n")}]}),
        );
    }

    request
}

pub(crate) fn agy_envelope(
    request: Value,
    project: &str,
    upstream_model: &str,
) -> AppResult<Bytes> {
    let sid = request
        .get("sessionId")
        .and_then(|s| s.as_str())
        .unwrap_or("sess");
    let now = chrono::Utc::now().timestamp_millis();
    let traj = Uuid::new_v4();
    let request_id = format!("agent/{sid}/{now}/{traj}/1");

    let model = if upstream_model.is_empty() {
        "gemini-2.5-flash"
    } else {
        upstream_model
    };

    let out = json!({
        "project": project,
        "model": model,
        "userAgent": "antigravity",
        "requestType": "agent",
        "requestId": request_id,
        "request": request,
    });
    Ok(Bytes::from(serde_json::to_vec(&out)?))
}

fn message_text(m: &Value) -> String {
    match m.get("content") {
        Some(Value::String(s)) => s.clone(),
        Some(Value::Array(blocks)) => blocks
            .iter()
            .filter_map(|b| {
                b.get("text")
                    .and_then(|t| t.as_str())
                    .map(|s| s.to_string())
            })
            .collect::<Vec<_>>()
            .join("\n"),
        Some(other) => other.to_string(),
        None => String::new(),
    }
}

/// Convert Antigravity generateContent response → OpenAI chat completion JSON.
pub fn agy_to_chat_response(body: &Bytes, model: &str) -> AppResult<Bytes> {
    let v: Value = serde_json::from_slice(body)
        .map_err(|e| AppError::BadRequest(format!("upstream JSON: {e}")))?;

    let mut text = String::new();
    if let Some(parts) = v
        .pointer("/response/candidates/0/content/parts")
        .and_then(|p| p.as_array())
    {
        for p in parts {
            if let Some(t) = p.get("text").and_then(|t| t.as_str()) {
                text.push_str(t);
            }
        }
    }
    // alternate shapes
    if text.is_empty() {
        if let Some(t) = v
            .pointer("/candidates/0/content/parts/0/text")
            .and_then(|t| t.as_str())
        {
            text = t.to_string();
        }
    }

    let prompt = v
        .pointer("/response/usageMetadata/promptTokenCount")
        .and_then(|n| n.as_i64())
        .or_else(|| {
            v.pointer("/usageMetadata/promptTokenCount")
                .and_then(|n| n.as_i64())
        })
        .unwrap_or(0);
    let completion = v
        .pointer("/response/usageMetadata/candidatesTokenCount")
        .and_then(|n| n.as_i64())
        .or_else(|| {
            v.pointer("/usageMetadata/candidatesTokenCount")
                .and_then(|n| n.as_i64())
        })
        .unwrap_or(0);

    let out = json!({
        "id": format!("chatcmpl-agy-{}", Uuid::new_v4()),
        "object": "chat.completion",
        "model": model,
        "choices": [{
            "index": 0,
            "message": {"role": "assistant", "content": text},
            "finish_reason": "stop"
        }],
        "usage": {
            "prompt_tokens": prompt,
            "completion_tokens": completion,
            "total_tokens": prompt + completion
        }
    });
    Ok(Bytes::from(serde_json::to_vec(&out)?))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn native_request_requires_one_adjacent_matching_result() {
        let mut request = json!({"messages":[{"role":"user","content":"fixture"},
            {"role":"assistant","content":null,"tool_calls":[{"id":"safe-id","type":"function",
                "function":{"name":"read","arguments":"{}"}}]},
            {"role":"tool","tool_call_id":"wrong-id","content":"result"}],
            "tools":[{"type":"function","function":{"name":"read","parameters":{"type":"object"}}}]});
        let parse = |value: &Value| prepare_native_request(value.to_string().as_bytes());
        assert!(parse(&request).is_err());
        request["messages"][2]["tool_call_id"] = json!("safe-id");
        let (converted, tool) = parse(&request).unwrap();
        assert_eq!(tool, None);
        assert_eq!(
            converted["toolConfig"]["functionCallingConfig"]["mode"],
            "NONE"
        );
        assert_eq!(
            converted["contents"][2]["parts"][0]["functionResponse"]["id"],
            "safe-id"
        );
        request["messages"][1]["tool_calls"][0]["thoughtSignature"] = json!("fixture");
        assert!(parse(&request).is_err());
        request["messages"][1]["tool_calls"][0]
            .as_object_mut()
            .unwrap()
            .remove("thoughtSignature");
        request["messages"].as_array_mut().unwrap().pop();
        assert!(parse(&request).is_err());
    }

    #[test]
    fn build_request() {
        let body = Bytes::from(
            r#"{"model":"x","messages":[{"role":"user","content":"hi"}],"max_tokens":32}"#,
        );
        let out = chat_to_agy_request(&body, "unified-rock-kzb0z", "gemini-2.5-flash").unwrap();
        let v: Value = serde_json::from_slice(&out).unwrap();
        assert_eq!(v["project"], "unified-rock-kzb0z");
        assert_eq!(v["model"], "gemini-2.5-flash");
        assert_eq!(v["request"]["contents"][0]["role"], "user");
    }

    #[test]
    fn parse_response() {
        let body = Bytes::from(
            r#"{"response":{"candidates":[{"content":{"role":"model","parts":[{"text":"pong"}]}}],"usageMetadata":{"promptTokenCount":1,"candidatesTokenCount":1}}}"#,
        );
        let out = agy_to_chat_response(&body, "gemini-2.5-flash").unwrap();
        let v: Value = serde_json::from_slice(&out).unwrap();
        assert_eq!(v["choices"][0]["message"]["content"], "pong");
    }
}
