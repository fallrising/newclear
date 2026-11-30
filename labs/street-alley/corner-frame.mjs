// Replay the M3b first choice, without giving the next observer map coordinates.
import { approachParcel } from './visual-approach.mjs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdir } from 'node:fs/promises';
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();let browser;
try {
 browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:process.argv.includes('--guided')?{width:400,height:300}:{width:800,height:600}});
 await page.clock.install();await page.clock.pauseAt(new Date(Date.now()+1000));await page.goto(server.resolvedUrls.local[0]+'?contract=delivery');
 await page.locator('#hud').click({force:true});await page.clock.runFor(64);
 await page.waitForFunction(()=>!!document.pointerLockElement);
 await page.keyboard.down('KeyA');await page.clock.runFor(1600);await page.keyboard.up('KeyA');
 const guided=process.argv.includes('--guided');const turn=guided||process.argv.includes('--turn');const approach=process.argv.includes('--approach');
 const forward=turn||approach||process.argv.includes('--forward');
 if(forward){await page.keyboard.down('KeyW');await page.clock.runFor(5500);await page.keyboard.up('KeyW');}
 if(turn||approach){await page.evaluate(()=>window.dispatchEvent(new MouseEvent('mousemove',{movementX:785})));await page.clock.runFor(64);}
 if(guided) await approachParcel(page);
 if(approach){await page.evaluate(()=>window.dispatchEvent(new MouseEvent('mousemove',{movementX:-150})));await page.keyboard.down('KeyW');await page.clock.runFor(1600);await page.keyboard.up('KeyW');console.log(await page.locator('#hud').innerText());}
 await mkdir('evidence',{recursive:true});await page.screenshot({path:`evidence/${guided?'guided-pickup':approach?'approach':turn?'turn-right':forward?'forward-step':'left-step'}.png`});
}finally{await browser?.close();await server.close();}
