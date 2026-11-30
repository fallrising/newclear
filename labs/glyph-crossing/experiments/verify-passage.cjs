const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createRequire } = require('node:module');
const puppeteer = createRequire(path.resolve(__dirname, '../../glyph-optics/package.json'))('puppeteer-core');
const sailToLock = require('./sail-to-lock.cjs');
const { followChapter } = require('./follow-chapter.cjs');

const order = ['lock', 'bells', 'crane', 'sail', 'lens', 'homefire'];
const game = path.resolve(process.env.PASSAGE_GAME_DIR || path.join(__dirname, '..'));
const root = pathToFileURL(game + path.sep).href;

async function verify(browser, chapters, mobile) {
  const page = await browser.newPage();
  const mode = mobile ? 'mobile' : 'desktop';
  const errors = [];
  const loaded = new Set();
  try {
    page.setDefaultTimeout(7500);
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('requestfailed', req => errors.push('Failed request: ' + req.url()));
    page.on('request', req => {
      if (!req.url().startsWith(root) && !req.url().startsWith('data:')) errors.push('Unexpected request: ' + req.url());
    });
    page.on('response', res => { if (res.ok()) loaded.add(res.url()); });
    await page.setOfflineMode(true);
    await page.setViewport(mobile ? {width:320, height:740, isMobile:true, hasTouch:true} : {width:960, height:800});
    await page.emulateMediaFeatures([{name:'prefers-reduced-motion', value:mobile ? 'reduce' : 'no-preference'}]);

    if (chapters[0] === 'lock' && !mobile) {
      await page.goto(new URL('index.html', root).href);
      await sailToLock(page);
    } else {
      await page.goto(new URL(chapters[0] + '.html', root).href);
    }

    async function capture(chapter, state) {
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'Horizontal overflow');
      if (process.env.PASSAGE_SHOTS) {
        await fs.mkdir(process.env.PASSAGE_SHOTS, {recursive:true});
        await page.screenshot({path:path.join(process.env.PASSAGE_SHOTS, chapter + '-' + mode + '-' + state + '.png'), fullPage:true});
      }
    }

    for (const [index, chapter] of chapters.entries()) {
      assert.equal(page.url(), new URL(chapter + '.html', root).href);
      assert.equal(await page.$eval('#onward', el => el.hidden), true);
      assert.ok(loaded.has(new URL('art/' + chapter + '.svg', root).href), 'Backdrop was not loaded: ' + chapter);
      const next = await page.$('#next-chapter');
      if (next) assert.equal(await next.isVisible(), false);
      await capture(chapter, 'start');
      const play = require('./check-' + chapter + '.cjs');
      await play(page, {mobile});
      await page.waitForSelector('#onward', {visible:true});
      await capture(chapter, 'win');
      const upcoming = chapters[index + 1];
      if (upcoming) await followChapter(page, '#next-chapter', upcoming + '.html', mobile);
      if (chapter === 'homefire') {
        await followChapter(page, '#onward', 'index.html', mobile);
        await page.waitForSelector('nav button', {visible:true});
      }
      console.log('PASS', mode, chapter);
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function main() {
  const chapters = process.argv.slice(2);
  const start = order.indexOf(chapters[0]);
  assert.ok(start >= 0 && chapters.every((name, i) => order[start+i] === name), 'Specify consecutive chapters in voyage order');
  assert.ok(process.env.CHROME, 'Set CHROME to the Chromium executable');
  const browser = await puppeteer.launch({executablePath:process.env.CHROME, args:['--enable-unsafe-swiftshader']});
  try {
    console.log(await browser.version());
    for (const mobile of [false, true]) await verify(browser, chapters, mobile);
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
