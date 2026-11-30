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
  const button=name=>page.getByRole('button',{name,exact:true});
  const out=page.locator('output');
  const shot=name=>page.locator('svg.stage').screenshot({path:fileURLToPath(new URL('../evidence/voyage/'+name+'.png',import.meta.url))});
  for(const entry of ['index.html','reference-2d.html']){
    const start=new URL('../'+entry,import.meta.url).href;
    const link=page.locator('#next-chapter');
    const depart=button('前往碼頭 E');
    for(const input of ['reset','key','button','link']){
      await page.goto(start);
      assert(await link.isHidden());
      assert(await depart.isHidden());
      await keys('ArrowRight','ArrowUp','e','ArrowDown','ArrowRight');
      await page.keyboard.down('e'); // Repair, then keep E held while walking to the tower.
      await keys(...Array(4).fill('ArrowRight'));
      await page.keyboard.down('e');
      await page.keyboard.up('e');
      assert.equal(page.url(),start);
      assert.match(await out.innerText(),/第一關完成/);
      assert(await link.isVisible());
      assert(await depart.isVisible());
      if(input==='reset'){
        if(entry==='index.html' && process.env.BEACON_EXIT_SHOT)
          await page.screenshot({path:process.env.BEACON_EXIT_SHOT});
        await keys('r','e');
        assert.equal(page.url(),start);
        assert(await link.isHidden());
        assert(await depart.isHidden());
        continue;
      }
      if(input==='key')await keys('e');
      if(input==='button')await depart.click();
      if(input==='link')await link.click();
      await page.waitForURL('**/harbour.html');
      assert.match(await out.innerText(),/塔腳/);
    }
  }
  await button('互動 E').click();assert.match(await out.innerText(),/塔火已亮/);
  await keys('ArrowDown','e');assert.match(await out.innerText(),/南燈一閃/);
  assert.equal(await page.locator('#south').getAttribute('visibility'),'visible');
  await page.waitForFunction(()=>document.querySelector('#south').getAttribute('visibility')==='hidden');
  await keys('ArrowUp','ArrowUp','e','r');
  await page.waitForTimeout(700);assert(await page.locator('#next').isHidden());
  await keys('ArrowUp','e');await page.locator('#next').waitFor();
  assert.equal(await page.locator('#plank').getAttribute('visibility'),'visible');
  await shot('docked');await page.locator('#next').click();await page.waitForURL('**/ballast.html');
  await shot('loading');
  assert(await button('搬起大箱 E').isEnabled());
  await keys('ArrowLeft');
  await button('查看貨位 E').click();
  assert.match(await out.innerText(),/還沒有貨箱/);
  await keys('ArrowRight');
  await button('搬起大箱 E').click();
  await keys('ArrowLeft');
  await page.setViewportSize({width:320,height:700});
  assert(await button('放下大箱 E').isEnabled());
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(process.env.CARGO_ACTION_SHOT)await page.screenshot({path:process.env.CARGO_ACTION_SHOT});
  await button('放下大箱 E').click();
  assert(await button('搬起大箱 E').isEnabled());
  await keys('ArrowRight');
  assert(await button('搬起小箱 E').isEnabled());
  await keys('r');
  assert(await button('搬起大箱 E').isEnabled());
  await page.setViewportSize({width:960,height:820});
  const screenCorners=item=>{
    const matrix=item.getScreenCTM();
    return [[0,0],[34,-29]].flatMap(([x,y])=>{
      const point=new DOMPoint(x,y).matrixTransform(matrix);
      return [point.x,point.y];
    });
  };
  // All three on the right: return the last small box, without restarting.
  for(let i=0;i<3;i++){
    await keys('e','ArrowLeft','e');
    if(i<2)await keys('ArrowRight');
  }
  assert.match(await out.innerText(),/滑回碼頭/);
  const sliding=await page.evaluateHandle(()=>{
    const item=Array.from(document.querySelectorAll('use')).find(el=>el.getAnimations().length);
    for(const transition of document.querySelector('#boat').getAnimations())transition.finish();
    const motion=item.getAnimations()[0];
    motion.pause();
    motion.currentTime=motion.effect.getTiming().duration;
    return item;
  });
  assert(await button('退箱中').isDisabled());
  const endpoint=await sliding.evaluate(screenCorners);
  await sliding.evaluate(item=>item.getAnimations()[0].finish());
  await page.waitForFunction(()=>document.querySelector('#dock-cargo').childElementCount===1);
  const landed=await page.locator('#dock-cargo use').evaluate(screenCorners);
  const landingError=Math.max(...landed.map((value,i)=>Math.abs(value-endpoint[i])));
  console.log('Landing error in CSS pixels:',landingError);
  assert(landingError<1,'box landing discontinuity: '+landingError+' CSS px');
  assert(await page.locator('#replay').isHidden());
  assert(await button('搬起小箱 E').isEnabled());
  // Move a small box from the heavy hold, then fetch the one on the dock.
  await keys('e','ArrowLeft','e','ArrowRight','ArrowRight','e','ArrowLeft','ArrowLeft');
  await button('放下小箱 E').click();
  assert(await button('已出航').isDisabled());
  assert.match(await out.innerText(),/第三關完成/);
  await page.locator('#voyage').evaluate(async ship=>{
    await Promise.all(ship.getAnimations().map(animation=>animation.finished));
  });
  await shot('departure');
  await keys('r');assert.equal(await page.locator('#dock-cargo use').count(),3);
  assert(await page.locator('#replay').isHidden());
  assert(await button('搬起大箱 E').isEnabled());
  // Mirror the balanced arrangement and verify reset cancels a pending slide.
  for(let i=0;i<3;i++){
    await keys('e','ArrowLeft','e');
    if(i<2)await keys('ArrowRight');
  }
  await keys('r');await page.waitForTimeout(700);
  assert.equal(await page.locator('#dock-cargo use').count(),3);
  await keys('e','ArrowLeft','ArrowLeft','e','ArrowRight','ArrowRight','e','ArrowLeft','e','ArrowRight','e','ArrowLeft','e');
  assert.match(await out.innerText(),/第三關完成/);
  // Put the final small box on the lighter side; the heavier side must splash.
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const [heavy,light] of [['右','左'],['左','右']]){
    await keys('r');
    const heavyDistance=heavy==='右'?1:2;
    const lightDistance=3-heavyDistance;
    for(const distance of [heavyDistance,heavyDistance,lightDistance]){
      await keys('e',...Array(distance).fill('ArrowLeft'),'e');
      if(distance===heavyDistance)await keys(...Array(distance).fill('ArrowRight'));
    }
    assert.match(await out.innerText(),new RegExp(heavy+'艙偏重'));
    const spray=await page.locator('#splash path').evaluateAll(paths=>
      paths.filter(path=>getComputedStyle(path).visibility==='visible').map(path=>path.id));
    assert.deepEqual(spray,[heavy==='右'?'splash-right':'splash-left']);
    if(heavy==='左')await shot('port-heavy');
    await page.waitForFunction(()=>document.querySelector('#dock-cargo').childElementCount===1);
    assert.match(await out.innerText(),/箱子已回到碼頭/);
    assert.equal(await page.locator('#cargo use').count(),2);
    assert.equal(await page.locator('#splash path').evaluateAll(paths=>
      paths.some(path=>getComputedStyle(path).visibility==='visible')),false);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',browser.version(),'both first-level entries, wrong light, dock, wrong load, recovery, mirrored solution, reset');
}finally{await browser.close();}
