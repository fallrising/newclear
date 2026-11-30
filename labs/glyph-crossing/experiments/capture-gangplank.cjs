const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');

const { launch } = createRequire(
  path.resolve(__dirname, '../../glyph-optics/package.json')
)('puppeteer-core');

async function main() {
  const [before, after, output] = process.argv.slice(2);
  assert(before && after && output && process.env.CHROME,
    'Usage: CHROME=/path/to/chrome node experiments/capture-gangplank.cjs before/harbour.html after/harbour.html output');
  await fs.mkdir(output, { recursive: true });

  const browser = await launch({ executablePath: process.env.CHROME, headless: true });
  try {
    const page = await browser.newPage();
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);

    const baseline = new Map();
    for (const [build, file] of [['before', before], ['after', after]]) {
      for (const [width, scale] of [[320, 1], [390, 1], [390, 2], [412, 1], [412, 2]]) {
        const label = `${build}-${width}@${scale}x`;
        await page.setViewport({ width, height: 750, deviceScaleFactor: scale });
        await page.goto(pathToFileURL(path.resolve(file)).href, { waitUntil: 'load' });
        const stage = await page.waitForSelector('svg.stage', { visible: true });

        async function capture(phase, docked) {
          await page.waitForFunction(expected => {
            const plank = document.querySelector('#plank');
            const next = document.querySelector('#next');
            const visible = el => el.getClientRects().length > 0 &&
              getComputedStyle(el).visibility === 'visible';
            return plank && next && visible(plank) === expected &&
              next.hidden === !expected && visible(next) === expected;
          }, { timeout: 5000 }, docked).catch(error => {
            throw new Error(`${label}-${phase}: unexpected plank or #next state`, { cause: error });
          });
          return Buffer.from(await stage.screenshot({
            type: 'png',
            path: path.join(output, `${label}-${phase}.png`),
          }));
        }

        const waiting = await capture('waiting', false);
        await page.keyboard.press('ArrowUp');
        await page.keyboard.press('e');
        const docked = await capture('docked', true);
        await page.keyboard.press('r');
        const reset = await capture('reset', false);
        assert(reset.equals(waiting), `${label}: reset PNG differs from waiting PNG`);
        const size = `${width}@${scale}x`;
        if (build === 'before') {
          baseline.set(size, { waiting, docked });
        } else {
          const original = baseline.get(size);
          assert(original.waiting.equals(waiting), `${label}: opening scene changed`);
          assert(!original.docked.equals(docked), `${label}: docked scene is identical`);
        }
      }
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
