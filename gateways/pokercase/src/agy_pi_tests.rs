//! Opt-in real CLI acceptance; invoked inside an isolated network namespace.
use super::*;
use std::path::{Path, PathBuf};
use tokio::process::Command;

const MODEL: &str = "pi-fixture/fixture-model";
const FIRST: &str = "thinrouter ";
const SECOND: &str = "串流 OK";

async fn connection(h: &Harness, refresh: bool) -> String {
    let imported = h
        .admin_json(
            reqwest::Method::POST,
            "/admin/api/connections/oauth/import",
            Some(json!({
                "name":"pi-fixture", "provider":"agy", "access_token":OLD,
                "refresh_token":refresh.then_some("synthetic-refresh"), "expires_at":"4102444800",
                "default_model":"not-the-selected-model"
            })),
        )
        .await;
    imported["connection"]["id"].as_str().unwrap().to_owned()
}

pub(super) fn text_stream(fake: &Fixture, truncated: bool) -> Response {
    fake.active_streams.fetch_add(1, Ordering::SeqCst);
    let owner = StreamOwner {
        active: fake.active_streams.clone(),
        dropped: fake.dropped_streams.clone(),
    };
    let stream = async_stream::stream! {
        let _owner = owner;
        for text in [FIRST, SECOND] {
            let v = json!({"response":{"candidates":[{"index":0,"content":{"role":"model","parts":[{"text":text}]}}]}});
            yield Ok::<_, std::io::Error>(Bytes::from(format!("data: {v}\n\n")));
            tokio::time::sleep(Duration::from_millis(60)).await;
        }
        if !truncated {
            yield Ok(Bytes::from_static(b"data: {\"response\":{\"candidates\":[{\"index\":0,\"finishReason\":\"STOP\"}]}}\n\n"));
        }
    };
    (
        [("content-type", "text/event-stream")],
        Body::from_stream(stream),
    )
        .into_response()
}

fn command(node: &Path, home: &Path) -> Command {
    let mut process = Command::new(node);
    process
        .env_clear()
        .env("HOME", home)
        .env("XDG_CONFIG_HOME", home.join("config"))
        .env("XDG_DATA_HOME", home.join("data"))
        .env("XDG_CACHE_HOME", home.join("cache"))
        .env("PI_CODING_AGENT_DIR", home.join("agent"))
        .env("PI_OFFLINE", "1")
        .current_dir(home)
        .stdin(std::process::Stdio::null())
        .kill_on_drop(true);
    process
}

async fn output(process: &mut Command) -> std::process::Output {
    timeout(Duration::from_secs(15), process.output())
        .await
        .expect("Pi process timed out")
        .expect("cannot run pinned Pi command")
}

fn executable(variable: &str) -> PathBuf {
    let path = PathBuf::from(std::env::var_os(variable).expect("missing pinned artifact path"));
    assert!(path.is_absolute() && path.is_file());
    path
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "requires pinned Pi and Node and a loopback-only network namespace"]
async fn pi_text_stream() {
    let node = executable("AGY_PI_NODE");
    let cli = executable("AGY_PI_CLI");
    let version_home = tempfile::tempdir().unwrap();
    for (args, expected) in [
        (vec!["--version".as_ref()], "v24.14.0\n"),
        (vec![cli.as_os_str(), "--version".as_ref()], "1.7.0\n"),
    ] {
        let observed = output(command(&node, version_home.path()).args(args)).await;
        assert!(observed.status.success() && observed.stdout == expected.as_bytes());
    }
    let mut accepted = true;
    for truncated in [false, true] {
        let h = Harness::new().await;
        let id = connection(&h, false).await;
        let start = h.plan(vec![
            Step::discovery(Reply::Json(json!({"cloudaicompanionProject":PROJECT}))),
            Step::inference(Reply::PiText { truncated }).streaming(),
        ]);
        h.fixture.witness_reservations.store(true, Ordering::SeqCst);
        let home = tempfile::tempdir().unwrap();
        let config = home.path().join("agent");
        std::fs::create_dir(&config).unwrap();
        std::fs::write(
            config.join("models.json"),
            json!({"providers":{"fixture-gateway":{
                "baseUrl":h.url("/v1"),"api":"openai-completions","apiKey":"$PI_FIXTURE_KEY",
                "models":[{"id":MODEL,"input":["text"],"maxTokens":64,
                    "compat":{"supportsFinishReason":true,"maxTokensField":"max_tokens"}}]
            }}})
            .to_string(),
        )
        .unwrap();
        std::fs::write(
            config.join("settings.json"),
            json!({
                "retry":{"enabled":false,"provider":{"maxRetries":0,"timeoutMs":3000}}
            })
            .to_string(),
        )
        .unwrap();
        let observed = output(
            command(&node, home.path())
                .arg(&cli)
                .env("PI_FIXTURE_KEY", &h.key)
                .args([
                    "--mode",
                    "json",
                    "--offline",
                    "--no-session",
                    "--no-tools",
                    "--no-extensions",
                    "--no-mcp",
                    "--no-skills",
                    "--no-context-files",
                    "--no-prompt-templates",
                    "--no-themes",
                    "--provider",
                    "fixture-gateway",
                    "--model",
                    MODEL,
                    "--thinking",
                    "off",
                    "--system-prompt",
                    "Text-only synthetic fixture.",
                    "fixture-input",
                ]),
        )
        .await;
        let events: Vec<Value> = std::str::from_utf8(&observed.stdout)
            .unwrap()
            .lines()
            .map(|line| serde_json::from_str(line).expect("invalid Pi JSON event"))
            .collect();
        let deltas: Vec<_> = events
            .iter()
            .filter_map(|event| {
                let delta = &event["assistantMessageEvent"];
                (event["type"] == "message_update" && delta["type"] == "text_delta")
                    .then(|| delta["delta"].as_str().unwrap())
            })
            .collect();
        let final_messages: Vec<_> = events
            .iter()
            .filter_map(|event| {
                let message = &event["message"];
                (event["type"] == "message_end" && message["role"] == "assistant")
                    .then_some(message)
            })
            .collect();
        let terminal = final_messages.first().map(|m| &m["stopReason"]);
        let expected_text = format!("{FIRST}{SECOND}");
        let exact_text = final_messages
            .first()
            .is_some_and(|m| m["content"] == json!([{"type":"text","text":expected_text}]));
        let expected_terminal = if truncated { "error" } else { "stop" };
        let pass = observed.status.success()
            && final_messages.len() == 1
            && terminal == Some(&json!(expected_terminal))
            && deltas == [FIRST, SECOND]
            && (truncated || exact_text);
        accepted &= pass;
        h.completed(start, &["discovery", "inference"]);
        h.wait_stream_cleanup(1).await;
        let mut rows = settled_rows(&h, MODEL, 1).await;
        let row = rows.pop().unwrap();
        assert_eq!(row.connection_id.as_deref(), Some(id.as_str()));
        assert_eq!(row.upstream_model.as_deref(), Some("fixture-model"));
        assert_eq!(h.store.recent_usage(1000).unwrap().len(), 1);
        assert_eq!(row.status, Some(200));
        assert_eq!(
            (
                row.prompt_tokens,
                row.completion_tokens,
                row.estimated_cost_usd
            ),
            (None, None, None)
        );
        assert_eq!(
            h.fixture.reserved_attempts.lock().unwrap().as_slice(),
            &[row.attempt_id.clone().unwrap()]
        );
        let upstream = h.fixture.records.lock().unwrap().clone();
        let accounting_pass = row.outcome == if truncated { "failed" } else { "succeeded" }
            && row.usage_source == "antigravity_stream_generate_content_v1"
            && row.usage_status == "missing"
            && row.first_output_ms.is_some()
            && row.error.as_deref() == truncated.then_some("stream_incomplete");
        let wire_pass = upstream[1]["destination"]
            .as_str()
            .unwrap()
            .ends_with("/v1internal:streamGenerateContent?alt=sse");
        accepted &= accounting_pass && wire_pass;
        let cleanup = h.close().await;
        let report = json!({"case":if truncated {"truncated"} else {"normal"},"passed":pass && accounting_pass && wire_pass,
            "pi":{"exit_code":observed.status.code(), "terminal":terminal.and_then(Value::as_str)
                .filter(|s| ["stop","error","aborted","length","toolUse"].contains(s)),
                "deltas":deltas.iter().map(|d| if [FIRST,SECOND].contains(d) { *d } else { "<unexpected>" }).collect::<Vec<_>>(),
                "assembled_text":exact_text.then_some(expected_text)},
            "upstream":upstream,"cleanup":cleanup,"accounting":attempt_report(&row),
            "route":{"public_model":MODEL,"upstream_model":row.upstream_model,"connection":"pi-fixture"}});
        println!("PI_ANTIGRAVITY_REPORT={report}");
    }
    assert!(accepted, "Pi text/terminal acceptance failed");
}

#[tokio::test]
async fn explicit_stream_401_does_not_refresh_or_resend() {
    let h = Harness::new().await;
    let id = connection(&h, true).await;
    let start = h.plan(vec![
        Step::discovery(Reply::Json(json!({"cloudaicompanionProject":PROJECT}))),
        Step::inference(Reply::Error(401)).streaming(),
    ]);
    let response = h.request(0, MODEL, true).await;
    assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
    h.completed(start, &["discovery", "inference"]);
    let rows = settled_rows(&h, MODEL, 1).await;
    assert_eq!(rows[0].connection_id.as_deref(), Some(id.as_str()));
    assert_eq!(rows[0].outcome, "failed");
    assert_eq!(rows[0].status, Some(401));
    h.close().await;
}

#[tokio::test]
async fn explicit_stream_translates_text_and_requires_a_terminal() {
    for truncated in [false, true] {
        let h = Harness::new().await;
        connection(&h, false).await;
        let start = h.plan(vec![
            Step::discovery(Reply::Json(json!({"cloudaicompanionProject":PROJECT}))),
            Step::inference(Reply::PiText { truncated }).streaming(),
        ]);
        let response = h.request(0, MODEL, true).await;
        assert_eq!(response.status(), StatusCode::OK);
        let body = response.text().await.unwrap();
        let mut events = body
            .split("\n\n")
            .filter_map(|event| event.strip_prefix("data: "));
        for text in [FIRST, SECOND] {
            let event: Value = serde_json::from_str(events.next().unwrap()).unwrap();
            assert_eq!(event["choices"][0]["delta"]["content"], text);
            assert!(event["choices"][0]["finish_reason"].is_null());
        }
        let terminal: Value = serde_json::from_str(events.next().unwrap()).unwrap();
        if truncated {
            assert_eq!(terminal["error"]["code"], "stream_incomplete");
        } else {
            assert_eq!(terminal["choices"][0]["finish_reason"], "stop");
            assert_eq!(events.next(), Some("[DONE]"));
        }
        assert_eq!(events.next(), None);
        h.completed(start, &["discovery", "inference"]);
        h.wait_stream_cleanup(1).await;
        let rows = settled_rows(&h, MODEL, 1).await;
        assert_eq!(
            rows[0].outcome,
            if truncated { "failed" } else { "succeeded" }
        );
        assert_eq!(rows[0].usage_status, "missing");
        h.close().await;
    }
}
