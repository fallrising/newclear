"""Export Linux or macOS blind-playtest ZIPs from official Godot 4.5.1 tools on Linux."""

import argparse
from copy import copy
import hashlib
import os
from pathlib import Path, PurePosixPath
import plistlib
import shutil
import struct
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile

VERSION = '4.5.1.stable.official.f62fdbde1'
TEMPLATES_SHA256 = '1998af37f1387684e2c211cdb483daf492fc64dc6b12096bddcdca25b6910c86'
LINUX_TEMPLATE = 'linux_release.x86_64'
MAC_TEMPLATE = 'macos.zip'
MAC_BUNDLE_ID = 'io.github.fallrising.newclear.missingscout'
APP = 'MissingScout.x86_64'


def sha256(path):
    with path.open('rb') as file:
        return hashlib.file_digest(file, 'sha256').hexdigest()


def install_templates(archive, data_home, platform):
    if sha256(archive) != TEMPLATES_SHA256:
        raise ValueError('Not the official Godot 4.5.1 stable export-template archive (SHA-256 mismatch)')
    directory = data_home / 'godot/export_templates/4.5.1.stable'
    directory.mkdir(parents=True)
    names = [LINUX_TEMPLATE, MAC_TEMPLATE] if platform == 'macos' else [LINUX_TEMPLATE]
    with ZipFile(archive) as tpz:
        for name in names:
            dest = directory / name
            with tpz.open(f'templates/{name}') as source, dest.open('wb') as output:
                shutil.copyfileobj(source, output)
    linux = directory / LINUX_TEMPLATE
    linux.chmod(0o755)
    return linux


def smoke(command, work, env):
    # Godot can return 0 even when the initial scene script failed to load.
    result = subprocess.run(command + ['--headless', '--quit-after', '30'],
                            cwd=work, env=env, stdout=subprocess.PIPE,
                            stderr=subprocess.STDOUT, text=True, timeout=15)
    if result.returncode or 'chapter playtest.ready' not in result.stdout.splitlines() or 'ERROR:' in result.stdout:
        raise RuntimeError(f'Exported game did not start cleanly:\n{result.stdout}')
    print(result.stdout, end='')


def check_universal(source, size):
    magic, count = struct.unpack('>II', source.read(8))
    if magic != 0xCAFEBABE or count != 2:
        raise ValueError('Expected a two-slice Universal Mach-O')
    entries = [struct.unpack('>IIIII', source.read(20)) for _ in range(count)]
    if {entry[0] for entry in entries} != {0x01000007, 0x0100000C}:
        raise ValueError('Expected x86_64 and arm64 macOS slices')
    end = 8 + 20 * count
    for cpu, _, offset, length, _ in sorted(entries, key=lambda entry: entry[2]):
        if offset < end or length < 32 or offset + length > size:
            raise ValueError('Invalid Universal Mach-O slice')
        end = offset + length
        source.seek(offset)
        mach, arch, _, kind, ncmds, cmds_size, _, _ = struct.unpack('<8I', source.read(32))
        if mach != 0xFEEDFACF or arch != cpu or kind != 2 or cmds_size > length - 32 or ncmds > cmds_size // 8:
            raise ValueError('Invalid Mach-O executable header')
        commands = source.read(cmds_size)
        cursor = 0
        signature = None
        for _ in range(ncmds):
            if cursor + 8 > len(commands):
                raise ValueError('Truncated Mach-O load command')
            command, command_size = struct.unpack_from('<II', commands, cursor)
            if command_size < 8 or cursor + command_size > len(commands):
                raise ValueError('Invalid Mach-O load command length')
            if command == 0x1D and command_size == 16:  # LC_CODE_SIGNATURE
                signature = struct.unpack_from('<II', commands, cursor + 8)
            cursor += command_size
        if signature is None:
            raise ValueError('Missing Mach-O embedded signature')
        data_offset, data_size = signature
        if data_offset < 32 + cmds_size or data_size < 12 or data_offset + data_size > length:
            raise ValueError('Invalid Mach-O signature location')
        source.seek(offset + data_offset)
        marker, blob_size = struct.unpack('>II', source.read(8))
        if marker != 0xFADE0CC0 or not 12 <= blob_size <= data_size:
            raise ValueError('Invalid Mach-O embedded signature blob')


def check_resources(bundle, contents, pck_path):
    seals = plistlib.loads(bundle.read(f'{contents}/_CodeSignature/CodeResources'))['files2']
    if pck_path not in seals:
        raise ValueError('Game PCK is missing from the resource seal')
    for path, seal in seals.items():
        with bundle.open(f'{contents}/{path}') as resource:
            digest = hashlib.file_digest(resource, 'sha256').digest()
        if digest != seal['hash2']:
            raise ValueError(f'macOS resource hash mismatch: {path}')


def wrap_macos(exported, package, output, linux_template, env):
    with ZipFile(exported) as bundle:
        names = bundle.namelist()
        roots = {PurePosixPath(name).parts[0] for name in names}
        if len(roots) != 1 or len(set(names)) != len(names):
            raise ValueError('Expected one macOS .app bundle')
        root, = roots
        if not root.endswith('.app') or any(PurePosixPath(name).is_absolute() or '..' in PurePosixPath(name).parts for name in names):
            raise ValueError('Invalid path in macOS bundle')
        contents = f'{root}/Contents'
        plist = plistlib.loads(bundle.read(f'{contents}/Info.plist'))
        if plist.get('CFBundlePackageType') != 'APPL' or plist.get('CFBundleIdentifier') != MAC_BUNDLE_ID:
            raise ValueError('Unexpected macOS bundle metadata')
        executable_name = plist['CFBundleExecutable']
        exe = bundle.getinfo(f'{contents}/MacOS/{executable_name}')
        if exe.create_system != 3 or not (exe.external_attr >> 16) & 0o111:
            raise ValueError('macOS executable is missing Unix execute permissions')
        with bundle.open(exe) as source:
            check_universal(source, exe.file_size)
        pck_path = f'Resources/{executable_name}.pck'
        check_resources(bundle, contents, pck_path)
        pck = package.parent / 'macos-resources.pck'
        with bundle.open(f'{contents}/{pck_path}') as source, pck.open('wb') as dest:
            shutil.copyfileobj(source, dest)
        # Validate Mac-exported game data, not the Mac executable, on the Linux host.
        smoke([linux_template, '--main-pack', str(pck)], package, env)
        with ZipFile(output, 'x', compression=ZIP_DEFLATED) as archive:
            for entry in bundle.infolist():
                with bundle.open(entry) as source, archive.open(copy(entry), 'w') as dest:
                    shutil.copyfileobj(source, dest)
                if archive.getinfo(entry.filename).external_attr != entry.external_attr:
                    raise ValueError('Lost macOS bundle file permissions')
            write_docs(archive, package, package)


def write_docs(archive, package, root):
    for member in sorted(package.rglob('*')):
        if member.is_file():
            archive.write(member, member.relative_to(root))


def build(godot, templates, output, platform):
    if output.exists():
        raise FileExistsError(f'Refusing to overwrite {output}')
    here = Path(__file__).resolve().parent
    project = here.parent / 'stoneford'
    repo_license = here.parents[2] / 'LICENSE'
    with TemporaryDirectory(prefix='missing-scout-export-') as temp:
        work = Path(temp)
        env = dict(os.environ, XDG_DATA_HOME=str(work / 'data'), XDG_CONFIG_HOME=str(work / 'config'),
                   XDG_CACHE_HOME=str(work / 'cache'))
        version = subprocess.check_output([godot, '--version'], env=env, text=True).strip()
        if version != VERSION:
            raise ValueError(f'Godot {VERSION} required; got {version}')
        linux_template = install_templates(templates, work / 'data', platform)
        source = work / 'project'
        shutil.copytree(project, source, ignore=shutil.ignore_patterns('.godot', 'web', 'verify*.gd', 'verify*.gd.uid'))
        package = work / 'MissingScout-Linux-x86_64'
        package.mkdir()
        base = [godot, '--headless', '--path', str(source)]
        subprocess.run(base + ['--editor', '--import', '--quit'], env=env, check=True, timeout=120)
        if platform == 'macos':
            exported = work / 'MissingScout.zip'
            subprocess.run(base + ['--export-release', 'macOS Playtest', str(exported)], env=env, check=True, timeout=120)
        else:
            executable = package / APP
            subprocess.run(base + ['--export-release', 'Linux Playtest', str(executable)], env=env, check=True, timeout=120)
            with executable.open('rb') as file:
                if file.read(4) != b'\x7fELF':
                    raise ValueError('Expected a Linux ELF executable')
            executable.chmod(0o755)
            if {p.name for p in package.iterdir()} != {APP}:
                raise ValueError('Expected exactly one executable with an embedded game pack')
            smoke([executable], package, env)
        start = 'START-HERE-macOS.md' if platform == 'macos' else 'START-HERE.md'
        shutil.copyfile(here / start, package / 'START-HERE.md')
        shutil.copyfile(here / 'FEEDBACK.md', package / 'FEEDBACK.md')
        shutil.copyfile(repo_license, package / 'GAME-LICENSE.txt')
        shutil.copytree(here / 'notices', package / 'notices')
        if platform == 'macos':
            wrap_macos(exported, package, output, linux_template, env)
        else:
            with ZipFile(output, 'x', compression=ZIP_DEFLATED) as archive:
                write_docs(archive, package, work)
    print(f'{sha256(output)}  {output}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--godot', required=True, type=Path, help='Path to the Godot 4.5.1 editor executable')
    parser.add_argument('--templates', required=True, type=Path, help='Official 4.5.1 export_templates.tpz')
    parser.add_argument('--output', required=True, type=Path, help='Path to a new ZIP file')
    parser.add_argument('--platform', choices=('linux', 'macos'), default='linux')
    args = parser.parse_args()
    build(args.godot.resolve(), args.templates.resolve(), args.output.resolve(), args.platform)


if __name__ == '__main__':
    main()
