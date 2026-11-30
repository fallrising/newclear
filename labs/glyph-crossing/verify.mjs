import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const dir=fileURLToPath(new URL('evidence/3d/',import.meta.url));
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:process.env.CHROME ? undefined : 'chrome',
  executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
try {
  const viewport={width:1280,height:720};
  const context=await browser.newContext({viewport,deviceScaleFactor:1,recordVideo:{dir,size:viewport}});
  const page=await context.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const url=new URL('index.html?seed=7&t=12&hud=0&dpr=1',import.meta.url);
  await page.goto(url.href);
  assert.equal(await page.locator('#fallback').isVisible(),false);
  assert.equal(await page.locator('footer').isVisible(),false);
  const gpu=await page.locator('canvas').evaluate(c=>{
    const gl=c.getContext('webgl2');
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    return {api:gl.getParameter(gl.VERSION),renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)};
  });
  async function keys(...seq){
    for(const key of seq){await page.keyboard.press(key);await page.waitForTimeout(380);}
  }
  const expect=async re=>assert.match(await page.locator('output').textContent(),re);
  const capture=async name=>{await page.waitForTimeout(850);assert.equal(await page.locator('#fallback').isVisible(),false);
    assert.equal(await page.locator('canvas').evaluate(c=>c.getContext('webgl2').isContextLost()),false);
    await page.screenshot({path:dir+name+'.png'});};
  await expect(/1,3.*木材 0.*中斷/);await capture('start');
  await keys('ArrowRight','ArrowRight','ArrowRight');await expect(/不能通行.*3,3/);
  await keys('e');await expect(/3,3.*木材 0.*中斷/);
  await keys('ArrowLeft','ArrowUp');await expect(/2,2.*木材 0/);await capture('wood-empty');
  await keys('e','e');await capture('wood-carried');await expect(/2,2.*木材 1/);
  await keys('ArrowDown','ArrowRight','e');await expect(/3,3.*木材 0.*已修/);await capture('bridge');
  await keys(...Array(4).fill('ArrowRight'));await expect(/第一關完成.*7,3/);await capture('finish');
  await keys('r');await expect(/1,3.*木材 0.*中斷/);
  // Under the fixed visual clock, reset restores the tree and its harvest marker.
  assert((await page.screenshot()).equals(await readFile(dir+'start.png')), 'reset must restore the opening frame');
  await keys('ArrowRight','ArrowRight','ArrowRight');await expect(/不能通行.*3,3/);
  // Compare the post top with identical camera, player position and facing.
  const hammerClip={x:567,y:310,width:25,height:14};
  await keys('ArrowDown','ArrowUp');await expect(/3,3.*木材 0.*中斷/);
  const emptyPost=await page.screenshot({clip:hammerClip});
  await keys('ArrowLeft','ArrowUp','e');await expect(/2,2.*木材 1/);
  assert.deepEqual(errors,[]);
  // Reproduce the one-cell overshoot, then return north and repair.
  await keys('ArrowRight','ArrowDown','ArrowDown','e');await expect(/無法施工.*3,4.*木材 1.*中斷/);
  await capture('site-adjacent');
  await keys('ArrowUp');await expect(/3,3.*木材 1.*中斷/);await capture('site-ready');
  assert(!(await page.screenshot({clip:hammerClip})).equals(emptyPost),'the hammer must appear above the post');
  await keys('e');await expect(/3,3.*木材 0.*已修/);
  await capture('site-unloaded');
  await keys('r','ArrowRight','ArrowUp','e');await expect(/2,2.*木材 1/);
  await keys('r');await expect(/1,3.*木材 0.*中斷/);
  assert((await page.screenshot()).equals(await readFile(dir+'start.png')), 'reset while carrying must remove the timber');
  const video=page.video();
  await context.close();
  await rename(await video.path(),dir+'playthrough.webm');
  // Replay the two missed interactions with the normal player-facing HUD visible.
  const hudPage=await browser.newPage({viewport});
  hudPage.on('pageerror',e=>errors.push(e.message));
  hudPage.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await hudPage.goto(new URL('index.html',import.meta.url).href);
  const status=hudPage.locator('output');
  assert(await status.isVisible());
  const hudKeys=async(...seq)=>{for(const k of seq)await hudPage.keyboard.press(k);};
  await hudKeys('ArrowUp','ArrowLeft','e');
  assert.match(await status.innerText(),/枯樹按 E 採木.*0,2.*木材 0/);
  await hudKeys('ArrowRight','ArrowRight','e','ArrowRight','e');
  assert.match(await status.innerText(),/橋頭在你的南方.*3,2.*木材 1.*中斷/);
  await hudKeys('ArrowDown','e');
  assert.match(await status.innerText(),/橋板已鋪好.*3,3.*木材 0.*已修/);
  await hudKeys('e');
  assert.match(await status.innerText(),/橋已修好.*東岸燈塔/);
  await hudKeys('r','ArrowRight','ArrowRight','e');
  assert.match(await status.innerText(),/枯樹按 E 採木.*3,3.*木材 0.*中斷/);
  await hudPage.close();
  assert.deepEqual(errors,[]);
  const hash=createHash('sha256');
  for(const name of ['index.html','touch-controls.css','vendor/three-r170.js','scene.js','rules.js','controls.js','bell.js','play.js'])
    hash.update(await readFile(new URL(name,import.meta.url)));
  const report={entry:'index.html'+url.search,viewport,browser:browser.version(),...gpu,runtimeSha256:hash.digest('hex'),errors};
  await writeFile(dir+'run.json',JSON.stringify(report,null,2)+'\n');
  console.log('PASS AC-1/2',report);
} finally {await browser.close();}
