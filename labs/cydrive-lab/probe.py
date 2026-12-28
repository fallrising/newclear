#!/usr/bin/env python3
"""Exercise pinned CyDrive code with synthetic files and loopback HTTP.

Only Telegram's transport methods are replaced. A passing known_limitation test
means the upstream defect was reproduced; it is not a successful cloud feature.
"""
from __future__ import annotations

import argparse
import asyncio
import contextlib
import io
import json
import os
from pathlib import Path
import platform
import sys
import tempfile
import threading
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock

LAB = Path(__file__).resolve().parent
sys.path.insert(0, str(LAB))
from lab_support import restrict_outbound, verify_source  # noqa: E402

SOURCE = Path(os.environ.get("CYDRIVE_SOURCE", LAB / "build/upstream")).resolve()
verify_source(SOURCE)
sys.path.insert(0, str(SOURCE))
restrict_outbound()

from aiohttp import BasicAuth, ClientSession, ClientTimeout, FormData  # noqa: E402
from aiohttp.test_utils import TestClient, TestServer  # noqa: E402
from cheroot import wsgi  # noqa: E402
from cydrive.cache_manager import CacheManager  # noqa: E402
from cydrive.config import CyDriveConfig  # noqa: E402
from cydrive.database import MetaDatabase  # noqa: E402
from cydrive.telegram_client import TelegramSyncEngine  # noqa: E402
from cydrive.web_ui.app import CyWebDashboard  # noqa: E402
from cydrive.webdav_server import CyWebDAVServer  # noqa: E402

AUTH = BasicAuth("lab", "synthetic-test-password")
PAYLOAD = b"synthetic CyDrive lab payload\n"


class MemoryTransport:
    """Synthetic Telegram boundary: no socket, account, token, or session."""

    def __init__(self):
        self.payloads = {}
        self.delete_messages = AsyncMock()

    async def send_file(self, chat_id, file, **kwargs):
        msg_id = len(self.payloads) + 1
        self.payloads[msg_id] = Path(file).read_bytes()
        return SimpleNamespace(id=msg_id)

    async def get_messages(self, chat_id, ids):
        if ids not in self.payloads:
            return None
        payload = self.payloads[ids]

        async def download_media(file, **kwargs):
            Path(file).write_bytes(payload)

        return SimpleNamespace(media=True, download_media=download_media)


class CyDriveProbes(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="case-")
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.config = CyDriveConfig(
            bot_token="NOT_CONFIGURED", chat_id=1,
            storage_path=str(self.root / "storage"),
            cache_path=str(self.root / "cache"),
            db_path=str(self.root / "meta.db"),
            web_username=AUTH.login, web_password=AUTH.password,
            auto_mount_drive=False,
        )
        self.db = MetaDatabase(self.config.db_path)
        self.cache = CacheManager(self.config.cache_path)

    def engine(self, transport=None):
        # Avoid __init__: constructing Telethon would create a session database.
        engine = TelegramSyncEngine.__new__(TelegramSyncEngine)
        engine.config = self.config
        engine.db = self.db
        engine.client = transport or MemoryTransport()
        engine.is_connected = True
        return engine

    async def dashboard(self, engine=None):
        dashboard = CyWebDashboard(self.config, self.db, telegram_engine=engine)
        client = TestClient(TestServer(dashboard.app, host="127.0.0.1"),
                            timeout=ClientTimeout(total=10))
        self.addAsyncCleanup(client.close)
        await client.start_server()
        return client

    def cached_record(self, rel_path, payload):
        Path(self.cache.get_local_path(rel_path)).write_bytes(payload)
        self.db.upsert_file(
            rel_path=rel_path, name=Path(rel_path).name,
            parent_dir=str(Path(rel_path).parent), size=len(payload),
            is_cached=True,
        )

    async def test_dashboard_authenticated_local_roundtrip_and_traversal(self):
        client = await self.dashboard()
        for route in ("/", "/api/files", "/static/js/app.js"):
            response = await client.get(route)
            self.assertEqual(response.status, 401)
            await response.read()
        response = await client.get("/api/stats", auth=BasicAuth("lab", "wrong"))
        self.assertEqual(response.status, 401)
        await response.read()
        form = FormData()
        form.add_field("file", PAYLOAD, filename="sample.txt")
        response = await client.post("/api/upload", data=form, auth=AUTH)
        self.assertEqual(response.status, 200)
        self.assertTrue((await response.json())["success"])
        response = await client.get("/api/files", auth=AUTH)
        files = await response.json()
        self.assertEqual([f["rel_path"] for f in files], ["/sample.txt"])
        self.assertEqual(files[0]["is_uploaded"], 0)
        response = await client.get("/api/download/sample.txt", auth=AUTH)
        self.assertEqual(response.status, 200)
        self.assertEqual(await response.read(), PAYLOAD)
        response = await client.get("/api/download/sample.txt", auth=AUTH,
                                    headers={"Range": "bytes=0-8"})
        self.assertEqual(response.status, 206)
        self.assertEqual(await response.read(), PAYLOAD[:9])
        sentinel = self.root / "sentinel.txt"
        sentinel.write_bytes(b"retain")
        response = await client.post("/api/delete", auth=AUTH,
                                     json={"filename": "../sentinel.txt"})
        self.assertEqual(response.status, 400)
        await response.read()
        form = FormData()
        form.add_field("file", b"invalid", filename="../../sentinel.txt")
        response = await client.post("/api/upload", data=form, auth=AUTH)
        self.assertEqual(response.status, 400)
        await response.read()
        self.assertEqual(sentinel.read_bytes(), b"retain")
        response = await client.post("/api/delete", auth=AUTH,
                                     json={"filename": "sample.txt"})
        self.assertEqual(response.status, 200)
        await response.read()
        self.assertIsNone(self.db.get_file("/sample.txt"))
        self.assertFalse(Path(self.cache.get_local_path("/sample.txt")).exists())

    async def test_webdav_authenticated_http_nested_roundtrip(self):
        application = CyWebDAVServer(
            str(self.root / "storage"), db=self.db, cache_mgr=self.cache,
            username=AUTH.login, password=AUTH.password,
        )._create_app()
        server = wsgi.Server(("127.0.0.1", 0), application, numthreads=2)
        server.prepare()
        port = server.socket.getsockname()[1]
        thread = threading.Thread(target=server.serve, daemon=True)
        thread.start()
        try:
            async with ClientSession(timeout=ClientTimeout(total=10)) as client:
                url = f"http://127.0.0.1:{port}"
                async with client.get(url + "/") as response:
                    self.assertEqual(response.status, 401)
                    await response.read()
                async with client.request("MKCOL", url + "/docs", auth=AUTH) as response:
                    self.assertEqual(response.status, 201)
                    await response.read()
                async with client.put(url + "/docs/sample.txt", auth=AUTH,
                                      data=PAYLOAD) as response:
                    self.assertEqual(response.status, 201)
                    await response.read()
                async with client.request("PROPFIND", url + "/docs/", auth=AUTH,
                                          headers={"Depth": "1"}) as response:
                    self.assertEqual(response.status, 207)
                    self.assertIn("sample.txt", await response.text())
                async with client.get(url + "/docs/sample.txt", auth=AUTH) as response:
                    self.assertEqual(response.status, 200)
                    self.assertEqual(await response.read(), PAYLOAD)
                async with client.get(url + "/docs/sample.txt", auth=AUTH,
                                      headers={"Range": "bytes=0-8"}) as response:
                    self.assertEqual(response.status, 206)
                    self.assertEqual(await response.read(), PAYLOAD[:9])
                record = self.db.get_file("/docs/sample.txt")
                self.assertEqual(record["is_uploaded"], 0)
                async with client.delete(url + "/docs/sample.txt", auth=AUTH) as response:
                    self.assertIn(response.status, (200, 204))
                    await response.read()
                async with client.delete(url + "/docs", auth=AUTH) as response:
                    self.assertIn(response.status, (200, 204))
                    await response.read()
                self.assertIsNone(self.db.get_file("/docs/sample.txt"))
                self.assertIsNone(self.db.get_file("/docs"))
        finally:
            await asyncio.to_thread(server.stop)
            thread.join(timeout=5)
            self.assertFalse(thread.is_alive())

    async def test_transport_double_single_and_chunked_roundtrip(self):
        engine = self.engine()
        self.config.chunk_size_mb = 1
        for name, payload in (("small.bin", PAYLOAD),
                              ("chunked.bin", b"a" * (2 * 1024 * 1024 + 31))):
            local = self.root / name
            local.write_bytes(payload)
            msg_id = await engine.upload_file(str(local), "/" + name)
            self.assertIsNotNone(msg_id)
            self.assertFalse(local.exists())
            record = self.db.get_file("/" + name)
            self.assertEqual(record["is_uploaded"], 1)
            expected_chunks = 3 if name == "chunked.bin" else 1
            self.assertEqual(record["chunk_count"], expected_chunks)
            if expected_chunks > 1:
                self.assertEqual(len(self.db.get_chunks_by_file_id(record["id"])), 3)
            dest = self.root / ("download-" + name)
            self.assertTrue(await engine.download_file_record(record, str(dest)))
            self.assertEqual(dest.read_bytes(), payload)

    async def test_known_limitation_upload_error_deletes_buffer_and_ui_reports_success(self):
        engine = self.engine()
        engine.client.send_file = AsyncMock(side_effect=OSError("synthetic transport failure"))
        local = self.root / "failed.txt"
        local.write_bytes(PAYLOAD)
        self.assertIsNone(await engine.upload_file(str(local), "/failed.txt"))
        self.assertFalse(local.exists(), "Defect changed: failed upload buffer was retained")
        self.assertIsNone(self.db.get_file("/failed.txt"))
        client = await self.dashboard(engine)
        form = FormData()
        form.add_field("file", PAYLOAD, filename="failed-ui.txt")
        response = await client.post("/api/upload", data=form, auth=AUTH)
        self.assertEqual(response.status, 200)
        self.assertTrue((await response.json())["success"])
        self.assertIsNone(self.db.get_file("/failed-ui.txt"))
        self.assertFalse(Path(self.cache.get_local_path("/failed-ui.txt")).exists())
        self.assertEqual(engine.client.send_file.await_count, 2)

    async def test_known_limitation_dashboard_nested_name_targets_root(self):
        self.cached_record("/same.txt", b"root data")
        self.cached_record("/docs/same.txt", b"nested data")
        client = await self.dashboard()
        response = await client.get("/api/files", auth=AUTH)
        files = await response.json()
        nested = next(f for f in files if f["rel_path"] == "/docs/same.txt")
        # The actual upstream frontend uses file.name for both actions.
        response = await client.get("/api/download/" + nested["name"], auth=AUTH)
        self.assertEqual(response.status, 200)
        self.assertEqual(await response.read(), b"root data")
        response = await client.post("/api/delete", auth=AUTH,
                                     json={"filename": nested["name"]})
        self.assertEqual(response.status, 200)
        await response.read()
        self.assertIsNone(self.db.get_file("/same.txt"))
        self.assertIsNotNone(self.db.get_file("/docs/same.txt"))

    async def test_known_limitation_conflict_upsert_returns_wrong_chunk_parent(self):
        first = self.db.upsert_file("/same.bin", "same.bin", "/", size=8)
        second = self.db.upsert_file("/same.bin", "same.bin", "/", size=9)
        self.assertGreater(first, 0)
        self.assertEqual(second, 0)
        self.db.upsert_chunk(second, 0, 1, 9)
        self.assertEqual(self.db.get_file("/same.bin")["id"], first)
        self.assertEqual(self.db.get_chunks_by_file_id(first), [])
        self.assertEqual(len(self.db.get_chunks_by_file_id(second)), 1)

    async def test_known_limitation_chunked_overwrite_downloads_old_data(self):
        engine = self.engine()
        self.config.chunk_size_mb = 1
        first_payload = b"A" * (1024 * 1024 + 31)
        second_payload = b"B" * len(first_payload)
        local = self.root / "overwrite.bin"
        local.write_bytes(first_payload)
        self.assertIsNotNone(await engine.upload_file(str(local), "/overwrite.bin"))
        first_record = self.db.get_file("/overwrite.bin")
        first_chunks = self.db.get_chunks_by_file_id(first_record["id"])
        local.write_bytes(second_payload)
        self.assertIsNotNone(await engine.upload_file(str(local), "/overwrite.bin"))
        second_record = self.db.get_file("/overwrite.bin")
        self.assertEqual(second_record["is_uploaded"], 1)
        self.assertEqual(self.db.get_chunks_by_file_id(second_record["id"]), first_chunks)
        dest = self.root / "overwritten-download.bin"
        self.assertTrue(await engine.download_file_record(second_record, str(dest)))
        self.assertEqual(dest.read_bytes(), first_payload)
        self.assertNotEqual(dest.read_bytes(), second_payload)

    async def test_known_limitation_missing_chunk_download_accepts_first_part(self):
        transport = MemoryTransport()
        transport.payloads[1] = b"part-one"
        engine = self.engine(transport)
        file_id = self.db.upsert_file(
            "/archive.bin", "archive.bin", "/", size=16,
            telegram_msg_id=1, is_uploaded=True, chunk_count=2,
        )
        self.db.upsert_chunk(file_id, 0, 1, 8)
        record = self.db.get_file("/archive.bin")
        dest = self.root / "archive.bin"
        self.assertTrue(await engine.download_file_record(record, str(dest)))
        self.assertEqual(dest.read_bytes(), b"part-one")
        self.assertLess(dest.stat().st_size, record["size"])

    async def test_known_limitation_delete_does_not_delete_remote_messages(self):
        engine = self.engine()
        self.cached_record("/delete.txt", PAYLOAD)
        self.db.upsert_file("/delete.txt", "delete.txt", "/", size=len(PAYLOAD),
                            telegram_msg_id=1, is_uploaded=True)
        client = await self.dashboard(engine)
        response = await client.post("/api/delete", auth=AUTH,
                                     json={"filename": "delete.txt"})
        self.assertEqual(response.status, 200)
        self.assertTrue((await response.json())["success"])
        self.assertIsNone(self.db.get_file("/delete.txt"))
        engine.client.delete_messages.assert_not_awaited()


class ProbeResult(unittest.TextTestResult):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.outcomes = []

    def addSuccess(self, test):
        super().addSuccess(test)
        name = test._testMethodName.removeprefix("test_")
        self.outcomes.append({"case": name, "status": "passed",
                              "kind": "known_limitation" if name.startswith("known_limitation") else "functional"})

    def addFailure(self, test, err):
        super().addFailure(test, err)
        self.outcomes.append({"case": test._testMethodName, "status": "failed",
                              "error_type": err[0].__name__})

    def addError(self, test, err):
        super().addError(test, err)
        self.outcomes.append({"case": test._testMethodName, "status": "error",
                              "error_type": err[0].__name__})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report", type=Path, default=LAB / "build/report.json")
    args = parser.parse_args()
    (LAB / "build").mkdir(exist_ok=True)
    old_tempdir = tempfile.tempdir
    try:
        with tempfile.TemporaryDirectory(prefix="run-", dir=LAB / "build") as run_dir:
            tempfile.tempdir = run_dir
            suite = unittest.defaultTestLoader.loadTestsFromTestCase(CyDriveProbes)
            # Do not store verbose upstream paths or synthetic auth in report.
            with contextlib.redirect_stdout(io.StringIO()):
                result = unittest.TextTestRunner(verbosity=2, resultclass=ProbeResult).run(suite)
    finally:
        tempfile.tempdir = old_tempdir
    report = {
        "upstream_commit": "1f6169f9cb274c7f51a483d983c656e2498db2b4",
        "python": platform.python_version(),
        "scope": "real upstream SQLite/cache/WebDAV/dashboard code; synthetic Telegram transport only",
        "telegram_integration": "not_run_no_credentials",
        "passed": result.wasSuccessful(),
        "tests_run": result.testsRun,
        "cases": result.outcomes,
    }
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps({"passed": result.wasSuccessful(), "tests_run": result.testsRun}))
    return 0 if result.wasSuccessful() else 1


if __name__ == "__main__":
    raise SystemExit(main())
