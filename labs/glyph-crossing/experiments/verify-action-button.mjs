import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const browser=await chromium.launch({executablePath:process.env.CHROME,
  channel:process.env.CHROME ? undefined : 'chrome',args:['--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage();
  await page.goto(new URL('../index.html',import.meta.url).href);
  const button=name=>page.getByRole('button',{name,exact:true});
  const read=()=>page.locator('output').innerText();
  const keys=async(...sequence)=>{for(const key of sequence)await page.keyboard.press(key);};
  await button('互動 E').click();
  assert.match(await read(),/枯樹按 E 採木/);
  await keys('ArrowRight','ArrowUp');
  await button('採木 E').click();
  assert.match(await read(),/木材 1/);
  await keys('ArrowRight');
  await button('互動 E').click();
  assert.match(await read(),/南方.*3,2.*木材 1/);
  await keys('ArrowDown');
  await button('鋪板 E').click();
  assert.match(await read(),/木材 0.*已修/);
  assert(await button('互動 E').isVisible());
  await keys('r');
  assert.match(await read(),/1,3.*木材 0.*中斷/);
  assert(await button('互動 E').isVisible());
  console.log('PASS',browser.version(),'empty, harvest, wrong shore cell, repair, reset');
} finally {await browser.close();}
