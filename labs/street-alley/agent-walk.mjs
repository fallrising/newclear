// Optional live visual playtest; run after npm run build. No map or scene probe.
import {chromium} from 'playwright';
import {preview} from 'vite';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'rain-walk-'));
const actions=['LEFT','RIGHT','FORWARD','BACK','LOOK_LEFT','LOOK_RIGHT','SHIELD_FORWARD','WAIT'];
const report={model:'openai/gpt-6.2-sol',contract:process.argv.includes('--patrol')?'patrol':'blackout',steps:[],outcome:'interrupted'};
const server=await preview({preview:{host:'127.0.0.1',port:0}});let browser;
async function capture(cdp,path){let timer;try{const {data}=await Promise.race([cdp.send('Page.captureScreenshot',{format:'png'}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('frame capture timeout')),15000);})]);writeFileSync(path,Buffer.from(data,'base64'));}finally{clearTimeout(timer);}}
try{
 browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});const page=await browser.newPage({viewport:{width:480,height:320}});const cdp=await page.context().newCDPSession(page);
 await page.clock.install();await page.clock.pauseAt(new Date(Date.now()+1000));await page.goto(server.resolvedUrls.local[0]+'?contract='+report.contract);
 const hud=page.locator('#hud');await hud.click({force:true});await page.clock.runFor(96);await page.waitForFunction(()=>!!document.pointerLockElement);
 for(let i=0;i<3;i++){
  console.log('observing',dir,i);
  const img=join(dir,i+'.png');await capture(cdp,img);const text=await hud.innerText();console.log('frame ready',i);
  if(/失敗|完成/.test(text))break;
  const prompt=`Play the parcel game using only this frame and HUD: ${text}. Prior actions: ${report.steps.map(s=>s.choice)}. Select one action: ${actions.join(' ')}. Movement or wait lasts 1.2 game seconds. Reply with the action only.`;
  const choice=execFileSync('timeout',['-k','2','50','pi','-p','--no-session','--no-tools','--no-extensions','--no-skills','--model',report.model,'@'+img,prompt],{cwd:dir,encoding:'utf8',timeout:55000,killSignal:'SIGKILL'}).trim();if(!actions.includes(choice))throw Error('invalid action: '+choice);
  report.steps.push({frame:i+'.png',hud:text,choice});writeFileSync(join(dir,'report.json'),JSON.stringify(report,null,2));console.log('applying',i,choice);
  if(choice.startsWith('LOOK')){await page.evaluate(dx=>dispatchEvent(new MouseEvent('mousemove',{movementX:dx})),choice==='LOOK_LEFT'?-420:420);await page.clock.runFor(64);}else if(choice==='WAIT')await page.clock.runFor(1200);else{
   const key=({LEFT:'KeyA',RIGHT:'KeyD',BACK:'KeyS'})[choice]??'KeyW';if(choice==='SHIELD_FORWARD')await page.keyboard.down('Space');await page.keyboard.down(key);await page.clock.runFor(1200);await page.keyboard.up(key);await page.keyboard.up('Space');
  }
 }
 report.finalHUD=await hud.innerText();report.outcome=report.finalHUD.includes('完成')?'won':report.finalHUD.includes('失敗')?'lost':'budget_exhausted';await capture(cdp,join(dir,'final.png'));
}finally{writeFileSync(join(dir,'report.json'),JSON.stringify(report,null,2));console.log(dir,report.outcome,report.steps.map(s=>s.choice));await browser?.close();await new Promise(ok=>server.httpServer.close(ok));}
