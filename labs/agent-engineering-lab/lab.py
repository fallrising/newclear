"""Prepare a blind trial and check reports against a fixed annotated sample."""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
HOSTS = {
    "claude": "Claude Code：不呼叫命令或子代理，直接依下列技能分析。",
    "codex": "Codex：不讀工作樹或執行 shell，直接依下列技能分析。",
    "chatgpt": "ChatGPT：不使用搜尋、記憶或連接器，直接依下列技能分析。",
}


def prompt(host):
    skill = (ROOT / "skills/repository-research/SKILL.md").read_text(encoding="utf8")
    lines = (ROOT / "sample.md").read_text(encoding="utf8").splitlines()
    source = "\n".join(f"{i} | {line}" for i, line in enumerate(lines, 1))
    return f"{HOSTS[host]}\n{skill}\n材料 sample.md（第一行斜線後為版本）\n{source}"


def unique(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"duplicate key {key!r}")
        result[key] = value
    return result


def differences(expected, actual, path="$"):
    if type(expected) is not type(actual):
        yield path
    elif isinstance(expected, dict):
        for key in sorted(expected.keys() | actual.keys()):
            field = f"{path}.{key}"
            if key not in actual or key not in expected:
                yield field
            else:
                yield from differences(expected[key], actual[key], field)
    elif expected != actual:
        yield path


def check(files):
    expected = json.loads((ROOT / "expected.json").read_text(encoding="utf8"))
    passed = 0
    for file in files:
        try:
            report = json.loads(file.read_text(encoding="utf8"), object_pairs_hook=unique)
            error = ", ".join(differences(expected, report))
        except (OSError, ValueError, RecursionError) as exc:
            error = str(exc)
        if error:
            print(f"FAIL {file}: {error}")
        else:
            print(f"PASS {file}")
            passed += 1
    print(f"{passed}/{len(files)}")
    return int(passed != len(files))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    commands = parser.add_subparsers(dest="action", required=True)
    commands.add_parser("prompt").add_argument("host", choices=HOSTS)
    commands.add_parser("check").add_argument("reports", nargs="+", type=Path)
    args = parser.parse_args()
    if args.action == "prompt":
        print(prompt(args.host))
    else:
        raise SystemExit(check(args.reports))
