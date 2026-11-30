const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createRequire } = require('node:module');
const puppeteer = createRequire(path.resolve(__dirname, '../../glyph-optics/package.json'))('puppeteer-core');

const names = ['向左移動', '向上移動', '向下移動', '向右移動', '互動 E', '重玩 R'];
const keys = ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight', 'e', 'r'];
const selector = i => `::-p-aria([name="${names[i]}"][role="button"])`;

async function verifyShortcutKeys(page) {
  const { keyboard } = page;
  const read = () => page.$eval('output', el => el.textContent);
  await page.evaluate(() => document.activeElement?.blur());
  await keyboard.press('ArrowRight');
  await keyboard.press('ArrowUp');
  const before = await read();
  assert.match(before, /座標 2,2.*木材 0/);

  for (const [key, modifier] of [
    ['r', 'ctrlKey'], ['e', 'metaKey'], ['ArrowRight', 'altKey'],
  ]) {
    const allowed = await page.evaluate((key, modifier) =>
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', {
        key, [modifier]: true, bubbles: true, cancelable: true,
      })), key, modifier);
    assert.equal(allowed, true, `${modifier}+${key} was canceled`);
    assert.equal(await read(), before, `${modifier}+${key} changed output`);
  }

  async function heldE(expected) {
    await keyboard.down('e');
    const success = await read();
    assert.match(success, expected);
    await keyboard.down('e');
    assert.equal(await read(), success, 'Repeated E changed output');
    await keyboard.up('e');
  }

  await heldE(/取得枯木.*木材 1/);
  await keyboard.press('e');
  assert.match(await read(), /無法施工/);
  await keyboard.press('ArrowDown');
  await keyboard.press('ArrowRight');
  await heldE(/橋板已鋪好.*木材 0.*已修/);

  await keyboard.down('r');
  assert.match(await read(), /座標 1,3.*木材 0.*中斷/);
  await keyboard.down('ArrowRight');
  assert.match(await read(), /座標 2,3/);
  await keyboard.down('ArrowRight');
  await keyboard.up('ArrowRight');
  const moved = await read();
  assert.match(moved, /座標 3,3/);
  await keyboard.down('r');
  assert.equal(await read(), moved, 'Repeated R reset the game');
  await keyboard.up('r');
  await keyboard.press('r');
  assert.match(await read(), /座標 1,3.*木材 0.*中斷/);
}

async function verify(page, entry, errors) {
  await page.setViewport({ width: 1280, height: 800 });
  await page.goto(pathToFileURL(path.resolve(__dirname, '..', entry)).href);
  await page.waitForSelector(selector(5), { visible: true });
  const buttons = await Promise.all(names.map((_, i) => page.$(selector(i))));
  buttons.forEach((button, i) => assert.ok(button, names[i]));
  assert.deepEqual(await page.$$eval('nav button', els => els.slice(0, 4).map(el => el.innerText.trim())),
    ['←', '↑', '↓', '→']);
  assert.equal(await page.$$eval('nav button', els => els.length), 6);

  async function state(x, y, wood = 0, bridge = false, won = false) {
    const text = await page.$eval('output', el => el.textContent);
    const match = text.match(/座標\s+(\d+),(\d+)\s+木材\s+(\d+)\s+橋\s+(已修|中斷)/);
    assert.ok(match, text);
    assert.deepEqual([+match[1], +match[2], +match[3], match[4] === '已修'], [x, y, wood, bridge], text);
    assert.equal(text.includes('第一關完成'), won, text);
    const label = won ? '前往碼頭 E' : entry === 'index.html' && x === 1 && y === 1 && wood === 0 && !bridge
      ? '採木 E'
      : entry === 'index.html' && x === 3 && y === 3 && wood > 0 && !bridge
        ? '鋪板 E'
        : '互動 E';
    assert.equal(await buttons[4].evaluate(el => el.innerText.trim()), label);
    const axButton = await page.$(`::-p-aria([name="${label}"][role="button"])`);
    assert.ok(axButton && await buttons[4].evaluate((el, match) => el === match, axButton),
      `Expected Interact button to have accessible name "${label}"`);
  }

  await state(1, 3);
  if (entry === 'index.html' && process.env.HUD_SHOT) {
    const nav = await page.$('nav');
    await nav.screenshot({ path: process.env.HUD_SHOT });
  }

  for (let i = 0; i < buttons.length; i++) {
    await page.keyboard.press('Tab');
    assert.ok(await buttons[i].evaluate(el =>
      el instanceof HTMLButtonElement && el === document.activeElement && el.matches(':focus-visible')),
    `Tab ${i + 1}: expected visible focus on ${names[i]}`);
  }

  // Focus via Tab, then use native activation from a tile with room for two steps.
  await buttons[5].click();
  await page.keyboard.down('Shift');
  try {
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
  } finally {
    await page.keyboard.up('Shift');
  }
  assert.ok(await buttons[3].evaluate(el => el === document.activeElement));
  await page.keyboard.press('Enter');
  await state(2, 3);
  await page.keyboard.press('Space');
  await state(3, 3);

  for (const mode of ['click', 'keyboard']) {
    // Avoid a focused button interfering with the gameplay shortcut checks.
    await page.evaluate(() => document.activeElement.blur());
    const act = i => mode === 'click' ? buttons[i].click() : page.keyboard.press(keys[i]);
    async function step(i, ...expected) {
      await act(i);
      await state(...expected);
    }
    await step(5, 1, 3);
    // Check left from x=2 and down from y=2, where a double move is not blocked.
    await step(3, 2, 3);
    // Move up twice at x=1 later; at x=2 the uncut tree would mask a double move.
    await step(0, 1, 3);
    await step(1, 1, 2);
    await step(2, 1, 3);
    await step(1, 1, 2);
    await step(1, 1, 1);
    await step(4, 1, 1, 1);
    await step(3, 2, 1, 1);
    await step(3, 3, 1, 1);
    await step(2, 3, 2, 1);
    await step(2, 3, 3, 1);
    await step(4, 3, 3, 0, true);
    await step(3, 4, 3, 0, true);
    await step(3, 5, 3, 0, true);
    await step(3, 6, 3, 0, true);
    await step(3, 7, 3, 0, true, true);
    await step(5, 1, 3);
  }

  await page.setViewport({ width: 320, height: 700 });
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  assert.equal(await page.evaluate(() => innerWidth), 320);
  for (let i = 0; i < buttons.length; i++) {
    const box = await buttons[i].boundingBox();
    assert.ok(box && box.width > 0 && box.height > 0 &&
      box.x >= 0 && box.x + box.width <= 320 &&
      box.y >= 0 && box.y + box.height <= 700,
    `${names[i]} outside 320×700 viewport: ${JSON.stringify(box)}`);
  }
  await verifyShortcutKeys(page);
  assert.deepEqual(errors, [], 'Page JavaScript errors');
}

(async () => {
  assert.ok(process.env.CHROME, 'Set CHROME to the Chrome executable path');
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME,
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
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
        await verify(page, entry, errors);
        console.log(`PASS ${entry}`);
      } catch (error) {
        console.error(`FAIL ${entry}:`, error);
        if (errors.length) console.error(errors.join('\n'));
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
