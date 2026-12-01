//! Run one text-only ACP turn under the caller's trusted launcher (#1322).
//! A gateway route must still supply credential/workspace isolation and own the ledger.

use crate::agy_acp_wire::{self as wire, Event, WireError};
use serde_json::{json, Value};
use std::{path::Path, process::Stdio, time::Duration};
use tokio::{
    io::{AsyncWriteExt, BufReader},
    process::{Child, ChildStdin, ChildStdout, Command},
};
use tokio_util::sync::CancellationToken;

#[derive(Debug, PartialEq, Eq)]
pub(super) enum TurnError {
    Launch,
    Wire(WireError),
    Protocol,
    ModelUnavailable,
    Reservation,
    Cancelled,
    Deadline,
    Cleanup,
    Downstream,
}

struct Process {
    child: Child,
    // Start each owned instance in its own process group, so cancellation also
    // closes subprocesses holding the ACP pipe open.
    group: Option<i32>,
}

impl Process {
    fn stop(&self) {
        if let Some(group) = self.group {
            // SAFETY: the positive group id belongs to the command we launched
            // with process_group(0); negative targets only that process group.
            unsafe { libc::kill(-group, libc::SIGKILL) };
        }
    }

    async fn reap(mut self) -> Result<(), TurnError> {
        self.stop();
        tokio::time::timeout(Duration::from_secs(2), self.child.wait())
            .await
            .map_err(|_| TurnError::Cleanup)?
            .map_err(|_| TurnError::Cleanup)?;
        self.group = None;
        Ok(())
    }
}

impl Drop for Process {
    fn drop(&mut self) {
        self.stop();
    }
}

struct Pipes {
    tx: ChildStdin,
    rx: BufReader<ChildStdout>,
}

impl Pipes {
    async fn call(
        &mut self,
        id: u64,
        method: &str,
        params: Value,
        session: Option<&str>,
        mut text: impl FnMut(String) -> Result<(), TurnError>,
    ) -> Result<Value, TurnError> {
        let mut bytes = serde_json::to_vec(&wire::request(id, method, params))
            .map_err(|_| TurnError::Protocol)?;
        bytes.push(b'\n');
        self.tx
            .write_all(&bytes)
            .await
            .map_err(|_| TurnError::Wire(WireError::Io))?;
        self.tx
            .flush()
            .await
            .map_err(|_| TurnError::Wire(WireError::Io))?;
        loop {
            let frame = wire::read_frame(&mut self.rx)
                .await
                .map_err(TurnError::Wire)?;
            match wire::event(frame, id, session).map_err(TurnError::Wire)? {
                Event::Reply(result) => return Ok(result),
                Event::Text(delta) => text(delta)?,
                Event::Metadata => (), // No assumptions about usage_update semantics.
            }
        }
    }
}

pub(super) struct TextTurn<'a> {
    pub cwd: &'a Path,
    pub model: &'a str,
    pub prompt: &'a str,
    pub deadline: Duration,
    pub cancel: &'a CancellationToken,
}

impl TextTurn<'_> {
    pub(super) async fn run(
        &self,
        command: &mut Command,
        before_prompt: impl FnOnce() -> Result<(), TurnError>,
        mut emit: impl FnMut(String) -> Result<(), TurnError>,
    ) -> Result<(), TurnError> {
        if self.cancel.is_cancelled() {
            return Err(TurnError::Cancelled);
        }
        let child = command
            .current_dir(self.cwd)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .process_group(0)
            .kill_on_drop(true)
            .spawn()
            .map_err(|_| TurnError::Launch)?;
        let group = child
            .id()
            .and_then(|pid| i32::try_from(pid).ok())
            .filter(|pid| *pid > 1);
        let mut process = Process { child, group };
        if group.is_none() {
            return Err(TurnError::Launch);
        }
        let mut pipes = Pipes {
            tx: process.child.stdin.take().ok_or(TurnError::Launch)?,
            rx: BufReader::new(process.child.stdout.take().ok_or(TurnError::Launch)?),
        };
        let work = async {
            let preflight_delta = |_| Err(TurnError::Protocol);
            let init = pipes
                .call(
                    1,
                    "initialize",
                    json!({"protocolVersion":1,"clientCapabilities":{}}),
                    None,
                    preflight_delta,
                )
                .await?;
            if init["protocolVersion"] != 1 {
                return Err(TurnError::Protocol);
            }
            let new = pipes
                .call(
                    2,
                    "session/new",
                    json!({"cwd":self.cwd,"mcpServers":[]}),
                    None,
                    preflight_delta,
                )
                .await?;
            let session = new["sessionId"]
                .as_str()
                .filter(|s| !s.is_empty())
                .ok_or(TurnError::Protocol)?;
            if !wire::advertised(&new, self.model) {
                return Err(TurnError::ModelUnavailable);
            }
            let selected = pipes
                .call(
                    3,
                    "session/set_model",
                    json!({"sessionId":session,"modelId":self.model}),
                    Some(session),
                    preflight_delta,
                )
                .await?;
            // An ACP set_model response may be empty. If it names the active
            // selection it must not contradict the explicit request.
            if selected.get("modelId").is_some_and(|m| m != self.model) {
                return Err(TurnError::ModelUnavailable);
            }
            // Future integration owns the durable reservation here. A refused
            // reservation must not send a prompt even on an initialized child.
            if self.cancel.is_cancelled() {
                return Err(TurnError::Cancelled);
            }
            before_prompt()?;
            let mut saw_text = false;
            let result = pipes
                .call(
                    4,
                    "session/prompt",
                    json!({"sessionId":session,"prompt":[{"type":"text","text":self.prompt}]}),
                    Some(session),
                    |delta| {
                        if !delta.is_empty() {
                            saw_text = true;
                            emit(delta)?;
                        }
                        Ok(())
                    },
                )
                .await?;
            wire::terminal(&result, saw_text).map_err(TurnError::Wire)
        };
        let result = tokio::select! {
            biased;
            _ = self.cancel.cancelled() => Err(TurnError::Cancelled),
            r = tokio::time::timeout(self.deadline, work) => r.unwrap_or(Err(TurnError::Deadline)),
        };
        drop(pipes);
        // Completion means the owned child has been signalled and reaped too.
        let cleanup = process.reap().await;
        result.and(cleanup)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::{Cell, RefCell};

    fn command(scenario: &str) -> Command {
        let mut command = Command::new("/usr/bin/python3");
        command.env_clear().args([
            "-I",
            "-c",
            include_str!("../tests/fixtures/agy_acp_text.py"),
            scenario,
        ]);
        command
    }

    #[tokio::test]
    async fn selects_before_reservation_and_streams_matching_terminal() {
        let dir = tempfile::tempdir().unwrap();
        let cancel = CancellationToken::new();
        let reserve = Cell::new(0);
        let text = RefCell::new(String::new());
        let run = TextTurn {
            cwd: dir.path(),
            model: "fixture-medium",
            prompt: "fixture input",
            deadline: Duration::from_secs(5),
            cancel: &cancel,
        };
        assert_eq!(
            run.run(
                &mut command("success"),
                || {
                    assert!(!dir.path().join("prompt-seen").exists());
                    reserve.set(1);
                    Ok(())
                },
                |delta| {
                    assert_eq!(reserve.get(), 1);
                    text.borrow_mut().push_str(&delta);
                    Ok(())
                }
            )
            .await,
            Ok(())
        );
        assert!(dir.path().join("prompt-seen").exists());
        assert_eq!(text.into_inner(), "fixture OK");
    }

    #[tokio::test]
    async fn model_refusal_and_reservation_error_never_send_prompt() {
        for (scenario, expected) in [
            ("missing-model", TurnError::ModelUnavailable),
            ("refused-selection", TurnError::Wire(WireError::RemoteError)),
            ("wrong-selection", TurnError::ModelUnavailable),
            ("success", TurnError::Reservation),
        ] {
            let dir = tempfile::tempdir().unwrap();
            let cancel = CancellationToken::new();
            let reserve = Cell::new(0);
            let run = TextTurn {
                cwd: dir.path(),
                model: "fixture-medium",
                prompt: "fixture input",
                deadline: Duration::from_secs(5),
                cancel: &cancel,
            };
            let result = run
                .run(
                    &mut command(scenario),
                    || {
                        reserve.set(1);
                        Err(TurnError::Reservation)
                    },
                    |_| panic!("no text allowed"),
                )
                .await;
            assert_eq!(reserve.get(), usize::from(scenario == "success"));
            assert_eq!(result, Err(expected));
            assert!(!dir.path().join("prompt-seen").exists());
        }
    }

    #[tokio::test]
    async fn cancellation_and_deadline_reap_the_owned_child() {
        for cancel_after_prompt in [true, false] {
            let dir = tempfile::tempdir().unwrap();
            let cancel = CancellationToken::new();
            let run = TextTurn {
                cwd: dir.path(),
                model: "fixture-medium",
                prompt: "fixture input",
                deadline: Duration::from_secs(if cancel_after_prompt { 5 } else { 2 }),
                cancel: &cancel,
            };
            let result = run
                .run(
                    &mut command("stall"),
                    || Ok(()),
                    |_| {
                        if cancel_after_prompt {
                            cancel.cancel();
                        }
                        Ok(())
                    },
                )
                .await;
            assert_eq!(
                result,
                Err(if cancel_after_prompt {
                    TurnError::Cancelled
                } else {
                    TurnError::Deadline
                })
            );
            let pid = std::fs::read_to_string(dir.path().join("prompt-seen"))
                .unwrap()
                .parse::<i32>()
                .unwrap();
            // No signal is sent; check existence after run has reaped the child.
            assert_eq!(unsafe { libc::kill(pid, 0) }, -1);
            assert_eq!(
                std::io::Error::last_os_error().raw_os_error(),
                Some(libc::ESRCH)
            );
        }
    }
}
