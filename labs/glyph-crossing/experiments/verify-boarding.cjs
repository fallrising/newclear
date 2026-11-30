'use strict';

const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { pathToFileURL } = require('node:url');

const puppeteer = createRequire(
  path.resolve(__dirname, '../../glyph-optics/package.json')
)('puppeteer-core');

const harbour = pathToFileURL(path.resolve(__dirname, '../harbour.html')).href;
const ballast = new URL('ballast.html', harbour).href;

async function main() {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 412, height: 750 });
    let action;

    async function assertWaiting() {
      assert.equal(page.url(), harbour);
      assert.deepEqual(await action.evaluate(button => ({
        label: button.textContent.trim(),
        plank: getComputedStyle(document.querySelector('#plank')).visibility,
        nextHidden: document.querySelector('#next').hidden
      })), { label: '互動 E', plank: 'hidden', nextHidden: true });
    }

    async function atNorth() {
      await page.goto(harbour);
      action = await page.waitForSelector('nav button::-p-text(互動 E)');
      await assertWaiting();
      await page.keyboard.press('ArrowUp');
    }

    async function assertDocked() {
      await page.waitForFunction(() =>
        getComputedStyle(document.querySelector('#plank')).visibility === 'visible'
      );
      assert.equal(page.url(), harbour);
      assert.equal(await action.evaluate(button => button.textContent.trim()), '登船 E');
      assert.equal(await page.$eval('#next', link => link.hidden), false);
    }

    async function board(input) {
      await Promise.all([page.waitForNavigation(), input()]);
      assert.equal(page.url(), ballast);
    }

    await atNorth();
    await page.keyboard.down('e');
    await assertWaiting();
    await assertDocked();
    if (process.env.BOARD_SHOT) {
      await page.screenshot({ path: process.env.BOARD_SHOT });
    }
    await page.keyboard.down('e'); // Still held: Puppeteer marks this keydown as repeated.
    await page.keyboard.up('e');
    await delay(700);
    await assertDocked();
    await board(() => page.keyboard.press('e'));

    await atNorth();
    await page.keyboard.press('e');
    await assertWaiting();
    await page.keyboard.press('e'); // A fresh press during docking must not queue boarding.
    await assertDocked();
    await delay(700);
    await assertDocked();
    await board(() => action.click());

    await atNorth();
    await page.keyboard.press('e');
    await assertDocked();
    await board(() => page.click('#next'));

    await atNorth();
    await page.keyboard.press('e');
    await assertWaiting();
    await page.keyboard.press('r');
    await assertWaiting();
    await delay(700);
    await assertWaiting();

    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('e');
    await assertDocked();
    await page.keyboard.press('r');
    await assertWaiting();
    await delay(700);
    await assertWaiting();
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
