#!/usr/bin/env python3
"""Prepare a pinned upstream; run original tests or an isolated local dashboard."""
from __future__ import annotations

import argparse
import asyncio
import json
import os
from pathlib import Path
import secrets
import signal
import subprocess
import sys
import tempfile
import unittest

from lab_support import LOCK, ROOT, restrict_outbound, verify_source


def source_path():
    return Path(os.environ.get("CYDRIVE_SOURCE", ROOT / "build/upstream")).resolve()


def prepare():
    source = source_path()
    if not source.exists():
        source.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(["git", "init", str(source)], check=True)
        subprocess.run(["git", "-C", str(source), "remote", "add", "origin", LOCK["repository"]], check=True)
        subprocess.run(["git", "-C", str(source), "fetch", "--depth=1", "origin", LOCK["commit"]], check=True)
        subprocess.run(["git", "-C", str(source), "checkout", "--detach", "FETCH_HEAD"], check=True)
    verify_source(source)
    venv = ROOT / ".venv"
    if not venv.exists():
        subprocess.run([sys.executable, "-m", "venv", str(venv)], check=True)
    subprocess.run([str(venv / "bin/python"), "-m", "pip", "install", "-r", str(ROOT / "requirements.lock")], check=True)
    subprocess.run([str(venv / "bin/python"), "-m", "pip", "check"], check=True)


def import_upstream():
    source = source_path()
    verify_source(source)
    sys.path.insert(0, str(source))
    restrict_outbound()
    return source


def upstream_tests():
    source = import_upstream()
    # Upstream discovery assumes cwd=source. No CLI/config/session is loaded.
    os.chdir(source)
    result = unittest.TextTestRunner(verbosity=2).run(
        unittest.defaultTestLoader.discover(str(source / "tests"))
    )
    report = {
        "upstream_commit": LOCK["commit"], "tests": result.testsRun,
        "failures": len(result.failures), "errors": len(result.errors),
        "skipped": len(result.skipped), "successful": result.wasSuccessful(),
        "network": "Python audit hook: loopback only; public-IP helper falls back",
        "telegram": "not connected; upstream unit tests only",
    }
    (ROOT / "build").mkdir(exist_ok=True)
    (ROOT / "build/upstream-report.json").write_text(json.dumps(report, indent=2) + "\n")
    raise SystemExit(0 if result.wasSuccessful() else 1)


async def dashboard(host, port):
    import_upstream()
    from aiohttp import web
    from cydrive.config import CyDriveConfig
    from cydrive.database import MetaDatabase
    from cydrive.web_ui.app import CyWebDashboard

    (ROOT / "build").mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="demo-", dir=ROOT / "build") as directory:
        scope = Path(directory)
        password = secrets.token_urlsafe(18)
        config = CyDriveConfig(
            bot_token="NOT_CONFIGURED", chat_id=0,
            storage_path=str(scope / "storage"), cache_path=str(scope / "cache"),
            db_path=str(scope / "meta.db"), auto_mount_drive=False,
            web_username="lab", web_password=password,
        )
        cache = Path(config.cache_path)
        cache.mkdir()
        db = MetaDatabase(config.db_path)
        content = b"CyDrive local-only lab. This file is synthetic and is NOT in Telegram.\n"
        (cache / "LOCAL-ONLY.txt").write_bytes(content)
        db.upsert_file(rel_path="/LOCAL-ONLY.txt", name="LOCAL-ONLY.txt", parent_dir="/",
                       size=len(content), mtime=0, is_cached=True, is_uploaded=False)
        dashboard = CyWebDashboard(config, db, telegram_engine=None)

        @web.middleware
        async def label(request, handler):
            response = await handler(request)
            response.headers["X-CyDrive-Lab"] = "local-only; Telegram disabled"
            if request.path == "/" and response.status == 200:
                # Keep upstream assets/handlers intact; visibly label the lab boundary.
                page = response.text.replace("<body>", '<body><div style="background:#ffd166;color:#111;padding:12px;text-align:center">LOCAL-ONLY LAB — Telegram disabled · synthetic local files · data discarded on exit</div>', 1)
                return web.Response(text=page, content_type="text/html", headers={"X-CyDrive-Lab": "local-only; Telegram disabled"})
            return response

        dashboard.app.middlewares.insert(0, label)
        runner = web.AppRunner(dashboard.app)
        await runner.setup()
        access = ROOT / "build/demo-access.json"
        owns_access = False
        try:
            await web.TCPSite(runner, host, port).start()
            # Private, ignored runtime file for local HTTP smoke; never a checked-in secret.
            access.write_text(json.dumps({"username": "lab", "password": password, "port": port}))
            owns_access = True
            access.chmod(0o600)
            print(f"LOCAL-ONLY dashboard listening on {host}:{port}; Telegram disabled", flush=True)
            print(f"Username: lab\nPassword: {password}", flush=True)
            stop = asyncio.Event()
            asyncio.get_running_loop().add_signal_handler(signal.SIGTERM, stop.set)
            await stop.wait()
        finally:
            await runner.cleanup()
            if owns_access:
                access.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["prepare", "verify", "upstream", "demo"])
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=3000)
    args = parser.parse_args()
    if args.command == "prepare":
        prepare()
    elif args.command == "verify":
        verify_source(source_path())
        print("Pinned, clean upstream and MIT license verified")
    elif args.command == "upstream":
        upstream_tests()
    else:
        try:
            asyncio.run(dashboard(args.host, args.port))
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
