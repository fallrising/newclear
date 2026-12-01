import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const game=process.env.PASSAGE_GAME_DIR || fileURLToPath(new URL('../',import.meta.url));
const capture=process.env.HARBOUR_ROUTES_SHOTS;
if(capture) await mkdir(capture,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME,
  channel:process.env.CHROME ? undefined : 'chrome',args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
  for(const entry of ['index.html','reference-2d.html']) for(const south of [false,true]){
    const mobile=entry==='reference-2d.html';
    const page=await browser.newPage({offline:true, hasTouch:mobile,
      viewport:mobile ? {width:320,height:700} : {width:1024,height:760},
      reducedMotion:mobile ? 'reduce' : 'no-preference'});
    page.on('pageerror',err=>errors.push(err.message));
    page.on('requestfailed',req=>errors.push(req.url()));
    await page.goto(pathToFileURL(resolve(game,entry)).href);
    const press=async keys=>{
      for(const key of keys){
        if(!mobile) await page.keyboard.press(key);
        else {
          const index=['ArrowLeft','ArrowUp','ArrowDown','ArrowRight','e','r'].indexOf(key);
          await page.locator('nav button').nth(index).tap();
        }
      }
    };
    await press(['ArrowRight','ArrowUp','e','ArrowRight','ArrowDown']);
    const route=south ? ['ArrowDown','e','ArrowUp','ArrowRight','ArrowDown','ArrowRight','ArrowRight']
      : ['e',...Array(4).fill('ArrowRight')];
    await press(route);
    const url=pathToFileURL(resolve(game,'harbour.html')).href+(south?'?via=ferry':'');
    assert.equal(await page.locator('#next-chapter').getAttribute('href'),south?'harbour.html?via=ferry':'harbour.html');
    await press(['e']);
    await page.waitForURL(url);
    await page.reload();
    const wrong=south?'ArrowUp':'ArrowDown', correct=south?'ArrowDown':'ArrowUp';
    const lamp=page.locator(south?'#south':'#north'), other=page.locator(south?'#north':'#south');
    const plank=page.locator('#plank'), next=page.locator('#next');
    const visible=async (el,expected)=>assert.equal(await el.getAttribute('visibility'),expected?'visible':'hidden');
    const bounds=()=>page.locator('#ferry').boundingBox();
    const start=await bounds(), stage=await page.locator('svg.stage').boundingBox();
    assert.equal(start.y+start.height/2>stage.y+stage.height*.55,south,'ferry in correct lane');
    assert.equal(await page.locator('.fish-seal:visible').count(),south?2:0);
    if(capture && south) await page.screenshot({path:join(capture,mobile?'south-phone.png':'south-opening.png')});
    await press([wrong,'e']);
    await visible(other,true);
    await visible(page.locator('#reply'),true);
    await page.waitForTimeout(720);
    await visible(other,false);
    assert.deepEqual(await bounds(),start);
    await press([correct,correct,'e','r']);
    await page.waitForTimeout(700);
    await visible(plank,false);
    assert(await next.isHidden());
    assert.deepEqual(await bounds(),start);
    await press([correct,'e']);
    await next.waitFor({state:'visible'});
    await visible(lamp,true);await visible(other,false);await visible(plank,true);
    const end=await bounds(), board=await plank.boundingBox();
    assert(end.x>start.x+stage.width*.18);
    assert(board.x<end.x+end.width && board.x+board.width>end.x,'gangplank reaches vessel');
    assert(board.y<end.y+end.height && board.y+board.height>end.y,'gangplank and ferry share a lane');
    if(capture && south && !mobile) await page.screenshot({path:join(capture,'south-docked.png')});
    await press(['e']);
    await page.waitForURL(pathToFileURL(resolve(game,'ballast.html')).href+(south?'?via=ferry':''));
    await page.close();
    console.log('PASS',entry,south?'rescued ferry, south berth':'bridge, north berth');
  }
  // Freeze the page clock so both inputs arrive within a single docking.
  const timing=await browser.newPage({offline:true});
  await timing.goto(pathToFileURL(resolve(game,'harbour.html')).href+'?via=ferry');
  const time=new Date('2026-01-01T12:00:00Z');
  await timing.clock.install({time});
  await timing.clock.pauseAt(new Date(time.getTime()+1000));
  await timing.keyboard.press('ArrowDown');
  await timing.keyboard.press('e');
  await timing.clock.runFor(450);
  await timing.keyboard.press('e');
  await timing.clock.runFor(149);
  assert(await timing.locator('#next').isHidden());
  await timing.clock.runFor(1);
  assert(await timing.locator('#next').isVisible(),'a second E must preserve the original 600ms landing');
  await timing.close();
  assert.deepEqual(errors,[]);
  console.log('PASS offline Chromium',browser.version());
} finally {await browser.close();}
