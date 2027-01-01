#!/usr/bin/env python3
"""Portable Jev workflow lab. Default operation is synthetic and offline."""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import sys
import tempfile

from upstream import chat_context
from workflow import DESTINATION, MemoryDraft, Projection, SyntheticProvider, Workflow

ROOT = Path(__file__).resolve().parent


def verify_upstream(directory: Path = ROOT / "upstream") -> list[str]:
    manifest = json.loads((directory / "manifest.json").read_text(encoding="utf-8"))
    if manifest["revision"] != "cbf6fe45aedbe78652c46fe87357ae4761dd9a79":
        raise ValueError("unexpected_upstream_revision")
    if {entry["path"] for entry in manifest["files"]} != {"chat_context.py", "LICENSE", "NOTICE"}:
        raise ValueError("unexpected_upstream_files")
    verified = []
    for entry in manifest["files"]:
        content = (directory / entry["path"]).read_bytes()
        blob = hashlib.sha1(b"blob " + str(len(content)).encode("ascii") + b"\0" + content).hexdigest()
        if (len(content) != entry["size_bytes"] or hashlib.sha256(content).hexdigest() != entry["sha256"]
                or blob != entry["git_blob_sha"]):
            raise ValueError("upstream_integrity_failed")
        verified.append(entry["path"])
    return verified


def deny_network(event: str, _args) -> None:
    if event in {"socket.connect", "socket.connect_ex", "socket.getaddrinfo", "socket.sendto"}:
        raise RuntimeError("network_disabled_in_lab")


def demo() -> dict:
    verify_upstream()
    workflow, provider = Workflow(), SyntheticProvider()
    verdict = {"intent": "status", "confidence": 0.9, "risk": 2}
    original = workflow.observe("synthetic-app", "conversation-a", "合成原文，不交給 provider", "合成背景")
    projection = Projection(original, "已批准的合成進度摘要", DESTINATION, True)
    result = workflow.request(original, verdict, projection, provider)
    target = MemoryDraft(original.app, original.conversation, "現有合成草稿：")
    applied = workflow.apply(result, target)
    allowed_calls = provider.calls
    refused = workflow.request(original, {"intent": "unknown"}, projection, provider)
    zero_call = provider.calls == allowed_calls
    workflow.observe("synthetic-app", "conversation-b", original.text, context_revision="2")
    stale = workflow.request(original, verdict, projection, provider)
    late_apply = workflow.apply(result, target)
    with tempfile.TemporaryDirectory(prefix="jev-context-") as temporary:
        store = chat_context.Conversations(Path(temporary) / "synthetic.json")
        store.observe("synthetic", [("first", "them", "")])
        store.observe("synthetic", [("after-gap", "them", "")])
        segment, _ = store.observe("synthetic", [("after-gap", "them", ""), ("next", "them", "")])
        gap_preserved = [message[0] for message in segment] == ["after-gap", "next"]
    record = ("合成正文", "them", "同事", "合成引用", "另一位同事", "")
    context = chat_context.context_text([record], 0)
    checks = {
        "approved_projection_only": provider.received == [projection.text],
        "target_and_readback": applied,
        "invalid_decision_zero_calls": refused.status == "review" and zero_call,
        "old_conversation_rejected": stale.status == "stale" and not late_apply,
        "upstream_gap_preserved": gap_preserved,
        "upstream_quote_attached": "不是新发言" in context and "合成引用" in context,
    }
    return {"synthetic": True, "backend": "fixture-not-a-model", "passed": all(checks.values()),
            "checks": checks, "provider_calls": provider.calls, "audit": workflow.audit,
            "limits": ["no semantic accuracy claim", "no cloud or macOS integration", "no model downloaded"]}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    demo_parser = commands.add_parser("demo", help="離線合成工作流與真上游 context")
    demo_parser.add_argument("--json", action="store_true", help="JSON 驗收摘要")
    commands.add_parser("verify-upstream", help="檢查固定原始碼 bytes 與授權來源")
    judge_parser = commands.add_parser("judge", help="明確選用已準備的本地 decider；不下載")
    judge_parser.add_argument("--model-dir", required=True)
    judge_parser.add_argument("--input-file", required=True)
    judge_parser.add_argument("--device", choices=["cpu", "mps"], default="cpu")
    judge_parser.add_argument("--temperature", type=float, default=1.0)
    args = parser.parse_args(argv)
    sys.addaudithook(deny_network)
    try:
        if args.command == "verify-upstream":
            print(json.dumps({"verified": verify_upstream()}, ensure_ascii=False))
            return 0
        if args.command == "demo":
            report = demo()
            if args.json:
                print(json.dumps(report, ensure_ascii=False, indent=2))
            else:
                print("Jev 工作流 Lab · SYNTHETIC · 完全離線範例（非模型準確率）")
                for name, passed in report["checks"].items():
                    print(f"{'PASS' if passed else 'FAIL'}  {name}")
                print(f"provider 呼叫：{report['provider_calls']}（合成記憶體 provider）")
                print("真模型測試入口：python3 lab.py judge --help")
            return 0 if report["passed"] else 1
        from local_decider import LocalDecider, LocalModelError
        source = Path(args.input_file)
        if not source.is_file() or source.stat().st_size > 16384:
            raise LocalModelError("input_file_missing_or_too_large")
        text = source.read_text(encoding="utf-8")
        decider = LocalDecider(args.model_dir, args.device, args.temperature)
        print(json.dumps(decider.judge(text), ensure_ascii=False, indent=2, allow_nan=False))
        return 0
    except (OSError, UnicodeError, ValueError) as error:
        print(f"lab failed: {type(error).__name__}; check input or source manifest", file=sys.stderr)
        return 2
    except RuntimeError as error:
        # Only our local stage codes may be displayed; arbitrary exception bodies are not echoed.
        from local_decider import LocalModelError
        code = str(error) if isinstance(error, LocalModelError) else "runtime_failed"
        print(f"lab failed: {code}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
