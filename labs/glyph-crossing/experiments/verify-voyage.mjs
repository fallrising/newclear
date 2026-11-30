import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const browser=await chromium.launch({executablePath:process.env.CHROME,
  channel:process.env.CHROME?undefined:'chrome',args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:960,height:820}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const keys=async(...seq)=>{for(const k of seq)await page.keyboard.press(k);};
  const enter=()=>page.getByRole('button',{name:'互動 E'}).click();
  const out=page.locator('output');
  const shot=name=>page.locator('svg.stage').screenshot({path:fileURLToPath(new URL('../evidence/voyage/'+name+'.png',import.meta.url))});
  for(const entry of ['index.html','reference-2d.html']){
    await page.goto(new URL('../'+entry,import.meta.url).href);
    assert(await page.locator('#next-chapter').isHidden());
    await keys('ArrowRight','ArrowUp','e','ArrowDown','ArrowRight','e',...Array(4).fill('ArrowRight'));
    assert(await page.locator('#next-chapter').isVisible());
    await page.locator('#next-chapter').click();
    await page.waitForURL('**/harbour.html');
  }
  await enter();assert.match(await out.innerText(),/塔火已亮/);
  await keys('ArrowDown','e');assert.match(await out.innerText(),/南燈一閃/);
  assert.equal(await page.locator('#south').getAttribute('visibility'),'visible');
  await page.waitForFunction(()=>document.querySelector('#south').getAttribute('visibility')==='hidden');
  await keys('ArrowUp','ArrowUp','e','r');
  await page.waitForTimeout(700);assert(await page.locator('#next').isHidden());
  await keys('ArrowUp','e');await page.locator('#next').waitFor();
  assert.equal(await page.locator('#plank').getAttribute('visibility'),'visible');
  await shot('docked');await page.locator('#next').click();await page.waitForURL('**/ballast.html');
  await shot('loading');
  // All three on the right: return the last small box, without restarting.
  for(let i=0;i<3;i++){
    await keys('e','ArrowLeft','e');
    if(i<2)await keys('ArrowRight');
  }
  assert.match(await out.innerText(),/滑回碼頭/);
  await page.waitForFunction(()=>document.querySelector('#dock-cargo').childElementCount===1);
  assert(await page.locator('#replay').isHidden());
  // Move a small box from the heavy hold, then fetch the one on the dock.
  await keys('e','ArrowLeft','e','ArrowRight','ArrowRight','e','ArrowLeft','ArrowLeft');
  await enter();
  assert.match(await out.innerText(),/第三關完成/);
  await page.waitForTimeout(950);await shot('departure');
  await keys('r');assert.equal(await page.locator('#dock-cargo use').count(),3);
  assert(await page.locator('#replay').isHidden());
  // Mirror the balanced arrangement and verify reset cancels a pending slide.
  for(let i=0;i<3;i++){
    await keys('e','ArrowLeft','e');
    if(i<2)await keys('ArrowRight');
  }
  await keys('r');await page.waitForTimeout(700);
  assert.equal(await page.locator('#dock-cargo use').count(),3);
  await keys('e','ArrowLeft','ArrowLeft','e','ArrowRight','ArrowRight','e','ArrowLeft','e','ArrowRight','e','ArrowLeft','e');
  assert.match(await out.innerText(),/第三關完成/);
  assert.deepEqual(errors,[]);
  console.log('PASS',browser.version(),'both first-level entries, wrong light, dock, wrong load, recovery, mirrored solution, reset');
}finally{await browser.close();}
