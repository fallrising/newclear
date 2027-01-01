"""Offline invariants only. Docker/HTTP/SSH/VNC acceptance lives in make integration."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
from unittest.mock import patch

from lab import Lab, LabError, password_record


class LabTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.root = Path(self.temporary.name)
        self.lab = Lab(self.root)
        source = Path(__file__).resolve().parents[1]
        for name in ("compose.yaml", "compose.private.yaml", "upstream-lock.json"):
            shutil.copyfile(source / name, self.root / name)

    def tearDown(self):
        self.temporary.cleanup()

    def test_init_is_private_and_reentrant(self):
        self.lab.init()
        before = {p.name: p.read_bytes() for p in self.lab.state.iterdir()}
        self.assertEqual(self.lab.state.stat().st_mode & 0o777, 0o700)
        for path in self.lab.state.iterdir():
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)
        self.lab.init()
        self.assertEqual(before, {p.name: p.read_bytes() for p in self.lab.state.iterdir()})
        self.assertTrue(self.lab.load().meta["project"].startswith("guaclab-"))

    def test_unsafe_state_and_changed_environment_fail_closed(self):
        self.lab.init()
        path = self.lab.state / "web.env"
        original = path.read_text()
        path.write_text(original + "GUACD_HOSTNAME=external\n")
        with self.assertRaises(LabError):
            self.lab.load()
        path.write_text(original)
        path.chmod(0o644)
        with self.assertRaises(LabError):
            self.lab.load()

    def test_state_symlinks_are_rejected(self):
        outside = self.root / "outside"
        outside.mkdir()
        self.lab.state.symlink_to(outside, target_is_directory=True)
        with self.assertRaises(LabError):
            self.lab.init()
        self.assertEqual(list(outside.iterdir()), [])

    def test_credential_symlink_is_rejected(self):
        self.lab.init()
        credential = self.lab.state / "credentials.json"
        outside = self.root / "outside.json"
        credential.rename(outside)
        credential.symlink_to(outside)
        with self.assertRaises(LabError):
            self.lab.load()

    def test_invalid_project_cannot_reach_docker(self):
        self.lab.init()
        self.lab.meta["project"] = "someone-elses-project"
        self.lab.save_meta()
        with patch.object(self.lab, "docker") as docker:
            with self.assertRaises(LabError):
                self.lab.down()
            docker.assert_not_called()

    def test_reset_requires_exact_project_before_any_docker_call(self):
        self.lab.init()
        with patch.object(self.lab, "docker") as docker:
            with self.assertRaises(LabError):
                self.lab.reset("yes")
            docker.assert_not_called()
        self.assertTrue(self.lab.state.exists())

    def test_port_change_does_not_rotate_credentials(self):
        self.lab.init()
        before = (self.lab.state / "credentials.json").read_bytes()
        with self.assertRaises(LabError):
            self.lab.init(18081)
        self.assertEqual(before, (self.lab.state / "credentials.json").read_bytes())

    def test_default_network_policy_rejects_exposure(self):
        self.lab.check()
        path = self.root / "compose.yaml"
        config = json.loads(path.read_text())
        config["services"]["guacd"]["ports"] = ["4822:4822"]
        path.write_text(json.dumps(config))
        with self.assertRaises(LabError):
            self.lab.check()

    def test_subprocess_failure_does_not_expose_body(self):
        self.lab.init()
        secret = self.lab.credentials["admin"]
        result = subprocess.CompletedProcess([], 7, secret, secret)
        with patch("subprocess.run", return_value=result):
            with self.assertRaises(LabError) as error:
                self.lab.run(["false"], "Synthetic failure")
        self.assertNotIn(secret, str(error.exception))
        self.assertIn("exit 7", str(error.exception))

    def test_official_default_password_format_interoperability(self):
        salt = bytes.fromhex("FE24ADC5E11E2B25288D1704ABE67A79E342ECC26064CE69C5B3177795A82264")
        digest, _ = password_record("guacadmin", salt)
        self.assertEqual(digest.upper(), "CA458A7D494E3BE824F5E1E175A1556C0F8EEF2C2D7DF3633BEC4A29C4411960")

    def test_remote_docker_is_rejected_without_calling_context(self):
        with patch.dict(os.environ, {"DOCKER_HOST": "ssh://host.example"}), \
             patch("shutil.which", return_value="/usr/bin/docker"), \
             patch.object(self.lab, "run") as run:
            with self.assertRaises(LabError):
                self.lab.docker()
            run.assert_not_called()


if __name__ == "__main__":
    unittest.main()
