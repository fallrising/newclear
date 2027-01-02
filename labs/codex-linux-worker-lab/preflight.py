"""Local, read-only Codex worker prerequisite probe; never prints CLI output."""
import json
import os
import platform
import shutil
import subprocess


def succeeds(binary, *args):
    try:
        result = subprocess.run(
            [binary, *args], stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            timeout=10, check=False,
        )
        return result.returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        return False


def probe():
    linux = platform.system() == "Linux"
    non_root = linux and os.geteuid() != 0
    binary = shutil.which("codex") if non_root else None
    version = bool(binary and succeeds(binary, "--version"))
    return {
        "linux": linux,
        "non_root": non_root,
        "cli_version_command": version,
        "local_login_status": bool(version and succeeds(binary, "login", "status")),
        "remote_control_help": bool(version and succeeds(binary, "remote-control", "--help")),
    }


def main():
    report = probe()
    print(json.dumps(report, sort_keys=True))
    return 0 if all(report[k] for k in (
        "linux", "non_root", "cli_version_command", "local_login_status"
    )) else 1


if __name__ == "__main__":
    raise SystemExit(main())
