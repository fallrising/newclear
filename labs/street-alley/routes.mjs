import {chromium} from 'playwright';
import {createServer} from 'vite';
import assert from 'node:assert/strict';
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();let browser;
try {
  browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:240,height:160}});
  await page.clock.install();await page.clock.pauseAt(new Date(Date.now()+1000));
  await page.goto(server.resolvedUrls.local[0]+'?regression');
  const hud=page.locator('#hud');
  async function walk(key,axis,target,sign){
    await page.keyboard.down(key);
    try {for(let i=0;i<300;i++){await page.clock.runFor(64);const p=await page.evaluate(()=>window.walkPosition);if(sign*(p[axis]-target)>=0 || (await hud.innerText()).includes('完成'))return;}throw Error('route stalled');}
    catch(error){console.log(await page.evaluate(()=>({position:window.walkPosition,locked:!!document.pointerLockElement,hud:document.querySelector('#hud').textContent})));throw error;}
    finally {await page.keyboard.up(key);}
  }
  await hud.click({force:true});await page.clock.runFor(100);
  await page.waitForFunction(()=>document.pointerLockElement && document.querySelector('#hud').textContent.includes('黃色'));
  await walk('KeyD','x',6,1);await walk('KeyW','z',3,-1);assert.match(await hud.innerText(),/警戒/);
  await page.keyboard.down('KeyW');await page.clock.runFor(1500);await page.keyboard.up('KeyW');assert.match(await hud.innerText(),/失敗/);
  await hud.click({force:true});await page.clock.runFor(100);assert.deepEqual(await page.evaluate(()=>window.walkPosition),{x:0,z:12});console.log('PASS: warning, unshielded loss and retry');
  for(const side of [1,-1]){
    await walk('KeyD','x',6,1);assert.match(await hud.innerText(),/黃色/);
    if(side<0)await walk('KeyA','x',-6,-1);
    if(side>0)await page.keyboard.down('Space');
    await walk('KeyW','z',-12,-1);await page.keyboard.up('Space');
    await walk(side>0?'KeyA':'KeyD','x',0,-side);
    assert.match(await hud.innerText(),/綠色/);
    await walk('KeyD','x',6,1);await page.keyboard.down('Space');await walk('KeyS','z',10.5,1);if(!(await hud.innerText()).includes('完成')) await walk('KeyS','z',11.5,1);
    if(!(await hud.innerText()).includes('完成')){const {x}=await page.evaluate(()=>window.walkPosition);await walk(x<6?'KeyD':'KeyA','x',6,Math.sign(6-x));}
    await page.keyboard.up('Space');await page.clock.runFor(64);assert.match(await hud.innerText(),/完成/);
    await hud.click({force:true});await page.clock.runFor(100);assert.deepEqual(await page.evaluate(()=>window.walkPosition),{x:0,z:12});
    await page.waitForFunction(()=>document.querySelector('#hud').textContent.includes('黃色'));
    console.log('PASS route, objective gating, exit and reset:',side);
  }
}finally{await browser?.close();await server.close();}
