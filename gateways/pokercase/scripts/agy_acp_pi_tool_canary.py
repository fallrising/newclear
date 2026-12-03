#!/usr/bin/env python3
"""Offline client contract canary, not a thinrouter adapter or ACP conformance test."""
import argparse
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import os
from pathlib import Path
import secrets
import subprocess
import sys
import tempfile
import threading

MODEL = "agy-acp/fixture-medium"
CALL_ID = "fixture-read-call"
PROMPT = "Read fixture.txt using the read tool exactly once."
ARGS = {"path": "fixture.txt"}
FINAL = "fixture read verified"


def fake_agent():
    # Minimal fake of a blocked original prompt; the callback pipe is not ACP.
    prompt = json.loads(sys.stdin.readline())
    assert prompt == {"id": 1, "method": "session/prompt", "params": {"prompt": PROMPT}}
    print(json.dumps({"pending": CALL_ID}), flush=True)
    callback = json.loads(sys.stdin.readline())
    assert callback == {"id": CALL_ID, "result": os.environ["FIXTURE_VALUE"]}
    print(json.dumps({"id": 1, "result": {"stopReason": "end_turn", "text": FINAL}}), flush=True)


def run_canary(node, pi):
    key, value = secrets.token_hex(16), "FIXTURE_" + secrets.token_hex(12)
    transcript = []
    errors = []
    with tempfile.TemporaryDirectory(prefix="agy-pi-tool-canary-") as tmp:
        root = Path(tmp)
        profile = root / "profile"
        profile.mkdir()
        work = root / "workspace"
        work.mkdir()
        (work / "fixture.txt").write_text(value + "\n", encoding="utf-8")
        env = {"HOME": tmp, "PI_CODING_AGENT_DIR": str(profile), "TERM": "dumb", "PATH": str(node.parent), "FIXTURE_KEY": key}
        with subprocess.Popen([sys.executable, "-I", __file__, "--fake"], env={**env, "FIXTURE_VALUE": value}, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) as child:
            def send(frame):
                child.stdin.write(json.dumps(frame) + "\n")
                child.stdin.flush()

            class Handler(BaseHTTPRequestHandler):
                def log_message(self, *_):
                    pass

                def do_POST(self):
                    try:
                        if self.headers.get("Authorization") != f"Bearer {key}":
                            self.send_error(401)
                            return
                        req = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                        if req.get("model") != MODEL:
                            self.send_error(400)
                            return
                        assert self.path == "/v1/chat/completions" and req["stream"] is True
                        assert [tool["function"]["name"] for tool in req["tools"]] == ["read"]
                        messages = req["messages"]
                        if not transcript:
                            assert messages[-1] == {"role": "user", "content": PROMPT} or messages[-1] == {"role": "user", "content": [{"type": "text", "text": PROMPT}]}
                            send({"id": 1, "method": "session/prompt", "params": {"prompt": PROMPT}})
                            assert json.loads(child.stdout.readline()) == {"pending": CALL_ID}
                            stop = "tool_calls"
                            delta = {"role": "assistant", "tool_calls": [{"index": 0, "id": CALL_ID, "type": "function", "function": {"name": "read", "arguments": json.dumps(ARGS)}}]}
                        elif len(transcript) == 1:
                            assert messages[:-2] == transcript[0]
                            assistant, result = messages[-2:]
                            assert assistant["role"] == "assistant"
                            [call] = assistant["tool_calls"]
                            assert call["id"] == CALL_ID and call["type"] == "function" and call["function"]["name"] == "read"
                            assert json.loads(call["function"]["arguments"]) == ARGS
                            assert result["role"] == "tool" and result["tool_call_id"] == CALL_ID
                            text = result["content"]
                            if isinstance(text, list):
                                text = "".join(block["text"] for block in text if block["type"] == "text")
                            assert text.strip() == value
                            send({"id": CALL_ID, "result": text.strip()})
                            assert json.loads(child.stdout.readline()) == {"id": 1, "result": {"stopReason": "end_turn", "text": FINAL}}
                            stop, delta = "stop", {"role": "assistant", "content": FINAL}
                        else:
                            raise AssertionError("unexpected extra request")
                        transcript.append(messages)
                        def event(body, finish):
                            return "data: " + json.dumps({"id": "fixture", "object": "chat.completion.chunk", "created": 0, "model": MODEL, "choices": [{"index": 0, "delta": body, "finish_reason": finish}]}) + "\n\n"
                        body = (event(delta, None) + event({}, stop) + "data: [DONE]\n\n").encode()
                        self.send_response(200)
                        self.send_header("Content-Type", "text/event-stream")
                        self.send_header("Content-Length", str(len(body)))
                        self.end_headers()
                        self.wfile.write(body)
                    except (AssertionError, KeyError, ValueError, OSError) as exc:
                        errors.append(type(exc).__name__)
                        self.send_error(500, "client contract mismatch")

            with HTTPServer(("127.0.0.1", 0), Handler) as server:
                base = f"http://127.0.0.1:{server.server_port}/v1"
                (profile / "models.json").write_text(json.dumps({"providers": {"fixture-gateway": {"baseUrl": base, "api": "openai-completions", "apiKey": "$FIXTURE_KEY", "models": [{"id": MODEL, "input": ["text"], "maxTokens": 128, "compat": {"supportsFinishReason": True, "maxTokensField": "max_tokens"}}]}}}))
                (profile / "settings.json").write_text(json.dumps({"retry": {"enabled": False, "provider": {"maxRetries": 0, "timeoutMs": 10000}}}))
                thread = threading.Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    result = subprocess.run([str(node), str(pi), "--tools", "read", "--mode", "json", "--offline", "--no-session", "--no-extensions", "--no-mcp", "--no-skills", "--no-context-files", "--no-prompt-templates", "--no-themes", "--provider", "fixture-gateway", "--model", MODEL, "--thinking", "off", "--system-prompt", "Fixture system.", PROMPT], cwd=work, env=env, stdin=subprocess.DEVNULL, capture_output=True, timeout=20)
                    assert child.wait(timeout=3) == 0
                finally:
                    if child.poll() is None:
                        child.kill()
                    server.shutdown()
                    thread.join(3)
            events = [json.loads(line) for line in result.stdout.splitlines()]
            assert result.returncode == 0 and not errors and len(transcript) == 2, (result.returncode, errors, len(transcript))
            for kind in ("tool_execution_start", "tool_execution_end"):
                [event] = [entry for entry in events if entry.get("type") == kind]
                assert event["toolCallId"] == CALL_ID and event["toolName"] == "read"
            replies = [e["message"] for e in events if e.get("type") == "message_end" and e["message"].get("role") == "assistant"]
            assert [m["stopReason"] for m in replies] == ["toolUse", "stop"]
            assert "".join(c.get("text", "") for c in replies[-1]["content"]) == FINAL
            print(json.dumps({"mode": "real-pi-fake-bridge", "http_requests": 2, "fake_prompts": 1, "pi_reads": 1, "matched_result": True, "terminal": "stop"}))


if __name__ == "__main__":
    if sys.argv[1:] == ["--fake"]:
        fake_agent()
    else:
        parser = argparse.ArgumentParser(description=__doc__)
        parser.add_argument("--node", required=True, type=Path)
        parser.add_argument("--pi", required=True, type=Path)
        args = parser.parse_args()
        run_canary(args.node.resolve(), args.pi.resolve())
