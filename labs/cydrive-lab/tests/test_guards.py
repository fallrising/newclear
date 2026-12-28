"""Exercise source verification against real disposable Git checkouts."""
from pathlib import Path
import subprocess
import tempfile
import unittest

from lab import source_path
from lab_support import LOCK, ROOT, verify_source


class SourceGuards(unittest.TestCase):
    def test_pinned_source_and_tampering(self):
        source = source_path()
        verify_source(source)
        with tempfile.TemporaryDirectory(dir=ROOT / "build") as directory:
            clone = Path(directory) / "source"
            subprocess.run(["git", "clone", "--shared", "--quiet", str(source), str(clone)], check=True)
            verify_source(clone)
            license_file = clone / "LICENSE"
            original = license_file.read_bytes()
            license_file.write_bytes(b"changed")
            with self.assertRaisesRegex(RuntimeError, "dirty"):
                verify_source(clone)
            license_file.write_bytes(original)
            unexpected = clone / "unexpected-file"
            unexpected.write_text("synthetic")
            with self.assertRaisesRegex(RuntimeError, "dirty"):
                verify_source(clone)
            unexpected.unlink()
            tree = subprocess.check_output(["git", "-C", str(clone), "rev-parse", "HEAD^{tree}"], text=True).strip()
            alternate = subprocess.check_output([
                "git", "-C", str(clone), "-c", "user.name=Lab", "-c", "user.email=lab@example.invalid",
                "commit-tree", tree, "-m", "Synthetic alternate revision",
            ], text=True).strip()
            self.assertNotEqual(alternate, LOCK["commit"])
            subprocess.run(["git", "-C", str(clone), "checkout", "--quiet", "--detach", alternate], check=True)
            with self.assertRaisesRegex(RuntimeError, "commit mismatch"):
                verify_source(clone)


if __name__ == "__main__":
    unittest.main()
