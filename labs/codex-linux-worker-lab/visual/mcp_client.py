"""Bounded stdio MCP client for the synthetic lab only."""
import json
import os
import signal
import time
import queue
import subprocess
import threading


class Client:
    def __init__(self, command, cwd, env):
        self.process = subprocess.Popen(command, cwd=cwd, env=env, text=True,
                                        stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                        stderr=subprocess.DEVNULL, start_new_session=True)
        self.messages = queue.Queue()
        self.counter = 0
        self.reader = threading.Thread(target=self._read, daemon=True)
        self.reader.start()

    def _read(self):
        for line in self.process.stdout:
            self.messages.put(line)
        self.messages.put(None)

    def send(self, message):
        self.process.stdin.write(json.dumps({"jsonrpc": "2.0", **message}) + "\n")
        self.process.stdin.flush()

    def request(self, method, params):
        self.counter += 1
        self.send({"id": self.counter, "method": method, "params": params})
        # Only our own synthetic server/client; no reverse requests.
        deadline = time.monotonic() + 30
        for _ in range(100):
            line = self.messages.get(timeout=max(0, deadline - time.monotonic()))
            if line is None:
                raise RuntimeError("MCP server stopped")
            message = json.loads(line)
            if message.get("id") == self.counter:
                if "error" in message:
                    raise RuntimeError("MCP request rejected: " + method)
                return message["result"]
        raise RuntimeError("MCP response not found")

    def initialize(self):
        self.request("initialize", {"protocolVersion": "2024-11-05",
                                    "capabilities": {},
                                    "clientInfo": {"name": "visual-lab", "version": "1"}})
        self.send({"method": "notifications/initialized"})
        return {tool["name"]: tool["inputSchema"] for tool in
                self.request("tools/list", {})["tools"]}

    def call(self, name, arguments):
        result = self.request("tools/call", {"name": name, "arguments": arguments})
        if result.get("isError"):
            raise RuntimeError("MCP tool failed: " + name)
        return result

    def close(self):
        self.process.stdin.close()
        try:
            self.process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            os.killpg(self.process.pid, signal.SIGTERM)
            try:
                self.process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                os.killpg(self.process.pid, signal.SIGKILL)
                self.process.wait()
        self.process.stdout.close()

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.close()
