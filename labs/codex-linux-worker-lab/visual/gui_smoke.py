"""Drive real Xvfb GUI through the fixture MCP; no host display."""
import base64
import os
from pathlib import Path
import sys
import tempfile
import time

from mcp_client import Client


def main():
    with tempfile.TemporaryDirectory(prefix="gui-client-") as temp:
        env = {"PATH": os.environ["PATH"], "HOME": temp, "LANG": "C.UTF-8"}
        with Client([sys.executable, str(Path(__file__).with_name("gui_mcp.py"))], temp, env) as client:
            tools = client.initialize()
            assert set(tools) == {"screenshot", "click", "type_text", "fixture_status"}
            assert "Waiting" in str(client.call("fixture_status", {}))
            denied = client.request("tools/call", {"name": "click", "arguments": {"x": -1, "y": 0}})
            assert denied["isError"]
            client.call("click", {"x": 100, "y": 58})
            client.call("type_text", {"text": "LAB_GUI_OK"})
            client.call("click", {"x": 100, "y": 110})
            for _ in range(20):
                if "LAB_GUI_OK" in str(client.call("fixture_status", {})):
                    break
                time.sleep(0.1)
            else:
                raise RuntimeError("GUI form was not submitted")
            image = client.call("screenshot", {})["content"][0]
            assert image["mimeType"] == "image/png"
            assert base64.b64decode(image["data"]).startswith(b"\x89PNG\r\n\x1a\n")
    print("PASS: real fixture MCP over stdio, Xvfb mouse/keyboard, denied coordinate, marker, PNG")


if __name__ == "__main__":
    main()
