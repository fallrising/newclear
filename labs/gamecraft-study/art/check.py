"""Check the committed Stoneford concepts against the renderer and manifest."""
import hashlib
import json
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image


def connected(grid):
    assert len(grid) == 7 and all(len(row) == 14 for row in grid)
    walk = {(x, y) for y, row in enumerate(grid) for x, tile in enumerate(row) if tile in 'AB+='}
    start, end = ((pt for pt in walk if grid[pt[1]][pt[0]] == marker) for marker in 'AB')
    a, = start
    b, = end
    queue = [a]
    reached = {a}
    for x, y in queue:
        for pt in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if pt in walk and pt not in reached:
                queue.append(pt)
                reached.add(pt)
    return b in reached


def main():
    here = Path(__file__).resolve().parent
    source = here / 'concepts'
    with TemporaryDirectory() as temp:
        rebuilt = Path(temp)
        subprocess.run([sys.executable, str(here / 'build.py'), '--output', temp], check=True)
        files = {f.relative_to(source) for f in source.rglob('*') if f.is_file()}
        assert files == {f.relative_to(rebuilt) for f in rebuilt.rglob('*') if f.is_file()}
        for relative in files:
            assert (source / relative).read_bytes() == (rebuilt / relative).read_bytes(), relative
    manifest = json.loads((source / 'manifest.json').read_text())
    assert manifest['schema'] == 1
    for group, count, size, anchor in [('actors', 15, (64, 64), [32, 58]), ('structures', 8, (128, 104), [64, 92]), ('maps', 5, (224, 112), None)]:
        assert len(manifest[group]) == count
        for meta in manifest[group].values():
            path = source / meta['image']
            assert hashlib.sha256(path.read_bytes()).hexdigest() == meta['sha256'], path
            with Image.open(path) as art:
                assert art.size == size == tuple(meta['size']) and art.mode == 'RGBA', path
                if anchor:
                    assert meta['anchor'] == anchor and art.getbbox() and art.getpixel((0, 0))[3] == 0, path
                else:
                    assert connected(meta['grid']), path
    print('PASS AC-05: reproducible assets, 15 actors, 8 structures, 5 connected layout grids')


if __name__ == '__main__':
    main()
