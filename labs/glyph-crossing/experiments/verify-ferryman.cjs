const assert = require('node:assert/strict');
const path = require('node:path');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');

const puppeteer = createRequire(
  path.resolve(__dirname, '../../glyph-optics/package.json')
)('puppeteer-core');
const harbour = pathToFileURL(path.resolve(
  process.env.HARBOUR_PAGE || path.join(__dirname, '../harbour.html')
)).href;

const dialogue = {
  intro: '霧裡的船夫舉起手燈。「看我停在哪條水道，替我點亮那頭的岸燈！」',
  docking: '船夫應聲道：「看見了，這就靠岸！」',
  docked: '船夫繫緊纜繩：「上船吧，該裝貨了。」'
};

async function verify(browser, width) {
  const page = await browser.newPage();
  try {
    await page.setViewport({ width, height: 700 });
    await page.goto(harbour);
    const press = key => page.keyboard.press(key);
    const status = text => page.waitForFunction(
      text => document.querySelector('output')?.textContent.includes(text), {}, text
    );
    const snapshot = () => page.evaluate(() => {
      const shown = el => !!el?.getClientRects().length && getComputedStyle(el).visibility === 'visible';
      const story = document.querySelector('main > p');
      return {
        text: story.innerText.trim(),
        scene: document.querySelector('main svg').getBoundingClientRect().top,
        nav: document.querySelector('nav').getBoundingClientRect().top,
        next: shown(document.getElementById('next')),
        live: [...document.querySelectorAll(
          'output, [aria-live]:not([aria-live="off"]), [role~="status"], [role~="alert"], [role~="log"]'
        )].map(el => el.localName),
      };
    });
    await status('塔腳。用');
    const baseline = await snapshot();
    async function check(phase) {
      const now = await snapshot();
      assert.equal(now.text, dialogue[phase], `${width}px ${phase}: ${now.text}`);
      assert.equal(now.next, phase === 'docked');
      assert.deepEqual(now.live, ['output']);
      assert.ok(Math.abs(now.scene - baseline.scene) <= 1, `${width}px ${phase}: scene shifted`);
      assert.ok(Math.abs(now.nav - baseline.nav) <= 1, `${width}px ${phase}: nav shifted`);
    }
    async function dock() {
      await press('ArrowUp');
      await press('e');
      await status('正沿浮標靠岸');
      await check('docking');
    }
    async function waitDocked() {
      await status('船已繫妥');
      await page.waitForSelector('#next', { visible: true });
      await check('docked');
    }

    await check('intro');
    await press('ArrowDown');
    await press('e');
    await status('南燈一閃');
    await check('intro');
    await press('r');
    await dock();
    await press('r');
    await status('塔腳。用');
    await new Promise(resolve => setTimeout(resolve, 700));
    await check('intro');
    await dock();
    await waitDocked();
    await press('r');
    await status('塔腳。用');
    await check('intro');
    await dock();
    await waitDocked();
    if (width === 320) {
      const lineCount = await page.$eval('main > p', paragraph => {
        const line = [...paragraph.children].find(el => getComputedStyle(el).visibility === 'visible');
        const range = document.createRange();
        range.selectNodeContents(line);
        return new Set([...range.getClientRects()].map(rect => rect.top)).size;
      });
      assert.equal(lineCount, 1, 'Docked line wraps at 320px');
      if (process.env.FERRY_SHOT) await page.screenshot({ path: process.env.FERRY_SHOT });
    }
    await Promise.all([page.waitForNavigation(), press('e')]);
    assert.match(new URL(page.url()).pathname, /\/ballast(?:\.html)?\/?$/);
  } finally {
    await page.close();
  }
}

(async () => {
  assert.ok(process.env.CHROME, 'Set CHROME to the Chrome executable');
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME });
  try {
    for (const width of [320, 385, 412, 768]) await verify(browser, width);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
