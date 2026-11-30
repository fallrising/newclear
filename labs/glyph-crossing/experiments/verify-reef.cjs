const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createRequire } = require('node:module');
const puppeteer = createRequire(path.resolve(__dirname, '../../glyph-optics/package.json'))('puppeteer-core');

const gameDir = process.env.REEF_GAME_DIR || path.resolve(__dirname, '..');
const ballast = pathToFileURL(path.resolve(gameDir, 'ballast.html')).href;
const reef = new URL('reef.html', ballast).href;
const shots = process.env.REEF_SHOTS;
const keys = ['ArrowLeft', 'ArrowRight'];
const labels = ['向左移動', '向右移動', '渡過 E'];
const lanes = ['左', '中', '右'];
const ids = ['left', 'middle', 'right'];
const stages = [
  { start: 1, gap: 1, flow: 1 },
  { start: 1, gap: 1, flow: -1 },
  { start: 2, gap: 2, flow: 1 },
];
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

async function run(browser, mobile) {
  const page = await browser.newPage();
  try {
    page.setDefaultTimeout(4500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.setOfflineMode(true);
    const localRoot = new URL('.', ballast).href;
    page.on('request', request => {
      if (!request.url().startsWith(localRoot) && !request.url().startsWith('data:')) {
        errors.push('Resource outside the game directory: ' + request.url());
      }
    });
    page.on('requestfailed', request => errors.push('Failed request: ' + request.url()));
    await page.setViewport(mobile ? { width: 320, height: 700, isMobile: true, hasTouch: true } :
      { width: 960, height: 820 });
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: mobile ? 'reduce' : 'no-preference' }]);
    const press = key => page.keyboard.press(key);
    const input = i => mobile ? page.tap(`::-p-aria([name="${labels[i]}"][role="button"])`) : press([...keys, 'e'][i]);
    const text = () => page.$eval('#pilot-readout', el => el.textContent.trim());
    const contains = str => page.waitForFunction(s => document.querySelector('#pilot-readout')?.textContent.includes(s), {}, str);
    const visible = (selector, show) => page.waitForSelector(selector, show ? { visible: true } : { hidden: true });
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    const link = async (selector, href, url) => {
      assert.equal(await page.$eval(selector, el => el.getAttribute('href')), href);
      await Promise.all([page.waitForNavigation(), mobile ? page.tap(selector) : page.click(selector)]);
      assert.equal(page.url(), url);
    };
    const state = async (index, lane = stages[index].start) => {
      const { gap, flow } = stages[index];
      await contains(`第 ${index + 1}／3 渡｜缺口：${lanes[gap]} 水流：向${flow > 0 ? '右' : '左'}一線｜船：${lanes[lane]}線`);
      for (const [i, id] of ids.entries()) {
        assert.equal(await page.$eval(`#reef-${id}`, el => getComputedStyle(el).visibility),
          i === gap ? 'hidden' : 'visible');
      }
    };
    const steer = async (index, lane) => {
      const start = stages[index].start;
      for (let i = 0; i < Math.abs(lane - start); i++) await input(lane < start ? 0 : 1);
      await state(index, lane);
    };
    const reset = async () => {
      await press('r');
      await state(0);
      await visible('#return-ballast', false);
    };
    const win = async () => {
      await contains('第四關完成');
      await visible('#return-ballast', true);
      assert.equal(await page.$eval('#return-ballast', el => el.getAttribute('href')), 'ballast.html');
      assert.equal(await overflow(), false);
    };
    const shot = async name => {
      assert.equal(await overflow(), false);
      if (shots) await page.screenshot({ path: path.join(shots, `reef-${name}.png`) });
    };

    await page.goto(ballast);
    await visible('#next-reef', false);
    if (shots && !mobile) await page.screenshot({ path: path.join(shots, 'ballast-start.png') });
    const depart = async () => {
      for (const key of 'e Left e Right e Left Left e Right Right e Left Left e'.split(' ')) {
        await press(key === 'e' ? key : `Arrow${key}`);
      }
      await visible('#next-reef', true);
    };
    await depart();
    if (!mobile) {
      await press('r');
      await visible('#next-reef', false);
      await depart();
    }
    await link('#next-reef', 'reef.html', reef);
    await state(0);
    await visible('#return-ballast', false);
    if (!mobile && shots) await shot('desktop');

    if (mobile) {
      await shot('start');
      for (const [i, lane] of [0, 2, 1].entries()) {
        await steer(i, lane);
        await input(2);
        assert.ok((await text()).includes(i === 2 ? '第四關完成' : `第 ${i + 2}／3 渡`));
      }
      await win();
      await shot('win');
      await link('#return-ballast', 'ballast.html', ballast);
      await depart();
      await link('#replay', 'harbour.html', new URL('harbour.html', ballast).href);
      await press('ArrowUp');
      await press('e');
      await visible('#next', true);
      await link('#next', 'ballast.html', ballast);
      await visible('#next-reef', false);
      assert.deepEqual(errors, []);
      return;
    }

    await steer(0, 0);
    await input(2);
    await page.waitForFunction(() => {
      const pose = new DOMMatrix(getComputedStyle(document.querySelector('#ferry-token')).transform);
      return pose.f < 350 && pose.f > 175;
    });
    for (const key of ['e', 'ArrowRight', 'e', 'ArrowLeft', 'e']) await press(key);
    await state(1);
    await reset();
    await steer(0, 0);
    await input(2);
    await reset();
    await pause(450);
    await state(0);

    for (const [i, { gap, flow }] of stages.entries()) {
      const correct = gap - flow;
      for (const lane of [0, 1, 2].filter(lane => lane !== correct)) {
        await steer(i, lane);
        await input(2);
        const landing = lane + flow;
        await page.waitForFunction(fragment => document.querySelector('output').textContent.includes(fragment),
          {}, landing < 0 || landing > 2 ? '推出航道' : '礁石');
        await state(i);
        await visible('#return-ballast', false);
      }
      await steer(i, correct);
      await input(2);
      if (i < 2) await state(i + 1);
    }
    await win();
    await press('e');
    await press('ArrowLeft');
    await win();
    await reset();
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

(async () => {
  assert.ok(process.env.CHROME, 'Set CHROME to the Chromium executable');
  if (shots) await fs.mkdir(shots, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME });
  try {
    await run(browser, false);
    await run(browser, true);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
