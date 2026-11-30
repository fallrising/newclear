import { chromium } from 'playwright';
import { createServer } from 'vite';
import { PNG } from 'pngjs';
import assert from 'node:assert/strict';
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();let browser;
try{
 browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});const page=await browser.newPage({viewport:{width:640,height:360}});const images=[];
 const oblique=process.argv.includes('--oblique');
 for(const variant of ['baseline','frame']){
  await page.goto(server.resolvedUrls.local[0]+'reference/exit?'+variant+(oblique?'&oblique':''));await page.locator('canvas').waitFor();await page.locator('#hud').evaluate(el=>el.hidden=true);await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
  images.push(PNG.sync.read(await page.screenshot({path:`evidence/exit-${oblique?'oblique-':''}${variant}.png`})));
 }
 const [a,b]=images;let changed=0;for(let i=0;i<a.data.length;i+=4)if(!a.data.subarray(i,i+3).equals(b.data.subarray(i,i+3)))changed++;
 assert.ok(changed>100 && changed<a.width*a.height*.1,`unexpected reference difference: ${changed}`);console.log('Changed pixels:',changed);
}finally{await browser?.close();await server.close();}
