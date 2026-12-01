"""Run the mage preview in Chromium (requires Playwright and Chromium)."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def pixel(page, x, y):
    return page.locator('canvas').evaluate(
        '(canvas, [x,y]) => [...canvas.getContext("2d").getImageData(x,y,1,1).data]',
        [x, y],
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('preview', type=Path)
    parser.add_argument('--edited', type=Path)
    parser.add_argument('--screenshots', type=Path)
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        print('Chromium', browser.version)
        page = browser.new_page(viewport={'width': 390, 'height': 844})
        errors, requests = [], []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('request', lambda req: requests.append(req.url))
        page.clock.install()
        page.goto(args.preview.resolve().as_uri())
        button, status = page.get_by_role('button', name='展示火球'), page.locator('output')
        expect(status).to_have_text('待機')
        assert pixel(page, 0, 0) == [0, 0, 0, 0]
        original = pixel(page, 29, 17)
        assert original == [226, 247, 255, 255], original
        page.clock.run_for(245)
        assert pixel(page, 29, 18) != original
        button.click()
        expect(status).to_have_text('施放火球')
        expect(button).to_be_disabled()
        page.clock.run_for(275)
        assert pixel(page, 34, 17) == [255, 242, 170, 255]
        page.clock.run_for(410)
        expect(status).to_have_text('待機')
        expect(button).to_be_enabled()
        assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
        page.emulate_media(reduced_motion='reduce')
        if args.edited:
            page.goto(args.edited.resolve().as_uri())
            expect(status).to_have_text('待機')
            assert pixel(page, 29, 17) == [255, 180, 94, 255]
        button.click()
        expect(status).to_have_text('火球關鍵影格')
        # Keep a fixed image for visual comparison and check a fractional DPR on a narrow viewport.
        compare = browser.new_page(viewport={'width': 320, 'height': 844}, device_scale_factor=1.25,
                                   reduced_motion='reduce')
        compare.on('pageerror', lambda error: errors.append(str(error)))
        compare.on('request', lambda req: requests.append(req.url))
        compare.goto(args.preview.resolve().as_uri())
        a = compare.get_by_role('button', name='A 原版')
        b = compare.get_by_role('button', name='B 清晰版')
        canvas = compare.locator('canvas')
        expect(a).to_have_attribute('aria-pressed', 'true')
        expect(canvas).to_have_attribute('width', '48')
        if args.screenshots:
            expect(a).to_be_enabled()
            compare.screenshot(path=args.screenshots / 'a-original.png')
        b.click()
        expect(b).to_have_attribute('aria-pressed', 'true')
        expect(a).to_have_attribute('aria-pressed', 'false')
        backing, css_width, dpr = canvas.evaluate('(c) => [c.width, c.getBoundingClientRect().width, devicePixelRatio]')
        assert backing > 48 and backing % 48 == 0 and abs(css_width * dpr - backing) < .1
        scale = backing // 48
        assert pixel(compare, 29 * scale, 17 * scale) == original
        if args.screenshots:
            compare.screenshot(path=args.screenshots / 'b-crisp.png')
        compare.set_viewport_size({'width': 280, 'height': 844})
        expect(canvas).not_to_have_attribute('width', str(backing))
        assert compare.evaluate('document.documentElement.scrollWidth === innerWidth')
        compare.get_by_role('button', name='展示火球').click()
        expect(compare.locator('output')).to_have_text('火球關鍵影格')
        a.click()
        expect(canvas).to_have_attribute('width', '48')
        assert pixel(compare, 34, 17) == [255, 242, 170, 255]
        assert not errors and not any(url.startswith(('http:', 'https:')) for url in requests), (errors, requests)
        print('PASS: idle, fireball pixels, return, reduced motion, A/B sizing and frame preservation, no HTTP requests')
        if args.edited:
            print('PASS: edited source pixel reaches the browser')
        browser.close()


if __name__ == '__main__':
    main()
