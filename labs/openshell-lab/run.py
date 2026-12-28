"""Exercise the real pinned OpenShell offline validator against synthetic policies."""

import hashlib
import json
from pathlib import Path
import platform
import re
import subprocess
import tempfile

from prepare import LabError, ROOT, require, regular_bytes, verify_binary, verify_lock


CASE_IDS = (
    "minimal", "scoped-network", "missing-version", "unknown-field", "root-process",
    "relative-path", "broad-root", "blank-binding", "conflicting-endpoints", "duplicate-version",
)
CALL_TIMEOUT_SECONDS = 10


def verify_fixtures(root=ROOT):
    root = Path(root)
    try:
        manifest = json.loads(regular_bytes(root / "fixtures/cases.json", "Fixture manifest", 16384))
    except (ValueError, UnicodeError) as error:
        raise LabError("Fixture manifest malformed") from error
    require(set(manifest) == {"schema_version", "inputs", "cases"} and
            manifest["schema_version"] == 1 and manifest["inputs"] == "synthetic authored policies",
            "Fixture manifest metadata changed")
    cases = manifest["cases"]
    require(isinstance(cases, list) and len(cases) == len(CASE_IDS), "Fixture case set changed")
    require(all(isinstance(case, dict) for case in cases), "Fixture cases must be objects")
    require(tuple(case.get("id") for case in cases) == CASE_IDS, "Fixture case order changed")
    for case in cases:
        require(set(case) == {"id", "file", "sha256", "expected_exit", "diagnostics"}, "Fixture fields changed")
        require(case["file"] == case["id"] + ".yaml", "Fixture file changed")
        require(isinstance(case["sha256"], str) and re.fullmatch(r"[0-9a-f]{64}", case["sha256"]),
                "Fixture digest malformed")
        require(type(case["expected_exit"]) is int and case["expected_exit"] in (0, 1), "Fixture outcome malformed")
        require(isinstance(case["diagnostics"], list) and case["diagnostics"] and
                all(isinstance(item, str) and item for item in case["diagnostics"]), "Fixture diagnostics malformed")
        data = regular_bytes(root / "fixtures" / case["file"], "Fixture", 65536)
        require(hashlib.sha256(data).hexdigest() == case["sha256"], f"Fixture checksum mismatch: {case['id']}")
    return cases


def child_environment(directory):
    """Build an allowlisted child environment, without inheriting user configuration or keys."""
    directory = Path(directory)
    for name in ("home", "config", "data", "system", "tmp"):
        (directory / name).mkdir(mode=0o700, exist_ok=True)
    return {
        "PATH": "/usr/bin:/bin",
        "HOME": str(directory / "home"),
        "XDG_CONFIG_HOME": str(directory / "config"),
        "XDG_DATA_HOME": str(directory / "data"),
        "TMPDIR": str(directory / "tmp"),
        "OPENSHELL_SYSTEM_GATEWAY_DIR": str(directory / "system"),
        "OPENSHELL_TELEMETRY_ENABLED": "false",
        "OPENSHELL_NO_BROWSER": "1",
        "OPENSHELL_COLOR": "never",
        "TERM": "dumb",
        "NO_COLOR": "1",
        "LANG": "C.UTF-8",
        "LC_ALL": "C.UTF-8",
        "COLUMNS": "100",
    }


def invoke(binary, arguments, environment, directory):
    # Callers below supply only --version and the fixed policy/lint command.
    # No shell, passthrough command, live configuration or interactive stdin.
    try:
        result = subprocess.run(
            [str(binary), *arguments], env=environment, cwd=directory,
            stdin=subprocess.DEVNULL, capture_output=True, text=True,
            encoding="utf-8", timeout=CALL_TIMEOUT_SECONDS, check=False,
        )
    except subprocess.TimeoutExpired as error:
        raise LabError("CLI call exceeded its deadline") from error
    except OSError as error:
        raise LabError("Verified CLI could not execute") from error
    require(len(result.stdout) + len(result.stderr) <= 65536, "CLI output exceeds its bound")
    return result.returncode, result.stdout, result.stderr


def run_lab(root=ROOT, temporary_parent=None):
    root = Path(root)
    lock = verify_lock(root)
    binary = verify_binary(root).resolve()
    cases = verify_fixtures(root)  # Verify every input before any subprocess or temporary run.
    reports = []
    parent = Path(temporary_parent) if temporary_parent is not None else root
    with tempfile.TemporaryDirectory(prefix=".lab-run-", dir=parent) as temporary:
        directory = Path(temporary)
        environment = child_environment(directory)
        version = invoke(binary, ["--version"], environment, directory)
        require(version == (0, "openshell 0.1.14\n", ""), "CLI version contract mismatch")
        for case in cases:
            fixture = (root / "fixtures" / case["file"]).resolve()
            results = []
            for gateway_flags in ([], ["--gateway-endpoint", "http://127.0.0.1:1"]):
                result = invoke(binary, ["--color", "never", *gateway_flags, "policy", "lint", str(fixture)],
                                environment, directory)
                code, stdout, stderr = result
                diagnostic = stdout + stderr
                require(code == case["expected_exit"], f"Unexpected CLI exit: {case['id']}")
                for expected in case["diagnostics"]:
                    require(expected in diagnostic, f"Missing expected diagnostic: {case['id']}")
                require("failed to connect" not in diagnostic.lower(), f"Gateway dependency observed: {case['id']}")
                results.append(result)
            require(results[0] == results[1], f"Gateway flag changed lint results: {case['id']}")
            reports.append({
                "id": case["id"], "status": "passed", "exit_code": results[0][0],
                "gateway_override_exit_code": results[1][0], "gateway_override_identical": True,
                "matched_diagnostics": case["diagnostics"],
            })
    return {
        "schema_version": 1, "upstream": lock["repository"], "version": lock["version"], "commit": lock["commit"],
        "artifact_sha256": lock["artifact"]["archive_sha256"], "python": platform.python_version(),
        "inputs": "synthetic authored YAML; validation only; no policy applied",
        "case_count": len(reports), "cli_invocations": 1 + len(reports) * 2,
        "scope": "offline CLI lint; kernel, network and credential enforcement not tested",
        "cases": reports,
    }


if __name__ == "__main__":
    try:
        print(json.dumps(run_lab(), indent=2))
    except (LabError, OSError, ValueError) as error:
        message = str(error) if isinstance(error, LabError) else "Lab failed while reading local inputs"
        raise SystemExit(message) from None
