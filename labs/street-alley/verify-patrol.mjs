import assert from 'node:assert/strict';
// Production game, no shield presses or scene access. go() reads the player-visible compass.
export async function verifyPatrol({page,base,hud,start,go}){
 await page.goto(base+'?contract=patrol');await page.locator('canvas').waitFor();await start();await page.keyboard.press('KeyM');await page.clock.runFor(64);
 await go(6,12);await go(6,7.5);await waitCue('金色');await go(6,-12);assert.match(await hud.innerText(),/^失敗：進入掃描帶/);
 async function waitCue(text){for(let i=0;i<90;i++){if((await hud.innerText()).startsWith(text))return;await page.clock.runFor(160);}throw Error('missing patrol cue: '+text);}
 for(const east of [true,false]){
  await start();await go(east?6:-6,12);
  if(east){await go(6,7.5);await waitCue('金色');await waitCue('藍色回程');await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.pointerLockElement);await page.clock.runFor(64);const display=page.locator('output'),paused=await display.innerText();await page.clock.runFor(5600);assert.equal(await display.innerText(),paused);await start();assert.notEqual(await display.innerText(),paused);assert.match(await hud.innerText(),/^藍色回程/);}
  await go(east?6:-6,-12);await go(0,-12);assert.match(await hud.innerText(),/^返回街角的綠色出口/);
  await go(-6,-12);await go(-6,12);await go(6,12);assert.match(await hud.innerText(),/完成/);
  console.log('PASS patrol unshielded',east?'wait and cross':'west detour');
 }
}
