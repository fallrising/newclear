#!/usr/bin/env python3
"""Real Pi/gateway, fake ACP by default. --live-launcher explicitly opts in."""
import argparse
import http.client
import json
import os
from pathlib import Path
import shlex
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    for name in ("gateway", "node", "pi", "live-launcher"):
        ap.add_argument(f"--{name}", type=lambda value: Path(value).resolve())
    ap.add_argument("--fake-scenario", choices=("success", "truncated", "cancelled"))
    args = ap.parse_args()
    if args.live_launcher and args.fake_scenario:
        ap.error("--fake-scenario requires the synthetic launcher")
    if not (args.gateway and args.node and args.pi):
        ap.error("--gateway, --node and --pi are required")
    live = args.live_launcher is not None
    truncated = args.fake_scenario == "truncated"
    model = "gemini-4-neon-medium" if live else "fixture-medium"
    text = "Reply with exactly: NEON_OK" if live else "fixture input"
    expected = "NEON_OK" if live else "fixture OK"
    target = f"agy-acp/{model}"
    fixture = Path(__file__).resolve().parents[1] / "tests/fixtures/agy_acp_text.py"
    with tempfile.TemporaryDirectory(prefix="agy-acp-pi-") as tmp:
        root = Path(tmp)
        store = root / "gateway"
        store.mkdir()
        agent = root / "agent"
        agent.mkdir()
        launcher = args.live_launcher
        if not live:
            launcher = root / "fixture-launcher"
            scenario = {"truncated": "gateway-truncated", "cancelled": "gateway-stall"}.get(args.fake_scenario, "gateway")
            launcher.write_text(f"#!/bin/sh\n[ \"$1\" = acp ] || exit 1\nexec {shlex.quote(sys.executable)} -I {shlex.quote(str(fixture))} {scenario}\n")
            launcher.chmod(0o700)
        with socket.socket() as listener:
            listener.bind(("127.0.0.1", 0))
            port = listener.getsockname()[1]
        base = f"http://127.0.0.1:{port}"
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        env = {"HOME": tmp, "PI_CODING_AGENT_DIR": str(agent), "PI_OFFLINE": "1"}
        with subprocess.Popen([str(args.gateway), "serve", "--host", "127.0.0.1", "--port", str(port), "--data-dir", str(store), "--agy-acp-launcher", str(launcher)], env=env, cwd=tmp, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) as gateway:
            try:
                def request(path, payload=None, headers=None):
                    data = None if payload is None else json.dumps(payload).encode()
                    req = urllib.request.Request(base + path, data, {"Content-Type": "application/json", **(headers or {})})
                    with opener.open(req, timeout=3) as response:
                        return json.load(response)

                for _ in range(60):
                    try:
                        request("/health")
                        break
                    except OSError:
                        if gateway.poll() is not None:
                            raise RuntimeError("gateway exited before health") from None
                        time.sleep(0.1)
                else:
                    raise RuntimeError("gateway health timeout")
                admin = {"x-admin-token": (store / "admin-token").read_text().strip()}
                key = request("/admin/api/keys", {"name": "pi-smoke"}, admin)["secret"]
                for extra in (
                    {"stream": False},
                    {"stream": True, "tools": [{"type": "function"}]},
                    {"stream": True, "messages": [{"role": "user", "content": [{"type": "image_url", "image_url": {"url": "data:image/png;base64,QQ=="}}]}]},
                ):
                    try:
                        request("/v1/chat/completions", {"model": target, "messages": [{"role": "user", "content": "refuse before dispatch"}], **extra}, {"Authorization": f"Bearer {key}"})
                    except urllib.error.HTTPError as err:
                        assert err.code == 400
                    else:
                        raise AssertionError("unsupported gateway request accepted")
                assert request("/admin/api/usage", headers=admin)["data"] == []
                if args.fake_scenario == "cancelled":
                    # A real loopback client disconnects only after seeing upstream text.
                    client = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
                    payload = {"model": target, "stream": True, "messages": [{"role": "system", "content": "Fixture system."}, {"role": "user", "content": text}]}
                    try:
                        client.request("POST", "/v1/chat/completions", json.dumps(payload), {"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
                        with client.getresponse() as response:
                            assert response.status == 200
                            line = response.readline()
                            assert line.startswith(b"data: ")
                            delta = json.loads(line[6:])["choices"][0]["delta"]
                            assert delta.get("content") == "fixture "
                    finally:
                        client.close()
                    deadline = time.monotonic() + 6
                    while time.monotonic() < deadline:
                        rows = request("/admin/api/usage", headers=admin)["data"]
                        if rows and rows[0]["finalized_at"]:
                            break
                        time.sleep(0.05)
                    else:
                        raise AssertionError("disconnect did not settle")
                    assert len(rows) == 1
                    row = rows[0]
                    assert row["outcome"] == "cancelled" and row["error"] == "stream_cancelled"
                    assert row["public_model"] == target and row["upstream_model"] == model
                    assert row["usage_source"] == "agy_acp_v1" and row["status"] is None
                    assert all(row[k] is None for k in ("prompt_tokens", "completion_tokens", "estimated_cost_usd"))
                    print(json.dumps({"mode": "fake-cancelled", "selected_target": True, "outcome": "cancelled", "first_delta_observed": True, "gateway_attempt_count": 1, "finalized": True}))
                    return
                (agent / "models.json").write_text(json.dumps({"providers": {"acp-gateway": {"baseUrl": base + "/v1", "api": "openai-completions", "apiKey": "$PI_ACP_KEY", "models": [{"id": target, "input": ["text"], "maxTokens": 128, "compat": {"supportsFinishReason": True, "maxTokensField": "max_tokens"}}]}}}))
                (agent / "settings.json").write_text(json.dumps({"retry": {"enabled": False, "provider": {"maxRetries": 0, "timeoutMs": 40000}}}))
                run = subprocess.run([str(args.node), str(args.pi), "--no-tools", "--mode", "json", "--offline", "--no-session", "--no-extensions", "--no-mcp", "--no-skills", "--no-context-files", "--no-prompt-templates", "--no-themes", "--provider", "acp-gateway", "--model", target, "--thinking", "off", "--system-prompt", "Reply only with the requested text." if live else "Fixture system.", text], cwd=tmp, env={**env, "PI_ACP_KEY": key}, stdin=subprocess.DEVNULL, capture_output=True, timeout=45)
                events = [json.loads(line) for line in run.stdout.splitlines()]
                replies = [e["message"] for e in events if e.get("type") == "message_end" and e.get("message", {}).get("role") == "assistant"]
                rows = request("/admin/api/usage", headers=admin)["data"]
                assert len(replies) == len(rows) == 1, (run.returncode, len(replies), len(rows))
                row = rows[0]
                actual = "".join(c.get("text", "") for c in replies[0]["content"] if c.get("type") == "text")
                result = {"mode": "live" if live else ("fake-truncated" if truncated else "fake"), "model": row["upstream_model"], "outcome": row["outcome"], "selected_target": row["public_model"] == target and row["upstream_model"] == model and bool(row["connection_id"]), "terminal": replies[0]["stopReason"], "exact_text": actual.strip() == expected, "finalized": bool(row["finalized_at"]), "usage_source": row["usage_source"], "unknown_tokens_and_cost": all(row[k] is None for k in ("prompt_tokens", "completion_tokens", "estimated_cost_usd")), "no_upstream_http_status": row["status"] is None, "gateway_attempt_count": len(rows)}
                print(json.dumps(result))
                assert run.returncode == 0
                if truncated:
                    # Verify output actually reached Pi before failing, rather than
                    # accepting an unrelated admission or child launch failure.
                    chunks = [ev.get("assistantMessageEvent", {}).get("delta", "") for ev in events if ev.get("type") == "message_update"]
                    assert "".join(chunks) == expected
                    assert result["terminal"] == "error" and result["outcome"] == "failed"
                else:
                    assert result["exact_text"] and result["terminal"] == "stop" and result["outcome"] == "succeeded"
                assert all(result[k] for k in ("selected_target", "finalized", "unknown_tokens_and_cost", "no_upstream_http_status"))
                assert result["usage_source"] == "agy_acp_v1"
            finally:
                if gateway.poll() is None:
                    gateway.terminate()
                    try:
                        gateway.wait(4)
                    except subprocess.TimeoutExpired:
                        gateway.kill()
                        gateway.wait(4)


if __name__ == "__main__":
    main()
