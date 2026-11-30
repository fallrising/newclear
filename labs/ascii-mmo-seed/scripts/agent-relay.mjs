// Opt-in two-player trial. Models receive panel text/tooltips, never the test oracle.
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import puppeteer from 'puppeteer-core';
import {startServer} from '../dist/src/server.js';
import {decodePlan} from './forage-plan.mjs';

const exec = promisify(execFile);
const dir = await mkdtemp(join(tmpdir(),'seed-relay-'));
const server = await startServer({host:'127.0.0.1', port:0, dbPath:':memory:'});
const report = {at:new Date().toISOString(), scout:'pi/deepseek/deepseek-flash', gatherer:'pi/opencode-go/glm-5.3-flash', turns:[], pass:false};
let browser, stage = 'setup';
async function ask(provider,model,prompt){
  const job=exec('pi',['-p','--no-session','--no-tools','--no-context-files','--no-mcp','--no-extensions','--no-skills','--provider',provider,'--model',model,prompt],{cwd:dir,timeout:90000,maxBuffer:500000});
  job.child.stdin.end();
  const {stdout}=await job;
  return stdout.trim();
}
async function panel(role,actor){
  const context=await browser.createBrowserContext();
  const page=await context.newPage();
  await page.goto(`${server.url}/panel-${role}.html`);
  await page.click('#join');
  await page.waitForFunction(id=>document.querySelector('#status').textContent.includes('self='+id),{},actor);
  return page;
}
const handoff = process.argv.includes('--handoff');
const deliveryActions = new Set(['north','south','east','west','giveHerb']);
let gathered = false;
const snapshot = page => page.$eval('#snapshot',el=>JSON.parse(el.textContent));
const view = page => page.$$eval('.cell',cells=>cells.filter(c=>c.textContent!=='.' && c.textContent!=='~').map(c=>`${c.textContent} ${c.title}`));
try {
  browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
  const a=await panel('a','p1'), b=await panel('b','p2');
  await a.waitForFunction(()=>JSON.parse(document.querySelector('#snapshot').textContent).players.length===2);
  stage='scout-choice';
  const scoutView=await view(a);
  const target=await ask('deepseek','deepseek-flash',`You are the scout. Inspect these tile tooltips: ${JSON.stringify(scoutView)}. Pick one available herb for your teammate to gather. Reply with ONLY its ID herb-1 or herb-2.`);
  assert.ok(['herb-1','herb-2'].includes(target));
  await a.type('#sayText',target); await a.click('#say');
  stage='chat-delivery';
  await b.waitForFunction(t=>document.querySelector('#chat').textContent===`p1: ${t}`,{},target);
  report.chat=await b.$eval('#chat',el=>el.textContent);
  for(let i=0;i<5;i++){
    stage='gatherer-plan';
    const tiles=await view(b);
    const decoded=gathered ? decodePlan(await ask('opencode-go','glm-5.3-flash',`You are @ carrying one herb. Return to & p1 and click giveHerb when adjacent (or same tile). North decreases y. Tile tooltips: ${JSON.stringify(tiles)}. Campfire and resources block movement. Reply only with a JSON array of 1-8 actions from north,south,east,west,giveHerb.`),deliveryActions) : decodePlan(await ask('opencode-go','glm-5.3-flash',`Play as @. Gather ONLY the herb requested in the team chat. Chat: ${report.chat}. Tile tooltips (x,y; north decreases y): ${JSON.stringify(tiles)}. Resource tiles and campfire block movement. Move to a cardinal neighbor then gather. Return ONLY a JSON array of 1-8 strings from north,south,west,east,herb-1,herb-2. No commentary.`));
    if(decoded.error){stage='decode:'+decoded.error;throw Error(stage)}
    const turn={tiles,plan:decoded.plan,actions:[]}; report.turns.push(turn);
    stage='gatherer-actions';
    for(const action of decoded.plan){
      let button=action;
      if(action.startsWith('herb-')){await b.select('#target',action);button='gather'}
      if(await b.$eval('#'+button,el=>el.disabled)){turn.actions.push({action,disabled:true});break}
      const prev=(await snapshot(b)).rev;
      await b.click('#'+button);
      await b.waitForFunction(r=>JSON.parse(document.querySelector('#snapshot').textContent).rev>r || document.querySelector('#log').textContent.split('\n')[0].includes('"type":"reject"'),{timeout:4000},prev);
      const state=await snapshot(b); const p=state.players.find(p=>p.id==='p2');
      turn.actions.push({action,rev:state.rev,x:p.x,y:p.y,herb:p.inventory.herb});
      if(gathered && action==='giveHerb' && p.inventory.herb===0){
        assert.equal(state.players.find(player=>player.id==='p1').inventory.herb,1);
        await a.waitForFunction(r=>JSON.parse(document.querySelector('#snapshot').textContent).rev===r,{},state.rev);
        assert.deepEqual(await snapshot(a),state);
        report.delivery={sender:'p2',recipient:'p1',herbsAfter:[1,0]};
        report.finalRev=state.rev;report.pass=true;break;
      }
      if(!gathered && p.inventory.herb){
        stage='convergence';
        await a.waitForFunction(r=>JSON.parse(document.querySelector('#snapshot').textContent).rev===r,{},state.rev);
        assert.deepEqual(await snapshot(a),state);
        assert.equal(state.resources.find(n=>n.id===target).state,'depleted');
        assert.equal(p.inventory.herb,1);
        gathered=true;
        if(!handoff){report.finalRev=state.rev; report.pass=true;}
        break;
      }
      if(state.rev===prev) break;
    }
    if(report.pass)break;
  }
  if(!report.pass)report.failure='turn-limit';
} catch(e){report.failure={stage,name:e.name,code:e.code??null}}
finally {
  await browser?.close();await server.close();await rm(dir,{recursive:true,force:true});
  await writeFile(new URL(handoff?'../docs/evidence/agent-handoff.json':'../docs/evidence/agent-relay.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
}
console.log(report.pass?'relay passed':report.failure);
if(!report.pass)process.exitCode=1;
