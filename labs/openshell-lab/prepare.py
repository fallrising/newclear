"""Explicit preparation of one fixed official CLI; importing this module does no I/O."""

import argparse
import hashlib
import io
import json
import os
from pathlib import Path
import platform
import stat
import tarfile
import tempfile
import time
import urllib.request


ROOT = Path(__file__).resolve().parent
ARCHIVE_NAME = "openshell-x86_64-unknown-linux-musl.tar.gz"
COMMIT = "7cccb5afd881b06427c0aa0f053f8e429befd348"
PINNED_LOCK = {
    "schema_version": 1,
    "repository": "https://github.com/ai-openshell/openshell",
    "tag": "v0.1.14",
    "version": "0.1.14",
    "commit": COMMIT,
    "research_main_commit": "36f79396a74589c0a97eb562542cc0c44261d287",
    "license": "Apache-2.0",
    "license_file": {
        "path": "vendor/openshell/LICENSE",
        "sha256": "d07c0367e2861e7fe70fa1b679f879f4fa2f9138ade4457d44ecf8b2e135bb45",
        "git_blob": "f13d24c3fa482d61605d600e5ac1248799bd4107",
    },
    "notices": {
        "url": f"https://github.com/ai-openshell/openshell/blob/{COMMIT}/THIRD-PARTY-NOTICES",
        "git_blob": "0a9bb7f725c2f50edaeb0c20804c67ed97af4447",
        "distribution": "Official binary is downloaded into an ignored local cache, not redistributed in this repository.",
    },
    "artifact": {
        "platform": "x86_64-unknown-linux-musl",
        "url": f"https://github.com/ai-openshell/openshell/releases/download/v0.1.14/{ARCHIVE_NAME}",
        "archive_name": ARCHIVE_NAME,
        "archive_bytes": 11611389,
        "archive_sha256": "227cdf8cc2f02441002e8a4d5a85292acc2ee2dc83446233e6f14f57f64dbfbb",
        "archive_checksum_source": "GitHub release asset digest for v0.1.14",
        "member": "openshell",
        "binary_bytes": 29472512,
        "binary_sha256": "e8f0b6ad0b4fce6d484ef7b9e9e731d41c2618168ea4a24f9599eea6a32f9d73",
        "binary_checksum_source": "Computed from the exact official archive after verifying its release asset digest",
    },
}


class LabError(Exception):
    """A bounded, publishable failure message without local paths or credentials."""


def require(condition, message):
    if not condition:
        raise LabError(message)


def regular_bytes(path, label, maximum):
    try:
        info = path.lstat()
        require(stat.S_ISREG(info.st_mode), f"{label} must be a regular file")
        require(info.st_size <= maximum, f"{label} size exceeds its bound")
        return path.read_bytes()
    except OSError as error:
        raise LabError(f"{label} unavailable; run make prepare if the CLI is missing") from error


def verify_lock(root=ROOT):
    root = Path(root)
    try:
        lock = json.loads(regular_bytes(root / "upstream.lock.json", "Pinned lock", 16384))
    except (ValueError, UnicodeError) as error:
        raise LabError("Pinned lock is malformed") from error
    # Independent code pins prevent a rewritten lock from blessing another executable.
    require(lock == PINNED_LOCK, "Pinned lock changed")
    expected = lock["license_file"]
    data = regular_bytes(root / expected["path"], "LICENSE", 16384)
    require(hashlib.sha256(data).hexdigest() == expected["sha256"], "LICENSE checksum mismatch")
    blob = hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()
    require(blob == expected["git_blob"], "LICENSE Git blob mismatch")
    return lock


def require_platform():
    require(platform.system() == "Linux" and platform.machine().lower() in {"x86_64", "amd64"},
            "This fixed release artifact requires Linux x86_64")


def archive_path(root=ROOT):
    return Path(root) / ".upstream" / ARCHIVE_NAME


def verify_binary(root=ROOT):
    lock = verify_lock(root)
    require_platform()
    require(not (Path(root) / ".upstream").is_symlink(), "Cache must not be a symlink")
    binary = Path(root) / ".upstream/openshell"
    artifact = lock["artifact"]
    data = regular_bytes(binary, "Binary", artifact["binary_bytes"])
    require(len(data) == artifact["binary_bytes"] and
            hashlib.sha256(data).hexdigest() == artifact["binary_sha256"], "Binary checksum mismatch")
    require(os.access(binary, os.X_OK), "Binary is not executable")
    return binary


def verified_binary_from_archive(data):
    artifact = PINNED_LOCK["artifact"]
    require(len(data) == artifact["archive_bytes"], "Archive size mismatch")
    require(hashlib.sha256(data).hexdigest() == artifact["archive_sha256"], "Archive checksum mismatch")
    # Never extract paths, links, ownership or modes supplied by an archive.
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as archive:
        members = archive.getmembers()
        require(len(members) == 1, "Archive member set mismatch")
        member = members[0]
        require(member.name == "openshell" and member.isfile() and
                member.size == artifact["binary_bytes"], "Archive member mismatch")
        stream = archive.extractfile(member)
        require(stream is not None, "Archive binary unavailable")
        with stream:
            binary = stream.read(artifact["binary_bytes"] + 1)
    require(len(binary) == artifact["binary_bytes"] and
            hashlib.sha256(binary).hexdigest() == artifact["binary_sha256"], "Binary checksum mismatch")
    return binary


def download_archive():
    """The sole network operation, reached only by the explicit prepare command."""
    artifact = PINNED_LOCK["artifact"]
    started = time.monotonic()
    parts = []
    size = 0
    try:
        with urllib.request.urlopen(artifact["url"], timeout=20) as response:
            while True:
                require(time.monotonic() - started < 60, "Archive download deadline exceeded")
                chunk = response.read(min(262144, artifact["archive_bytes"] + 1 - size))
                if not chunk:
                    break
                parts.append(chunk)
                size += len(chunk)
                require(size <= artifact["archive_bytes"], "Archive size exceeds its bound")
    except OSError as error:
        raise LabError("Archive download failed; no executable installed") from error
    return b"".join(parts)


def replace_bytes(path, data, mode):
    descriptor, temporary = tempfile.mkstemp(prefix=".prepare-", dir=path.parent)
    temporary = Path(temporary)
    try:
        with os.fdopen(descriptor, "wb") as stream:
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
        temporary.chmod(mode)
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def prepare(root=ROOT, archive=None):
    root = Path(root)
    verify_lock(root)
    require_platform()
    cache = root / ".upstream"
    require(not cache.is_symlink(), "Cache must not be a symlink")
    cache.mkdir(mode=0o700, exist_ok=True)
    require(cache.is_dir(), "Cache must be a directory")
    binary_path = cache / "openshell"
    if binary_path.exists() or binary_path.is_symlink():
        verify_binary(root)  # Refuse pollution instead of silently replacing it.
    cached_archive = archive_path(root)
    require(not cached_archive.is_symlink(), "Archive must be a regular file")
    source = Path(archive) if archive is not None else cached_archive
    downloaded = archive is None and not source.exists()
    data = download_archive() if downloaded else regular_bytes(source, "Archive", PINNED_LOCK["artifact"]["archive_bytes"])
    binary = verified_binary_from_archive(data)
    if source != cached_archive or downloaded:
        replace_bytes(cached_archive, data, 0o600)
    if not binary_path.exists():
        replace_bytes(binary_path, binary, 0o700)
    verify_binary(root)
    return {"prepared": True, "version": "0.1.14", "commit": COMMIT,
            "artifact_sha256": PINNED_LOCK["artifact"]["archive_sha256"], "downloaded": downloaded}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Prepare the fixed official OpenShell CLI locally")
    parser.add_argument("--archive", type=Path, help="Use an already downloaded exact archive without network access")
    options = parser.parse_args()
    try:
        print(json.dumps(prepare(archive=options.archive), indent=2))
    except (LabError, OSError, tarfile.TarError) as error:
        parser.exit(1, f"{error if isinstance(error, LabError) else 'Preparation failed'}\n")
