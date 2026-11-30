const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createRequire } = require('node:module');
const puppeteer = createRequire(path.resolve(__dirname,
  '../../glyph-optics/package.json'))('puppeteer-core');

(async () => {
  assert(process.env.CHROME, 'Set CHROME to the browser executable');
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME, timeout: 5000
  });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(3000);
    await page.setViewport({ width: 320, height: 700 });
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.goto(pathToFileURL(path.resolve(__dirname, '../ballast.html')).href,
      { timeout: 5000 });
    const L = 'ArrowLeft', R = 'ArrowRight';
    const keys = async (...seq) => {
      for (const key of seq) await page.keyboard.press(key);
    };
    const status = () => page.$eval('output', el => el.textContent.trim());
    const check = async (message, action) => {
      const actual = await status();
      if (message instanceof RegExp) assert.match(actual, message);
      else assert.equal(actual, message);
      const buttons = await page.$$eval('nav button', els => els.filter(el =>
        !el.disabled && el.getClientRects().length).map(el => el.innerText.trim()));
      assert(buttons.includes(action), `Expected ${action}; got ${buttons.join(', ')}`);
    };
    const intro = () => check(/北岸貨棧/, '搬起大箱 E');
    const boundary = async key => {
      const before = await status();
      await keys(key);
      assert.equal(await status(), before);
    };

    await keys('r');
    await intro();
    await boundary(R);
    await page.click('nav button[aria-label="向左移動"]');
    await check('右艙無貨。', '查看貨位 E');
    await keys(R);
    await check('碼頭有3箱，頂層大箱。', '搬起大箱 E');

    await keys('e');
    await boundary(R);
    await keys(L);
    await check('右艙無貨。手持大箱。', '放下大箱 E');
    await keys('e', R);
    await check('碼頭有2箱，頂層小箱。', '搬起小箱 E');
    await keys('e', L);
    await check('右艙有1箱，頂層大箱。手持小箱。', '放下小箱 E');
    const layout = await page.$eval('output', el => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return {
        lineCount: new Set([...range.getClientRects()].map(rect => rect.top)).size,
        overflow: document.documentElement.scrollWidth > innerWidth
      };
    });
    assert.deepEqual(layout, { lineCount: 1, overflow: false });
    if (process.env.ARRIVAL_SHOT) await page.screenshot({ path: process.env.ARRIVAL_SHOT });

    await keys('e', L, R);
    await check('右艙有2箱，頂層小箱。', '搬起小箱 E');
    await keys('e', L);
    await check('左艙無貨。手持小箱。', '放下小箱 E');
    await keys('e');
    await boundary(L);
    await keys(R);
    await check('右艙有1箱，頂層大箱。', '搬起大箱 E');
    await keys(R);
    await check('碼頭有1箱，頂層小箱。', '搬起小箱 E');

    await keys('e', L, 'e');
    await page.waitForFunction(() => /箱子已回到碼頭/.test(
      document.querySelector('output').textContent), { timeout: 3000 });
    await keys(R);
    await check('碼頭有1箱，頂層小箱。', '搬起小箱 E');
    await keys('r');
    await intro();
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
