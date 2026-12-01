import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server=await preview({preview:{host:'127.0.0.1',port:0}});
let browser;
try{
  browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:360,height:203}});
  const evidence=process.env.SPOKE_FRAMES;
  if(evidence)await mkdir(evidence,{recursive:true});
  async function frame(name){if(evidence)await page.screenshot({path:evidence+'/'+name+'.png'});}
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now()+1000));
  await page.goto(server.resolvedUrls.local[0]+'spoke.html');
  const cue=page.locator('#cue'),panel=page.locator('#panel'),start=page.locator('#start');

  // Advance real animation frames; all game actions are keyboard inputs.
  async function advance(ms){
    while(ms>0){const t=Math.min(80,ms);await page.clock.fastForward(t);ms-=t;}
  }
  async function hold(key,ms){
    await page.keyboard.down(key);await advance(ms);await page.keyboard.up(key);
  }
  async function expectCue(pattern){
    const text=await cue.textContent();
    if(!pattern.test(text))await frame('unexpected');
    assert.match(text,pattern);
  }
  async function begin(){
    await start.focus();await page.mouse.move(180,101);await page.keyboard.press('Enter');
    await page.waitForFunction(()=>!!document.pointerLockElement);
    await advance(80);
  }
  async function finish(result){
    await expectCue(/輪軸/);await hold('KeyE',90);await advance(1600);
    assert.equal(await panel.getAttribute('data-state'),'finished');
    assert.match(await panel.innerText(),result);
    assert.equal(await page.evaluate(()=>document.pointerLockElement),null);
  }
  await begin();await frame('spawn');await hold('ArrowLeft',74);
  await hold('KeyW',1200);await advance(1600);await frame('encounter');await expectCue(/握住/);
  await hold('KeyW',1600);await advance(850);
  await hold('KeyS',1550);await advance(400);await expectCue(/扶起/);
  await hold('KeyE',90);await advance(180);await expectCue(/握住/);
  await hold('KeyE',90);await advance(1550);await expectCue(/落水管/);
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!document.pointerLockElement);
  assert.equal(await panel.getAttribute('data-state'),'paused');
  await begin();await hold('KeyD',2180);await hold('KeyW',3330);await advance(120);
  await finish(/簷下/);await frame('arrival');
  await begin();await hold('ArrowLeft',74);
  await hold('KeyW',1160);await hold('KeyD',3640);await advance(140);await expectCue(/洗衣/);await frame('laundry');
  await hold('KeyE',90);await hold('KeyW',3020);await hold('KeyA',1500);
  await hold('KeyW',450);await advance(120);await finish(/洗衣所/);
  await begin();await hold('ArrowLeft',74);await hold('KeyW',1160);await advance(1600);
  await expectCue(/握住/);assert.deepEqual(errors,[]);
  console.log('PASS production: start, dropped wheel and recovery, awning, pause/resume, both deliveries, spin check and retry');
}finally{await browser?.close();await server.close();}
