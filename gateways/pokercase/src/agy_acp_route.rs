//! Opt-in, single-target Chat SSE for an operator-owned AGY ACP launcher.

use crate::{config::AppConfig, error::AppError, resolve::ResolveResult, store::Store};

const BASE: &str = "local://agy-acp";
const NAME: &str = "agy-acp";

pub(super) fn configure(cfg: &AppConfig, store: &Store) -> anyhow::Result<()> {
    let Some(launcher) = &cfg.agy_acp_launcher else {
        return Ok(());
    };
    anyhow::ensure!(
        cfg!(unix) && cfg.loopback_listener(),
        "AGY ACP requires a Unix loopback listener"
    );
    anyhow::ensure!(
        launcher.is_absolute() && launcher.is_file(),
        "AGY ACP requires an absolute launcher file"
    );
    if let Some(existing) = store.get_connection_by_name(NAME)? {
        anyhow::ensure!(
            existing.base_url == BASE && existing.oauth.is_none(),
            "AGY ACP connection name is already in use"
        );
    } else {
        store.upsert_connection(None, NAME, BASE, "", None, 100, true, None, None)?;
    }
    Ok(())
}

pub(super) fn selected(public_model: &str, resolved: &ResolveResult) -> bool {
    public_model.starts_with("agy-acp/")
        || resolved
            .targets
            .iter()
            .any(|t| t.connection.base_url == BASE)
}

pub(super) fn unsupported() -> AppError {
    AppError::BadRequest(
        "AGY ACP requires explicit agy-acp/<model> and text-only Chat streaming".into(),
    )
}

#[cfg(unix)]
mod unix {
    use super::*;
    use crate::{
        agy_acp_process::{TextTurn, TurnError},
        cancel::CancelOnDrop,
        error::AppResult,
        store::StreamFinalization,
    };
    use axum::{
        body::{Body, Bytes},
        response::{IntoResponse, Response},
    };
    use serde_json::{json, Value};
    use std::{
        convert::Infallible,
        sync::Mutex,
        time::{Duration, Instant},
    };
    use tokio::{process::Command, sync::mpsc};
    use tokio_util::sync::CancellationToken;

    fn prompt(body: &[u8]) -> AppResult<String> {
        let body: Value = serde_json::from_slice(body).map_err(|_| unsupported())?;
        if !matches!(&body["tools"], Value::Null) || !matches!(&body["functions"], Value::Null) {
            return Err(unsupported());
        }
        let messages = body["messages"].as_array().ok_or_else(unsupported)?;
        let mut parts = Vec::new();
        let mut users = 0;
        for (index, message) in messages.iter().enumerate() {
            let role = message["role"].as_str().ok_or_else(unsupported)?;
            let content = &message["content"];
            let text = if let Some(text) = content.as_str() {
                text.to_owned()
            } else {
                let mut text = String::new();
                for block in content.as_array().ok_or_else(unsupported)? {
                    if block["type"] != "text" {
                        return Err(unsupported());
                    }
                    text.push_str(block["text"].as_str().ok_or_else(unsupported)?);
                }
                text
            };
            if text.trim().is_empty() {
                return Err(unsupported());
            }
            match role {
                "system" if users == 0 => parts.push(format!("System instruction:\n{text}")),
                "user" if users == 0 && index + 1 == messages.len() => {
                    users += 1;
                    parts.push(text);
                }
                _ => return Err(unsupported()),
            }
        }
        let prompt = parts.join("\n\n");
        if users != 1 || prompt.len() > 65536 {
            Err(unsupported())
        } else {
            Ok(prompt)
        }
    }

    #[allow(clippy::too_many_arguments)]
    pub(crate) fn route(
        cfg: &AppConfig,
        store: Store,
        public_model: String,
        resolved: ResolveResult,
        body: Bytes,
        stream: bool,
        guard: CancelOnDrop,
        cancel: CancellationToken,
    ) -> AppResult<Response> {
        let [target] = resolved.targets.as_slice() else {
            return Err(unsupported());
        };
        if !stream
            || !resolved.explicit_connection_model
            || target.connection.base_url != BASE
            || target.connection.name != NAME
            || target.connection.oauth.is_some()
            || !public_model.starts_with("agy-acp/")
        {
            return Err(unsupported());
        }
        let launcher = cfg
            .agy_acp_launcher
            .clone()
            .ok_or_else(|| AppError::BadRequest("AGY ACP launcher is disabled".into()))?;
        let prompt = prompt(&body)?;
        let work = tempfile::tempdir_in(&cfg.data_dir)
            .map_err(|_| AppError::BadRequest("AGY ACP workspace unavailable".into()))?;
        let connection = target.connection.id.clone();
        let model = target.upstream_model.clone();
        let request_id = uuid::Uuid::new_v4().to_string();
        let event_id = format!("chatcmpl-{request_id}");
        let created = chrono::Utc::now().timestamp();
        let deadline = Duration::from_secs(cfg.sse_stall_secs.max(1));
        let frames = async_stream::stream! {
            let _guard = guard;
            let (tx, mut rx) = mpsc::channel(32);
            let label = public_model.clone();
            let worker = tokio::spawn(async move {
                let mut cmd = Command::new(launcher);
                cmd.arg("acp").env_clear().env("HOME", work.path());
                let start = Instant::now();
                let markers = Mutex::new((None, None::<i64>));
                let result = TextTurn {cwd: work.path(), model: &model, prompt: &prompt, deadline, cancel: &cancel}.run(
                    &mut cmd,
                    || {
                        let id = store.begin_stream_attempt_with_source(&request_id, &label, &connection, &model, "agy_acp_v1")
                            .map_err(|_| TurnError::Reservation)?;
                        markers.lock().unwrap().0 = Some(id);
                        Ok(())
                    },
                    |text| {
                        tx.try_send(text).map_err(|e| match e {
                            mpsc::error::TrySendError::Closed(_) => TurnError::Cancelled,
                            mpsc::error::TrySendError::Full(_) => TurnError::Downstream,
                        })?;
                        markers.lock().unwrap().1.get_or_insert(start.elapsed().as_millis() as i64);
                        Ok(())
                    }
                ).await;
                let (attempt, first_output) = markers.into_inner().unwrap();
                if let Some(attempt) = attempt {
                    let (outcome, error) = match &result {
                        Ok(()) => ("succeeded", None),
                        Err(TurnError::Cancelled) => ("cancelled", Some("stream_cancelled")),
                        Err(TurnError::Deadline) => ("timeout", Some("stream_timeout")),
                        Err(_) => ("failed", Some("stream_error")),
                    };
                    if !matches!(store.finalize_stream_attempt(&attempt, &StreamFinalization {
                        outcome, error, first_output_ms: first_output,
                        total_observed_ms: start.elapsed().as_millis() as i64, ..Default::default()
                    }), Ok(true)) { return Err(TurnError::Reservation); }
                }
                result
            });
            let mut first = true;
            while let Some(text) = rx.recv().await {
                let delta = if first { json!({"role":"assistant","content":text}) } else { json!({"content":text}) };
                first = false;
                let chunk = json!({"id":event_id,"object":"chat.completion.chunk","created":created,"model":public_model,"choices":[{"index":0,"delta":delta,"finish_reason":null}]});
                yield Ok::<_, Infallible>(Bytes::from(format!("data: {chunk}\n\n")));
            }
            let result = worker.await;
            if matches!(result, Ok(Ok(()))) {
                let chunk = json!({"id":event_id,"object":"chat.completion.chunk","created":created,"model":public_model,"choices":[{"index":0,"delta":{},"finish_reason":"stop"}]});
                yield Ok(Bytes::from(format!("data: {chunk}\n\ndata: [DONE]\n\n")));
            } else {
                let error = json!({"error":{"type":"api_error","code":"agy_acp_turn_failed","message":"AGY ACP text turn did not complete"}});
                yield Ok(Bytes::from(format!("data: {error}\n\n")));
            }
        };
        Ok((
            [("content-type", "text/event-stream")],
            Body::from_stream(frames),
        )
            .into_response())
    }
}

#[cfg(unix)]
pub(super) use unix::route;
