import assert from 'node:assert/strict';
import { mkdir, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const destination=process.env.CHOICE_CAPTURE;
if(destination) await mkdir(destination,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME,
  channel:process.env.CHROME ? undefined : 'chrome',args:['--enable-unsafe-swiftshader']});
const errors=[];
const harvest=['ArrowRight','ArrowUp','e','ArrowRight','ArrowDown'];
const routes={
  bridge:[...harvest,'e',...Array(4).fill('ArrowRight')],
  ferry:[...harvest,'ArrowDown','e','ArrowUp','ArrowRight','ArrowDown','ArrowRight','ArrowRight'],
};
function monitor(page){
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
}
async function status(page,re){
  assert.match(await page.locator('output').textContent(),re);
}
try {
  for(const entry of ['index.html','reference-2d.html']){
    const context=await browser.newContext({hasTouch:true,viewport:{width:390,height:844},reducedMotion:'reduce'});
    const page=await context.newPage();
    monitor(page);
    await page.goto(new URL('../'+entry,import.meta.url).href);
    if(entry==='index.html') assert.equal(await page.locator('#fallback').isVisible(),false);
    const tap=key=>page.locator('nav button').nth(['ArrowLeft','ArrowUp','ArrowDown','ArrowRight','e','r'].indexOf(key)).tap();
    for(const cutOff of [7,8,9]){
      for(const key of routes.ferry.slice(0,cutOff)) await tap(key);
      await tap('ArrowLeft');
      if(cutOff===7) await status(page,/按 ↑.*3,4.*木材 0.*中斷/);
      if(cutOff===8) await status(page,/按 →.*4,3.*木材 0.*中斷/);
      if(cutOff===9) await status(page,/不能通行.*5,2.*木材 0.*中斷/);
      await tap('r');
      await status(page,/1,3.*木材 0.*中斷/);
    }
    for(const key of routes.ferry) await tap(key);
    await status(page,/第一關完成.*7,3.*中斷/);
    await tap('e');
    await page.waitForURL('**/harbour.html');
    await context.close();
  }
  for(const [name,keys] of Object.entries(routes)){
    const viewport={width:1280,height:720};
    const context=await browser.newContext({viewport,deviceScaleFactor:1,
      recordVideo:destination ? {dir:destination,size:viewport} : undefined});
    const page=await context.newPage();
    monitor(page);
    await page.goto(new URL('../index.html?seed=7&hud=0&dpr=1',import.meta.url).href);
    assert.equal(await page.locator('#fallback').isVisible(),false);
    assert.equal(await page.locator('footer').isVisible(),false);
    const gl=await page.locator('canvas').evaluate(canvas=>canvas.getContext('webgl2').getParameter(0x1F02));
    if(destination) await page.waitForTimeout(900);
    for(const [i,key] of keys.entries()){
      await page.keyboard.press(key);
      if(destination){
        await page.waitForTimeout(name==='bridge' ? 1450 : 1250);
        if((name==='bridge' && i===6) || (name==='ferry' && i===7))
          await page.screenshot({path:join(destination,name+'.png')});
      }
    }
    await status(page,new RegExp('第一關完成.*7,3.*'+(name==='bridge'?'已修':'中斷')));
    if(destination) await page.waitForTimeout(1900);
    const video=page.video();
    await context.close();
    if(destination) await rename(await video.path(),join(destination,name+'.webm'));
    console.log('PASS',name,gl);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',browser.version(),'both entries, touch, reset, directional strokes, blocked crossing, chapter transition');
} finally {await browser.close();}
