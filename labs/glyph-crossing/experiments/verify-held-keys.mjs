import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const browser=await chromium.launch({executablePath:process.env.CHROME,
  channel:process.env.CHROME ? undefined : 'chrome',args:['--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage();
  await page.goto(new URL('../index.html',import.meta.url).href);
  const keyboard=page.keyboard;
  const read=()=>page.locator('output').innerText();
  await keyboard.press('ArrowRight');
  await keyboard.press('ArrowUp');
  // A second down before up produces Chromium's auto-repeat keydown.
  await keyboard.down('e');
  assert.match(await read(),/取得枯木.*木材 1/);
  await keyboard.down('e');
  assert.match(await read(),/取得枯木.*木材 1/);
  await keyboard.up('e');
  await keyboard.press('e');
  assert.match(await read(),/無法施工/);
  await keyboard.press('ArrowDown');
  await keyboard.press('ArrowRight');
  await keyboard.down('e');
  await keyboard.down('e');
  assert.match(await read(),/橋板已鋪好.*已修/);
  await keyboard.up('e');
  await keyboard.down('r');
  assert.match(await read(),/1,3.*木材 0.*中斷/);
  await keyboard.down('ArrowRight');
  await keyboard.down('ArrowRight');
  await keyboard.up('ArrowRight');
  await keyboard.down('r');
  assert.match(await read(),/3,3.*木材 0.*中斷/);
  await keyboard.up('r');
  await keyboard.press('r');
  assert.match(await read(),/1,3.*木材 0.*中斷/);
  console.log('PASS',browser.version(),'held E/R, fresh presses and repeated movement');
} finally {await browser.close();}
