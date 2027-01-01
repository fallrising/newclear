"""Exercise the real verifier on disposable copies of the pinned snapshot."""

import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest


LAB = Path(__file__).resolve().parents[1]
VERIFY = LAB / "scripts/verify_snapshot.py"


class SnapshotTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="demolab-snapshot-")
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        shutil.copy2(LAB / "upstream.lock.json", self.root / "upstream.lock.json")
        self.vendor = self.root / "vendor/demolab"
        shutil.copytree(LAB / "vendor/demolab", self.vendor)

    def check(self, expected, message=None):
        result = subprocess.run([sys.executable, "-B", str(VERIFY), "--root", str(self.root)],
                                text=True, capture_output=True, timeout=10)
        self.assertEqual(result.returncode, expected, result.stdout + result.stderr)
        if message:
            self.assertIn(message, result.stderr)
        self.assertNotIn("Traceback", result.stderr)
        return result

    def test_original_passes_and_stays_read_only(self):
        before = {p.relative_to(self.root): (p.read_bytes(), p.stat().st_mode)
                  for p in self.root.rglob("*") if p.is_file()}
        result = self.check(0)
        self.assertIn("Verified 22 files", result.stdout)
        after = {p.relative_to(self.root): (p.read_bytes(), p.stat().st_mode)
                 for p in self.root.rglob("*") if p.is_file()}
        self.assertEqual(before, after)

    def test_changed_content_is_rejected(self):
        path = self.vendor / "skills/deep-research/SKILL.md"
        content = path.read_bytes()
        path.write_bytes(content.replace(b"Deep Research", b"Fake Research", 1))
        self.check(1, "SHA256 mismatch")

    def test_missing_file_is_rejected(self):
        (self.vendor / "LICENSE").unlink()
        self.check(1, "missing=['LICENSE']")

    def test_extra_hidden_file_is_rejected(self):
        (self.vendor / ".unexpected").write_text("unexpected\n", encoding="utf-8")
        self.check(1, "extra=['.unexpected']")

    @unittest.skipUnless(os.name == "posix", "POSIX symlink semantics required")
    def test_file_symlink_is_rejected(self):
        license_path = self.vendor / "LICENSE"
        outside = self.root / "license.txt"
        shutil.copy2(license_path, outside)
        license_path.unlink()
        license_path.symlink_to(outside)
        self.check(1, "symlink is forbidden: LICENSE")

    @unittest.skipUnless(os.name == "posix", "POSIX symlink semantics required")
    def test_directory_symlink_is_rejected(self):
        path = self.vendor / "skills/deep-research"
        outside = self.root / "external-skill"
        path.rename(outside)
        path.symlink_to(outside, target_is_directory=True)
        self.check(1, "symlink is forbidden: skills/deep-research")

    @unittest.skipUnless(os.name == "posix", "POSIX executable bits required")
    def test_executable_mode_drift_is_rejected(self):
        path = self.vendor / "LICENSE"
        path.chmod(path.stat().st_mode | 0o100)
        self.check(1, "executable mode mismatch: LICENSE")

    def test_malformed_lock_is_rejected_cleanly(self):
        (self.root / "upstream.lock.json").write_text("{broken", encoding="utf-8")
        self.check(1, "Snapshot verification failed:")

    def test_escaping_path_is_rejected(self):
        path = self.root / "upstream.lock.json"
        lock = json.loads(path.read_text(encoding="utf-8"))
        lock["files"][0]["path"] = "../outside"
        path.write_text(json.dumps(lock), encoding="utf-8")
        self.check(1, "unsafe locked path")


if __name__ == "__main__":
    unittest.main()
