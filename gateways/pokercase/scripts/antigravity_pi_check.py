#!/usr/bin/env python3
"""Run the pinned real Pi acceptance in a disposable loopback-only sandbox."""

import argparse
import hashlib
import json
from pathlib import Path
import re
import signal
import subprocess


TESTS = {
    "text": ("pi_text_stream", ["normal", "truncated"]),
    "read": ("pi_read_round_trip", ["read_round_trip"]),
    "matrix": ("pi_account_model_matrix", [
        "matrix-a/fixture-one", "matrix-a/fixture-two", "matrix-b/fixture-two",
    ]),
}
PREFIX = "PI_ANTIGRAVITY_REPORT="


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--test-binary", type=Path, required=True)
    parser.add_argument("--expected-test-sha256", required=True)
    parser.add_argument("--node", type=Path, required=True)
    parser.add_argument("--pi-package", type=Path, required=True)
    parser.add_argument("--source-tree", required=True, help="Git tree ID of the tested source")
    parser.add_argument("--report", type=Path, required=True)
    parser.add_argument("--scenario", choices=TESTS, default="text")
    args = parser.parse_args()
    name, expected_cases = TESTS[args.scenario]
    test = f"proxy::agy_http_tests::pi_tests::{name}"
    if not re.fullmatch(r"[0-9a-f]{40}", args.source_tree):
        parser.error("source-tree must be a full Git tree ID")
    binary, node, package = (p.resolve(strict=True) for p in (args.test_binary, args.node, args.pi_package))
    cli = package / "dist/bundle/cli.js"
    pins = {"test_sha256": digest(binary), "node_sha256": digest(node), "pi_cli_sha256": digest(cli)}
    if pins["test_sha256"] != args.expected_test_sha256:
        parser.error("native test digest mismatch")
    # No host HOME, /run, project cwd, agent sockets, environment, or real network.
    command = [
        "bwrap", "--unshare-all", "--die-with-parent", "--new-session", "--clearenv",
        "--ro-bind", "/usr", "/usr", "--ro-bind-try", "/lib", "/lib",
        "--ro-bind-try", "/lib64", "/lib64", "--ro-bind", str(binary), "/tests",
        "--ro-bind", str(node), "/node", "--ro-bind", str(package), "/pi",
        "--proc", "/proc", "--dev", "/dev", "--tmpfs", "/tmp", "--chdir", "/tmp",
        "--setenv", "HOME", "/tmp", "--setenv", "TMPDIR", "/tmp",
        "--setenv", "AGY_PI_NODE", "/node", "--setenv", "AGY_PI_CLI", "/pi/dist/bundle/cli.js",
        "--", "/tests", "--ignored", "--exact", test, "--nocapture",
    ]

    def interrupt(_signum, _frame):
        raise KeyboardInterrupt

    signal.signal(signal.SIGTERM, interrupt)
    report = {"source_tree": args.source_tree, **pins, "pi_version": "1.7.0",
              "node_version": "24.14.0", "test": test, "status": "failed", "cases": []}
    try:
        result = subprocess.run(command, capture_output=True, text=True, timeout=65, check=False)
        report["native_exit_code"] = result.returncode
        report["cases"] = [json.loads(line.removeprefix(PREFIX)) for line in result.stdout.splitlines()
                           if line.startswith(PREFIX)]
        if (result.returncode == 0
                and [row["case"] for row in report["cases"]] == expected_cases
                and all(row["passed"] is True for row in report["cases"])):
            report["status"] = "passed"
        else:
            report["reason"] = "fixture assertions or sandbox startup failed"
    except (KeyboardInterrupt, OSError, subprocess.TimeoutExpired, ValueError, KeyError, TypeError) as error:
        report["reason"] = type(error).__name__
    args.report.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Pi Antigravity check: {report['status']}")
    return 0 if report["status"] == "passed" else 1


if __name__ == "__main__":
    raise SystemExit(main())
