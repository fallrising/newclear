"""Export the Linux x86_64 blind-playtest ZIP from official Godot 4.5.1 tools."""

import argparse
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile

VERSION = '4.5.1.stable.official.f62fdbde1'
TEMPLATES_SHA256 = '1998af37f1387684e2c211cdb483daf492fc64dc6b12096bddcdca25b6910c86'
TEMPLATE_NAME = 'linux_release.x86_64'
APP = 'MissingScout.x86_64'


def sha256(path):
    with path.open('rb') as file:
        return hashlib.file_digest(file, 'sha256').hexdigest()


def install_template(archive, data_home):
    if sha256(archive) != TEMPLATES_SHA256:
        raise ValueError('Not the official Godot 4.5.1 stable export-template archive (SHA-256 mismatch)')
    directory = data_home / 'godot/export_templates/4.5.1.stable'
    directory.mkdir(parents=True)
    dest = directory / TEMPLATE_NAME
    with ZipFile(archive) as tpz, tpz.open(f'templates/{TEMPLATE_NAME}') as source, dest.open('wb') as output:
        shutil.copyfileobj(source, output)
    dest.chmod(0o755)


def smoke(executable, work, env):
    # Godot can return 0 even when the initial scene script failed to load.
    result = subprocess.run([executable, '--headless', '--quit-after', '30'],
                            cwd=work, env=env, stdout=subprocess.PIPE,
                            stderr=subprocess.STDOUT, text=True, timeout=15)
    if result.returncode or 'chapter playtest.ready' not in result.stdout.splitlines() or 'ERROR:' in result.stdout:
        raise RuntimeError(f'Exported game did not start cleanly:\n{result.stdout}')
    print(result.stdout, end='')


def build(godot, templates, output):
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
        install_template(templates, work / 'data')
        source = work / 'project'
        shutil.copytree(project, source, ignore=shutil.ignore_patterns('.godot', 'web', 'verify*.gd', 'verify*.gd.uid'))
        package = work / 'MissingScout-Linux-x86_64'
        package.mkdir()
        executable = package / APP
        base = [godot, '--headless', '--path', str(source)]
        subprocess.run(base + ['--editor', '--import', '--quit'], env=env, check=True, timeout=120)
        subprocess.run(base + ['--export-release', 'Linux Playtest', str(executable)], env=env, check=True, timeout=120)
        with executable.open('rb') as file:
            if file.read(4) != b'\x7fELF':
                raise ValueError('Expected a Linux ELF executable')
        executable.chmod(0o755)
        if {p.name for p in package.iterdir()} != {APP}:
            raise ValueError('Expected exactly one executable with an embedded game pack')
        smoke(executable, package, env)
        for name in ['START-HERE.md', 'FEEDBACK.md']:
            shutil.copyfile(here / name, package / name)
        shutil.copyfile(repo_license, package / 'GAME-LICENSE.txt')
        shutil.copytree(here / 'notices', package / 'notices')
        with ZipFile(output, 'x', compression=ZIP_DEFLATED) as archive:
            for member in sorted(package.rglob('*')):
                if member.is_file():
                    archive.write(member, member.relative_to(work))
    print(f'{sha256(output)}  {output}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--godot', required=True, type=Path, help='Path to the Godot 4.5.1 editor executable')
    parser.add_argument('--templates', required=True, type=Path, help='Official 4.5.1 export_templates.tpz')
    parser.add_argument('--output', required=True, type=Path, help='Path to a new ZIP file')
    args = parser.parse_args()
    build(args.godot.resolve(), args.templates.resolve(), args.output.resolve())


if __name__ == '__main__':
    main()
