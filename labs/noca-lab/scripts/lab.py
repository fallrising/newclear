"""Prepare pinned NOCA and exercise its real Lite CLI against a synthetic service."""

from __future__ import annotations

import argparse
import ast
from datetime import datetime, timedelta, timezone
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import ipaddress
import json
import os
from pathlib import Path
import shutil
import sqlite3
import ssl
import subprocess
import sys
import tempfile
import threading

ROOT = Path(__file__).resolve().parents[1]
LOCK = json.loads((ROOT / "upstream.lock.json").read_text())
SOURCE = Path(os.environ.get("NOCA_UPSTREAM", ROOT / ".cache/upstream")).resolve()


def checked(command, **kwargs):
    return subprocess.run(command, check=True, text=True, **kwargs)


def verify_source(source=SOURCE, require_environment=True):
    revision = checked(["git", "-C", str(source), "rev-parse", "HEAD"], capture_output=True).stdout.strip()
    if revision != LOCK["commit"]:
        raise ValueError("source commit differs from upstream.lock.json")
    for relative, expected in LOCK["files"].items():
        path = source / relative
        if path.is_symlink() or not path.is_file():
            raise ValueError(f"missing or symlinked upstream file: {relative}")
        if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
            raise ValueError(f"upstream source hash mismatch: {relative}")
    package = source / "agent/src/noca_agent"
    actual = {str(p.relative_to(source)) for p in package.rglob("*")
              if p.is_file() and "__pycache__" not in p.parts}
    expected = {p for p in LOCK["files"] if p.startswith("agent/src/noca_agent/")}
    if actual != expected:
        raise ValueError("unexpected upstream runtime package files")
    python = source / "agent/.venv/bin/python"
    if require_environment and not python.is_file():
        raise ValueError("prepared Python environment missing; run make prepare")
    return python


def prepare():
    if not SOURCE.exists():
        SOURCE.mkdir(parents=True)
        checked(["git", "init", "--quiet", str(SOURCE)])
        checked(["git", "-C", str(SOURCE), "remote", "add", "origin", LOCK["repository"]])
        checked(["git", "-C", str(SOURCE), "fetch", "--depth", "1", "origin", LOCK["commit"]])
        checked(["git", "-C", str(SOURCE), "checkout", "--quiet", "--detach", "FETCH_HEAD"])
    # Check source before executing its build backend or using its dependency lock.
    verify_source(require_environment=False)
    version = checked(["uv", "--version"], capture_output=True).stdout.split()[1]
    if version != LOCK["uv"]:
        raise ValueError(f"use uv {LOCK['uv']} for the documented preparation")
    checked(["uv", "sync", "--locked", "--no-dev", "--project", str(SOURCE / "agent")])
    verify_source()
    print(json.dumps({"status": "prepared", "upstream_commit": LOCK["commit"]}))


def source_regressions():
    """Negative integrity cases use a private copy; never mutate prepared source."""
    git_dir = checked(["git", "-C", str(SOURCE), "rev-parse", "--absolute-git-dir"],
                      capture_output=True).stdout.strip()
    with tempfile.TemporaryDirectory(prefix="noca-integrity-") as temporary:
        copy = Path(temporary)
        # A read-only ref to the real Git object database permits the same commit check.
        (copy / ".git").write_text(f"gitdir: {git_dir}\n")
        for relative in LOCK["files"]:
            target = copy / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(SOURCE / relative, target)
        verify_source(copy, require_environment=False)
        candidate = copy / "agent/src/noca_agent/lite.py"
        original = candidate.read_bytes()
        candidate.write_bytes(original + b"\n# synthetic pollution\n")
        try:
            verify_source(copy, require_environment=False)
        except ValueError as error:
            assert "hash mismatch" in str(error)
        else:
            raise AssertionError("modified upstream source accepted")
        candidate.write_bytes(original)
        extra = copy / "agent/src/noca_agent/synthetic_extra.py"
        extra.write_text("raise RuntimeError('must never execute')\n")
        try:
            verify_source(copy, require_environment=False)
        except ValueError as error:
            assert "unexpected upstream" in str(error)
        else:
            raise AssertionError("unexpected upstream source accepted")
    assert not copy.exists()
    return {"modified_pinned_file": "rejected", "unexpected_runtime_file": "rejected",
            "cli_processes_started": 0, "private_copy_cleaned": True}


def private_env(home):
    # Keep managed proxy/CA behavior; never pass provider keys or real HOME/config.
    names = {"PATH", "SYSTEMROOT", "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "NO_PROXY",
             "http_proxy", "https_proxy", "all_proxy", "no_proxy", "SSL_CERT_FILE", "SSL_CERT_DIR"}
    env = {key: value for key, value in os.environ.items() if key in names}
    env.update(HOME=str(home), XDG_CONFIG_HOME=str(home / "config"),
               XDG_CACHE_HOME=str(home / "cache"), XDG_DATA_HOME=str(home / "data"),
               PYTHONDONTWRITEBYTECODE="1")
    return env


def certificates(root):
    from cryptography import x509
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import rsa
    from cryptography.x509.oid import NameOID

    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "synthetic-loopback")])
    now = datetime.now(timezone.utc)
    cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name)
            .public_key(key.public_key()).serial_number(x509.random_serial_number())
            .not_valid_before(now - timedelta(minutes=1)).not_valid_after(now + timedelta(hours=1))
            .add_extension(x509.BasicConstraints(ca=True, path_length=0), critical=True)
            .add_extension(x509.SubjectAlternativeName([x509.IPAddress(ipaddress.ip_address("127.0.0.1"))]), critical=False)
            .sign(key, hashes.SHA256()))
    cert_path, key_path = root / "ca.pem", root / "key.pem"
    cert_path.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    key_path.write_bytes(key.private_bytes(serialization.Encoding.PEM,
                                         serialization.PrivateFormat.PKCS8,
                                         serialization.NoEncryption()))
    key_path.chmod(0o600)
    return cert_path, key_path


def experiment():
    python = verify_source()
    cases = []
    commands = 0
    requests = []
    synthetic_token = "synthetic-service-token"
    response_marker = "synthetic-response-only-marker"

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_args):
            pass

        def reply(self):
            size = int(self.headers.get("Content-Length", "0"))
            body = json.loads(self.rfile.read(size)) if size else None
            requests.append({"path": self.path, "body": body,
                             "authenticated": self.headers.get("Authorization") == "Bearer " + synthetic_token})
            status = 200 if requests[-1]["authenticated"] else 401
            if self.path == "/status" and status == 200:
                status = 422
            payload = json.dumps({"synthetic": True, "marker": response_marker,
                                  "ok": status == 200}).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(payload)))
            self.send_header("Set-Cookie", "synthetic-cookie=not-for-return")
            self.end_headers()
            self.wfile.write(payload)

        do_GET = reply
        do_POST = reply

    with tempfile.TemporaryDirectory(prefix="noca-lite-") as temporary:
        root = Path(temporary)
        home = root / "home"
        home.mkdir(mode=0o700)
        state = root / "state"
        cert, key = certificates(root)
        server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.load_cert_chain(cert, key)
        server.socket = context.wrap_socket(server.socket, server_side=True)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        url = f"https://127.0.0.1:{server.server_port}"

        def configuration(name, trust=True):
            config = root / name
            content = (f"[services]\nterminal_use_url = {json.dumps(url)}\n"
                       f"auth_token = {json.dumps(synthetic_token)}\n")
            if trust:
                content += f"ca_file = {json.dumps(str(cert))}\n"
            config.write_text(content)
            config.chmod(0o600)
            return config

        config = configuration("agent.toml")
        untrusted = configuration("untrusted.toml", trust=False)

        def cli(*arguments, code=0, error=None, config_path=config):
            nonlocal commands
            commands += 1
            result = subprocess.run(
                [str(python), "-I", str(ROOT / "scripts/cli_bootstrap.py"), str(SOURCE),
                 "--config", str(config_path), "--state-dir", str(state), *arguments],
                text=True, capture_output=True, timeout=20, cwd=home, env=private_env(home))
            if result.returncode != code:
                raise AssertionError(f"{arguments[0]} expected exit {code}, got {result.returncode}: {result.stderr[-600:]}")
            output = json.loads(result.stdout)
            if error and output.get("error", {}).get("code") != error:
                raise AssertionError(f"{arguments[0]} did not return expected {error}")
            if not error and not output["ok"]:
                raise AssertionError(f"{arguments[0]} returned unexpected failure")
            return output.get("data") if not error else output["error"]

        def request(path="/health", method="GET", **kwargs):
            return cli("lite-request", "--service", "terminal", "--method", method,
                       "--path", path, **kwargs)

        def passed(name, **details):
            cases.append({"name": name, "status": "passed", **details})

        try:
            catalog = cli("lite-tools")
            assert catalog["version"] == 2 and any(x["name"] == "terminal.health" for x in catalog["tools"])
            assert not state.exists() and not requests
            passed("static-catalog-without-model-or-network", routes=len(catalog["tools"]))

            request(code=2, error="session_not_found")
            assert not requests and not state.exists()
            passed("request-before-session-rejected", exit_code=2)

            assert cli("lite-start", "--session-id", "first")["status"] == "running"
            cli("lite-start", "--session-id", "second", code=2, error="session_running")
            cli("lite-start", "--session-id", "first", code=2, error="session_exists")
            replaced = cli("lite-start", "--session-id", "second", "--force")
            assert replaced["replaced_session"]["status"] == "interrupted"
            assert cli("lite-status", "--session-id", "first")["replaced_by"] == "second"
            passed("cross-process-session-conflict-and-force")

            success = request()
            assert success["status_code"] == 200 and success["body"]["synthetic"]
            assert requests[-1]["authenticated"]
            assert "set-cookie" not in success["headers"]
            passed("authenticated-verified-tls-roundtrip", http_status=200)
            passed("set-cookie-excluded-from-cli-headers")

            count = len(requests)
            request("/not-advertised", code=2, error="unknown_route")
            request("/status?not=path", code=2, error="invalid_path")
            request("/operation/../status", code=2, error="invalid_path")
            assert len(requests) == count
            assert cli("lite-status")["request_count"] == 1
            passed("invalid-route-and-path-rejected-before-network", rejected_cases=3)

            body = {"path": "synthetic.txt", "auth_token": "synthetic-body-secret"}
            posted = cli("lite-request", "--service", "terminal", "--method", "POST",
                         "--path", "/file/read", "--json", json.dumps(body),
                         "--param", "auth_token=synthetic-query-secret")
            assert posted["status_code"] == 200 and requests[-1]["body"] == body
            with sqlite3.connect(state / "lite.sqlite3") as database:
                logged_body, logged_params = database.execute(
                    "SELECT body, params FROM requests WHERE seq=2").fetchone()
                assert json.loads(logged_body)["auth_token"] == "[redacted]"
                assert "synthetic-query-secret" not in logged_params
                assert json.loads(logged_params)[0]["auth_token"] == "[redacted]"
                assert response_marker not in "\n".join(database.iterdump())
            passed("sqlite-request-audit-and-named-field-redaction", response_bodies_persisted=False)

            rejected = request("/status")
            assert rejected["status_code"] == 422 and not rejected["body"]["ok"]
            status = cli("lite-status")
            assert status["request_count"] == 3 and status["error_count"] == 1
            passed("http-error-is-data-not-cli-failure", http_status=422, exit_code=0)

            count = len(requests)
            request(config_path=untrusted, code=5, error="service_transport_error")
            assert len(requests) == count
            status = cli("lite-status")
            assert status["request_count"] == 4 and status["error_count"] == 2
            assert status["requests"][-1]["error"] == "service_transport_error"
            passed("untrusted-tls-refused-and-logged", exit_code=5)

            finished = cli("lite-terminate", "--status", "succeeded")
            assert finished["status"] == "succeeded" and finished["error_count"] == 2
            request(code=2, error="no_running_session")
            cli("lite-terminate", code=2, error="no_running_session")
            assert cli("lite-status", "--session-id", "second")["status"] == "succeeded"
            assert len(requests) == count
            passed("terminated-session-persists-and-refuses-more-requests")
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=5)
            assert not thread.is_alive()
    assert not root.exists()
    passed("private-state-certificates-and-server-cleaned")
    return {"status": "passed", "upstream_commit": LOCK["commit"],
            "python": ".".join(map(str, sys.version_info[:3])),
            "boundary": {"program": "genuine noca_agent Lite CLI subprocesses",
                         "controller": "synthetic loopback HTTPS; never executes commands",
                         "network_guard": "Python socket audit hook; not OS isolation",
                         "model_calls": 0, "desktop_actions": 0, "codex_harness": "not executed"},
            "cli_commands": commands, "https_requests": len(requests), "cases": cases}


def main():
    if ".".join(map(str, sys.version_info[:2])) != LOCK["python"]:
        raise SystemExit(f"use Python {LOCK['python']} for this pinned experiment")
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=("prepare", "check", "run"))
    parser.add_argument("--prepared", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args()
    if args.command == "prepare":
        prepare()
        return
    python = verify_source()
    for script in (ROOT / "scripts").glob("*.py"):
        ast.parse(script.read_text(), filename=script.name)
    if not args.prepared:
        # Run the driver with locked upstream dependencies, never system packages.
        checked([str(python), "-I", str(Path(__file__).resolve()), args.command, "--prepared"])
        return
    report = experiment()
    if args.command == "check":
        report["source_integrity_regressions"] = source_regressions()
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
