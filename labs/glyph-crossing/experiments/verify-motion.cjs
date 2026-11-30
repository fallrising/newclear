// experiments/verify-motion.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createRequire } = require('node:module');
const puppeteer = createRequire(
  path.resolve(__dirname, '../../glyph-optics/package.json')
)('puppeteer-core');

const moves = ['ArrowRight', 'ArrowUp', 'e', 'ArrowDown', 'ArrowRight', 'e'];
const crossing = Array(4).fill('ArrowRight');

async function fixture(browser, errors, fixed = true, startReduced = false) {
  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.setViewport({ width: 960, height: 720, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument(() => {
    let now = 1000, id = 0;
    const pending = new Map();
    Object.defineProperty(performance, 'now', { value: () => now });
    window.requestAnimationFrame = callback => {
      pending.set(++id, callback);
      return id;
    };
    window.cancelAnimationFrame = handle => pending.delete(handle);
    window.advanceFrame = time => {
      if (time < now) throw new Error('Clock moved backwards');
      now = time;
      for (const handle of [...pending.keys()]) {
        const callback = pending.get(handle);
        pending.delete(handle);
        if (callback) callback(now);
      }
    };
  });

  async function motion(reduce) {
    await page.emulateMediaFeatures([{
      name: 'prefers-reduced-motion',
      value: reduce ? 'reduce' : 'no-preference',
    }]);
    assert.equal(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), reduce);
  }

  await motion(startReduced);
  const url = pathToFileURL(path.resolve(__dirname, '../index.html'));
  url.search = `${fixed ? 't=12&' : ''}seed=7&hud=0&dpr=1`;
  await page.goto(url.href);
  await page.waitForSelector('canvas');
  await page.waitForSelector('output');
  return {
    motion,
    async keys(keys) {
      for (const key of keys) await page.keyboard.press(key);
    },
    async status(x, y, wood, bridge, won = false) {
      const text = await page.$eval('output', node => node.textContent);
      assert.match(text, new RegExp(
        `座標\\s+${x},${y}\\s+木材\\s+${wood}\\s+橋\\s+${bridge ? '已修' : '中斷'}`
      ));
      assert.equal(text.includes('第一關完成'), won, text);
    },
    async frame(time) {
      await page.evaluate(time => window.advanceFrame(time), time);
      return Buffer.from(await page.screenshot({ type: 'png' }));
    },
    close: () => page.close(),
  };
}

function same(a, b, message) {
  assert.ok(a.equals(b), message);
}
function different(a, b, message) {
  assert.ok(!a.equals(b), message);
}

(async () => {
  assert.ok(process.env.CHROME, 'Set CHROME to the Chromium executable path');
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME,
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const errors = [];
  try {
    const normal = await fixture(browser, errors);
    const live = await fixture(browser, errors);
    const opening = await live.frame(1000);
    await live.status(1, 3, 0, false);
    await normal.frame(1000);
    await normal.keys(moves);
    await normal.status(3, 3, 0, true);
    const settled = await normal.frame(2000);

    await live.frame(1900);
    await live.keys(moves);
    await live.status(3, 3, 0, true);
    different(await live.frame(1999), settled, 'Bridge did not animate');
    await live.motion(true);
    same(await live.frame(2000), settled, 'Reduced bridge did not settle next frame');
    await live.motion(false);
    same(await live.frame(2001), await normal.frame(2001), 'Bridge animation replayed');

    await normal.keys(crossing);
    await normal.status(7, 3, 0, true, true);
    await normal.frame(2600);
    await live.frame(2599);
    await live.motion(true);
    await live.keys(crossing);
    await live.status(7, 3, 0, true, true);
    same(await live.frame(2600), await normal.frame(2600),
      'Reduced win did not show the settled reflection next frame');

    await live.keys(['r']);
    await live.status(1, 3, 0, false);
    same(await live.frame(2601), opening, 'Reset did not restore the fixed-phase opening');
    await normal.close();
    await live.close();

    const ambient = await fixture(browser, errors, false);
    await ambient.frame(1000);
    await ambient.keys([...moves, ...crossing]);
    await ambient.status(7, 3, 0, true, true);
    const before = await ambient.frame(2000);
    const moving = await ambient.frame(2300);
    different(before, moving, 'Normal winning ambience did not move');
    await ambient.motion(true);
    const frozen = await ambient.frame(2300);
    same(frozen, moving, 'Freezing jumped phase');
    same(await ambient.frame(4300), frozen, 'Ambience moved during 2000 ms of reduction');
    await ambient.motion(false);
    same(await ambient.frame(4300), frozen, 'Resuming jumped phase');
    different(await ambient.frame(4600), frozen, 'Ambience did not resume');
    await ambient.status(7, 3, 0, true, true);
    await ambient.close();
    const initial = await fixture(browser, errors, false, true);
    const stillOpening = await initial.frame(1000);
    same(await initial.frame(3000), stillOpening, 'Initial OS preference was ignored');
    await initial.close();
    assert.deepEqual(errors, [], 'Browser errors');
    console.log('PASS motion');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
