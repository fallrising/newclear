import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const browser=await chromium.launch({channel:'chrome'});
try {
  const page=await browser.newPage({viewport:{width:960,height:740}});
  const errors=[];page.on('pageerror', e=>errors.push(e.message));
  await page.goto(new URL('index.html',import.meta.url).href);
  const keys=async(...seq)=>{for(const k of seq)await page.keyboard.press(k);};
  const expect=async(re)=>assert.match(await page.locator('output').innerText(),re);
  await mkdir('evidence',{recursive:true});
  const capture=name=>page.screenshot({path:`evidence/${name}.png`});
  await expect(/1,3.*木材 0.*中斷/);await capture('start');
  await keys('ArrowRight','ArrowRight','ArrowRight');await expect(/不能通行.*3,3/);
  await keys('ArrowLeft','ArrowUp','e','e');await expect(/2,2.*木材 1/);
  await keys('ArrowDown','ArrowRight','e');await expect(/3,3.*木材 0.*已修/);await capture('bridge');
  await keys(...Array(4).fill('ArrowRight'));await expect(/第一關完成.*7,3/);await capture('finish');
  await keys('r');await expect(/1,3.*木材 0.*中斷/);assert.deepEqual(errors,[]);
  console.log('PASS blocked crossing, harvest, bridge, exit, reset;',browser.version());
} finally {await browser.close();}
