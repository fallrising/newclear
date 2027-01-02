"""Drive the real pinned Playwright MCP against a loopback-only fixture."""
import http.server
import os
from pathlib import Path
import shutil
import tempfile
import threading

from mcp_client import Client

PAGE = b"""<!doctype html><html><head><title>Worker browser fixture</title></head>
<body><h1>Browser worker</h1><button id="submit" onclick="document.getElementById('status').textContent='LAB_BROWSER_OK'">Run fixture</button><p id="status">Waiting</p></body></html>"""


class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200 if self.path == "/" else 404)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.end_headers()
        if self.path == "/":
            self.wfile.write(PAGE)

    def log_message(self, *args):
        pass


def main():
    if os.geteuid() == 0:
        raise RuntimeError("Run the lab as a dedicated non-root user")
    executable = Path(__file__).resolve().parents[1] / "node_modules/.bin/playwright-mcp"
    if not executable.is_file():
        raise RuntimeError("Run npm ci --ignore-scripts first")
    chrome = os.environ.get("LAB_CHROME") or shutil.which("google-chrome") or shutil.which("chromium")
    if not chrome:
        raise RuntimeError("Set LAB_CHROME to a working Chromium executable")
    with tempfile.TemporaryDirectory(prefix="browser-lab-") as temp, \
            http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        origin = "http://127.0.0.1:" + str(server.server_port)
        # Fresh HOME and memory profile; no account credentials or external page.
        env = {"PATH": os.environ["PATH"], "HOME": temp, "LANG": "C.UTF-8"}
        command = [str(executable), "--headless", "--isolated", "--executable-path", chrome,
                   "--allowed-origins", origin, "--output-dir", temp]
        try:
            with Client(command, temp, env) as client:
                tools = client.initialize()
                client.call("browser_navigate", {"url": origin + "/"})
                before = client.call("browser_snapshot", {})
                assert "Waiting" in str(before) and "LAB_BROWSER_OK" not in str(before)
                assert "target" in tools["browser_click"]["properties"]
                client.call("browser_click", {"target": "#submit", "element": "Run fixture"})
                after = client.call("browser_snapshot", {})
                assert "LAB_BROWSER_OK" in str(after)
                shot = {"filename": "fixture.png", "type": "png"}
                if "scale" in tools["browser_take_screenshot"]["properties"]:
                    shot["scale"] = "css"
                client.call("browser_take_screenshot", shot)
                assert (Path(temp) / "fixture.png").read_bytes().startswith(b"\x89PNG\r\n\x1a\n")
                client.call("browser_close", {})
        finally:
            server.shutdown()
            thread.join(timeout=5)
    print("PASS: real Playwright MCP navigation, click, snapshot and PNG; synthetic loopback page")


if __name__ == "__main__":
    main()
