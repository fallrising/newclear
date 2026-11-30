// Opt-in, alternating turns; no scripted movement, chat, role or recipe prompts.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import puppeteer from 'puppeteer-core';
import {startServer} from '../dist/src/server.js';
import {flash,evidenceUrl} from './playtest-model.mjs';
const exec=promisify(execFile), models=[flash.model,'glm-5.3-flash'];
const dir=await mkdtemp(join(tmpdir(),'first-party-'));
const server=await startServer({host:'127.0.0.1',port:0,dbPath:':memory:'});
const pages=[],report={provider:flash.provider,models,goal:'Together make one potion',turns:[]};
let browser,stage='setup';
const snap=p=>p.$eval('#snapshot',el=>JSON.parse(el.textContent));
try {
  browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
  for(const role of ['a','b']){
    const ctx=await browser.createBrowserContext(),p=await ctx.newPage(); pages.push(p);
    // Oracle only. Capture settlement metadata for the command clicked, never join/resume frames in evidence.
    await p.evaluateOnNewDocument(()=>{
      const native=WebSocket.prototype.send,seen=new WeakSet();
      WebSocket.prototype.send=function(data){
        if(!seen.has(this)){seen.add(this);this.addEventListener('message',ev=>{const m=JSON.parse(ev.data);if(m.id===window.trialCmd && ['ack','reject'].includes(m.type))window.trialReply={type:m.type,rev:m.rev,reason:m.reason};});}
        const m=JSON.parse(data);if(m.type==='cmd'){window.trialCmd=m.id;window.trialReply=null;}
        return native.call(this,data);
      };
    });
    await p.goto(`${server.url}/panel-${role}.html`); await p.click('#join');
    await p.waitForFunction(()=>!document.querySelector('#controls').disabled);
  }
  for(const p of pages) await p.waitForFunction(()=>JSON.parse(document.querySelector('#snapshot').textContent).players.length===2);
  for(let t=0;t<8;t++){
    const i=t%2,p=pages[i]; stage='observe';
    const view=await p.evaluate(()=>{
      const text=id=>document.getElementById(id)?.textContent;
      return {tiles:[...document.querySelectorAll('.cell')].filter(el=>!['.','~'].includes(el.textContent)).map(el=>el.textContent+' '+el.title),legend:text('legend'),selected:document.querySelector('#target').value,feedback:text('receipt'),pack:text('pack'),chat:text('chat'),party:text('party'),compass:text('compass'),targets:[...document.querySelector('#target').options].map(o=>o.value),buttons:[...document.querySelectorAll('#controls button:not(#resend):not(#say)')].map(b=>[b.id,b.textContent,b.matches(':disabled')?'disabled':'enabled',b.title])};
    });
    const turn={actor:`p${i+1}`,view,actions:[]};report.turns.push(turn);
    const prompt=`Goal: together make one potion. Return ONLY JSON array of 1-6 strings. Legal input syntax: button ID, select:<visible target ID>, say:<message up to 80 characters>. No tools. Visible UI: ${JSON.stringify(view)}`;
    stage='cli'; const job=exec('pi',['-p','--no-tools','--no-session','--no-context-files','--no-mcp','--no-extensions','--no-skills','--provider',flash.provider,'--model',models[i],prompt],{cwd:dir,timeout:90000,maxBuffer:500000});job.child.stdin.end();
    const {stdout}=await job;stage='decode';const plan=JSON.parse(stdout.trim().replace(/^```(?:json)?\s*\n|\n```$/gi,''));
    const buttons=new Set(view.buttons.map(b=>b[0]).filter(id=>id!=='say'));
    if(!Array.isArray(plan)||plan.length<1||plan.length>6||!plan.every(a=>typeof a==='string'&&(buttons.has(a)||view.targets.some(id=>a==='select:'+id)||/^say:[^\r\n]{1,80}$/u.test(a))))throw Error('invalid-plan');
    turn.plan=plan;
    stage='browser';for(const a of plan){
      const action={a,result:'attempted'};turn.actions.push(action);
      if(a.startsWith('select:')){const selected=await p.select('#target',a.slice(7));if(!selected.includes(a.slice(7)))throw Error('target disappeared');action.result='selected';continue;}
      let id=a;if(a.startsWith('say:')){id='say';await p.$eval('#sayText',(el,v)=>el.value=v,a.slice(4));}
      if(await p.$eval('#'+id,b=>b.matches(':disabled'))){action.result='disabled';break;}
      await p.evaluate(()=>{window.trialReply=null});await p.click('#'+id);
      await p.waitForFunction(()=>window.trialReply,{timeout:4000});const reply=await p.evaluate(()=>window.trialReply);
      Object.assign(action,{result:reply.type,...reply});if(reply.type==='reject')break;
      await p.waitForFunction(r=>JSON.parse(document.querySelector('#snapshot').textContent).rev>=r,{},reply.rev);
      const after=await snap(p);if(after.players.some(actor=>actor.inventory.potion>0))break;
    }
    const world=await snap(p);report.final={rev:world.rev,players:world.players.map(({id,x,y,inventory})=>({id,x,y,inventory}))};if(world.players.some(actor=>actor.inventory.potion>0)){report.result='potion';break;}
  }
  report.result??='turn-limit';
} catch(e){report.result='interrupted';report.failure={stage,name:e.name,turn:report.turns.length,timeout:Boolean(e.killed)};}
finally{await browser?.close();await server.close();await rm(dir,{recursive:true,force:true});const url=evidenceUrl('first-party');await writeFile(url,JSON.stringify(report,null,2)+'\n',{flag:'wx'});console.log(url.pathname,report.result);}
if(report.result==='interrupted')process.exitCode=1;
