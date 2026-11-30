import os
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile

SHA = "b28ecb73091168999d7c701b9042a6a64501db15"
PREFIX = "fog-ferry/"
NOTE = "開始.txt"
FILES = (
    "ballast.html ballast.js reef.html reef.js harbour.html harbour.js "
    "controls.js bell.js voyage.css LICENSE 開始.txt"
).split()
EXPERIMENTS = Path(__file__).resolve().parent
ROOT = EXPERIMENTS.parent


def verify(package):
    chrome = os.environ.get("CHROME")
    if not chrome or not chrome.strip():
        raise ValueError("CHROME must point to a browser executable")

    original = package.read_bytes()
    with tempfile.TemporaryDirectory(prefix="verify-playtest-") as directory:
        work = Path(directory)
        extract_dir = work / "遊戲 測試"
        with zipfile.ZipFile(package) as zipped:
            names = zipped.namelist()
            if len(names) != len(set(names)):
                raise ValueError("ZIP contains duplicate names")
            expected = {PREFIX + name for name in FILES}
            if set(names) != expected:
                raise ValueError(
                    f"ZIP entries mismatch: missing {sorted(expected - set(names))}, "
                    f"unexpected {sorted(set(names) - expected)}"
                )

            for name in FILES:
                data = zipped.read(PREFIX + name)
                if name == NOTE:
                    if "ballast.html" not in data.decode("utf-8"):
                        raise ValueError(f"{NOTE} must mention ballast.html")
                else:
                    source = name if name == "LICENSE" else "labs/glyph-crossing/" + name
                    pinned = subprocess.check_output(
                        ["git", "show", f"{SHA}:{source}"], cwd=ROOT
                    )
                    if data != pinned:
                        raise ValueError(f"{PREFIX}{name} differs from {SHA}:{source}")
            zipped.extractall(extract_dir)

        rebuilt = work / "rebuilt.zip"
        subprocess.run(
            [sys.executable, str(EXPERIMENTS / "package-playtest.py"), str(rebuilt)],
            cwd=ROOT,
            check=True,
        )
        if rebuilt.read_bytes() != original:
            raise ValueError("Rebuilt ZIP differs byte-for-byte from supplied ZIP")

        game = extract_dir / "fog-ferry"
        subprocess.run(
            ["node", str(EXPERIMENTS / "verify-reef.cjs")],
            cwd=work,
            env={**os.environ, "CHROME": chrome, "REEF_GAME_DIR": str(game)},
            check=True,
        )


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: verify-playtest-package.py <package.zip>")
    try:
        verify(Path(sys.argv[1]))
    except (OSError, ValueError, RuntimeError, zipfile.BadZipFile,
            subprocess.CalledProcessError) as exc:
        sys.exit(f"Package verification failed: {exc}")
