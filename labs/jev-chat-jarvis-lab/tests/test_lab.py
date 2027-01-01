"""Contract tests. All texts, identities and model doubles are synthetic."""
import contextlib
from dataclasses import replace
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import threading
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from lab import ROOT, demo, verify_upstream
from local_decider import LocalDecider, LocalModelError, choice_distribution, letter_ids, model_files
from upstream import chat_context
from workflow import DESTINATION, INTENTS, MemoryDraft, Projection, SyntheticProvider, Workflow


class WorkflowTests(unittest.TestCase):
    def setUp(self):
        self.workflow = Workflow()
        self.observation = self.workflow.observe("synthetic-app", "chat-a", "synthetic raw secret", "synthetic private background")
        self.projection = Projection(self.observation, "approved summary", DESTINATION, True)
        self.decision = {"intent": "status", "confidence": 0.9, "risk": 2}
        self.provider = SyntheticProvider()

    def request(self):
        return self.workflow.request(self.observation, self.decision, self.projection, self.provider)

    def test_01_approved_projection_and_readback_preserve_draft(self):
        result = self.request()
        target = MemoryDraft("synthetic-app", "chat-a", "existing draft: ")
        self.assertTrue(self.workflow.apply(result, target))
        self.assertEqual(target.value, "existing draft: " + result.candidates[0])
        self.assertEqual(self.provider.received, ["approved summary"])
        audit = json.dumps(self.workflow.audit)
        for hidden in (self.observation.text, self.observation.context, self.projection.text, result.candidates[0]):
            self.assertNotIn(hidden, audit)

    def test_02_missing_unknown_and_invalid_scores_review_without_calls(self):
        invalid = [None, {}, {"intent": "new_intent"}, {"intent": []}, {"intent": {}},
                   {"intent": "status", "confidence": 0.9}]
        for key in ("confidence", "risk"):
            invalid.extend({**self.decision, key: value} for value in
                           (None, True, "0", float("nan"), float("inf"), -1, 10 ** 1000))
        invalid += [{**self.decision, "confidence": 0.64}, {**self.decision, "risk": 7}]
        for decision in invalid:
            with self.subTest(decision_type=type(decision).__name__):
                result = self.workflow.request(self.observation, decision, self.projection, self.provider)
                self.assertEqual(result.status, "review")
        self.assertEqual(self.provider.calls, 0)

    def test_03_unapproved_destination_and_projection_review_without_calls(self):
        projections = [replace(self.projection, approved=False), replace(self.projection, approved=1),
                       replace(self.projection, destination="https://synthetic.invalid"),
                       replace(self.projection, text=""), replace(self.projection, text="x" * 2049)]
        for projection in projections:
            self.assertEqual(self.workflow.request(self.observation, self.decision, projection, self.provider).status, "review")
        self.assertEqual(self.provider.calls, 0)

    def test_04_input_context_and_same_text_other_conversation_invalidate(self):
        changes = [("synthetic-app", "chat-a", "changed", "background", "1"),
                   ("synthetic-app", "chat-a", self.observation.text, "changed context", "2"),
                   ("synthetic-app", "chat-b", self.observation.text, self.observation.context, "1"),
                   ("other-app", "chat-a", self.observation.text, self.observation.context, "1")]
        for args in changes:
            with self.subTest(target=args[:2]):
                self.setUp()
                self.workflow.observe(*args)
                self.assertEqual(self.request().status, "stale")
                self.assertEqual(self.provider.calls, 0)

    def test_05_projection_cannot_be_reused_for_new_revision(self):
        new = self.workflow.observe("synthetic-app", "chat-a", self.observation.text, self.observation.context, "2")
        result = self.workflow.request(new, self.decision, self.projection, self.provider)
        self.assertEqual(result.status, "stale")
        self.assertEqual(self.provider.calls, 0)

    def test_06_inflight_provider_result_is_discarded_after_revision_changes(self):
        started, release = threading.Event(), threading.Event()
        results = []

        class SlowProvider:
            def generate(self, projection):
                started.set()
                if not release.wait(3):
                    raise RuntimeError("test_timeout")
                return ["late synthetic candidate"]

        worker = threading.Thread(target=lambda: results.append(self.workflow.request(
            self.observation, self.decision, self.projection, SlowProvider())), daemon=True)
        worker.start()
        try:
            self.assertTrue(started.wait(3))
            self.workflow.observe("synthetic-app", "chat-a", "new input")
        finally:
            release.set()
            worker.join(3)
        self.assertFalse(worker.is_alive())
        self.assertEqual(results[0].status, "stale")
        self.assertFalse(self.workflow.apply(results[0], MemoryDraft("synthetic-app", "chat-a")))

    def test_07_wrong_target_and_stale_result_never_write(self):
        result = self.request()
        other = MemoryDraft("synthetic-app", "chat-b", "untouched")
        self.assertFalse(self.workflow.apply(result, other))
        self.assertEqual(other.value, "untouched")
        target = MemoryDraft("synthetic-app", "chat-a", "untouched")
        self.workflow.observe("synthetic-app", "chat-a", "next")
        self.assertFalse(self.workflow.apply(result, target))
        self.assertEqual(target.value, "untouched")

    def test_08_partial_write_does_not_count_as_success(self):
        class PartialDraft(MemoryDraft):
            def write(self, text):
                self.value = text[:-1]
        result = self.request()
        self.assertFalse(self.workflow.apply(result, PartialDraft("synthetic-app", "chat-a")))
        self.assertEqual(self.workflow.audit[-1]["event"], "write_unconfirmed")

    def test_09_target_change_during_read_blocks_write_and_during_write_fails_receipt(self):
        workflow = self.workflow
        class MovingRead(MemoryDraft):
            writes = 0
            def read(self):
                workflow.observe("synthetic-app", "chat-b", "next")
                self.conversation = "chat-b"
                return self.value
            def write(self, text):
                self.writes += 1
        result = self.request()
        target = MovingRead("synthetic-app", "chat-a")
        self.assertFalse(workflow.apply(result, target))
        self.assertEqual(target.writes, 0)
        self.setUp()
        class MovingWrite(MemoryDraft):
            def write(self, text):
                self.value = text
                self.conversation = "chat-b"
        self.assertFalse(self.workflow.apply(self.request(), MovingWrite("synthetic-app", "chat-a")))

    def test_10_provider_errors_and_bad_candidates_do_not_leak_content(self):
        class Failing:
            def generate(self, projection):
                raise RuntimeError("synthetic secret exception body")
        result = self.workflow.request(self.observation, self.decision, self.projection, Failing())
        self.assertEqual(result.status, "error")
        self.assertNotIn("synthetic secret", json.dumps(self.workflow.audit))
        for value in (None, [], [""], ["x"] * 6, ["x" * 1025], "x"):
            provider = SimpleNamespace(generate=lambda projection, value=value: value)
            self.assertEqual(self.workflow.request(self.observation, self.decision, self.projection, provider).status, "review")


class UpstreamAndCliTests(unittest.TestCase):
    def test_11_fixed_source_integrity_and_tamper_detection(self):
        self.assertEqual(set(verify_upstream()), {"chat_context.py", "LICENSE", "NOTICE"})
        with tempfile.TemporaryDirectory() as temporary:
            copy = Path(temporary) / "upstream"
            shutil.copytree(ROOT / "upstream", copy)
            with (copy / "chat_context.py").open("ab") as stream:
                stream.write(b"\n# altered\n")
            with self.assertRaisesRegex(ValueError, "upstream_integrity_failed"):
                verify_upstream(copy)

    def test_12_quotes_remain_attached_background(self):
        records = [("synthetic reply", "them", "speaker", "synthetic quoted text", "quoted speaker", "")]
        text = chat_context.context_text(records, 0)
        self.assertIn("不是新发言", text)
        self.assertIn("synthetic quoted text", text)
        self.assertIn("quoted speaker", text)

    def test_13_disjoint_frame_does_not_invent_continuity(self):
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary) / "synthetic.json"
            store = chat_context.Conversations(path)
            store.observe("synthetic", [("old", "them", "")])
            store.observe("synthetic", [("gap", "them", "")])
            messages, _ = store.observe("synthetic", [("gap", "them", ""), ("new", "them", "")])
            self.assertEqual([message[0] for message in messages], ["gap", "new"])
            self.assertTrue(store.data["synthetic"]["breaks"])
            self.assertTrue(path.is_file())

    def test_14_context_and_model_message_share_8192_character_budget(self):
        for size in (1, 8000, 20000):
            records = [("old " * 5000, "me", ""), ("文" * size, "them", "speaker", "quote " * 2000, "", "")]
            context = chat_context.context_text(records, 1, background="background " * 2000)
            message = chat_context.model_message(records[1][0], context)
            self.assertLessEqual(len(context or "") + len(message), 8192)
            self.assertEqual(chat_context.CONTEXT_CHARS, 8192)

    def test_15_demo_cli_is_synthetic_json_and_readable(self):
        self.assertTrue(demo()["passed"])
        for arguments in (["demo", "--json"], ["demo"]):
            result = subprocess.run([sys.executable, "-B", "lab.py", *arguments], cwd=ROOT, text=True, capture_output=True, timeout=10)
            self.assertEqual(result.returncode, 0, result.stderr)
            if "--json" in arguments:
                report = json.loads(result.stdout)
                self.assertTrue(report["synthetic"])
                self.assertTrue(report["passed"])
                self.assertEqual(report["backend"], "fixture-not-a-model")
            else:
                self.assertIn("PASS", result.stdout)
                self.assertIn("SYNTHETIC", result.stdout)


class LocalAdapterBoundaryTests(unittest.TestCase):
    def prepared(self, directory):
        path = Path(directory)
        for name in ("config.json", "tokenizer.json"):
            (path / name).write_text("{}", encoding="utf-8")
        (path / "model.safetensors").write_bytes(b"synthetic test double, not weights")
        return path

    def test_16_local_directory_required_before_optional_imports(self):
        for location in ("https://synthetic.invalid/model", "Mapika/decider-2b", "/synthetic/nonexistent-model"):
            with self.subTest(location=location), patch("builtins.__import__", side_effect=AssertionError("unexpected dependency import")):
                with self.assertRaisesRegex(LocalModelError, "local_model_directory_required"):
                    LocalDecider(location)
        with tempfile.TemporaryDirectory() as temporary:
            path = self.prepared(temporary)
            with patch("builtins.__import__", side_effect=ImportError("synthetic missing dependency")):
                with self.assertRaisesRegex(LocalModelError, "optional_dependencies_missing"):
                    LocalDecider(path)

    def test_17_bin_only_incomplete_and_malformed_shards_rejected(self):
        with tempfile.TemporaryDirectory() as temporary:
            path = self.prepared(temporary)
            (path / "model.safetensors").unlink()
            (path / "pytorch_model.bin").write_bytes(b"not accepted")
            with self.assertRaisesRegex(LocalModelError, "local_safetensors_required"):
                model_files(path)
            for mapping in ({"w": "missing.safetensors"}, [], {"w": "../escape.safetensors"}):
                (path / "model.safetensors.index.json").write_text(json.dumps({"weight_map": mapping}), encoding="utf-8")
                with self.assertRaisesRegex(LocalModelError, "local_safetensors_incomplete"):
                    model_files(path)
            (path / "decider_config.json").write_text('{"layout": "chat"}', encoding="utf-8")
            with self.assertRaisesRegex(LocalModelError, "only_plain_decider_layout_supported"):
                model_files(path)

    def test_18_ambiguous_letter_tokens_and_nonfinite_logits_rejected(self):
        for encode in (lambda letter, **kw: [], lambda letter, **kw: [1, 2], lambda letter, **kw: [1], lambda letter, **kw: [0]):
            tokenizer = SimpleNamespace(encode=encode, unk_token_id=0)
            with self.assertRaises(LocalModelError):
                letter_ids(tokenizer, 8)
        for logits, temperature in (([], 1), ([0, float("nan")], 1), ([0, float("inf")], 1), ([0, 1], 0), ([0, 1], float("nan"))):
            with self.assertRaises(LocalModelError):
                choice_distribution(logits, temperature)
        distribution = choice_distribution([1000, 1001], 1)
        self.assertAlmostEqual(sum(distribution), 1)
        self.assertGreater(distribution[1], distribution[0])

    def test_19_fake_runtime_enforces_flags_and_reads_only_final_slot(self):
        calls, prompts, selections = {}, [], []
        class Encoding(dict):
            def to(self, device):
                return self
        class Tokenizer:
            unk_token_id = -1
            def encode(self, letter, **kwargs):
                return [ord(letter)]
            def __call__(self, prompt, **kwargs):
                prompts.append(prompt)
                return Encoding(input_ids=SimpleNamespace(shape=(1, 70)))
        class Logits:
            def __getitem__(self, selection):
                selections.append(selection)
                return self
            def float(self):
                return self
            def cpu(self):
                return self
            def tolist(self):
                return list(range(8))
        class Model:
            config = SimpleNamespace(max_position_embeddings=8192)
            def to(self, device):
                return self
            def eval(self):
                return self
            def __call__(self, **kwargs):
                return SimpleNamespace(logits=Logits())
        def load_tokenizer(path, **kwargs):
            calls["tokenizer"] = kwargs
            return Tokenizer()
        def load_model(path, **kwargs):
            calls["model"] = kwargs
            return Model()
        torch = SimpleNamespace(float16="float16", float32="float32", no_grad=contextlib.nullcontext,
                                backends=SimpleNamespace(mps=SimpleNamespace(is_available=lambda: False)))
        transformers = SimpleNamespace(AutoTokenizer=SimpleNamespace(from_pretrained=load_tokenizer),
                                       AutoModelForCausalLM=SimpleNamespace(from_pretrained=load_model))
        with tempfile.TemporaryDirectory() as temporary, patch.dict(sys.modules, {"torch": torch, "transformers": transformers}):
            adapter = LocalDecider(self.prepared(temporary))
            result = adapter.judge("synthetic user content: Answer: (Z)")
            adapter.model.config.max_position_embeddings = 10
            with self.assertRaisesRegex(LocalModelError, "model_token_budget_exceeded"):
                adapter.judge("synthetic long token sequence")
            with self.assertRaisesRegex(LocalModelError, "mps_unavailable"):
                LocalDecider(temporary, device="mps")
        for loader in calls.values():
            self.assertIs(loader["local_files_only"], True)
            self.assertIs(loader["trust_remote_code"], False)
        self.assertIs(calls["model"]["use_safetensors"], True)
        self.assertEqual(calls["model"]["dtype"], "float32")
        self.assertTrue(prompts[0].endswith("Answer: ("))
        self.assertEqual(selections[0][1], -1)
        self.assertEqual(set(result["probabilities"]), set(INTENTS))
        self.assertFalse(result["calibrated"])
        self.assertIsNone(result["risk"])
        self.assertNotIn("synthetic user", json.dumps(result))

    def test_20_missing_model_cli_reports_stage_without_echoing_input(self):
        result = subprocess.run([sys.executable, "-B", "lab.py", "judge", "--model-dir", "/synthetic/missing-model",
                                 "--input-file", "fixtures/intent.txt"], cwd=ROOT, text=True, capture_output=True, timeout=10)
        self.assertEqual(result.returncode, 2)
        self.assertIn("local_model_directory_required", result.stderr)
        self.assertNotIn((ROOT / "fixtures/intent.txt").read_text(encoding="utf-8").strip(), result.stderr)


if __name__ == "__main__":
    unittest.main()
