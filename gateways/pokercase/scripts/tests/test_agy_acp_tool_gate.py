import copy
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from agy_acp_tool_gate import permit_fixture_once


class PermissionGateTests(unittest.TestCase):
    def setUp(self):
        self.params = {
            "sessionId": "session",
            "toolCall": {"toolCallId": "call", "name": "mcp_fixture_read_fixture", "title": "Display text", "rawInput": {"path": "fixture.txt", "toolSummary": "Display summary"}},
            "options": [
                {"kind": "allow_always", "optionId": "always"},
                {"kind": "allow_once", "optionId": "once"},
                {"kind": "reject_once", "optionId": "deny"},
            ],
        }

    def permit(self, data, ids=("call",), consumed=False):
        return permit_fixture_once(data, "session", ids, consumed)

    def test_only_once_after_announcement(self):
        self.assertEqual(self.permit(self.params), "once")
        self.assertIsNone(self.permit(self.params, ("other",)))
        self.assertIsNone(self.permit(self.params, consumed=True))

    def test_wrong_session_identity_or_model_supplied_labels(self):
        for updates in (
            {"name": "run_command mcp(fixture/read_fixture)"},
            {"name": "other/read_fixture", "title": "mcp_fixture_read_fixture"},
            {"name": None, "rawInput": {"path": "fixture.txt", "toolSummary": "mcp_fixture_read_fixture"}},
            {"toolName": "other/read_fixture"},
            {"toolCallId": []},
        ):
            with self.subTest(updates=updates):
                datum = copy.deepcopy(self.params)
                datum["toolCall"].update(updates)
                self.assertIsNone(self.permit(datum))
        self.assertIsNone(self.permit({**self.params, "sessionId": "other"}))

    def test_input_and_options_fail_closed(self):
        for raw in (
            {"path": "../fixture.txt", "toolSummary": "fixture.txt"},
            {"path": "fixture.txt"},
            {"path": "fixture.txt", "toolSummary": "x", "recursive": True},
            {"path": "fixture.txt", "toolSummary": []},
            {"path": "fixture.txt", "toolSummary": "x" * 4097},
            'fixture.txt',
            None,
        ):
            with self.subTest(raw=raw):
                self.assertIsNone(self.permit({**self.params, "toolCall": {**self.params["toolCall"], "rawInput": raw}}))
        for options in (
            [{"kind": "allow_always", "optionId": "always"}],
            [{"kind": "allow_once", "optionId": "x"}, {"kind": "allow_always", "optionId": "x"}],
            [{"kind": "allow_once", "optionId": "one"}, {"kind": "allow_once", "optionId": "two"}],
            [{"kind": "allow_once", "optionId": ""}],
            [None],
        ):
            with self.subTest(options=options):
                self.assertIsNone(self.permit({**self.params, "options": options}))


if __name__ == "__main__":
    unittest.main()
