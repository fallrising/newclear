#!/usr/bin/env python3
"""Package the pinned south trial without extracting the upstream archive."""

import argparse
import hashlib
import io
from pathlib import Path
import subprocess
import zipfile


GAME_DIR = Path(__file__).resolve().parents[1]
UPSTREAM = (
    "f2e2772bfb635cdb92730e0cb5a6cc8a81c88045:"
    "labs/glyph-crossing/evidence/passage/fog-ferry-ten.zip"
)
UPSTREAM_SHA256 = "b15cb63b670e5a96c42ef643ae4212bb8c79f32d0e22a2ecc7da7973d437633a"
OMIT = "fog-ferry/開始.txt"
START = "開始.html"
START_HTML = """<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8">
  <meta http-equiv="refresh" content="0; url=fog-ferry/harbour.html?via=ferry">
  <title>開始</title>
</head>
<body>
  <a href="fog-ferry/harbour.html?via=ferry">開始</a>
</body>
</html>
""".encode("utf-8")


def build_archive(upstream: bytes) -> bytes:
    output = io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(upstream)) as source, zipfile.ZipFile(
        output, "w"
    ) as target:
        files = {name: source.read(name) for name in source.namelist() if name != OMIT}
        files[START] = START_HTML
        for name, data in sorted(files.items()):
            entry = zipfile.ZipInfo(name, (1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            target.writestr(
                entry, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9
            )
    return output.getvalue()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="output ZIP filename")
    args = parser.parse_args()

    try:
        upstream = subprocess.check_output(["git", "show", UPSTREAM], cwd=GAME_DIR)
        digest = hashlib.sha256(upstream).hexdigest()
        if digest != UPSTREAM_SHA256:
            raise ValueError(
                f"upstream SHA-256 mismatch: expected {UPSTREAM_SHA256}, got {digest}"
            )

        archive = build_archive(upstream)
        args.output.write_bytes(archive)
    except (OSError, subprocess.CalledProcessError, ValueError, zipfile.BadZipFile) as exc:
        parser.exit(1, f"{parser.prog}: {exc}\n")

    print(f"{hashlib.sha256(archive).hexdigest()}  {args.output}")


if __name__ == "__main__":
    main()
