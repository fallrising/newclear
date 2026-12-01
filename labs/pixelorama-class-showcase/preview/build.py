"""Validate the Pixelorama mage export and assemble a portable HTML preview."""
import argparse
import base64
import hashlib
import json
import struct
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
VERSION = 'v1.2.4-stable'
BINARY_SHA = '2cb27aee3f7fdf763d0ae16972f6975606959a071f4cd33f6ef1429eb8385049'
DURATIONS = [200] * 4 + [100] * 6


def normalize(source, raw):
    png = (raw / 'mage.png').read_bytes()
    export = json.loads((raw / 'mage.json').read_text(encoding='utf-8'))
    with ZipFile(source) as archive:
        native = json.loads(archive.read('data.json'))
    if png[:16] != b'\x89PNG\r\n\x1a\n\0\0\0\rIHDR' or len(png) < 33:
        raise ValueError('expected a PNG with IHDR')
    if struct.unpack('>IIBB', png[16:26]) != (480, 48, 8, 6):
        raise ValueError('expected a 480×48 RGBA atlas')
    for project in (native, export):
        if (project['pixelorama_version'], project['pxo_version'], project['size_x'], project['size_y']) != (VERSION, 8, 48, 48):
            raise ValueError('unexpected Pixelorama format')
        durations = [frame['duration'] * 1000 / project['fps'] for frame in project['frames']]
        if durations != DURATIONS:
            raise ValueError('unexpected frame count or timing')
    # This CLI export omits tags. The original project is authoritative for clips.
    tags = {tag['name']: (tag['from'] - 1, tag['to']) for tag in native['tags']}
    if len(native['tags']) != 2 or tags != {'idle': (0, 4), 'skill': (4, 10)}:
        raise ValueError('expected native idle and skill tags')
    return {
        'schemaVersion': 1, 'classId': 'mage',
        'source': {'path': 'assets/source/mage.pxo', 'sha256': hashlib.sha256(source.read_bytes()).hexdigest()},
        'tool': {'version': VERSION, 'binarySha256': BINARY_SHA},
        'atlas': {'path': 'assets/raw-export/mage.png', 'sha256': hashlib.sha256(png).hexdigest(), 'width': 480, 'height': 48},
        'frames': [{'x': 48 * i, 'y': 0, 'w': 48, 'h': 48, 'durationMs': ms} for i, ms in enumerate(DURATIONS)],
        'clips': {name: {'start': start, 'end': end, 'loop': name == 'idle'} for name, (start, end) in tags.items()},
    }, png


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, default=ROOT / 'assets/source/mage.pxo')
    parser.add_argument('--raw', type=Path, default=ROOT / 'assets/raw-export')
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    try:
        manifest, png = normalize(args.source, args.raw)
        page = Path(__file__).with_name('mage.html').read_text(encoding='utf-8')
        page = page.replace('__MANIFEST__', json.dumps(manifest)).replace('__ATLAS__', base64.b64encode(png).decode('ascii'))
        args.output.write_text(page, encoding='utf-8')
    except (OSError, KeyError, TypeError, ValueError) as error:
        parser.exit(1, f'{error}\n')


if __name__ == '__main__':
    main()
