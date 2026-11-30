const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createRequire } = require('node:module');
const puppeteer = createRequire(path.resolve(__dirname,
  '../../glyph-optics/package.json'))('puppeteer-core');

(async () => {
  assert(process.env.CHROME, 'Set CHROME to the browser executable');
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewport({ width: 320, height: 700 });
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.goto(pathToFileURL(path.resolve(__dirname, '../ballast.html')).href);
    const L = 'ArrowLeft', R = 'ArrowRight', E = 'e';
    const keys = async (...seq) => {
      for (const key of seq) await page.keyboard.press(key);
    };
    async function check(sign, status, { dock, splash = '', sailed = false } = {}) {
      const s = await page.evaluate(() => {
        const id = name => document.getElementById(name);
        return {
          label: id('location').textContent.trim(),
          tilt: id('boat').style.transform,
          status: document.querySelector('output').textContent,
          dock: id('dock-cargo').childElementCount,
          splash: ['right', 'left'].filter(side =>
            getComputedStyle(id('splash-' + side)).visibility === 'visible').join(','),
          sailed: !id('replay').hidden,
          wake: getComputedStyle(id('wake')).visibility === 'visible',
          overflow: document.documentElement.scrollWidth > innerWidth
        };
      });
      assert.equal(s.overflow, false);
      assert(s.label.endsWith(['左艙吃水較深', '兩側吃水齊平', '右艙吃水較深'][sign + 1]), s.label);
      const rotation = /^rotate\((-?[\d.]+)deg\)$/.exec(s.tilt);
      assert(rotation, s.tilt);
      assert.equal(Math.sign(Number(rotation[1])) || 0, sign);
      assert.match(s.status, status);
      assert.equal(s.splash, splash);
      assert.equal(s.sailed, sailed);
      assert.equal(s.wake, sailed);
      if (dock !== undefined) assert.equal(s.dock, dock);
    }

    await check(0, /北岸貨棧/, { dock: 3 });
    await keys(E);
    await check(0, /搬起大箱/, { dock: 2 });
    await keys(L, E);
    await check(1, /放下貨箱/, { dock: 2 });
    if (process.env.DRAFT_SHOT) await page.screenshot({ path: process.env.DRAFT_SHOT });
    await keys(E);
    await check(0, /搬起大箱/);
    await keys(L, E);
    await check(-1, /放下貨箱/);
    await keys(E);
    await check(0, /搬起大箱/);

    for (const heavyRight of [true, false]) {
      const heavy = heavyRight ? [L] : [L, L];
      const back = heavy.map(() => R);
      const light = heavyRight ? [L, L] : [L];
      const sign = heavyRight ? 1 : -1;
      await keys('r');
      await check(0, /北岸貨棧/, { dock: 3 });
      await keys(E, ...heavy, E, ...back, E, ...heavy, E, ...back, E, ...light, E);
      await check(sign, /偏重.*滑回碼頭/, {
        dock: 0, splash: heavyRight ? 'right' : 'left'
      });
      await page.waitForFunction(() => document.getElementById('dock-cargo').childElementCount === 1);
      await check(sign, /箱子已回到碼頭/, { dock: 1 });
    }

    await keys('r');
    await check(0, /北岸貨棧/, { dock: 3 });
    await keys(E, L, E, R, E, L, L, E, R, R, E, L, L, E);
    await check(0, /第三關完成/, { dock: 0, sailed: true });
    await keys('r');
    await check(0, /北岸貨棧/, { dock: 3 });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
