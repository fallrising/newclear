const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createRequire } = require('node:module');
const puppeteer = createRequire(path.resolve(__dirname, '../../glyph-optics/package.json'))('puppeteer-core');

const controls = 'nav button';
const rects = page => page.$$eval(controls, buttons =>
  buttons.map(button => button.getBoundingClientRect().toJSON()));
const settle = page => page.evaluate(() =>
  new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

async function verify(page, entry) {
  const url = pathToFileURL(path.resolve(__dirname, '..', entry)).href;
  const open = async viewport => {
    await page.setViewport(viewport);
    await page.goto(url);
    await page.waitForSelector(controls, { visible: true });
    await settle(page);
  };

  await open({ width: 1280, height: 800 });
  assert.ok(await page.evaluate(() => matchMedia('(pointer: fine)').matches));
  const desktop = await rects(page);
  assert.equal(desktop.length, 6);
  await page.evaluate(() => {
    const link = document.querySelector('link[href="touch-controls.css"]');
    if (link) link.disabled = true;
  });
  await settle(page);
  assert.deepEqual(await rects(page), desktop, 'Touch CSS changed desktop controls');

  await open({ width: 320, height: 700, isMobile: true, hasTouch: true });
  assert.ok(await page.evaluate(() => matchMedia('(pointer: coarse)').matches));

  async function layout() {
    assert.ok(await page.evaluate(() =>
      innerWidth === 320 && document.documentElement.scrollWidth <= 320),
    'Horizontal overflow or incorrect mobile viewport');
    const boxes = await rects(page);
    assert.equal(boxes.length, 6);
    assert.ok(await page.$$eval(controls, buttons => buttons.every(button => {
      const s = getComputedStyle(button);
      return s.visibility === 'visible' && Number(s.opacity) > 0;
    })), 'Hidden touch control');
    boxes.forEach((a, i) => {
      assert.ok(a.width >= 44 && a.height >= 44, `Control ${i} is too small`);
      assert.ok(a.left >= 0 && a.right <= 320 && a.top >= 0 && a.bottom <= 700,
        `Control ${i} is outside the viewport`);
      boxes.slice(0, i).forEach((b, j) => {
        assert.ok(Math.max(b.left - a.right, a.left - b.right,
          b.top - a.bottom, a.top - b.bottom) >= 8,
        `Controls ${j} and ${i} are too close`);
      });
    });
    return boxes;
  }

  async function state(x, y, wood = 0, repaired = false, action, won = false) {
    const text = await page.$eval('output', el => el.textContent);
    assert.match(text, new RegExp(
      `座標\\s+${x},${y}\\s+木材\\s+${wood}\\s+橋\\s+${repaired ? '已修' : '中斷'}`));
    if (action) assert.match(text, action);
    assert.equal(text.includes('第一關完成'), won, text);
  }

  async function tap(i, ...expected) {
    const { x, y, width, height } = (await layout())[i];
    await page.touchscreen.tap(x + width / 2, y + height / 2);
    await settle(page);
    await state(...expected);
  }

  await state(1, 3);
  await layout();
  if (entry === 'index.html' && process.env.TOUCH_SHOT) {
    const { x, y, width, height } = await (await page.$('nav')).boundingBox();
    await page.screenshot({ path: process.env.TOUCH_SHOT, clip: { x, y, width, height }, captureBeyondViewport: false });
  }
  await tap(3, 2, 3);
  await tap(1, 2, 2);
  await tap(4, 2, 2, 1, false, /取得枯木/);
  await tap(2, 2, 3, 1);
  await tap(3, 3, 3, 1);
  await tap(4, 3, 3, 0, true, /橋板已鋪好/);
  for (let x = 4; x <= 7; x++) {
    await tap(3, x, 3, 0, true, undefined, x === 7);
  }
  await tap(5, 1, 3);
  await layout();
}

(async () => {
  assert.ok(process.env.CHROME, 'Set CHROME to the Chrome executable path');
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME,
    headless: true,
    args: ['--blink-settings=primaryPointerType=4,availablePointerTypes=4', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    for (const entry of ['index.html', 'reference-2d.html']) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(String(error)));
      page.on('console', message => {
        if (message.type() === 'error') errors.push(message.text());
      });
      try {
        await verify(page, entry);
        assert.deepEqual(errors, [], 'Browser errors');
        console.log(`PASS ${entry}`);
      } catch (error) {
        console.error(`FAIL ${entry}:`, error, ...errors);
        process.exitCode = 1;
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
