"""Closed stdio fixture: no host credentials or network calls."""

import json
import os
from pathlib import Path
import sys
import time


scenario = sys.argv[1]
session = "fixture-session"


def receive(method, identifier):
    frame = json.loads(sys.stdin.readline())
    assert (frame["jsonrpc"], frame["method"], frame["id"]) == ("2.0", method, identifier)
    return frame["params"]


def send(**fields):
    print(json.dumps({"jsonrpc": "2.0", **fields}), flush=True)


init = receive("initialize", 1)
assert init == {"protocolVersion": 1, "clientCapabilities": {}}
send(id=1, result={"protocolVersion": 1})
new = receive("session/new", 2)
assert new == {"cwd": os.getcwd(), "mcpServers": []}
models = [{"modelId": "fixture-high"}]
if scenario != "missing-model":
    models.append({"modelId": "fixture-medium"})
send(id=2, result={"sessionId": session, "models": {"currentModelId": "fixture-high", "availableModels": models}})
if scenario == "missing-model":
    assert not sys.stdin.readline()
    sys.exit(0)
assert receive("session/set_model", 3) == {"sessionId": session, "modelId": "fixture-medium"}
if scenario == "refused-selection":
    send(id=3, error={"code": -32603, "message": "synthetic selection refusal"})
    assert not sys.stdin.readline()
    sys.exit(0)
send(id=3, result={"modelId": "fixture-high"} if scenario == "wrong-selection" else {})
line = sys.stdin.readline()
if not line:
    sys.exit(0)
frame = json.loads(line)
Path("prompt-seen").write_text(str(os.getpid()), encoding="ascii")
assert scenario != "wrong-selection"
expected = "fixture input"
if scenario.startswith("gateway"):
    expected = frame["params"]["prompt"][0]["text"]
    assert expected.startswith("System instruction:\nFixture system.")
    assert expected.endswith("\n\nfixture input")
assert frame == {"jsonrpc": "2.0", "method": "session/prompt", "id": 4, "params": {"sessionId": session, "prompt": [{"type": "text", "text": expected}]}}
for text in ["fixture ", "OK"]:
    send(method="session/update", params={"sessionId": session, "update": {"sessionUpdate": "agent_message_chunk", "content": {"type": "text", "text": text}}})
if scenario in ("stall", "gateway-stall"):
    time.sleep(60)
elif scenario != "gateway-truncated":
    send(id=4, result={"stopReason": "end_turn"})
    assert not sys.stdin.readline()
