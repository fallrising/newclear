"""Fixture-only stdio MCP: isolated Xvfb, mouse, keyboard and screenshot."""
import base64
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time

WIDTH, HEIGHT = 1024, 768
TOOLS = [
    {"name": "screenshot", "description": "Capture the owned virtual display", "inputSchema": {"type": "object", "properties": {}, "additionalProperties": False}},
    {"name": "click", "description": "Click coordinates in the owned virtual display", "inputSchema": {"type": "object", "properties": {"x": {"type": "integer", "minimum": 0, "maximum": WIDTH - 1}, "y": {"type": "integer", "minimum": 0, "maximum": HEIGHT - 1}}, "required": ["x", "y"], "additionalProperties": False}},
    {"name": "type_text", "description": "Type short printable ASCII text", "inputSchema": {"type": "object", "properties": {"text": {"type": "string", "minLength": 1, "maxLength": 64}}, "required": ["text"], "additionalProperties": False}},
    {"name": "fixture_status", "description": "Check whether the synthetic form was submitted", "inputSchema": {"type": "object", "properties": {}, "additionalProperties": False}},
]


def text(value):
    return {"content": [{"type": "text", "text": value}]}


def call(name, args, marker, run=subprocess.run):
    def execute(command, **kwargs):
        return run(command, check=True, timeout=10, **kwargs)
    if name == "click" and set(args) == {"x", "y"}:
        x, y = args["x"], args["y"]
        if type(x) is not int or type(y) is not int or not (0 <= x < WIDTH and 0 <= y < HEIGHT):
            raise ValueError("Invalid coordinates")
        execute(["xdotool", "mousemove", str(x), str(y), "click", "1"])
        return text("clicked")
    if name == "type_text" and set(args) == {"text"}:
        value = args["text"]
        if not isinstance(value, str) or not 1 <= len(value) <= 64 or any(not 32 <= ord(c) <= 126 for c in value):
            raise ValueError("Invalid text")
        execute(["xdotool", "type", "--clearmodifiers", "--", value])
        return text("typed")
    if name == "screenshot" and not args:
        data = execute(["import", "-window", "root", "png:-"], stdout=subprocess.PIPE).stdout
        if not data.startswith(b"\x89PNG\r\n\x1a\n") or len(data) > 4_000_000:
            raise ValueError("Invalid screenshot")
        return {"content": [{"type": "image", "mimeType": "image/png", "data": base64.b64encode(data).decode("ascii")}]}
    if name == "fixture_status" and not args:
        return text("LAB_GUI_OK" if marker.exists() and marker.read_text() == "LAB_GUI_OK" else "Waiting")
    raise ValueError("Unknown tool or arguments")


def serve(marker):
    for line in sys.stdin:
        try:
            message = json.loads(line)
            if not isinstance(message, dict):
                continue
            if "id" not in message:
                continue
            method = message.get("method")
            if method == "initialize":
                result = {"protocolVersion": "2024-11-05", "capabilities": {"tools": {}}, "serverInfo": {"name": "fixture-gui", "version": "1"}}
            elif method == "tools/list":
                result = {"tools": TOOLS}
            elif method == "tools/call":
                params = message.get("params", {})
                try:
                    result = call(params.get("name"), params.get("arguments", {}), marker)
                except (ValueError, TypeError, OSError, subprocess.SubprocessError):
                    result = {**text("Tool rejected or failed"), "isError": True}
            else:
                print(json.dumps({"jsonrpc": "2.0", "id": message["id"], "error": {"code": -32601, "message": "Method not found"}}), flush=True)
                continue
            print(json.dumps({"jsonrpc": "2.0", "id": message["id"], "result": result}), flush=True)
        except (ValueError, TypeError):
            continue


def worker(temp):
    root = Path(temp).resolve()
    authority = Path(os.environ["XAUTHORITY"]).resolve()
    if not authority.is_relative_to(root) or not authority.is_file() or not os.environ.get("DISPLAY", "").startswith(":"):
        raise RuntimeError("Private Xvfb authority required")
    marker = root / "marker.txt"
    fixture = subprocess.Popen([sys.executable, str(Path(__file__).with_name("gui_fixture.py")), str(marker)],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(60):
            result = subprocess.run(["xdotool", "search", "--onlyvisible", "--name", "^Worker GUI fixture$"],
                                    capture_output=True, text=True, timeout=2)
            if (root / "ready").is_file() and result.returncode == 0 and len(result.stdout.splitlines()) == 1:
                break
            time.sleep(0.1)
        else:
            raise RuntimeError("GUI fixture unavailable")
        serve(marker)
    finally:
        fixture.terminate()
        fixture.wait(timeout=5)


def main():
    if os.geteuid() == 0:
        raise RuntimeError("Use a dedicated non-root worker")
    for command in ("xvfb-run", "Xvfb", "xauth", "xdotool", "import"):
        if not shutil.which(command):
            raise RuntimeError("Missing prerequisite: " + command)
    with tempfile.TemporaryDirectory(prefix="gui-lab-") as temp:
        # Never inherit DISPLAY, XAUTHORITY, account credentials or private Home.
        env = {"PATH": os.environ["PATH"], "HOME": temp, "LANG": "C.UTF-8", "TMPDIR": temp}
        return subprocess.run(["xvfb-run", "-a", "-s", "-screen 0 1024x768x24 -nolisten tcp",
                               sys.executable, str(Path(__file__).resolve()), "--private-worker", temp],
                              env=env, check=False).returncode


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--private-worker":
        worker(sys.argv[2])
    elif len(sys.argv) == 1:
        raise SystemExit(main())
    else:
        raise SystemExit("Run gui_mcp.py without arguments")
