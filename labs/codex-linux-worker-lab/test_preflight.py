import contextlib
import io
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import preflight


class PreflightTests(unittest.TestCase):
    def run_probe(self, script, uid=1000):
        with tempfile.TemporaryDirectory() as directory:
            executable = Path(directory) / "codex"
            executable.write_text("#!/bin/sh\n" + script)
            executable.chmod(0o700)
            with patch.object(preflight.platform, "system", return_value="Linux"), \
                    patch.object(preflight.os, "geteuid", return_value=uid), \
                    patch.dict(os.environ, {"PATH": directory}):
                output = io.StringIO()
                with contextlib.redirect_stdout(output):
                    code = preflight.main()
            self.assertNotIn("SYNTHETIC_SECRET", output.getvalue())
            return code, json.loads(output.getvalue())

    def test_all_success(self):
        code, report = self.run_probe("echo SYNTHETIC_SECRET; exit 0")
        self.assertEqual(code, 0)
        self.assertTrue(all(report.values()))

    def test_optional_feature_unavailable(self):
        code, report = self.run_probe('case "$1" in remote-control) exit 1;; *) exit 0;; esac')
        self.assertEqual(code, 0)
        self.assertFalse(report["remote_control_help"])

    def test_login_failure(self):
        code, report = self.run_probe('case "$1" in login) exit 1;; *) exit 0;; esac')
        self.assertEqual(code, 1)
        self.assertFalse(report["local_login_status"])

    def test_failed_version(self):
        code, report = self.run_probe("exit 1")
        self.assertEqual(code, 1)
        self.assertFalse(report["cli_version_command"])

    def test_root_never_executes(self):
        with patch.object(preflight, "succeeds") as call:
            code, report = self.run_probe("exit 0", uid=0)
        self.assertEqual(code, 1)
        self.assertFalse(report["non_root"])
        call.assert_not_called()

    def test_missing_binary(self):
        with patch.object(preflight.platform, "system", return_value="Linux"), \
                patch.object(preflight.os, "geteuid", return_value=1000), \
                patch.object(preflight.shutil, "which", return_value=None):
            self.assertFalse(preflight.probe()["cli_version_command"])

    def test_timeout(self):
        with patch.object(preflight.subprocess, "run", side_effect=subprocess.TimeoutExpired("codex", 10)):
            self.assertFalse(preflight.succeeds("codex", "--version"))

    def test_non_linux(self):
        with patch.object(preflight.platform, "system", return_value="Darwin"), \
                patch.object(preflight, "succeeds") as call:
            report = preflight.probe()
        self.assertFalse(report["linux"])
        call.assert_not_called()
