// Opt-in live inference; no model tools or executable model output needed.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { decodePlan } from './forage-plan.mjs';
import { startServer } from '../dist/src/server.js';

import {flash,evidenceUrl} from './playtest-model.mjs';
const run = promisify(execFile);
const pi = ['-p','--no-tools','--no-session','--no-context-files','--no-extensions','--no-skills','--no-mcp'];
const agents = {
  openai: ['pi', ...pi, '--provider','openai','--model','gpt-4.1-mini'],
  deepseek: ['pi', ...pi,'--provider',flash.provider,'--model',flash.model],
  go: ['pi', ...pi,'--provider','opencode-go','--model','glm-5.3-flash'],
  cursor: ['cursor-agent','-p','--mode','ask','--trust'],
  grok: ['grok','--tools','','--disable-web-search','-p'],
};
import {prepareReturn} from './return-start.mjs';
const returnOnly = process.argv[2] === '--return';
const replayHome = process.argv[2] === '--home-replay';
const home = returnOnly || replayHome || process.argv[2] === '--home';
const supply = home || process.argv[2] === '--supply';
const stone = supply || process.argv[2] === '--stone';
const ids = process.argv.slice(stone ? 3 : 2);
const stoneActions = new Set(['north','south','west','east','stone-1']);
if (returnOnly) stoneActions.delete('stone-1');
if (supply) stoneActions.add('exchangeStone');
if (!ids.length || ids.some(id => !Object.hasOwn(agents,id)) || new Set(ids).size !== ids.length) throw Error('Choose unique players: '+Object.keys(agents));
if(replayHome && ids.join()!=='deepseek') throw Error('Recorded supply route is for deepseek only');
const replayActions = replayHome ? JSON.parse(await readFile(new URL('../docs/evidence/agent-supply-deepseek.json',import.meta.url),'utf8')).reports[0].turns.flatMap(t=>t.actions.filter(a=>a.rev).map(a=>a.a)) : null;
const dir = await mkdtemp(join(tmpdir(),'forage-'));
const server = await startServer({host:'127.0.0.1',port:0,dbPath:':memory:'});
let browser;
async function trial(id) {
  let context;
  let stage = 'browser-open';
  const report = {id, ...(replayHome ? {source:'scripted replay of agent-supply-deepseek actions; no inference'} : {cli:agents[id]}), turns:[], result:'not-completed'};
  try {
    context = await browser.createBrowserContext();
    const page = await context.newPage();
    await page.goto(server.url+'/panel-a.html');
    await page.$eval('#room',(el,id)=>{el.value=id},id);
    await page.click('#join');
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('self=p1'));
    if (stone) await page.select('#target','stone-1');
    if (returnOnly) { stage='scripted-outbound'; report.start=await prepareReturn(page); }
    for(let turn=0;turn<(returnOnly ? 7 : supply ? 12 : stone ? 6 : 3);turn++) {
      stage = 'observe';
      const view = await page.evaluate(()=>({grid:Array.from({length:18},(_,y)=>Array.from(document.querySelectorAll('.cell')).slice(y*32,y*32+32).map(c=>c.textContent).join('')),targets:Array.from(document.querySelector('#target').options,o=>o.textContent)}));
      if(returnOnly) assert.equal(await page.$eval('#homeBearing',el=>el.getAttribute('aria-pressed')),'true');
      if (stone) view.compass=await page.$eval('#compass',el=>el.textContent);
      if (supply) view.supplies=await page.evaluate(()=>({pack:document.querySelector('#pack').textContent,cache:document.querySelector('#exchangeStone').textContent,enabled:!document.querySelector('#exchangeStone').disabled}));
      const prompt = returnOnly ? `Return to camp with the stone you already carry. @ is you; ▲ campfire; ~ and resources block movement. North is up. Use the visible grid and camp bearing to choose steps. Exchange from a cardinal neighbor. Output ONLY a JSON array of 1-8 actions from ${JSON.stringify([...stoneActions])}. Panel: ${JSON.stringify(view)}` : stone ? `Play the RPG; ${home ? 'Gather stone-1 and return beside ▲ campfire to exchangeStone. After gathering, the harness switches the visible compass to camp; you choose the route.' : supply ? 'obtain one stone-1 (◆), then return adjacent to ▲ campfire and click exchangeStone for a potion. Once carrying stone ignore the target compass and use the grid to find ▲.' : 'gather the selected stone-1 (◆) across the river.'} @ is you; each grid row runs west to east; north is up. ~, campfire and resource tiles are blocked. Use compass and grid, not a fixed route. The compass gives offsets not pathfinding. Gather from a cardinal neighbor. Output ONLY a JSON array of 1-8 strings from ${JSON.stringify([...stoneActions])}. stone-1 means click Gather. Visible panel: ${JSON.stringify(view)}` : `Play this grid RPG. Gather one herb. @ is you, ✿ herb, ▲ campfire and resource tiles block movement. Move cardinally, gather when adjacent. Top is north. Choose up to eight actions for this turn. Output ONLY a JSON array of strings from north,south,west,east,herb-1,herb-2 (herb ID clicks Gather). No tools. Visible board and target menu: ${JSON.stringify(view)}`;
      const entry = {view,actions:[]}; report.turns.push(entry);
      const [bin,...args]=agents[id];
      stage = 'cli';
      let stdout,stderr;
      if(replayHome){
        // Stop the replay batch at gather: pinning the compass ends that turn.
        const gather=replayActions.indexOf('stone-1');
        stdout=JSON.stringify(replayActions.splice(0,Math.min(8,gather===-1?8:gather+1))); stderr='';
      } else {
      const response=run(bin,[...args,prompt],{cwd:dir,timeout:90000,maxBuffer:500000});
      response.child.stdin.end();
      ({stdout,stderr}=await response);
      }
      entry.outputBytes = {stdout:Buffer.byteLength(stdout), stderr:Buffer.byteLength(stderr)};
      const decoded = decodePlan(stdout,stone ? stoneActions : undefined);
      if (decoded.error) {
        report.result = 'invalid-output';
        report.failure = {stage:'decode',turn:turn+1,...decoded};
        return report;
      }
      const {plan} = decoded;
      stage = 'browser-action';
      entry.plan=plan;
      for(const a of plan){
        let button=a;
        if(a.startsWith('herb-') || a==='stone-1'){await page.select('#target',a); button='gather'}
        if(await page.$eval('#'+button,b=>b.disabled)){entry.actions.push({a,status:'disabled'});break}
        const prev=await page.$eval('#snapshot',el=>JSON.parse(el.textContent).rev);
        const priorLine=await page.$eval('#log',el=>el.textContent.split('\n')[0]);
        await page.click('#'+button);
        await page.waitForFunction((r,oldLine)=>{
          const line=document.querySelector('#log').textContent.split('\n')[0];
          return JSON.parse(document.querySelector('#snapshot').textContent).rev>r || (line!==oldLine && line.includes('"type":"reject"'));
        },{timeout:4000},prev,priorLine);
        const snap=await page.$eval('#snapshot',el=>JSON.parse(el.textContent));
        const p=snap.players[0]; entry.actions.push({a,rev:snap.rev,x:p.x,y:p.y,herb:p.inventory.herb,...(stone ? {stone:p.inventory.stone} : {})});
        if(returnOnly && a!=='exchangeStone' && !view.supplies.enabled && await page.$eval('#exchangeStone',el=>!el.disabled)) {
          // Do not execute queued actions blind at arrival; show the updated panel to the player.
          assert.match(await page.$eval('#compass',el=>el.textContent),/以石換藥/);
          break;
        }
        if(home && !report.homeSwitch && a==='stone-1' && snap.rev===prev+1 && p.inventory.stone===1){
          // Harness chooses the display mode, never movement. Verify the local-only round trip.
          const readHud=()=>page.evaluate(()=>({target:document.querySelector('#target').value,compass:document.querySelector('#compass').textContent,pressed:document.querySelector('#homeBearing').getAttribute('aria-pressed'),markers:Array.from(document.querySelectorAll('.home-pin'),el=>({glyph:el.textContent,title:el.title})),rev:JSON.parse(document.querySelector('#snapshot').textContent).rev}));
          await page.evaluate(()=>{
            const native=WebSocket.prototype.send; let calls=0;
            WebSocket.prototype.send=function(...args){calls++;return native.apply(this,args)};
            window.finishHomeProbe=()=>{WebSocket.prototype.send=native;return calls};
          });
          const original=await readHud();
          await page.click('#homeBearing'); const pinned=await readHud();
          assert.match(pinned.compass,/^\[回營\]/); assert.equal(pinned.pressed,'true');
          assert.deepEqual(original.markers,[]);
          assert.deepEqual(pinned.markers,[{glyph:'▲',title:'7,9 campfire · 回營目的地'}]);
          assert.equal(pinned.target,original.target); assert.equal(pinned.rev,original.rev);
          await page.click('#homeBearing'); assert.deepEqual(await readHud(),original);
          await page.click('#homeBearing'); const sends=await page.evaluate(()=>window.finishHomeProbe());
          assert.equal(sends,0); assert.deepEqual(await readHud(),pinned);
          report.homeSwitch={original,pinned,sends}; break;
        }
        if(supply && a==='exchangeStone' && snap.rev===prev+1 && p.inventory.stone===0 && p.inventory.potion===1 && snap.resources.find(n=>n.id==='stone-1')?.state==='depleted'){entry.actions.at(-1).potion=1;report.result='exchanged';return report}
        if(stone && !supply && p.inventory.stone===1 && snap.resources.find(n=>n.id==='stone-1')?.state==='depleted'){report.result='gathered';return report}
        if(!stone && p.inventory.herb===1 && snap.resources.some(n=>n.kind==='herb'&&n.state==='depleted')){report.result='gathered';return report}
        if(snap.rev===prev) break;
      }
    }
  } catch(e) {
    report.result = stage === 'cli' ? (e.killed ? 'cli-timeout' : 'cli-error') : 'browser-error';
    report.failure = {stage,turn:report.turns.length,code:e.code ?? null,name:e.name};
  } finally {await context?.close()}
  return report;
}
try{
  browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
  const reports=await Promise.all(ids.map(trial));
  const filename = returnOnly ? `agent-return-${ids.join('-')}` : replayHome ? 'scripted-home-replay' : home ? `agent-home-${ids.join('-')}` : supply ? `agent-supply-${ids.join('-')}` : stone ? `agent-stone-${ids.join('-')}` : ids.length === Object.keys(agents).length ? 'agent-forage' : `agent-forage-${ids.join('-')}`;
  await writeFile(evidenceUrl(filename),JSON.stringify({at:new Date().toISOString(),reports},null,2)+'\n',{flag:'wx'});
  console.table(reports.map(({id,result})=>({id,result})));
  if(reports.some(r=>r.result!==(supply?'exchanged':'gathered')))process.exitCode=1;
}finally{await browser?.close();await server.close();await rm(dir,{recursive:true,force:true})}
