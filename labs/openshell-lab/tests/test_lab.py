import hashlib
import json
from pathlib import Path
import shutil
import tempfile
import unittest
from unittest.mock import patch

import prepare
import run


ROOT = Path(__file__).resolve().parents[1]


class OpenShellLabTests(unittest.TestCase):
    def copy_inputs(self, target):
        for name in ("upstream.lock.json", "fixtures", "vendor"):
            source = ROOT / name
            if source.is_dir():
                shutil.copytree(source, target / name)
            else:
                shutil.copy2(source, target / name)

    def test_exact_release_asset_and_notice(self):
        lock = prepare.verify_lock(ROOT)
        self.assertEqual(lock["version"], "0.1.14")
        self.assertEqual(lock["commit"], "7cccb5afd881b06427c0aa0f053f8e429befd348")
        self.assertEqual(prepare.verify_binary(ROOT).name, "openshell")

    def test_binary_and_lock_pollution_are_rejected(self):
        with tempfile.TemporaryDirectory(prefix=".test-pin-", dir=ROOT) as temp:
            root = Path(temp)
            self.copy_inputs(root)
            (root / ".upstream").mkdir()
            binary = root / ".upstream/openshell"
            binary.write_bytes(b"synthetic executable pollution")
            binary.chmod(0o700)
            with self.assertRaisesRegex(prepare.LabError, "Binary checksum"):
                prepare.verify_binary(root)
            lock_path = root / "upstream.lock.json"
            lock = json.loads(lock_path.read_text())
            lock["artifact"]["binary_sha256"] = hashlib.sha256(binary.read_bytes()).hexdigest()
            lock_path.write_text(json.dumps(lock))
            with self.assertRaisesRegex(prepare.LabError, "Pinned lock"):
                prepare.verify_binary(root)

    def test_fixture_pollution_prevents_any_subprocess(self):
        with tempfile.TemporaryDirectory(prefix=".test-fixture-", dir=ROOT) as temp:
            root = Path(temp)
            self.copy_inputs(root)
            (root / ".upstream").mkdir()
            shutil.copy2(prepare.verify_binary(ROOT), root / ".upstream/openshell")
            policy = root / "fixtures/minimal.yaml"
            policy.write_text(policy.read_text() + "unknown: true\n")
            with patch.object(run.subprocess, "run", side_effect=AssertionError("must not execute")):
                with self.assertRaisesRegex(prepare.LabError, "Fixture checksum"):
                    run.run_lab(root)
            self.assertFalse(any(root.glob(".lab-run-*")))

    def test_verified_archive_prepares_without_network(self):
        with tempfile.TemporaryDirectory(prefix=".test-prepare-", dir=ROOT) as temp:
            root = Path(temp)
            self.copy_inputs(root)
            with patch.object(prepare, "download_archive", side_effect=AssertionError("must not download")):
                result = prepare.prepare(root, archive=prepare.archive_path(ROOT))
            self.assertFalse(result["downloaded"])
            self.assertEqual(prepare.verify_binary(root).read_bytes(), prepare.verify_binary(ROOT).read_bytes())
            self.assertEqual(sorted(path.name for path in (root / ".upstream").iterdir()), sorted([prepare.ARCHIVE_NAME, "openshell"]))

    def test_corrupt_archive_cannot_replace_a_prepared_binary(self):
        with tempfile.TemporaryDirectory(prefix=".test-archive-", dir=ROOT) as temp:
            root = Path(temp)
            self.copy_inputs(root)
            (root / ".upstream").mkdir()
            shutil.copy2(prepare.verify_binary(ROOT), root / ".upstream/openshell")
            bad = root / "synthetic-bad.tar.gz"
            bad.write_bytes(b"not an official release archive")
            with self.assertRaisesRegex(prepare.LabError, "Archive (size|checksum)"):
                prepare.prepare(root, archive=bad)
            self.assertEqual(prepare.verify_binary(root).read_bytes(), prepare.verify_binary(ROOT).read_bytes())
            self.assertEqual([path.name for path in (root / ".upstream").iterdir()], ["openshell"])

    def test_real_cli_cases_repeat_and_cleanup(self):
        with tempfile.TemporaryDirectory(prefix=".test-runs-", dir=ROOT) as temp:
            parent = Path(temp)
            with patch.object(prepare, "download_archive", side_effect=AssertionError("runtime must not download")):
                first = run.run_lab(ROOT, temporary_parent=parent)
                self.assertEqual(run.run_lab(ROOT, temporary_parent=parent), first)
            self.assertEqual(first["case_count"], 10)
            self.assertEqual(first["cli_invocations"], 21)
            self.assertTrue(all(case["gateway_override_identical"] for case in first["cases"]))
            self.assertEqual(list(parent.iterdir()), [])
            self.assertNotIn(str(ROOT), json.dumps(first))

    def test_isolated_child_environment_omits_ambient_keys(self):
        with tempfile.TemporaryDirectory(prefix=".test-env-", dir=ROOT) as temp:
            with patch.dict("os.environ", {"DEEPSEEK_API_KEY": "synthetic-not-a-key", "OPENSHELL_GATEWAY": "synthetic-ambient"}):
                env = run.child_environment(Path(temp))
            self.assertNotIn("DEEPSEEK_API_KEY", env)
            self.assertNotIn("OPENSHELL_GATEWAY", env)
            self.assertEqual(env["OPENSHELL_TELEMETRY_ENABLED"], "false")
            self.assertEqual(Path(env["HOME"]).parent, Path(temp))


if __name__ == "__main__":
    unittest.main()
