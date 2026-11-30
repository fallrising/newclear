import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const browser=await chromium.launch({executablePath:process.env.CHROME,
  channel:process.env.CHROME ? undefined : 'chrome',args:['--disable-webgl']});
try {
  const page=await browser.newPage();
  await page.goto(new URL('../index.html',import.meta.url).href);
  const link=page.locator('#fallback a');
  await link.waitFor({state:'visible'});
  assert.equal(await page.locator('footer').isVisible(),false,'unavailable 3D HUD must be hidden');
  await page.keyboard.press('Tab');
  assert(await link.evaluate(el=>el===document.activeElement));
  await page.keyboard.press('Enter');
  await page.waitForURL('**/reference-2d.html');
  const output=page.locator('output');
  const keys=async(...sequence)=>{for(const key of sequence)await page.keyboard.press(key);};
  await keys('ArrowRight','ArrowRight','ArrowRight');
  assert.match(await output.innerText(),/這裡不能通行。.*座標 3,3/);
  await keys('ArrowLeft');
  assert.equal((await output.innerText()).trim(),'座標 2,3　木材 0　橋 中斷');
  await keys('ArrowUp','e');
  assert.match(await output.innerText(),/木材 1/);
  await keys('ArrowDown','ArrowRight','e');
  assert.match(await output.innerText(),/木材 0.*橋 已修/);
  await keys('e');
  assert.match(await output.innerText(),/橋已修好.*東岸燈塔.*座標 3,3.*木材 0.*橋 已修/);
  await keys('ArrowRight','ArrowRight','ArrowRight','ArrowRight');
  assert.match(await output.innerText(),/第一關完成.*7,3/);
  await keys('r');
  assert.match(await output.innerText(),/1,3.*木材 0.*橋 中斷/);
  await keys('e');
  assert.match(await output.innerText(),/枯樹.*座標 1,3.*木材 0.*橋 中斷/);
  console.log('PASS',browser.version(),'WebGL disabled, keyboard fallback, 2D finish and reset');
} finally {await browser.close();}
