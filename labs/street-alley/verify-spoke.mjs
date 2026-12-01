import {setTimeout as delay} from 'node:timers/promises';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server=await preview({preview:{host:'127.0.0.1',port:0}});
let browser;
try{
  browser=await chromium.launch({channel:'chromium',args:['--enable-unsafe-swiftshader']});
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
    while(ms>0){const t=Math.min(160,ms);await page.clock.fastForward(t);ms-=t;}
  }
  async function hold(key,ms){
    await page.keyboard.down(key);await advance(ms);await page.keyboard.up(key);
  }
  async function expectCue(pattern){
    const text=await cue.textContent();
    if(!pattern.test(text))await frame('unexpected');
    assert.match(text,pattern);
  }
  async function waitForLock(expected){
    // Pointer lock is a browser event, independent of the paused document clock.
    for(let i=0;i<80;i++){
      await advance(32);
      const ready=await page.evaluate(wanted=>{
        const state=document.querySelector('#panel').dataset.state;
        return !!document.pointerLockElement===wanted && state===(wanted?'playing':'paused');
      },expected);
      if(ready)return;
      await delay(50);
    }
    throw Error('Pointer lock did not become '+expected);
  }
  async function begin(){
    await start.focus();await page.mouse.move(180,101);await page.keyboard.press('Enter');
    await waitForLock(true);
    await advance(80);
  }
  async function finish(result){
    await expectCue(/輪軸/);await hold('KeyE',90);await advance(1600);
    assert.equal(await panel.getAttribute('data-state'),'finished');
    assert.match(await panel.innerText(),result);
    assert.equal(await page.evaluate(()=>document.pointerLockElement),null);
  }
  await begin();await frame('spawn');await hold('KeyM',80);await expectCue(/聲音關閉/);
  await hold('KeyM',80);await expectCue(/聲音開啟/);await hold('ArrowLeft',74);
  await hold('KeyW',1200);await advance(1600);await frame('encounter');await expectCue(/握住/);
  await hold('KeyW',1900);await advance(850);
  await hold('KeyD',2180);await hold('KeyW',1520);await expectCue(/前叉還空著/);
  await hold('KeyS',1520);await hold('KeyA',2180);
  await hold('KeyS',1850);await advance(400);await expectCue(/扶起/);
  await hold('KeyE',90);await advance(180);await expectCue(/握住/);
  await hold('KeyE',90);await advance(1550);await expectCue(/落水管/);console.log('PASS dropped wheel recovered and moth diverted');
  await page.keyboard.press('Escape');
  await waitForLock(false);
  assert.equal(await panel.getAttribute('data-state'),'paused');
  await begin();await hold('KeyD',2180);await hold('KeyW',3330);await advance(120);
  await finish(/簷下/);console.log('PASS awning delivery');await frame('arrival');
  await begin();await hold('ArrowLeft',74);
  await hold('KeyW',1160);await hold('KeyD',3640);await advance(140);await expectCue(/洗衣/);await frame('laundry');
  await hold('KeyE',90);await hold('KeyA',630);await advance(1900);await expectCue(/握住/);
  await hold('KeyD',630);await expectCue(/洗衣/);await hold('KeyE',90);
  await hold('KeyW',3020);await hold('KeyA',1500);
  await hold('KeyW',450);await advance(120);await finish(/洗衣所/);
  await begin();await hold('ArrowLeft',74);await hold('KeyW',1160);await advance(1600);
  await expectCue(/握住/);await advance(1740);await expectCue(/落水管/);assert.deepEqual(errors,[]);
  console.log('PASS production: start, dropped wheel and recovery, awning, pause/resume, both deliveries, spin check and retry');
}finally{await browser?.close();await server.close();}
