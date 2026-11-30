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

import {flash,evidenceUrl} from './playtest-model.mjs';
const scout=(prompt)=>ask(flash.provider,flash.model,prompt);
const exec = promisify(execFile);
const dir = await mkdtemp(join(tmpdir(),'seed-relay-'));
import {resolveMissing} from './missing-delivery.mjs';
const missing = process.argv.includes('--missing');
const lostAck = process.argv.includes('--lost-ack');
const server = await startServer({disconnectAfterDeliveryCommit:lostAck, host:'127.0.0.1', port:0, dbPath:':memory:'});
let report = {at:new Date().toISOString(), scout:`pi/${flash.provider}/${flash.model}`, gatherer:'pi/opencode-go/glm-5.3-flash', turns:[], pass:false};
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
  if (process.argv.includes('--diagnostics')) {
    const details='.diagnostics';
    assert.equal(await page.$eval(details,el=>el.open),false);
    await page.focus(details+' summary'); await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.querySelector('.diagnostics').open);
    await page.waitForFunction(id=>JSON.parse(document.querySelector('#snapshot').textContent).players.some(p=>p.id===id),{},actor);
    await page.keyboard.press('Space'); await page.waitForFunction(()=>!document.querySelector('.diagnostics').open);
    (report.keyboardDisclosure ??= []).push({role,openedWith:'Enter',closedWith:'Space'});
  }
  return page;
}
const second = process.argv.includes('--second');
const drink = second || process.argv.includes('--drink');
const rejoin = process.argv.includes('--rejoin');
const potion = rejoin || drink || process.argv.includes('--potion');
const handoff = missing || lostAck || potion || process.argv.includes('--handoff');
const deliveryActions = new Set(['north','south','east','west','giveHerb']);
const rounds = [];
const snapshot = page => page.$eval('#snapshot',el=>JSON.parse(el.textContent));
const view = page => page.$$eval('.cell',cells=>cells.filter(c=>c.textContent!=='.' && c.textContent!=='~').map(c=>`${c.textContent} ${c.title}`));
// Continue in the original room: only p1 clicks controls after delivery.
async function finishPotion(a,b){
  const allowed = new Set(['north','south','east','west','slime-1','slime-2','craft']);
  report.crafterTurns=[];
  for(let i=0;i<8;i++){
    stage='crafter-plan';
    const tiles=await view(a);
    const pack=await a.$eval('#pack',el=>el.textContent);
    const decoded=decodePlan(await scout(`Play as @ p1. Make one potion from the received herb and one slime gel. Attack ${second?'slime-1':'adjacent slime'} until dead for gel. When you have gel, walk beside campfire and craft. Resources and campfire block steps, north decreases y. Pack: ${pack}. Tile tooltips: ${JSON.stringify(tiles)}. Output ONLY a JSON array of 1-8 actions from north,south,east,west,slime-1,slime-2,craft (slime ID selects it and clicks attack).`),allowed);
    const turn={pack,tiles,actions:[]}; report.crafterTurns.push(turn);
    if(decoded.error){turn.decodeError=decoded.error;continue}
    turn.plan=decoded.plan;
    stage='crafter-actions';
    for(const action of decoded.plan){
      const attack=action.startsWith('slime-');
      if(attack) await a.select('#target',action);
      const button='#'+(attack?'attack':action);
      if(await a.$eval(button,el=>el.disabled)){turn.actions.push({action,disabled:true});break}
      const prev=(await snapshot(a)).rev;
      await a.click(button);
      await a.waitForFunction(r=>JSON.parse(document.querySelector('#snapshot').textContent).rev>r || document.querySelector('#log').textContent.split('\n')[0].includes('"type":"reject"'),{timeout:4000},prev);
      const state=await snapshot(a);
      const {x,y,hp,inventory}=state.players.find(p=>p.id==='p1');
      turn.actions.push({action,rev:state.rev,x,y,hp,inventory});
      if(inventory.potion===1){
        stage='potion-convergence';
        await b.waitForFunction(r=>JSON.parse(document.querySelector('#snapshot').textContent).rev===r,{},state.rev);
        assert.deepEqual(await snapshot(b),state);
        assert.deepEqual(state.players.map(p=>[p.inventory.herb,p.inventory.slimeGel,p.inventory.potion]),[[0,0,1],[0,0,0]]);
        assert.equal(state.monsters.filter(m=>m.state==='dead').length,1);
        let final=state;
        if(drink){
          stage='drink-choice';
          const pack=await a.$eval('#pack',el=>el.textContent);
          const choice=await scout(`You want to recover lost HP. Maximum HP is 10. Current pack: ${pack}. Reply ONLY drinkPotion or wait.`);
          assert.equal(choice,'drinkPotion');
          assert.equal(await a.$eval('#drinkPotion',el=>el.disabled),false);
          stage='drink-convergence';
          await a.click('#drinkPotion');
          for(const page of [a,b]) await page.waitForFunction(r=>JSON.parse(document.querySelector('#snapshot').textContent).rev===r,{},state.rev+1);
          final=await snapshot(a);
          assert.deepEqual(await snapshot(b),final);
          const healed=final.players.find(p=>p.id==='p1');
          assert.equal(healed.hp,Math.min(10,hp+3));
          assert.ok(healed.hp>hp);
          assert.equal(healed.inventory.potion,0);
          report.drink={choice,pack,beforeRev:state.rev,hpBefore:hp,hpAfter:healed.hp};
        }
        report.finalRev=final.rev;report.finalPlayers=final.players;return true;
      }
      if(state.rev===prev) break;
    }
  }
  return false;
}
// Interrupt only the gatherer, after the authoritative harvest and before delivery.
async function resumeWithHerb(a,b,before){
  stage='gatherer-away';
  const actor=before.players.find(p=>p.id==='p2');
  assert.equal(actor.inventory.herb,1);
  await b.click('#disconnect');
  await b.waitForFunction(()=>document.querySelector('#controls').disabled && document.querySelector('#status').textContent.includes('ws=3'));
  const marker='我在原房，等你帶藥草回來';
  await a.type('#sayText',marker); await a.click('#say');
  await a.waitForFunction(text=>JSON.parse(document.querySelector('#snapshot').textContent).chat.at(-1)?.text===text,{},marker);
  const current=await snapshot(a);
  assert.equal(current.rev,before.rev+1);
  assert.equal((await snapshot(b)).rev,before.rev);
  // Discard all page memory. Use only the normal Resume button in the same browser profile.
  stage='gatherer-resume';
  await b.reload();
  await b.waitForFunction(()=>document.querySelector('#controls').disabled && !document.querySelector('#resume').disabled);
  await b.click('#resume');
  await b.waitForFunction(()=>!document.querySelector('#controls').disabled && document.querySelector('#status').textContent.includes('self=p2'));
  const resumed=await snapshot(b);
  assert.deepEqual(resumed,current);
  assert.deepEqual(resumed.players.find(p=>p.id==='p2'),actor);
  assert.deepEqual(resumed.players.map(p=>p.id),['p1','p2']);
  report.rejoin={actor:actor.id,x:actor.x,y:actor.y,herbs:actor.inventory.herb,beforeRev:before.rev,afterRev:resumed.rev,missedChat:marker};
}
async function expedition(a,b){
  let gathered=false;
  stage='scout-choice';
  const scoutView=await view(a);
  const target=await scout(`You are the scout. Inspect these tile tooltips: ${JSON.stringify(scoutView)}. ${second?'Test the renewable patch: request herb-1 if available.':'Pick one available herb for your teammate to gather.'} Reply with ONLY its ID herb-1 or herb-2.`);
  assert.ok(['herb-1','herb-2'].includes(target));
  await a.type('#sayText',target); await a.click('#say');
  stage='chat-delivery';
  const chatCount=rounds.length+1;
  await b.waitForFunction((t,n)=>{const lines=document.querySelector('#chat').textContent.split('\n');return lines.length===n && lines.at(-1)===`p1: ${t}`},{},target,chatCount);
  report.chat=await b.$eval('#chat',el=>el.textContent.split('\n').at(-1));
  for(let i=0;i<5;i++){
    stage='gatherer-plan';
    const tiles=await view(b);
    const targets=await b.$$eval('#target option',options=>options.map(o=>o.textContent));
    const last=JSON.stringify(report.turns.at(-1)?.actions || []);
    const decoded=gathered ? decodePlan(await ask('opencode-go','glm-5.3-flash',`You are @ carrying one herb. Return to & p1 and click giveHerb when adjacent (or same tile). North decreases y, east increases x. Previous plan validation: ${report.turns.at(-1)?.decodeError || 'ok'}. Tile tooltips: ${JSON.stringify(tiles)}. If already adjacent, give immediately. Campfire and resources block movement. Use ONLY exact tokens in this list: ${JSON.stringify([...deliveryActions])}. Return a JSON array of 1-8 such strings; the transfer token is case-sensitive, no actor ID or arguments.`),deliveryActions) : decodePlan(await ask('opencode-go','glm-5.3-flash',`Play as @. Gather ONLY the herb requested in the team chat. Chat: ${report.chat}. Tile tooltips (x,y; north decreases y): ${JSON.stringify(tiles)}. Resource tiles and campfire block movement. Target menu: ${JSON.stringify(targets)} (* means adjacent: gather immediately without moving). Last actions: ${last}. Never step onto the herb; if Manhattan distance is 1, use the herb ID now. Return ONLY a JSON array of 1-8 strings from north,south,west,east,herb-1,herb-2. No commentary.`));
    if(decoded.error){
      report.turns.push({tiles,decodeError:decoded.error,actions:[]});
      continue; // Counts against the original turn budget; no partial plan executes.
    }
    const turn={tiles,plan:decoded.plan,actions:[]}; report.turns.push(turn);
    stage='gatherer-actions';
    for(const action of decoded.plan){
      let button=action;
      if(action.startsWith('herb-')){await b.select('#target',action);button='gather'}
      if(await b.$eval('#'+button,el=>el.disabled)){turn.actions.push({action,disabled:true});break}
      const prev=(await snapshot(b)).rev;
      if (missing && action==='giveHerb') report.choices=await resolveMissing(a,b,snapshot);
      else await b.click('#'+button);
      if (lostAck && action==='giveHerb') {
        stage='delivery-ack-lost';
        await b.waitForFunction(()=>document.querySelector('#status').textContent.includes('ws=3') && document.querySelector('#status').textContent.includes('pending=1'));
        assert.equal((await snapshot(b)).rev,prev);
        await a.waitForFunction(r=>JSON.parse(document.querySelector('#snapshot').textContent).rev===r,{},prev+1);
        const committed=await snapshot(a);
        assert.deepEqual(committed.players.map(p=>p.inventory.herb),[1,0]);
        await b.reload(); await b.click('#resume');
        await b.waitForFunction(r=>document.querySelector('#receipt').textContent.includes(`p1 已收到 1 份藥草（rev ${r}）`) && document.querySelector('#status').textContent.includes('pending=0'),{},prev+1);
        assert.deepEqual(await snapshot(b),committed);
        assert.deepEqual(await snapshot(a),committed);
        report.receipt={beforeRev:prev,commitRev:committed.rev,label:await b.$eval('#receipt',el=>el.textContent),pendingAfter:0};
      }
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
        if(rejoin) await resumeWithHerb(a,b,state);
        gathered=true;
        if(!handoff){report.finalRev=state.rev; report.pass=true;}
        break;
      }
      if(state.rev===prev) break;
    }
    if(report.pass)break;
  }
  if(potion && report.delivery) report.pass=await finishPotion(a,b);
  if(!report.pass)report.failure='turn-limit';
}
try {
  browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
  const a=await panel('a','p1'), b=await panel('b','p2');
  await a.waitForFunction(()=>JSON.parse(document.querySelector('#snapshot').textContent).players.length===2);
  await expedition(a,b);
  if(second && report.pass){
    stage='rest';
    const before=await snapshot(a);
    assert.equal(await a.$eval('#rest',el=>el.disabled),false);
    await a.click('#rest');
    for(const page of [a,b]) await page.waitForFunction(rev=>JSON.parse(document.querySelector('#snapshot').textContent).rev===rev,{},before.rev+1);
    const after=await snapshot(a);
    assert.deepEqual(after,await snapshot(b));assert.deepEqual(before.players,after.players);
    assert.deepEqual(before.chat,after.chat);
    assert.equal(after.resources.find(n=>n.id==='herb-1').state,'available');
    assert.equal(after.monsters.find(m=>m.id==='slime-1').hp,3);
    rounds.push(report);
    report={at:new Date().toISOString(),rounds,restRev:after.rev,turns:[],pass:false};
    await expedition(a,b);
  }
} catch(e){report.pass=false;report.failure={stage,name:e.name,code:e.code??null}}
finally {
  await browser?.close();await server.close();await rm(dir,{recursive:true,force:true});
  await writeFile(evidenceUrl('agent-'+(missing?'missing':lostAck?'lost-ack':rejoin?'rejoin':second?'second':drink?'drink':potion?'potion':handoff?'handoff':'relay')),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
}
console.log(report.pass?'relay passed':report.failure);
if(!report.pass)process.exitCode=1;
