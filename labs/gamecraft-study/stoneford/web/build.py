"""Bundle the canonical Stoneford content into an offline HTML preview."""

import argparse
import base64
import json
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    here = Path(__file__).resolve().parent
    content = here.parent / 'content'
    pack = (content / 'scene.json').read_bytes()
    json.loads(pack)
    atlas = (content / 'mage.png').read_bytes()
    bundle = json.dumps([base64.b64encode(data).decode('ascii') for data in (pack, atlas)])
    html = (here / 'preview.html').read_text(encoding='utf-8')
    placeholder = '/*CONTENT_BUNDLE*/'
    if html.count(placeholder) != 1:
        raise ValueError('Expected exactly one Stoneford content bundle placeholder')
    args.output.write_text(html.replace(placeholder, bundle), encoding='utf-8')


if __name__ == '__main__':
    main()
