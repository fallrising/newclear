import base64
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import Mock

from visual.gui_mcp import call


class ToolBoundaryTests(unittest.TestCase):
    def test_bad_coordinates_never_execute(self):
        run = Mock()
        for args in ({"x": -1, "y": 0}, {"x": 1024, "y": 0},
                     {"x": True, "y": 0}, {"x": 1, "y": 1, "extra": 1}):
            with self.assertRaises(ValueError):
                call("click", args, None, run)
        run.assert_not_called()

    def test_type_is_literal_argument(self):
        run = Mock()
        call("type_text", {"text": "--help; echo hello"}, None, run)
        self.assertEqual(run.call_args.args[0][-2:], ["--", "--help; echo hello"])
        self.assertNotIn("shell", run.call_args.kwargs)

    def test_bad_text_and_unknown_tool(self):
        run = Mock()
        for name, args in (("type_text", {"text": "bad\ntext"}),
                           ("type_text", {"text": "x" * 65}),
                           ("exec", {"cmd": "anything"})):
            with self.assertRaises(ValueError):
                call(name, args, None, run)
        run.assert_not_called()

    def test_image_and_invalid_image(self):
        png = b"\x89PNG\r\n\x1a\nfixture"
        run = Mock(return_value=subprocess.CompletedProcess([], 0, stdout=png))
        result = call("screenshot", {}, None, run)
        self.assertEqual(base64.b64decode(result["content"][0]["data"]), png)
        run.return_value.stdout = b"invalid"
        with self.assertRaises(ValueError):
            call("screenshot", {}, None, run)

    def test_status_only_owned_marker(self):
        with tempfile.TemporaryDirectory() as temp:
            marker = Path(temp) / "marker"
            self.assertIn("Waiting", str(call("fixture_status", {}, marker)))
            marker.write_text("LAB_GUI_OK")
            self.assertIn("LAB_GUI_OK", str(call("fixture_status", {}, marker)))
