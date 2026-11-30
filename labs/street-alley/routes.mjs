import {chromium} from 'playwright';
import {createServer} from 'vite';
import assert from 'node:assert/strict';
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();let browser;
try {
  browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:400,height:300}});
  await page.goto(server.resolvedUrls.local[0]+'?regression');
  const hud=page.locator('#hud');
  async function walk(key,axis,target,sign){
    await page.keyboard.down(key);
    try {await page.waitForFunction(([axis,target,sign])=>sign*(window.walkPosition[axis]-target)>=0,[axis,target,sign],{timeout:45000});}
    catch(error){console.log(await page.evaluate(()=>({position:window.walkPosition,locked:!!document.pointerLockElement,hud:document.querySelector('#hud').textContent})));throw error;}
    finally {await page.keyboard.up(key);}
  }
  await hud.click();
  await page.waitForFunction(()=>document.pointerLockElement && document.querySelector('#hud').textContent.includes('黃色'));
  for(const side of [1,-1]){
    await walk('KeyD','x',6,1);assert.match(await hud.innerText(),/黃色/);
    if(side<0)await walk('KeyA','x',-6,-1);
    await walk('KeyW','z',-12,-1);
    await walk(side>0?'KeyA':'KeyD','x',0,-side);
    assert.match(await hud.innerText(),/綠色/);
    await walk('KeyD','x',6,1);await walk('KeyS','z',10.5,1);
    await page.waitForFunction(()=>document.querySelector('#hud').textContent.includes('完成'));
    await hud.click();assert.deepEqual(await page.evaluate(()=>window.walkPosition),{x:0,z:12});
    await page.waitForFunction(()=>document.querySelector('#hud').textContent.includes('黃色'));
    console.log('PASS route, objective gating, exit and reset:',side);
  }
}finally{await browser?.close();await server.close();}
