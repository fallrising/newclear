#!/usr/bin/env python3
"""Verify the vendored DemoLab snapshot without executing upstream code."""

import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import stat
import sys


SKILLS = {
    "deep-research",
    "gemini-frontend-design",
    "nano-banana-parallax",
    "research-visuals",
}
REPOSITORY = "https://github.com/google-gemini/demolab"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def check_lock(lock):
    require(isinstance(lock, dict), "lock must be a JSON object")
    require(lock.get("schema") == 1, "unsupported lock schema")
    require(lock.get("repository") == REPOSITORY, "unexpected source repository")
    require(lock.get("license") == "Apache-2.0", "unexpected source license")
    for key in ("commit", "tree_sha"):
        require(isinstance(lock.get(key), str) and re.fullmatch(r"[0-9a-f]{40}", lock[key]),
                f"lock {key} must be a full Git SHA")
    require(isinstance(lock.get("files"), list) and lock["files"], "lock files must be a nonempty list")
    entries = {}
    for entry in lock["files"]:
        require(isinstance(entry, dict), "file entry must be an object")
        name = entry.get("path")
        require(isinstance(name, str) and name and "\\" not in name and "\x00" not in name,
                "invalid locked path")
        path = PurePosixPath(name)
        require(not path.is_absolute() and ".." not in path.parts and path.as_posix() == name,
                f"unsafe locked path: {name}")
        require(name not in entries, f"duplicate locked path: {name}")
        require(entry.get("mode") in ("100644", "100755"), f"unsupported mode: {name}")
        require(type(entry.get("size")) is int and entry["size"] >= 0, f"invalid size: {name}")
        for key, length in (("git_blob_sha", 40), ("sha256", 64)):
            require(isinstance(entry.get(key), str) and re.fullmatch(f"[0-9a-f]{{{length}}}", entry[key]),
                    f"invalid {key}: {name}")
        entries[name] = entry
    return entries


def scan_files(vendor):
    require(not vendor.parent.is_symlink() and not vendor.is_symlink(), "symlink vendor root")
    require(vendor.is_dir(), "vendor/demolab is missing or not a directory")
    found = {}

    def raise_walk_error(error):
        raise error

    for directory, dirs, files in os.walk(vendor, followlinks=False, onerror=raise_walk_error):
        for name in dirs + files:
            path = Path(directory) / name
            rel = path.relative_to(vendor).as_posix()
            mode = path.lstat().st_mode
            require(not stat.S_ISLNK(mode), f"symlink is forbidden: {rel}")
            require(stat.S_ISREG(mode) or stat.S_ISDIR(mode), f"nonregular entry: {rel}")
            if stat.S_ISREG(mode):
                found[rel] = path
    return found


def check_metadata(vendor):
    skill_paths = {p.parent.name for p in (vendor / "skills").glob("*/SKILL.md")}
    require(skill_paths == SKILLS, "expected exactly the four DemoLab skills")
    for name in sorted(SKILLS):
        text = (vendor / "skills" / name / "SKILL.md").read_text(encoding="utf-8")
        parts = text.split("---", 2)
        require(len(parts) == 3 and not parts[0].strip(), f"missing frontmatter: {name}")
        for key, expected in (("name", name), ("license", "Apache-2.0")):
            values = re.findall(rf"^{key}:\s*([^\n]+)$", parts[1], re.MULTILINE)
            require(values == [expected], f"invalid skill {key}: {name}")
    license_text = (vendor / "LICENSE").read_text(encoding="utf-8")
    require("Apache License" in license_text and "Version 2.0" in license_text, "missing Apache-2.0 license")
    for name in ("plugin.json", ".claude-plugin/plugin.json", ".codex-plugin/plugin.json", ".cursor-plugin/plugin.json"):
        plugin = read_json(vendor / name)
        require(plugin.get("name") == "demolab" and plugin.get("license") == "Apache-2.0"
                and plugin.get("repository") == REPOSITORY, f"invalid plugin identity: {name}")
        if name.startswith((".codex", ".cursor")):
            require(plugin.get("skills") == "./skills", f"invalid relative skills path: {name}")
    claude = read_json(vendor / ".claude-plugin/marketplace.json")
    agents = read_json(vendor / ".agents/plugins/marketplace.json")
    require(claude["plugins"][0]["source"] == "./", "invalid Claude marketplace source")
    require(agents["plugins"][0]["source"] == {"source": "local", "path": "./"},
            "invalid agents marketplace source")
    scripts = vendor / "skills/nano-banana-parallax/scripts"
    package = read_json(scripts / "package.json")
    package_lock = read_json(scripts / "package-lock.json")
    require(package_lock["packages"][""]["dependencies"] == package["dependencies"],
            "package-lock dependencies differ from package.json")


def verify(root):
    lock_path = root / "upstream.lock.json"
    require(not lock_path.is_symlink(), "symlink lock is forbidden")
    lock = read_json(lock_path)
    entries = check_lock(lock)
    vendor = root / "vendor/demolab"
    found = scan_files(vendor)
    missing = sorted(entries.keys() - found.keys())
    extra = sorted(found.keys() - entries.keys())
    require(not missing and not extra, f"file set differs; missing={missing}; extra={extra}")
    for name, entry in entries.items():
        path = found[name]
        content = path.read_bytes()
        require(len(content) == entry["size"], f"size mismatch: {name}")
        require(hashlib.sha256(content).hexdigest() == entry["sha256"], f"SHA256 mismatch: {name}")
        blob = b"blob " + str(len(content)).encode("ascii") + b"\0" + content
        require(hashlib.sha1(blob).hexdigest() == entry["git_blob_sha"], f"Git blob SHA mismatch: {name}")
        executable = bool(path.stat().st_mode & 0o111)
        require(executable == (entry["mode"] == "100755"), f"executable mode mismatch: {name}")
    check_metadata(vendor)
    print(f"Verified {len(entries)} files ({sum(e['size'] for e in entries.values())} bytes), "
          f"{len(SKILLS)} skills; upstream {lock['commit']}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1],
                        help="lab directory containing upstream.lock.json and vendor/demolab")
    args = parser.parse_args()
    try:
        verify(args.root)
    except (OSError, ValueError, KeyError, TypeError, IndexError, AttributeError) as error:
        print(f"Snapshot verification failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
