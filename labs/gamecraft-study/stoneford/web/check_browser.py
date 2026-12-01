"""Run the built preview in offline Chromium; verify real Canvas drawing."""

import argparse
import hashlib
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('html', type=Path)
    parser.add_argument('--godot-report', type=Path, required=True)
    parser.add_argument('--screenshot', type=Path)
    args = parser.parse_args()
    content = Path(__file__).resolve().parents[1] / 'content'
    spec = json.loads((content / 'scene.json').read_bytes())
    mage = spec['mage']
    size = mage['frame_size']
    r = mage['render_size']
    x, y = spec['points']['spawn']
    gx, gy = spec['points']['gate']
    ax, ay = (int(v * r / size + 0.5) for v in mage['anchor'])
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(offline=True, reduced_motion='reduce', viewport={'width': 960, 'height': 780})
        errors, requests = [], []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
        page.on('request', lambda req: requests.append(req.url) if req.url.startswith(('http:', 'https:')) else None)
        page.add_init_script('''
          window.atlasDraws = [];
          const draw = CanvasRenderingContext2D.prototype.drawImage;
          CanvasRenderingContext2D.prototype.drawImage = function(image, ...coords) {
            window.atlasDraws.push({src: image.src, coords});
            return draw.call(this, image, ...coords);
          };
        ''')
        page.goto(args.html.resolve().as_uri())
        expect(page.get_by_role('status')).to_have_attribute('data-ready', 'true')
        expect(page.get_by_role('status')).to_contain_text(f'城門 ({gx}, {gy})')
        for clip, label in [('idle', '待機'), ('cast', '施法姿勢')]:
            button = page.get_by_role('button', name=label)
            button.click()
            expect(button).to_have_attribute('aria-pressed', 'true')
            assert page.evaluate('atlasDraws.at(-1).coords') == [mage[clip]['start'] * size, 0, size, size, x - ax, y - ay, r, r]
        paths = [content / 'scene.json', content / 'mage.png']
        digests = page.evaluate(r'''async () => {
          const script = document.querySelector('script').textContent;
          const bundle = JSON.parse(script.match(/const bundle = (\[[^\n]+\]);/)[1]);
          const hash = async base64 => Array.from(new Uint8Array(await crypto.subtle.digest(
            'SHA-256', Uint8Array.from(atob(base64), c => c.charCodeAt(0)))))
            .map(n => n.toString(16).padStart(2, '0')).join('');
          return [await hash(bundle[0]), await hash(atlasDraws.at(-1).src.split(',')[1])];
        }''')
        assert digests == [hashlib.sha256(path.read_bytes()).hexdigest() for path in paths]
        prefix = 'STONEFORD_PACK '
        report, = (json.loads(line[len(prefix):]) for line in args.godot_report.read_text().splitlines() if line.startswith(prefix))
        assert report == {'hashes': digests, 'spawn': [x, y], 'gate': [gx, gy], 'anchor': [ax, ay]}
        for px, py in [(x, y), (gx, gy)]:
            assert page.evaluate('([x, y]) => [...document.querySelector("canvas").getContext("2d").getImageData(x, y, 1, 1).data]', [px, py]) == [255, 212, 138, 255]
        assert not errors and not requests, (errors, requests)
        if args.screenshot:
            page.screenshot(path=str(args.screenshot))
        print(f'PASS AC-04 Chromium {browser.version}: hashes {digests}; spawn ({x}, {y}), gate ({gx}, {gy}), drawn anchor ({ax}, {ay})')
        browser.close()


if __name__ == '__main__':
    main()
