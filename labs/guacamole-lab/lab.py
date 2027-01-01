#!/usr/bin/env python3
"""Local, isolated Guacamole lab. Never print subprocess/API bodies or credentials."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import socket
import stat
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request


ROOT = Path(__file__).resolve().parent
PROJECT_RE = re.compile(r"guaclab-[0-9a-f]{12}\Z")
SECRET_RE = re.compile(r"[A-Za-z0-9_-]{40,128}\Z")


class LabError(Exception):
    """An intentionally sanitized, operator-facing failure."""


class APIError(LabError):
    def __init__(self, status):
        self.status = status
        super().__init__(f"Guacamole API failed (HTTP {status}; response withheld)")


class APIUnavailableError(LabError):
    def __init__(self, kind):
        self.kind = kind if kind in {"connection_refused", "timeout", "transport_error", "invalid_json"} else "unclassified"
        super().__init__(f"Local Guacamole API unavailable (kind={self.kind}; response withheld)")


def require(value, message):
    if not value:
        raise LabError(message)


def private_file(path, content):
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as handle:
        handle.write(content)


def private_read(path):
    try:
        fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW)
        with os.fdopen(fd, "r", encoding="utf-8") as handle:
            info = os.fstat(handle.fileno())
            require(stat.S_ISREG(info.st_mode) and info.st_uid == os.getuid()
                    and info.st_mode & 0o077 == 0, "State file must be an owned private regular file")
            return handle.read()
    except OSError:
        raise LabError("Cannot safely read private state") from None


def password_record(password, salt=None):
    """Guacamole JDBC's documented password format; not a new password scheme."""
    salt = secrets.token_bytes(32) if salt is None else salt
    hashed = hashlib.sha256(password.encode("utf-8") + salt.hex().upper().encode("ascii"))
    return hashed.hexdigest(), salt.hex()


def sql_string(value):
    return "'" + value.replace("'", "''") + "'"


def failure_kind(stdout, stderr):
    """Classify bounded captured output; return only a fixed enum, never a fragment."""
    output = "\n".join((part or "")[-32768:] for part in (stdout, stderr)).casefold()
    for kind, markers in (
        ("rate_limit", ("toomanyrequests", "rate limit", "too many requests")),
        ("pull_denied", ("pull access denied", "requested access to the resource is denied")),
        ("manifest_unknown", ("manifest unknown", "no matching manifest")),
        ("unhealthy", ("unhealthy", "didn't pass its healthcheck", "did not pass its healthcheck")),
        ("build_failed", ("failed to solve", "failed to build", "build failed")),
        ("address_in_use", ("address already in use", "port is already allocated")),
        ("network_failure", ("temporary failure resolving", "could not resolve", "network is unreachable")),
        ("container_exited", ("container exited", "container is not running")),
    ):
        if any(marker in output for marker in markers):
            return kind
    return "unclassified"


def service_states(raw):
    """Reduce Compose ps JSON to fixed service names, enums and bounded exit codes."""
    require(len(raw) <= 65536, "Service diagnostic response exceeds its bound")
    try:
        parsed = json.loads(raw)
        rows = parsed if isinstance(parsed, list) else [parsed]
    except ValueError:
        rows = [json.loads(line) for line in raw.splitlines() if line.strip()]
    require(len(rows) <= 32 and all(isinstance(row, dict) for row in rows), "Invalid service diagnostic response")
    allowed_states = {"created", "running", "paused", "restarting", "removing", "exited", "dead"}
    allowed_health = {"healthy", "unhealthy", "starting"}
    result = []
    for service in ("db", "guacd", "web", "fixture"):
        matching = [row for row in rows if row.get("Service") == service]
        row = matching[0] if len(matching) == 1 else {}
        state, health, code = row.get("State"), row.get("Health"), row.get("ExitCode")
        result.append({"service": service, "state": state if isinstance(state, str) and state in allowed_states else "unknown",
                       "health": health if isinstance(health, str) and health in allowed_health else ("none" if health == "" else "unknown"),
                       "exit_code": code if type(code) is int and 0 <= code <= 255 else None})
    return result


def web_log_signals(raw):
    """Return only fixed booleans from a bounded log tail; never return log text."""
    require(len(raw) <= 131072, "Web diagnostic response exceeds its bound")
    text = raw.casefold()
    return {name: any(marker in text for marker in markers) for name, markers in (
        ("tomcat_started", ("server startup in",)),
        ("postgresql_module_loaded", ("postgresql authentication",)),
        ("postgresql_password_rejected", ("password authentication failed",)),
        ("database_connection_failed", ("connection refused", "connection attempt failed", "could not connect to server")),
        ("database_permission_denied", ("permission denied for",)),
        ("missing_object_reported", ("does not exist",)),
        ("authentication_log_present", ("authentication attempt", "authentication failure",)),
        ("required_configuration_missing", ("must be specified", "required environment variable",)),
    )}


class Lab:
    def __init__(self, root=ROOT):
        self.root = Path(root)
        self.state = self.root / ".state"
        self.meta = None
        self.credentials = None
        self.docker_endpoint = None

    def load(self):
        try:
            info = self.state.lstat()
            require(stat.S_ISDIR(info.st_mode) and info.st_uid == os.getuid()
                    and info.st_mode & 0o077 == 0, ".state must be an owned private directory, not a symlink")
            meta = json.loads(private_read(self.state / "state.json"))
            credentials = json.loads(private_read(self.state / "credentials.json"))
            require(set(meta) == {"version", "project", "port", "fixtures", "private_targets"}
                    and meta["version"] == 1 and isinstance(meta["project"], str)
                    and PROJECT_RE.fullmatch(meta["project"])
                    and type(meta["port"]) is int and 1024 <= meta["port"] <= 65535
                    and type(meta["fixtures"]) is bool and type(meta["private_targets"]) is bool,
                    "Invalid state; refusing to choose a Docker project")
            require(set(credentials) == {"db_admin", "db_app", "admin", "viewer", "ssh"}
                    and all(isinstance(v, str) and SECRET_RE.fullmatch(v) for v in credentials.values()),
                    "Invalid credentials; refusing automatic replacement")
            self.meta, self.credentials = meta, credentials
            for filename, expected in self.env_files().items():
                require(private_read(self.state / filename) == expected,
                        "Private environment file differs from state; refusing to continue")
        except (OSError, ValueError, TypeError, KeyError):
            raise LabError("Missing or corrupt state; initialize an unused lab directory") from None
        return self

    def env_files(self):
        c = self.credentials
        return {
            "compose.env": f"LAB_PORT={self.meta['port']}\n",
            "db.env": "POSTGRES_DB=guacamole_db\nPOSTGRES_USER=postgres\nPOSTGRES_PASSWORD=" + c["db_admin"] + "\n",
            "web.env": "POSTGRESQL_ENABLED=true\nPOSTGRESQL_HOSTNAME=db\nPOSTGRESQL_DATABASE=guacamole_db\nPOSTGRESQL_USERNAME=guacamole_app\nPOSTGRESQL_PASSWORD=" + c["db_app"] + "\nGUACD_HOSTNAME=guacd\n",
            "fixture.env": "SSH_PASSWORD=" + c["ssh"] + "\n",
        }

    def init(self, port=18080):
        require(type(port) is int and 1024 <= port <= 65535, "Port must be between 1024 and 65535")
        if self.state.exists() or self.state.is_symlink():
            self.load()
            require(self.meta["port"] == port, "Existing port differs; init does not mutate existing state")
            return
        self.state.mkdir(mode=0o700)
        self.meta = {"version": 1, "project": "guaclab-" + secrets.token_hex(6), "port": port,
                     "fixtures": False, "private_targets": False}
        self.credentials = {name: secrets.token_urlsafe(36) for name in ("db_admin", "db_app", "admin", "viewer", "ssh")}
        private_file(self.state / "credentials.json", json.dumps(self.credentials) + "\n")
        private_file(self.state / "state.json", json.dumps(self.meta) + "\n")
        for name, content in self.env_files().items():
            private_file(self.state / name, content)

    def save_meta(self):
        temp = self.state / ("state-" + secrets.token_hex(6) + ".tmp")
        private_file(temp, json.dumps(self.meta) + "\n")
        os.replace(temp, self.state / "state.json")

    def run(self, arguments, stage, input_text=None, timeout=180):
        env = os.environ.copy()
        if self.meta:
            env["LAB_PORT"] = str(self.meta["port"])
        if self.docker_endpoint:
            env["DOCKER_HOST"] = self.docker_endpoint
            env.pop("DOCKER_CONTEXT", None)
        try:
            result = subprocess.run(arguments, cwd=self.root, env=env, input=input_text,
                                    text=True, capture_output=True, timeout=timeout, check=False)
        except subprocess.TimeoutExpired:
            raise LabError(f"{stage} could not finish (kind=timeout; output withheld)") from None
        except OSError:
            raise LabError(f"{stage} could not finish (kind=process_unavailable; output withheld)") from None
        require(result.returncode == 0,
                f"{stage} failed (exit {result.returncode}; kind={failure_kind(result.stdout, result.stderr)}; output withheld)")
        return result.stdout

    def docker(self):
        require(shutil.which("docker") is not None, "Docker CLI with Compose v2 is required")
        host = os.environ.get("DOCKER_HOST")
        if host:
            require(host.startswith("unix:///"), "Only a local Unix Docker endpoint is permitted")
        context = json.loads(self.run(["docker", "context", "inspect"], "Docker context inspection"))
        context_endpoint = context[0]["Endpoints"]["docker"]["Host"]
        require(context_endpoint.startswith("unix:///"), "Only a local Unix Docker context is permitted")
        self.docker_endpoint = context_endpoint if os.environ.get("DOCKER_CONTEXT") else (host or context_endpoint)
        self.run(["docker", "compose", "version", "--short"], "Compose v2 discovery")

    def compose_args(self):
        args = ["docker", "compose", "--project-name", self.meta["project"],
                "--env-file", str(self.state / "compose.env"), "-f", str(self.root / "compose.yaml")]
        if self.meta["private_targets"]:
            args += ["-f", str(self.root / "compose.private.yaml")]
        return args + ["--profile", "fixtures"]

    def compose(self, arguments, stage, input_text=None, timeout=180):
        return self.run(self.compose_args() + arguments, stage, input_text, timeout)

    def check(self, with_docker=False):
        config = json.loads((self.root / "compose.yaml").read_text())
        services = config["services"]
        lock = json.loads((self.root / "upstream-lock.json").read_text())
        require(set(services) == {"db", "guacd", "web", "fixture"}, "Unexpected Compose service")
        require(services["web"]["ports"] == ["127.0.0.1:${LAB_PORT}:8080"], "Web must bind only loopback")
        for name in ("db", "guacd", "fixture"):
            require(not services[name].get("ports"), "Internal services must not publish ports")
        for name in ("web", "db", "guacd"):
            require(services[name]["image"] == lock["images"][name], "Image differs from reviewed lock")
        require(config["networks"] == {"frontend": {"internal": False}, "database": {"internal": True},
                                       "proxy": {"internal": True}, "fixtures": {"internal": True}},
                "Only the Web frontend network may provide default outgoing routing")
        expected_networks = {"db": {"database"}, "guacd": {"proxy", "fixtures"},
                             "web": {"frontend", "database", "proxy"}, "fixture": {"fixtures"}}
        require(all(set(services[name]["networks"]) == expected for name, expected in expected_networks.items()),
                "Unexpected default network membership")
        require(not any(s.get("network_mode") or s.get("privileged") for s in services.values()), "Unexpected host/privileged access")
        require(all(not v.get("external") and not v.get("name") for v in config["volumes"].values()), "Volumes must be scoped to this project")
        override = json.loads((self.root / "compose.private.yaml").read_text())
        require(override == {"services": {"guacd": {"networks": ["targets"]}},
                             "networks": {"targets": {"internal": False}}}, "Unexpected private-target override")
        if with_docker:
            self.load().docker()
            self.compose(["config", "--quiet"], "Compose validation")

    def psql(self, sql):
        return self.compose(["exec", "-T", "db", "psql", "-U", "postgres", "-d", "guacamole_db",
                             "-X", "-qAt", "-v", "ON_ERROR_STOP=1"], "Database operation", sql)

    def bootstrap(self):
        exists = self.psql("SELECT to_regclass('public.guacamole_entity') IS NOT NULL;\n").strip()
        if exists == "t":
            marker = self.psql("SELECT project FROM guacamole_lab_metadata;\n").strip()
            require(marker == self.meta["project"], "Database ownership marker mismatch")
            return
        require(exists == "f", "Unexpected database state")
        schema = self.run(["docker", "run", "--rm", "--network", "none", "--entrypoint",
                           "/opt/guacamole/bin/initdb.sh", "guacamole/guacamole:1.6.0", "--postgresql"],
                          "Official schema extraction", timeout=300)
        require("CREATE TABLE guacamole_entity" in schema and "guacadmin" in schema, "Unexpected official schema")
        admin_hash, admin_salt = password_record(self.credentials["admin"])
        viewer_hash, viewer_salt = password_record(self.credentials["viewer"])
        sql = "BEGIN;\n" + schema + f"""
UPDATE guacamole_user SET password_hash=decode('{admin_hash}','hex'),
 password_salt=decode('{admin_salt}','hex'), password_date=CURRENT_TIMESTAMP
 WHERE entity_id=(SELECT entity_id FROM guacamole_entity WHERE name='guacadmin' AND type='USER');
UPDATE guacamole_entity SET name='labadmin' WHERE name='guacadmin' AND type='USER';
INSERT INTO guacamole_entity (name,type) VALUES ('labviewer','USER');
INSERT INTO guacamole_user (entity_id,password_hash,password_salt,password_date)
 SELECT entity_id,decode('{viewer_hash}','hex'),decode('{viewer_salt}','hex'),CURRENT_TIMESTAMP
 FROM guacamole_entity WHERE name='labviewer' AND type='USER';
CREATE TABLE guacamole_lab_metadata (project text NOT NULL);
INSERT INTO guacamole_lab_metadata VALUES ({sql_string(self.meta['project'])});
CREATE ROLE guacamole_app LOGIN PASSWORD {sql_string(self.credentials['db_app'])};
GRANT USAGE ON SCHEMA public TO guacamole_app;
GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO guacamole_app;
GRANT USAGE,SELECT,UPDATE ON ALL SEQUENCES IN SCHEMA public TO guacamole_app;
COMMIT;
"""
        self.psql(sql)

    @property
    def url(self):
        return f"http://127.0.0.1:{self.meta['port']}/guacamole"

    def api(self, method, path, token=None, body=None, form=False):
        url = self.url + "/api" + path
        if token:
            url += ("&" if "?" in url else "?") + urllib.parse.urlencode({"token": token})
        headers = {}
        data = None
        if body is not None:
            data = (urllib.parse.urlencode(body) if form else json.dumps(body)).encode()
            headers["Content-Type"] = "application/x-www-form-urlencoded" if form else "application/json"
        request = urllib.request.Request(url, data=data, headers=headers, method=method)
        # Local requests must not leave through an ambient proxy.
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        try:
            with opener.open(request, timeout=15) as response:
                raw = response.read()
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as error:
            status = error.code
            error.close()
            raise APIError(status) from None
        except urllib.error.URLError as error:
            reason = error.reason
            kind = "connection_refused" if isinstance(reason, ConnectionRefusedError) else ("timeout" if isinstance(reason, TimeoutError) else "transport_error")
            raise APIUnavailableError(kind) from None
        except (TimeoutError, ConnectionError) as error:
            raise APIUnavailableError("timeout" if isinstance(error, TimeoutError) else "transport_error") from None
        except ValueError:
            raise APIUnavailableError("invalid_json") from None

    def login(self, username, password):
        data = self.api("POST", "/tokens", body={"username": username, "password": password}, form=True)
        require(data.get("dataSource") == "postgresql" and bool(data.get("authToken")), "Unexpected authentication provider")
        return data["authToken"]

    def logout(self, token):
        self.api("DELETE", "/tokens/" + urllib.parse.quote(token, safe=""))

    def connections(self, token):
        return self.api("GET", "/session/data/postgresql/connections", token)

    def startup_diagnostics(self):
        """At most three five-second local reads; only fixed enums leave this method."""
        report = {"startup_diagnostics": {"services": "unavailable"}}
        details = report["startup_diagnostics"]
        try:
            raw = self.compose(["ps", "--all", "--format", "json"], "Service diagnostic inspection", timeout=5)
            details["services"] = service_states(raw)
        except (LabError, ValueError, TypeError):
            pass
        if self.meta["fixtures"]:
            probes = {
                "fixture_health": (["sh", "-c", "/usr/local/bin/fixture-ready || :"],
                                   {"ready", "host_key_missing", "sshd_not_running", "terminal_not_present", "vnc_not_listening"}),
                "fixture_stage": (["cat", "/tmp/fixture-stage"],
                                  {"credentials", "ssh", "display", "terminal", "focus", "vnc"}),
            }
            for name, (command, allowed) in probes.items():
                try:
                    output = self.compose(["exec", "-T", "fixture"] + command, "Fixture diagnostic probe", timeout=5).strip()
                    outcome = output if output in allowed else "unavailable"
                except LabError:
                    outcome = "unavailable"
                details[name] = outcome
        print(json.dumps(report), file=sys.stderr)

    def readiness_diagnostics(self, error):
        """Two five-second reads; HTTP status, fixed enums and booleans only."""
        status = error.status if isinstance(error, APIError) and type(error.status) is int and 100 <= error.status <= 599 else None
        kind = "http_error" if isinstance(error, APIError) else (error.kind if isinstance(error, APIUnavailableError) else "provider_mismatch")
        report = {"last_error": kind, "last_http_status": status, "services": "unavailable", "web_signals": "unavailable"}
        try:
            raw = self.compose(["ps", "--all", "--format", "json"], "Readiness service inspection", timeout=5)
            report["services"] = service_states(raw)
        except (LabError, ValueError, TypeError):
            pass
        try:
            raw = self.compose(["logs", "--no-color", "--tail", "80", "web"], "Readiness Web inspection", timeout=5)
            report["web_signals"] = web_log_signals(raw)
        except (LabError, ValueError, TypeError):
            pass
        print(json.dumps({"readiness_diagnostics": report}), file=sys.stderr)

    def up(self, fixtures=False, private_targets=False):
        self.load().docker()
        self.check()
        self.meta["fixtures"] = fixtures
        self.meta["private_targets"] = private_targets
        self.save_meta()
        self.compose(["config", "--quiet"], "Compose validation")
        self.compose(["up", "-d", "--wait", "--wait-timeout", "120", "db"], "Database startup", timeout=300)
        self.bootstrap()
        if not fixtures:
            self.compose(["stop", "fixture"], "Optional fixture shutdown")
        services = ["guacd", "web"] + (["fixture"] if fixtures else [])
        try:
            self.compose(["up", "-d", "--build", "--wait", "--wait-timeout", "120"] + services,
                         "Service startup", timeout=600)
        except LabError:
            try:
                self.startup_diagnostics()
            except Exception:
                print(json.dumps({"startup_diagnostics": "unavailable"}), file=sys.stderr)
            raise
        binding = self.compose(["port", "web", "8080"], "Web loopback publishing verification").strip()
        require(binding == f"127.0.0.1:{self.meta['port']}", "Web loopback port was not published as configured")
        print(json.dumps({"published_loopback_verified": True}))
        deadline = time.monotonic() + 120
        while True:
            try:
                token = self.login("labadmin", self.credentials["admin"])
                break
            except LabError as error:
                if time.monotonic() >= deadline:
                    try:
                        self.readiness_diagnostics(error)
                    except Exception:
                        print(json.dumps({"readiness_diagnostics": "unavailable"}), file=sys.stderr)
                    raise LabError("Guacamole did not become ready within 120 seconds") from None
                time.sleep(2)
        try:
            self.seed(token, fixtures)
        finally:
            self.logout(token)

    def seed(self, token, fixtures):
        wanted = {"lab-denied": {"protocol": "ssh", "parameters": {"hostname": "unavailable.invalid", "port": "22"}}}
        if fixtures:
            key = self.compose(["exec", "-T", "fixture", "cat", "/keys/ssh_host_ed25519_key.pub"], "Fixture host key read").split()
            require(len(key) >= 2 and key[0] == "ssh-ed25519", "Unexpected fixture host key")
            wanted.update({
                "lab-ssh": {"protocol": "ssh", "parameters": {"hostname": "fixture", "port": "22", "username": "fixture",
                            "password": self.credentials["ssh"], "host-key": "fixture " + " ".join(key[:2]), "font-size": "14"}},
                "lab-vnc": {"protocol": "vnc", "parameters": {"hostname": "fixture", "port": "5900", "read-only": "false"}},
            })
        existing = {c["name"]: i for i, c in self.connections(token).items()}
        for name, config in wanted.items():
            obj = {"parentIdentifier": "ROOT", "name": name, "attributes": {}, **config}
            if name in existing:
                ident = existing[name]
                obj["identifier"] = ident
                self.api("PUT", "/session/data/postgresql/connections/" + ident, token, obj)
            else:
                created = self.api("POST", "/session/data/postgresql/connections", token, obj)
                ident = created["identifier"]
            if name != "lab-denied":
                self.api("PATCH", "/session/data/postgresql/users/labviewer/permissions", token,
                         [{"op": "add", "path": "/connectionPermissions/" + ident, "value": "READ"}])

    def expect_denied(self, action, label):
        try:
            result = action()
        except APIError as error:
            require(error.status in (403, 404), label + " returned an unexpected status")
            return
        if isinstance(result, str):
            self.logout(result)
        raise LabError(label + " unexpectedly succeeded")

    def tunnel(self, token, identifier, command, expect_error=False):
        data = {"url": self.url.replace("http://", "ws://", 1), "token": token,
                "identifier": identifier, "command": command, "expectError": expect_error}
        output = self.run(["node", str(self.root / "scripts/tunnel-smoke.mjs")], "Guacamole tunnel smoke",
                          json.dumps(data), timeout=60)
        require(json.loads(output).get("ok") is True, "Tunnel smoke did not report success")

    def smoke(self):
        self.load().docker()
        admin = self.login("labadmin", self.credentials["admin"])
        viewer = None
        temporary = None
        try:
            self.expect_denied(lambda: self.login("guacadmin", "guacadmin"), "Default administrator login")
            viewer = self.login("labviewer", self.credentials["viewer"])
            all_connections = self.connections(admin)
            names = {c["name"]: i for i, c in all_connections.items()}
            visible = self.connections(viewer)
            require(names["lab-denied"] not in visible, "Viewer can see an unauthorized connection")
            self.expect_denied(lambda: self.api("GET", "/session/data/postgresql/connections/" + names["lab-denied"], viewer),
                               "Unauthorized connection read")
            self.expect_denied(lambda: self.api("POST", "/session/data/postgresql/connections", viewer,
                               {"name": "must-not-be-created", "protocol": "ssh", "parentIdentifier": "ROOT", "parameters": {}, "attributes": {}}),
                               "Viewer connection creation")
            if self.meta["fixtures"]:
                require(shutil.which("node") is not None, "Node 24 or newer is required for tunnel smoke")
                for protocol in ("ssh", "vnc"):
                    marker = "guaclab_" + secrets.token_hex(12)
                    path = "/tmp/" + marker
                    command = "printf " + marker + " > " + path
                    try:
                        self.tunnel(viewer, names["lab-" + protocol], command)
                        actual = self.compose(["exec", "-T", "fixture", "cat", path], "Fixture input verification").strip()
                        require(actual == marker, "Tunnel did not produce the expected fixture marker")
                    finally:
                        self.compose(["exec", "-T", "fixture", "rm", "-f", path], "Fixture marker cleanup")
                # A different valid fixture host key must fail identity verification.
                self.compose(["exec", "-T", "fixture", "ssh-keygen", "-q", "-t", "ed25519", "-N", "", "-f", "/tmp/wrong-key"],
                             "Synthetic mismatched host key generation")
                wrong_key = self.compose(["exec", "-T", "fixture", "cat", "/tmp/wrong-key.pub"], "Mismatched public key read").split()
                self.compose(["exec", "-T", "fixture", "rm", "-f", "/tmp/wrong-key", "/tmp/wrong-key.pub"], "Mismatched key cleanup")
                created = self.api("POST", "/session/data/postgresql/connections", admin,
                                   {"name": "lab-host-key-negative", "protocol": "ssh", "parentIdentifier": "ROOT", "attributes": {},
                                    "parameters": {"hostname": "fixture", "port": "22", "username": "fixture", "password": self.credentials["ssh"],
                                                   "host-key": "fixture " + " ".join(wrong_key[:2])}})
                temporary = created["identifier"]
                self.tunnel(admin, temporary, "", expect_error=True)
            print(json.dumps({"authentication": True, "default_credentials_rejected": True, "permissions": True,
                              "ssh_vnc_input": bool(self.meta["fixtures"]), "wrong_ssh_host_key_rejected": bool(self.meta["fixtures"])}))
            return names
        finally:
            if temporary:
                self.api("DELETE", "/session/data/postgresql/connections/" + temporary, admin)
            if viewer:
                self.logout(viewer)
            self.logout(admin)

    def down(self):
        self.load().docker()
        self.compose(["down", "--timeout", "15"], "Lab shutdown")

    def reset(self, confirmation):
        self.load()
        require(confirmation == self.meta["project"], "Reset requires --confirm with this exact project name")
        self.docker()
        self.compose(["down", "--volumes", "--timeout", "15"], "Lab data deletion")
        shutil.rmtree(self.state)

    def status(self):
        self.load().docker()
        output = self.compose(["ps", "--format", "json"], "Lab status")
        rows = json.loads(output) if output.lstrip().startswith("[") else [json.loads(line) for line in output.splitlines() if line.strip()]
        print(json.dumps({"project": self.meta["project"], "url": self.url + "/", "fixtures": self.meta["fixtures"],
                          "private_targets": self.meta["private_targets"], "services": [{"service": r.get("Service"), "state": r.get("State")} for r in rows]}))

    def integration(self):
        require(not self.state.exists() and not self.state.is_symlink(), "Integration requires a fresh lab checkout without .state")
        with socket.socket() as listener:
            listener.bind(("127.0.0.1", 0))
            port = listener.getsockname()[1]
        self.init(port)
        project = self.meta["project"]
        try:
            self.docker()
            self.meta["private_targets"] = True
            try:
                self.compose(["config", "--quiet"], "Private-target Compose validation")
            finally:
                self.meta["private_targets"] = False
            print(json.dumps({"private_target_compose_validation": True}))
            self.up(fixtures=True)
            before = self.smoke()
            self.down()
            self.up(fixtures=True)
            after = self.smoke()
            require(before == after, "Connection identities changed after down/up")
            print(json.dumps({"persistence": True}))
        finally:
            self.reset(project)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    init = commands.add_parser("init", help="Create private local state; re-entry preserves credentials")
    init.add_argument("--port", type=int, default=18080)
    up = commands.add_parser("up", help="Initialize database before starting the Web application")
    up.add_argument("--fixtures", action="store_true")
    up.add_argument("--private-targets", action="store_true", help="Allow guacd outgoing network routing to real targets")
    check = commands.add_parser("check", help="Validate static policy; optional real Compose validation")
    check.add_argument("--docker", action="store_true")
    commands.add_parser("status")
    commands.add_parser("down", help="Stop this lab; preserve all data")
    reset = commands.add_parser("reset", help="Delete only this lab's containers, volumes, and private state")
    reset.add_argument("--confirm", required=True)
    commands.add_parser("smoke", help="Real authentication/authorization and optional fixture tunnel checks")
    commands.add_parser("integration", help="Fresh disposable lab: real smoke, persistence, then explicit reset")
    args = parser.parse_args()
    lab = Lab()
    try:
        if args.command == "init":
            lab.init(args.port)
            print(f"Initialized {lab.meta['project']}; open .state/credentials.json privately for labadmin/labviewer passwords")
        elif args.command == "check":
            lab.check(args.docker)
            print("Static policy" + (" and Compose" if args.docker else "") + " validation passed")
        elif args.command == "up":
            lab.up(args.fixtures, args.private_targets)
            print("Ready: " + lab.url + "/")
        elif args.command == "reset":
            lab.reset(args.confirm)
            print("This lab's containers, volumes, and state were deleted")
        else:
            getattr(lab, args.command)()
    except (LabError, OSError, ValueError, KeyError, TypeError):
        error = sys.exc_info()[1]
        print(str(error) if isinstance(error, LabError) else "Operation failed; sensitive details withheld", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
