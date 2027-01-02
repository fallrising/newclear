import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from lab import ROOT


def cli(*args):
    return subprocess.run([sys.executable, ROOT / "lab.py", *args],
                          text=True, capture_output=True, cwd=ROOT.parent)


class Trial(unittest.TestCase):
    def test_blind_prompts(self):
        outputs = [cli("prompt", h) for h in ("claude", "codex", "chatgpt")]
        self.assertTrue(all(p.returncode == 0 for p in outputs))
        self.assertEqual(len({p.stdout.splitlines()[0] for p in outputs}), 3)
        self.assertEqual(len({p.stdout.partition("\n")[2] for p in outputs}), 1)
        self.assertIn("6 | 外部 issue", outputs[0].stdout)
        self.assertNotIn('"line":', outputs[0].stdout)

    def test_control(self):
        result = cli("check", ROOT / "expected.json")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("1/1", result.stdout)

    def test_mixed_batch(self):
        control = ROOT / "expected.json"
        raw = control.read_text(encoding="utf8")
        for change, field in [
            ({"version": "demo-v1"}, "$.version"),
            ({"remote": {"line": 6, "value": "verified"}}, "$.remote.value"),
            ({"start": {"line": 2, "value": "queue inspect"}}, "$.start.line"),
            ({"access": {"line": 4.0, "value": "read-only"}}, "$.access.line"),
            ({"extra": "x"}, "$.extra"),
            ({"start": None}, "$.start"),
        ]:
            with self.subTest(field=field), tempfile.TemporaryDirectory() as folder:
                bad = Path(folder) / "bad.json"
                bad.write_text(json.dumps(json.loads(raw) | change), encoding="utf8")
                result = cli("check", bad, control)
                self.assertEqual(result.returncode, 1)
                self.assertIn(field, result.stdout)
                self.assertIn("1/2", result.stdout)

    def test_invalid_inputs(self):
        with tempfile.TemporaryDirectory() as folder:
            bad = Path(folder) / "bad.json"
            for raw in ['{"version":1,"version":2}', '{', '{}']:
                bad.write_text(raw, encoding="utf8")
                result = cli("check", bad, Path(folder) / "missing.json")
                self.assertEqual(result.returncode, 1)
                self.assertIn("0/2", result.stdout)
