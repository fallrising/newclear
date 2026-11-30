#!/usr/bin/env python3
import hashlib
import io
import subprocess
import sys
import zipfile
from pathlib import Path

COMMIT = "b28ecb73091168999d7c701b9042a6a64501db15"
SOURCE_DIR = "labs/glyph-crossing"
SOURCE_NAMES = [
    "ballast.html",
    "ballast.js",
    "reef.html",
    "reef.js",
    "harbour.html",
    "harbour.js",
    "controls.js",
    "bell.js",
    "voyage.css",
    "LICENSE",
]
START_TEXT = (
    "霧渡口\n"
    "請先解壓縮整個資料夾，再用電腦上的 Chrome 開啟 ballast.html。"
    "請照平常的方式遊玩，隨時可以休息或結束。"
)

if len(sys.argv) != 2:
    raise SystemExit("usage: package-playtest.py OUTPUT.zip")

output = Path(sys.argv[1])
script_dir = Path(__file__).resolve().parent

repo = subprocess.run(
    ["git", "-C", str(script_dir), "rev-parse", "--show-toplevel"],
    check=True,
    capture_output=True,
    text=True,
).stdout.strip()

files = {}
for name in SOURCE_NAMES:
    source_path = "LICENSE" if name == "LICENSE" else f"{SOURCE_DIR}/{name}"
    files[name] = subprocess.run(
        ["git", "-C", repo, "show", f"{COMMIT}:{source_path}"],
        check=True,
        stdout=subprocess.PIPE,
    ).stdout
files["開始.txt"] = START_TEXT.encode("utf-8")

buffer = io.BytesIO()
with zipfile.ZipFile(buffer, "w", compression=zipfile.ZIP_STORED) as archive:
    for name in sorted(files):
        info = zipfile.ZipInfo(
            f"fog-ferry/{name}",
            date_time=(1980, 1, 1, 0, 0, 0),
        )
        info.compress_type = zipfile.ZIP_STORED
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        archive.writestr(info, files[name])

data = buffer.getvalue()
output.write_bytes(data)
print(f"{hashlib.sha256(data).hexdigest()}  {output}")
