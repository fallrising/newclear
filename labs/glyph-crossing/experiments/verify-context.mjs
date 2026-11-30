import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const browser=await chromium.launch({executablePath:process.env.CHROME,
  channel:process.env.CHROME ? undefined : 'chrome',args:['--enable-unsafe-swiftshader']});
try {
  for(const hud of [1,0]){
    const page=await browser.newPage({viewport:{width:800,height:480}});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(new URL('../index.html?t=12&dpr=1&hud='+hud,import.meta.url).href);
    const output=page.locator('output'), canvas=page.locator('canvas');
    const keys=async(...sequence)=>{for(const key of sequence)await page.keyboard.press(key);};
    await keys('ArrowRight','ArrowUp','e');
    const carrying=await output.textContent();
    assert.match(carrying,/2,2.*木材 1/);
    const before=await canvas.screenshot();
    for(let cycle=0;cycle<2;cycle++){
      await canvas.evaluate(c=>{
        window.loss=c.getContext('webgl2').getExtension('WEBGL_lose_context');
        window.loss.loseContext();
      });
      await page.locator('#fallback').waitFor({state:'visible'});
      await keys('r','ArrowDown');
      assert.equal(await output.textContent(),carrying);
      await page.evaluate(()=>window.loss.restoreContext());
      await page.locator('#fallback').waitFor({state:'hidden',timeout:10000});
      assert.equal(await page.locator('footer').isVisible(),Boolean(hud));
      assert.equal(await output.textContent(),carrying);
      assert((await canvas.screenshot()).equals(before),'restored frame must match held-timber frame');
    }
    await keys('ArrowDown','ArrowRight','e','ArrowRight','ArrowRight','ArrowRight','ArrowRight');
    assert.match(await output.textContent(),/第一關完成.*7,3/);
    await keys('r');assert.match(await output.textContent(),/1,3.*木材 0.*中斷/);
    assert.deepEqual(errors,[]);
    console.log('PASS Chromium',browser.version(),'HUD',hud,'two restorations, finish, reset');
    await page.close();
  }
} finally {await browser.close();}
