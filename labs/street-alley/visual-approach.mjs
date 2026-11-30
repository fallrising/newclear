import {PNG} from 'pngjs';
// Test-only instrument: observes screen colours and HUD, never scene coordinates.
export async function approachParcel(page){
 const cdp=await page.context().newCDPSession(page);let saved=false;
 for(let i=0;i<18;i++){
  if((await page.locator('#hud').innerText()).includes('綠色出口')){console.log('PASS: pickup HUD after',i,'observations');return;}
  const pixels=Buffer.from((await cdp.send('Page.captureScreenshot',{format:'png'})).data,'base64');const {width,height,data}=PNG.sync.read(pixels);let n=0,sum=0;
  for(let y=60;y<height;y++)for(let x=0;x<width;x++){const k=4*(y*width+x);if(data[k]>140&&data[k+1]>65&&data[k+1]<data[k]*.9&&data[k+2]<data[k+1]*.45){n++;sum+=x;}}
  if(n<20)throw Error('No visible orange patch');const dx=sum/n-width/2;console.log(i,n,Math.round(dx));
  if(Math.abs(dx)>25){await page.evaluate(delta=>window.dispatchEvent(new MouseEvent('mousemove',{movementX:delta})),Math.round(dx*.9));}
  else{if(!saved){await (await import('node:fs/promises')).writeFile('evidence/guided-aligned.png',pixels);saved=true;}await page.keyboard.down('KeyW');await page.clock.runFor(320);await page.keyboard.up('KeyW');}
  await page.clock.runFor(64);
 }throw Error('No pickup within observation budget');
}
