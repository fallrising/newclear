"""Source guard and process-local outbound restriction for synthetic experiments."""
from __future__ import annotations

import hashlib
import ipaddress
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
LOCK = json.loads((ROOT / "upstream.lock.json").read_text())


def verify_source(source: Path) -> None:
    source = Path(source).resolve()
    def git(*args):
        return subprocess.check_output(
            ["git", "-C", str(source), *args], text=True, timeout=30
        ).strip()
    if git("rev-parse", "--show-toplevel") != str(source):
        raise RuntimeError("source must be its own checkout")
    if git("rev-parse", "HEAD") != LOCK["commit"]:
        raise RuntimeError("upstream commit mismatch")
    if git("status", "--porcelain", "--untracked-files=all"):
        raise RuntimeError("upstream checkout is dirty; use a fresh checkout")
    digest = hashlib.sha256((source / "LICENSE").read_bytes()).hexdigest()
    if digest != LOCK["license_sha256"]:
        raise RuntimeError("upstream license mismatch")


def restrict_outbound() -> None:
    """Audit hook, not an OS sandbox. No non-loopback connects/name lookups."""
    def allowed(host):
        if host == "localhost":
            return True
        try:
            return ipaddress.ip_address(host).is_loopback
        except ValueError:
            return False

    def audit(event, args):
        if event == "socket.connect":
            address = args[1]
            if not isinstance(address, tuple) or not allowed(address[0]):
                raise PermissionError("lab permits only loopback outbound connections")
        elif event == "socket.getaddrinfo" and not allowed(args[0]):
            raise PermissionError("lab permits only loopback name lookups")
    sys.addaudithook(audit)
