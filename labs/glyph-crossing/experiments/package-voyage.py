"""Build the offline ten-chapter game from the runtime files beside this script."""
import argparse
import hashlib
from pathlib import Path
import zipfile

GAME = Path(__file__).resolve().parents[1]
CHAPTERS = ('harbour', 'ballast', 'reef', 'lock', 'bells', 'crane', 'sail', 'lens', 'homefire')
FILES = [
    'index.html', 'reference-2d.html', 'controls.js', 'rules.js', 'game.js', 'play.js',
    'scene.js', 'bell.js', 'reef-rescue.js', 'passage.css', 'voyage.css', 'touch-controls.css',
    'vendor/three-r170.js', 'vendor/glyph-kit.js', 'vendor/LICENSE-three.txt',
    'vendor/LICENSE-cinderwatch.txt',
]
for chapter in CHAPTERS:
    FILES.extend([chapter + '.html', chapter + '.js'])
for chapter in CHAPTERS[3:]:
    FILES.append('art/' + chapter + '.svg')


def build(output):
    files = {name: (GAME / name).read_bytes() for name in FILES}
    files['LICENSE'] = (GAME.parents[1] / 'LICENSE').read_bytes()
    files['開始.txt'] = ('霧渡口\n完整解壓資料夾，用桌面 Chrome 開啟 index.html。'
                       '鍵盤方向鍵移動，E 互動，R 重玩目前關卡。畫面也提供操作按鈕。\n'
                       '想接著先前的航程，可直接開啟該關的 HTML。\n').encode()
    with zipfile.ZipFile(output, 'w') as archive:
        for name, data in sorted(files.items()):
            entry = zipfile.ZipInfo('fog-ferry/' + name, date_time=(1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    print(hashlib.sha256(output.read_bytes()).hexdigest(), output)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    build(parser.parse_args().output)
