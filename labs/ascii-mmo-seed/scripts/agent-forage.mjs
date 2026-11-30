// Opt-in live inference; no model tools or executable model output needed.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { startServer } from '../dist/src/server.js';

const run = promisify(execFile);
const pi = ['-p','--no-tools','--no-session','--no-context-files','--no-extensions','--no-skills','--no-mcp'];
const agents = {
  openai: ['pi', ...pi, '--provider','openai','--model','gpt-4.1-mini'],
  deepseek: ['pi', ...pi,'--provider','deepseek','--model','deepseek-flash'],
  go: ['pi', ...pi,'--provider','opencode-go','--model','glm-5.3-flash'],
  cursor: ['cursor-agent','-p','--mode','ask','--trust'],
  grok: ['grok','--tools','','--disable-web-search','-p'],
};
const ids = process.argv.slice(2);
if (!ids.length || ids.some(id => !Object.hasOwn(agents,id)) || new Set(ids).size !== ids.length) throw Error('Choose unique players: '+Object.keys(agents));
const dir = await mkdtemp(join(tmpdir(),'forage-'));
const server = await startServer({host:'127.0.0.1',port:0,dbPath:':memory:'});
let browser;
async function trial(id) {
  const context = await browser.createBrowserContext();
  const report = {id, cli:agents[id], turns:[], result:'not-completed'};
  try {
    const page = await context.newPage();
    await page.goto(server.url+'/panel-a.html');
    await page.$eval('#room',(el,id)=>{el.value=id},id);
    await page.click('#join');
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('self=p1'));
    for(let turn=0;turn<3;turn++) {
      const view = await page.evaluate(()=>({grid:Array.from({length:18},(_,y)=>Array.from(document.querySelectorAll('.cell')).slice(y*32,y*32+32).map(c=>c.textContent).join('')),targets:Array.from(document.querySelector('#target').options,o=>o.textContent)}));
      const prompt = `Play this grid RPG. Gather one herb. @ is you, ✿ herb, ▲ campfire and resource tiles block movement. Move cardinally, gather when adjacent. Top is north. Choose up to eight actions for this turn. Output ONLY a JSON array of strings from north,south,west,east,herb-1,herb-2 (herb ID clicks Gather). No tools. Visible board and target menu: ${JSON.stringify(view)}`;
      const entry = {view,actions:[]}; report.turns.push(entry);
      const [bin,...args]=agents[id];
      const response=run(bin,[...args,prompt],{cwd:dir,timeout:90000,maxBuffer:500000});
      response.child.stdin.end();
      const {stdout}=await response;
      const plan=JSON.parse(stdout.trim().replace(/^```(?:json)?\s*|\s*```$/g,''));
      if (!Array.isArray(plan)||!plan.length||plan.length>8||plan.some(a=>!['north','south','west','east','herb-1','herb-2'].includes(a))) throw Error('invalid model action list');
      entry.plan=plan;
      for(const a of plan){
        let button=a;
        if(a.startsWith('herb-')){await page.select('#target',a); button='gather'}
        if(await page.$eval('#'+button,b=>b.disabled)){entry.actions.push({a,status:'disabled'});break}
        const prev=await page.$eval('#snapshot',el=>JSON.parse(el.textContent).rev);
        await page.click('#'+button);
        await page.waitForFunction(r=>JSON.parse(document.querySelector('#snapshot').textContent).rev>r || document.querySelector('#log').textContent.split('\n')[0].includes('"type":"reject"'),{timeout:4000},prev);
        const snap=await page.$eval('#snapshot',el=>JSON.parse(el.textContent));
        const p=snap.players[0]; entry.actions.push({a,rev:snap.rev,x:p.x,y:p.y,herb:p.inventory.herb});
        if(p.inventory.herb===1 && snap.resources.some(n=>n.kind==='herb'&&n.state==='depleted')){report.result='gathered';return report}
        if(snap.rev===prev) break;
      }
    }
  }catch(e){report.result=e.killed?'cli-timeout':e.code?'cli-error':'invalid-output-or-browser-error'}
  finally{await context.close()}
  return report;
}
try{
  browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
  const reports=await Promise.all(ids.map(trial));
  await writeFile(new URL('../docs/evidence/agent-forage.json',import.meta.url),JSON.stringify({at:new Date().toISOString(),reports},null,2)+'\n');
  console.table(reports.map(({id,result})=>({id,result})));
  if(reports.some(r=>r.result!=='gathered'))process.exitCode=1;
}finally{await browser?.close();await server.close();await rm(dir,{recursive:true,force:true})}
