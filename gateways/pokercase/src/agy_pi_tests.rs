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

async fn verified_pi() -> (PathBuf, PathBuf) {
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
    (node, cli)
}

async fn run_pi(
    h: &Harness,
    home: &Path,
    node: &Path,
    cli: &Path,
    model: &str,
    tools: &[&str],
    system: &str,
) -> (std::process::ExitStatus, Vec<Value>) {
    let config = home.join("agent");
    std::fs::create_dir(&config).unwrap();
    std::fs::write(
        config.join("models.json"),
        json!({"providers":{"fixture-gateway":{
            "baseUrl":h.url("/v1"),"api":"openai-completions","apiKey":"$PI_FIXTURE_KEY",
            "models":[{"id":model,"input":["text"],"maxTokens":64,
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
        command(node, home)
            .arg(cli)
            .env("PI_FIXTURE_KEY", &h.key)
            .args(tools)
            .args([
                "--mode",
                "json",
                "--offline",
                "--no-session",
                "--no-extensions",
                "--no-mcp",
                "--no-skills",
                "--no-context-files",
                "--no-prompt-templates",
                "--no-themes",
                "--provider",
                "fixture-gateway",
                "--model",
                model,
                "--thinking",
                "off",
                "--system-prompt",
                system,
                "fixture-input",
            ]),
    )
    .await;
    let events = std::str::from_utf8(&observed.stdout)
        .unwrap()
        .lines()
        .map(|line| serde_json::from_str(line).expect("invalid Pi JSON event"))
        .collect();
    (observed.status, events)
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "requires pinned Pi and Node and a loopback-only network namespace"]
async fn pi_text_stream() {
    let (node, cli) = verified_pi().await;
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
        let (exit_status, events) = run_pi(
            &h,
            home.path(),
            &node,
            &cli,
            MODEL,
            &["--no-tools"],
            "Text-only synthetic fixture.",
        )
        .await;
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
        let pass = exit_status.success()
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
            "pi":{"exit_code":exit_status.code(), "terminal":terminal.and_then(Value::as_str)
                .filter(|s| ["stop","error","aborted","length","toolUse"].contains(s)),
                "deltas":deltas.iter().map(|d| if [FIRST,SECOND].contains(d) { *d } else { "<unexpected>" }).collect::<Vec<_>>(),
                "assembled_text":exact_text.then_some(expected_text)},
            "upstream":upstream,"cleanup":cleanup,"accounting":attempt_report(&row),
            "route":{"public_model":MODEL,"upstream_model":row.upstream_model,"connection":"pi-fixture"}});
        println!("PI_ANTIGRAVITY_REPORT={report}");
    }
    assert!(accepted, "Pi text/terminal acceptance failed");
}

const READ_ID: &str = "fixture-read-call";
const READ_FILE: &str = "fixture.txt";
const READ_CONTENT: &str = "synthetic tool result";
const READ_FINAL: &str = "fixture read verified";
pub(super) const READ_CALL_UNFINISHED: &[u8] = b"data: {\"response\":{\"candidates\":[{\"index\":0,\"content\":{\"role\":\"model\",\"parts\":[{\"functionCall\":{\"id\":\"fixture-read-call\",\"name\":\"read\",\"args\":{\"path\":\"fixture.txt\"}}}]}}]}}\n\n";

pub(super) fn read_reply(continuation: bool) -> &'static [u8] {
    if continuation {
        b"data: {\"response\":{\"candidates\":[{\"index\":0,\"content\":{\"role\":\"model\",\"parts\":[{\"text\":\"fixture read verified\"}]},\"finishReason\":\"STOP\"}]}}\n\n"
    } else {
        b"data: {\"response\":{\"candidates\":[{\"index\":0,\"content\":{\"role\":\"model\",\"parts\":[{\"functionCall\":{\"id\":\"fixture-read-call\",\"name\":\"read\",\"args\":{\"path\":\"fixture.txt\"}}}]},\"finishReason\":\"STOP\"}]}}\n\n"
    }
}

pub(super) fn validate_read_wire(body: &Value, continuation: bool) {
    let request = &body["request"];
    let tools = request["tools"].as_array().unwrap();
    assert_eq!(tools.len(), 1);
    let declarations = tools[0]["functionDeclarations"].as_array().unwrap();
    assert_eq!(declarations.len(), 1);
    assert_eq!(declarations[0]["name"], "read");
    assert_eq!(
        declarations[0]["parameters"]["properties"]["path"]["type"],
        "string"
    );
    let contents = request["contents"].as_array().unwrap();
    assert_eq!(contents.len(), if continuation { 3 } else { 1 });
    if continuation {
        assert_eq!(
            request["toolConfig"]["functionCallingConfig"]["mode"],
            "NONE"
        );
        assert_eq!(contents[1]["role"], "model");
        let call = &contents[1]["parts"][0]["functionCall"];
        assert_eq!(
            call,
            &json!({"id":READ_ID,"name":"read","args":{"path":READ_FILE}})
        );
        assert_eq!(contents[2]["role"], "user");
        let response = &contents[2]["parts"][0]["functionResponse"];
        assert_eq!(response["id"], READ_ID);
        assert_eq!(response["name"], "read");
        assert_eq!(
            response["response"]["output"].as_str().map(str::trim_end),
            Some(READ_CONTENT)
        );
    }
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "requires pinned Pi and Node and a loopback-only network namespace"]
async fn pi_read_round_trip() {
    let (node, cli) = verified_pi().await;
    let h = Harness::new().await;
    let id = connection(&h, false).await;
    let start = h.plan(vec![
        Step::discovery(Reply::Json(json!({"cloudaicompanionProject":PROJECT}))),
        Step::inference(Reply::PiRead {
            continuation: false,
        })
        .streaming(),
        Step::inference(Reply::PiRead { continuation: true }).streaming(),
    ]);
    h.fixture.witness_reservations.store(true, Ordering::SeqCst);
    let home = tempfile::tempdir().unwrap();
    std::fs::write(home.path().join(READ_FILE), format!("{READ_CONTENT}\n")).unwrap();
    let (exit, events) = run_pi(
        &h,
        home.path(),
        &node,
        &cli,
        MODEL,
        &["--tools", "read"],
        "Read fixture.txt using read exactly once.",
    )
    .await;
    let typed = |kind: &str| {
        events
            .iter()
            .filter(|e| e["type"] == kind)
            .collect::<Vec<_>>()
    };
    let starts = typed("tool_execution_start");
    let ends = typed("tool_execution_end");
    let assistants = typed("message_end")
        .into_iter()
        .filter_map(|event| {
            let message = &event["message"];
            (message["role"] == "assistant").then_some(message)
        })
        .collect::<Vec<_>>();
    let tool_ok = starts.len() == 1
        && ends.len() == 1
        && starts[0]["toolName"] == "read"
        && starts[0]["toolCallId"] == READ_ID
        && starts[0]["args"]["path"] == READ_FILE
        && ends[0]["toolCallId"] == READ_ID
        && ends[0]["isError"] == false;
    let final_ok = assistants.len() == 2
        && assistants[0]["stopReason"] == "toolUse"
        && assistants[1]["stopReason"] == "stop"
        && assistants[1]["content"] == json!([{"type":"text","text":READ_FINAL}]);
    let calls = h.fixture.records.lock().unwrap().clone();
    let rows = h.store.recent_usage(1000).unwrap();
    let wire_ok = calls.len() == 3
        && h.fixture.pending.lock().unwrap().is_empty()
        && h.fixture.unexpected.load(Ordering::SeqCst) == 0;
    let ledger_ok = rows.len() == 2
        && rows.iter().all(|r| {
            r.connection_id.as_deref() == Some(id.as_str())
                && r.upstream_model.as_deref() == Some("fixture-model")
                && r.public_model.as_deref() == Some(MODEL)
                && r.finalized_at.is_some()
                && r.outcome == "succeeded"
                && r.prompt_tokens.is_none()
                && r.completion_tokens.is_none()
                && r.estimated_cost_usd.is_none()
        })
        && rows[0].attempt_id != rows[1].attempt_id;
    let pass = exit.success() && tool_ok && final_ok && wire_ok && ledger_ok;
    let red_refusal = assistants.last().is_some_and(|m| {
        m["errorMessage"].as_str().is_some_and(|e| {
            e.starts_with("400:")
                && e.contains("Antigravity streaming supports one text-only response without tools")
        })
    });
    if wire_ok {
        h.completed(start, &["discovery", "inference", "inference"]);
        h.wait_stream_cleanup(2).await;
    }
    let pending = h.fixture.pending.lock().unwrap().drain(..).count();
    let cleanup = h.close().await;
    println!(
        "PI_ANTIGRAVITY_REPORT={}",
        json!({"case":"read_round_trip","passed":pass,
        "pi":{"exit_code":exit.code(),"text_only_refusal_400":red_refusal,"tool_starts":starts.len(),
            "tool_ends":ends.len(),"tool_call_validated":tool_ok,"final_text_and_terminal_validated":final_ok,
            "call_id":tool_ok.then_some(READ_ID),"final_text":final_ok.then_some(READ_FINAL)},
        "upstream":calls,"unreached_fixture_steps":pending,"accounting_rows":rows.len(),
        "accounting_validated":ledger_ok,"attempts":rows.iter().map(attempt_report).collect::<Vec<_>>(),"cleanup":cleanup})
    );
    assert!(pass, "Pi tool round-trip acceptance failed");
}

pub(super) fn matrix_stream(prompt: u64, completion: u64) -> Response {
    let event = json!({"response":{
        "candidates":[{"index":0,"content":{"role":"model","parts":[{"text":"matrix verified"}]},"finishReason":"STOP"}],
        "usageMetadata":{"promptTokenCount":prompt,"candidatesTokenCount":completion}
    }});
    (
        [("content-type", "text/event-stream")],
        Body::from(format!("data: {event}\n\n")),
    )
        .into_response()
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "requires pinned Pi and Node and a loopback-only network namespace"]
async fn pi_account_model_matrix() {
    let (node, cli) = verified_pi().await;
    let h = Harness::new().await;
    let accounts = [
        ("matrix-a", OLD, "fixture-project-a"),
        ("matrix-b", FRESH, "fixture-project-b"),
    ];
    let mut ids = Vec::new();
    for (name, access, project) in accounts {
        let imported = h
            .admin_json(
                reqwest::Method::POST,
                "/admin/api/connections/oauth/import",
                Some(json!({
                    "name":name,"provider":"agy","access_token":access,"expires_at":"4102444800",
                    "default_model":"not-selected","meta":json!({"project":project}).to_string()
                })),
            )
            .await;
        ids.push(imported["connection"]["id"].as_str().unwrap().to_owned());
    }
    assert_ne!(ids[0], ids[1]);
    h.fixture.witness_reservations.store(true, Ordering::SeqCst);
    let mut reports = Vec::new();
    for (slot, (account, model, prompt, completion)) in [
        (0, "fixture-one", 11, 2),
        (0, "fixture-two", 23, 3),
        (1, "fixture-two", 37, 5),
    ]
    .into_iter()
    .enumerate()
    {
        let (name, access, project) = accounts[account];
        let explicit = format!("{name}/{model}");
        let mut step = Step::inference(Reply::PiMatrix { prompt, completion }).streaming();
        step.access = access;
        step.model = model;
        step.project = project;
        let start = h.plan(vec![step]);
        let home = tempfile::tempdir().unwrap();
        let (exit, events) = run_pi(
            &h,
            home.path(),
            &node,
            &cli,
            &explicit,
            &["--no-tools"],
            "Text-only matrix fixture.",
        )
        .await;
        let assistants: Vec<_> = events
            .iter()
            .filter(|e| e["type"] == "message_end" && e["message"]["role"] == "assistant")
            .map(|e| &e["message"])
            .collect();
        assert!(exit.success() && assistants.len() == 1);
        assert_eq!(assistants[0]["stopReason"], "stop");
        assert_eq!(
            assistants[0]["content"],
            json!([{"type":"text","text":"matrix verified"}])
        );
        h.completed(start, &["inference"]);
        let mut rows = settled_rows(&h, &explicit, 1).await;
        let row = rows.pop().unwrap();
        assert_eq!(h.store.recent_usage(1000).unwrap().len(), slot + 1);
        assert_eq!(row.connection_id.as_deref(), Some(ids[account].as_str()));
        assert_eq!(row.upstream_model.as_deref(), Some(model));
        assert_eq!(
            (row.prompt_tokens, row.completion_tokens),
            (Some(prompt as i64), Some(completion as i64))
        );
        assert_eq!(
            (row.outcome.as_str(), row.usage_status.as_str()),
            ("succeeded", "complete")
        );
        assert_eq!(row.status, Some(200));
        assert_eq!(row.estimated_cost_usd, None);
        let reserved = h.fixture.reserved_attempts.lock().unwrap();
        assert_eq!(reserved.len(), slot + 1);
        assert_eq!(row.attempt_id.as_deref(), Some(reserved[slot].as_str()));
        let upstream = h.fixture.records.lock().unwrap()[start].clone();
        assert!(upstream["destination"]
            .as_str()
            .unwrap()
            .ends_with("/v1internal:streamGenerateContent?alt=sse"));
        reports.push(
            json!({"case":explicit,"passed":true,"connection":name,"model":model,
            "pi":{"exit_code":exit.code(),"terminal":"stop","text":"matrix verified"},
            "upstream":upstream,"accounting":attempt_report(&row)}),
        );
    }
    reconcile_attempt_surfaces(&h).await;
    let cleanup = h.close().await;
    for mut report in reports {
        report["cleanup"] = cleanup.clone();
        report["surfaces_verified"] = json!(["sqlite", "admin_json", "admin_csv"]);
        println!("PI_ANTIGRAVITY_REPORT={report}");
    }
}

#[tokio::test]
async fn unfinished_function_call_is_not_released_to_the_client() {
    let h = Harness::new().await;
    connection(&h, false).await;
    let start = h.plan(vec![
        Step::discovery(Reply::Json(json!({"cloudaicompanionProject":PROJECT}))),
        Step::inference(Reply::PiReadUnfinished).streaming(),
    ]);
    let response = h
        .client
        .post(h.url("/v1/chat/completions"))
        .bearer_auth(&h.key)
        .json(&json!({
            "model":MODEL,"stream":true,"messages":[{"role":"user","content":"fixture-input"}],
            "tools":[{"type":"function","function":{"name":"read","parameters":{
                "type":"object","properties":{"path":{"type":"string"}}
            }}}]
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    let body = response.text().await.unwrap();
    assert!(body.contains("stream_incomplete"));
    assert!(!body.contains("tool_calls") && !body.contains("[DONE]"));
    h.completed(start, &["discovery", "inference"]);
    h.wait_stream_cleanup(1).await;
    let rows = settled_rows(&h, MODEL, 1).await;
    assert_eq!(rows[0].outcome, "failed");
    assert!(rows[0].first_output_ms.is_none());
    h.close().await;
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
