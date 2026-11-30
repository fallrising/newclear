// Install the pinned puppeteer-core from the sibling material lab with npm ci.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir, writeFile} from 'node:fs/promises';
const require = createRequire(new URL('../../glyph-optics/package.json', import.meta.url));
const puppeteer = require('puppeteer-core');
const output = new URL('../evidence/plank-trial/', import.meta.url);
await mkdir(output, {recursive:true});
const browser = await puppeteer.launch({
  executablePath:process.env.CHROME, channel:process.env.CHROME ? undefined : 'chrome',
  args:process.env.SWIFTSHADER ? ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] : []
});
try {
  const page = await browser.newPage(), errors=[], captures={};
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  await page.setViewport({width:1280,height:720,deviceScaleFactor:1});
  const status = async re=>assert.match(await page.$eval('output',o=>o.textContent),re);
  const keys = async (...seq)=>{for(const key of seq)await page.keyboard.press(key);};
  let renderer;
  for(const mode of ['original','glyph']){
    const url = new URL('../index.html?seed=7&t=12&dpr=1&hud=0',import.meta.url);
    if(mode==='glyph')url.searchParams.set('plank',mode);
    await page.goto(url.href);
    await page.waitForFunction(()=>document.querySelector('output').textContent.includes('1,3'));
    renderer=await page.$eval('canvas',c=>{
      const gl=c.getContext('webgl2');
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
    });
    captures[mode]={};
    const capture=async name=>{
      await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
      captures[mode][name]=await page.screenshot({encoding:'base64'});
    };
    await capture('start');
    await keys('ArrowRight','ArrowRight','ArrowRight');
    await status(/不能通行.*3,3/);
    await keys('ArrowLeft','ArrowUp','e','ArrowDown','ArrowRight','e');
    await status(/3,3.*已修/);
    await new Promise(ok=>setTimeout(ok,900));
    await capture('bridge');
    await keys(...Array(4).fill('ArrowRight'));
    await status(/第一關完成.*7,3/);
    await keys('r');
    await status(/1,3.*木材 0.*中斷/);
    await capture('reset');
  }
  const diffs=await page.evaluate(async captures=>{
    async function decode(base64){
      const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
      const image=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
      const ctx=new OffscreenCanvas(image.width,image.height).getContext('2d');
      ctx.drawImage(image,0,0); image.close();
      return ctx.getImageData(0,0,1280,720).data;
    }
    const result={};
    for(const stage of ['start','bridge','reset']){
      const a=await decode(captures.original[stage]), b=await decode(captures.glyph[stage]);
      let count=0,left=1280,top=720,right=-1,bottom=-1;
      for(let i=0;i<a.length;i+=4){
        if(a[i]===b[i] && a[i+1]===b[i+1] && a[i+2]===b[i+2])continue;
        const x=(i/4)%1280,y=Math.floor(i/4/1280);
        left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);count++;
      }
      result[stage]={count,bounds:count?{left,right,top,bottom}:null};
    }
    return result;
  },captures);
  assert.deepEqual(errors,[]);
  assert.equal(diffs.start.count,0);
  assert.equal(diffs.reset.count,0);
  const box=diffs.bridge.bounds;
  assert(box && box.right-box.left<50 && box.bottom-box.top<80,JSON.stringify(diffs));
  assert(box.left>600 && box.right<670 && box.top>320 && box.bottom<400,'Changes outside the central deck');
  // Enlarge the same 112x76 source crop; no filtering or camera movement.
  const comparison=await page.evaluate(async shots=>{
    const canvas=document.createElement('canvas');
    canvas.width=672; canvas.height=228;
    const ctx=canvas.getContext('2d');
    ctx.imageSmoothingEnabled=false;
    for(const [i,shot] of shots.entries()){
      const bytes=Uint8Array.from(atob(shot),c=>c.charCodeAt(0));
      const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
      ctx.drawImage(bitmap,580,321,112,76,i*336,0,336,228);
      bitmap.close();
    }
    return canvas.toDataURL().split(',')[1];
  },[captures.original.bridge,captures.glyph.bridge]);
  await writeFile(new URL('comparison.png',output),Buffer.from(comparison,'base64'));
  for(const [mode,shots] of Object.entries(captures))
    await writeFile(new URL(mode+'.png',output),Buffer.from(shots.bridge,'base64'));
  const report={browser:await browser.version(),renderer,viewport:[1280,720],seed:7,time:12,diffs};
  await writeFile(new URL('result.json',output),JSON.stringify(report,null,2)+'\n');
  console.log(report);
} finally {await browser.close();}
