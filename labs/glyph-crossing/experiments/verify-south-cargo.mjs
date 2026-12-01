import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const trialRoot=process.env.SOUTH_TRIAL_DIR;
const game=trialRoot ? resolve(trialRoot,'fog-ferry') :
  process.env.PASSAGE_GAME_DIR || fileURLToPath(new URL('../',import.meta.url));
const url=(entry,south=true)=>pathToFileURL(resolve(game,entry+'.html')).href+(south?'?via=ferry':'');
const shots=process.env.SOUTH_CARGO_SHOTS;
if(shots) await mkdir(shots,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME,
  channel:process.env.CHROME?undefined:'chrome'});
const errors=[];
try {
  for(const mobile of [true,false]){
    const page=await browser.newPage({offline:true,hasTouch:mobile,viewport:mobile?
      {width:320,height:700}:{width:1024,height:760},reducedMotion:mobile?'reduce':'no-preference'});
    page.on('pageerror',err=>errors.push(err.message));
    page.on('requestfailed',req=>errors.push(req.url()));
    const keys=['ArrowLeft','ArrowUp','ArrowDown','ArrowRight','e','r'];
    async function move(...steps){
      for(const key of steps){
        if(mobile) await page.locator('nav button').nth(keys.indexOf(key)).tap();
        else await page.keyboard.press(key);
      }
    }
    const left='ArrowLeft',right='ArrowRight';
    const types=selector=>page.locator(selector+' > use').evaluateAll(nodes=>nodes.map(el=>el.getAttribute('href')));
    async function verifyOpening(){
      assert.deepEqual(await types('#dock-cargo'),['#large']);
      assert.deepEqual(await types('#cargo'),['#small','#small']);
      assert.match(await page.locator('#location').textContent(),/兩側吃水齊平/);
      assert(await page.locator('#next-reef').isHidden());
    }
    const entry=trialRoot ? pathToFileURL(resolve(trialRoot,'開始.html')).href : url('harbour');
    console.log('Opening',entry);
    await page.goto(entry);
    await page.waitForURL(url('harbour'));
    assert(await page.locator('.fish-seal').first().isVisible());
    if(shots && mobile) await page.screenshot({path:join(shots,'harbour-start.png')});
    await move('ArrowUp','e');
    assert.match(await page.locator('output').textContent(),/另一側/);
    assert(await page.locator('#next').isHidden());
    assert.equal(page.url(),url('harbour'));
    await move('ArrowDown','ArrowDown','e');
    await page.locator('#next').waitFor({state:'visible'});
    await move('e');
    await page.waitForURL(url('ballast'));
    await verifyOpening();
    if(shots) await page.screenshot({path:join(shots,mobile?'mobile.png':'desktop.png')});
    await move('e');
    await page.reload();
    await verifyOpening();
    // Load the large box immediately. Reset once in flight, then let it return.
    for(const interrupt of [true,false]){
      await move('e',left);
      if(!mobile) await move(left);
      await move('e');
      assert.match(await page.locator('output').textContent(),/偏重/);
      if(interrupt) await move('r');
      await page.waitForFunction(()=>!document.querySelector('nav button:nth-child(5)').disabled);
      await page.waitForTimeout(700);
      await verifyOpening();
    }
    await move(right);
    if(!mobile) await move(right);
    // Test the mirror solutions using real input. End at the dock to collect the large box.
    if(mobile) await move(left,'e',left,'e');
    else await move(left,left,'e',right,'e');
    assert.match(await page.locator('#location').textContent(),mobile?/左艙吃水較深/:/右艙吃水較深/);
    if(mobile) await move(right);
    await move(right);
    if(shots && !mobile) await page.screenshot({path:join(shots,'redistribute.png'),animations:'disabled'});
    if(mobile) await move('e',left,'e');
    else await move('e',left,left,'e');
    await page.locator('#next-reef').waitFor({state:'visible'});
    assert.match(await page.locator('#location').textContent(),/兩側吃水齊平/);
    assert.deepEqual(await types('#dock-cargo'),[]);
    const cargo=await types('#cargo');
    assert.deepEqual(cargo,mobile?['#large','#small','#small']:['#small','#small','#large']);
    if(shots && !mobile) await page.screenshot({path:join(shots,'balanced.png')});
    if(mobile){
      await page.locator('#replay').tap();
      await page.waitForURL(url('harbour'));
      assert(await page.locator('.fish-seal').first().isVisible());
    }else{
      await page.locator('#next-reef').click();
      await page.waitForURL(url('reef'));
      await move('e');
      await page.waitForFunction(()=>document.querySelector('output').textContent.includes('碰上礁石'));
      assert.match(await page.locator('#reef-progress').textContent(),/第 1／3 渡/);
      for(const [index,direction] of [left,right,left].entries()){
        await move(direction,'e');
        await page.waitForFunction(index=>document.querySelector('#reef-progress').textContent.includes(
          index===2?'第四關完成':'第 '+(index+2)+'／3 渡'),index);
      }
      await page.locator('#return-ballast').click();
      await page.waitForURL(url('ballast'));
      await verifyOpening();
    }
    console.log('PASS',mobile?'320px touch':'desktop keyboard','south load, return, reset and sail');
    await page.goto(url('ballast',false));
    assert.deepEqual(await types('#dock-cargo'),['#small','#small','#large']);
    assert.deepEqual(await types('#cargo'),[]);
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log('PASS offline Chromium',browser.version());
}finally{await browser.close();}
