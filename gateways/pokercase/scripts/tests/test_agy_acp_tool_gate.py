import copy
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from agy_acp_tool_gate import fixture_callback_matches, permit_fixture_once, summarize_mcp_ingress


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


class IngressTests(unittest.TestCase):
    def test_mcp_metadata_does_not_change_tool_or_arguments(self):
        exact = {"name": "read_fixture", "arguments": {"path": "fixture.txt"}}
        with_meta = {**exact, "_meta": {"progressToken": "private"}}
        self.assertTrue(fixture_callback_matches(exact))
        self.assertTrue(fixture_callback_matches(with_meta))
        summary = summarize_mcp_ingress({"method": "tools/call", "params": with_meta})
        self.assertTrue(summary["only_extra_is_mcp_meta"])
        self.assertTrue(summary["accepted"])
        self.assertNotIn("private", repr(summary))
        for params in (
            {**exact, "_meta": "not an object"},
            {**with_meta, "extra": True},
            {**with_meta, "arguments": {"path": "fixture.txt", "toolSummary": "extra"}},
            {**with_meta, "arguments": {"path": "../fixture.txt"}},
            {**with_meta, "name": "other"},
        ):
            with self.subTest(params=params):
                self.assertFalse(fixture_callback_matches(params))

    def test_discovery_does_not_count_as_call(self):
        self.assertEqual(summarize_mcp_ingress({"method": "tools/list", "id": "hidden"}), {"method": "tools/list"})
        self.assertEqual(summarize_mcp_ingress({"method": ["tools/call"]}), {"method": "other"})

    def test_call_arrival_distinct_from_argument_acceptance(self):
        def summary(args):
            return summarize_mcp_ingress({"method": "tools/call", "params": {"name": "read_fixture", "arguments": args}})

        exact = summary({"path": "fixture.txt"})
        self.assertTrue(exact["exact_params"])
        extra_summary = summary({"path": "fixture.txt", "toolSummary": "not logged"})
        self.assertEqual(extra_summary["method"], "tools/call")
        self.assertFalse(extra_summary["exact_params"])
        self.assertTrue(extra_summary["path_matches"])
        self.assertTrue(extra_summary["summary_string"])
        self.assertNotIn("not logged", repr(extra_summary))
        unexpected = summary({"path": "not logged", "private key": "not logged"})
        self.assertFalse(unexpected["path_matches"])
        self.assertIsNone(unexpected["argument_keys"])
        self.assertNotIn("private key", repr(unexpected))
        self.assertNotIn("not logged", repr(unexpected))


if __name__ == "__main__":
    unittest.main()
