import {chromium} from 'playwright';
import {createServer} from 'vite';
import assert from 'node:assert/strict';
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();let browser;
try {
 browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});const p=await browser.newPage({viewport:{width:400,height:300}});
 await p.clock.install();await p.clock.pauseAt(new Date(Date.now()+1000));await p.goto(server.resolvedUrls.local[0]+'?regression');const hud=p.locator('#hud');const pos=()=>p.evaluate(()=>window.walkPosition);
 await hud.click({force:true});await p.clock.runFor(64);await p.keyboard.down('KeyW');await p.clock.runFor(2200);const wall=await pos();assert.ok(wall.z>=7.3&&wall.z<7.5,JSON.stringify(wall));await p.clock.runFor(500);assert.equal((await pos()).z,wall.z);
 await p.keyboard.up('KeyW');await p.keyboard.press('Escape');await p.waitForFunction(()=>!document.pointerLockElement);const paused=await pos();await p.keyboard.down('KeyS');await p.clock.runFor(400);assert.deepEqual(await pos(),paused);await p.keyboard.up('KeyS');await hud.click({force:true});await p.clock.runFor(64);await p.keyboard.down('KeyS');await p.clock.runFor(500);assert.ok((await pos()).z>paused.z+1);console.log('PASS: solid facade, Escape, paused input, resumed movement');
}finally{await browser?.close();await server.close();}
