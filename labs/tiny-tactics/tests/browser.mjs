import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createInterface} from 'node:readline';
import {spawn} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {installAudioProbe,saveCombatAudio} from './audio-browser.mjs';
import {inspectPausedBattle} from './pause-browser.mjs';
import {inspectMelee} from './melee-browser.mjs';
import {inspectFirstPlay} from './first-play-browser.mjs';
import {inspectContextLoss} from './context-loss-browser.mjs';
import {replayCampaignPairs} from '../scripts/campaign-pairs.mjs';
import {chromium} from 'playwright-core';

const server=spawn('python3',['-u','-m','http.server','0','--bind','127.0.0.1'],{stdio:['ignore','pipe','inherit']});
let browser;
const receipt={browser:'',assets:[],rounds:[],restart:null,roundRestart:null,fallback:[]};
try {
  const lines=createInterface({input:server.stdout});
  const [ready]=await Promise.race([once(lines,'line'),once(server,'exit').then(()=>{throw Error('Could not start game server')})]);
  const port=ready.match(/ port (\d+) /)?.[1];
  assert.ok(port,'Read ephemeral test server port');
  const origin='http://127.0.0.1:'+port;
  browser=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  receipt.browser=browser.version();
  const page=await browser.newPage({viewport:{width:1366,height:900},locale:'zh-TW'});
  const errors=[], requests=new Map();
  page.on('pageerror',err=>errors.push(err.message));
  page.on('response',r=>requests.set(r.url(),r.status()));
  await mkdir('evidence',{recursive:true});
  await page.addInitScript(installAudioProbe);
  await page.goto(origin);
  await page.locator('.card img').nth(2).waitFor();
  assert.equal(await page.locator('#asset-warning').textContent(),'');
  for (const file of ['character-male-a.glb','character-female-b.glb','character-female-e.glb','Textures/colormap.png']) {
    assert.equal(requests.get(origin+'/assets/'+file),200);receipt.assets.push(file);
  }
  const button=(name)=>page.getByRole('button',{name,exact:true});
  const visible=async(text)=>page.getByText(text,{exact:true}).first().waitFor();
  const deploy=async(name,cell)=>{
    await page.getByRole('button',{name:new RegExp('^招募'+name)}).click();
    await page.getByRole('button',{name:new RegExp('^備戰格 [0-9]+ '+name)}).click();
    await page.getByRole('button',{name:new RegExp('^'+cell+' 我方 空格')}).click();
  };
  const capture=async(name)=>page.screenshot({path:'evidence/'+name+'.png',fullPage:true});
  const automaticReports={};
  const recapOpen=button('查看戰報');
  const recap=page.getByRole('dialog',{name:/回合戰報/});
  async function inspectRecap(round, expectedGuard, screenshot=false) {
    await recapOpen.press('Enter');
    await recap.waitFor();
    assert.equal(await recap.getByRole('heading').innerText(),'第 '+round+' 回合戰報');
    const tables=await recap.getByRole('table').allInnerTexts();
    assert.equal(tables.length,2);
    if (expectedGuard) {
      const row=recap.getByRole('row',{name:/C2 岩盾衛士/});
      assert.deepEqual(await row.getByRole('cell').allTextContents(),expectedGuard);
      assert.match(tables[0],/我方 · 有效輸出 43/);
    }
    if (screenshot) await capture('recap');
    await page.keyboard.press('Escape');
    assert.ok(await recapOpen.evaluate(el=>el===document.activeElement));
    return tables;
  }
  assert.ok(await recapOpen.isHidden());
  const history=page.locator('#campaign-history');
  async function archived(round,stage) {
    const trigger=button('查看第 '+round+' 回合戰報');
    await trigger.press('Enter');
    assert.equal(await recap.getByRole('heading').innerText(),'第 '+round+' 回合戰報');
    assert.equal(await page.locator('#recap-stage').innerText(),stage);
    const summary=await page.locator('#recap-summary').innerText();
    const tables=await recap.getByRole('table').allInnerTexts();
    await page.keyboard.press('Escape');
    assert.ok(await trigger.evaluate(el=>el===document.activeElement));
    return {summary,tables};
  }
  assert.equal(await page.locator('#battle-mode').inputValue(),'maneuver');
  await page.locator('#battle-mode').selectOption('classic');
  const refresh=button('刷新商店 · 2 金');
  assert.ok(await refresh.isDisabled());
  const route=page.getByRole('combobox',{name:'戰役路線'});
  assert.equal(await route.inputValue(),'shore');
  await route.selectOption('ridge');
  await page.getByRole('heading',{name:'雪松哨口'}).waitFor();
  await page.getByRole('button',{name:/^E3 敵軍 星火術士/}).waitFor();
  receipt.drills=[];
  for (const [name,adjust,gold] of [
    ['誰來守前排？',async()=>{
      await page.getByRole('button',{name:/^A2 我方 岩盾衛士/}).click();
      await page.getByRole('button',{name:/^C2 我方 風羽斥候/}).click();
    },'1'],
    ['護符該給誰？',async()=>{
      const holder=page.getByRole('combobox',{name:'持有者'});
      assert.match(await holder.locator('option:checked').innerText(),/A2.*星火術士/);
      await holder.selectOption({label:'C2 · 風羽斥候'});
    },'0']
  ]) {
    await button('首戰排陣練習').press('Enter');
    await button(name).click();
    assert.equal(await page.locator('#stage').innerText(),name);
    assert.ok(await page.locator('#shop').isHidden());
    assert.ok(await page.getByRole('combobox',{name:'戰鬥規則'}).isDisabled());
    assert.ok(await page.locator('#drill-goal').isVisible());
    assert.equal(await page.locator('#gold').textContent(),gold);
    assert.ok(await route.isDisabled());
    assert.equal(await route.inputValue(),'shore');
    if (!receipt.drills.length) await capture('drill');
    async function fight() {
      await button('開始演練').click();
      assert.ok(await button('回主畫面').isHidden());
      await page.locator('#result').waitFor({timeout:70000});
      return page.locator('#result strong').innerText();
    }
    const before=await fight();
    assert.equal(before,'回合敗北');
    await button('再練一次').click();
    assert.match(await page.locator('#previous-result').innerText(),/上次演練：回合敗北[\s\S]+承傷 \d+，剩 0 生命/);
    await adjust();
    const after=await fight();
    assert.equal(after,'回合勝利');
    await button('查看戰報').click();
    const report=await page.getByRole('dialog').getByRole('table').first().innerText();
    await button('關閉戰報').click();
    await button('回主畫面').click();
    assert.equal(await page.locator('#gold').innerText(),'6');
    assert.equal(await page.locator('#life').innerText(),'10');
    assert.equal(await page.locator('#battle-mode').inputValue(),'classic');
    assert.equal(await page.locator('.card[data-kind]').count(),3);
    assert.ok(await page.locator('#drill-goal').isHidden());
    assert.equal(await page.getByRole('button',{name:/我方 .*生命/}).count(),0);
    assert.equal(await route.inputValue(),'ridge');
    receipt.drills.push({name,before,after,report});
  }
  await route.selectOption('shore');
  await button('新遊戲').click();
  await deploy('岩盾衛士','C2');await deploy('風羽斥候','A2');
  await route.selectOption('ridge');
  await page.getByRole('button',{name:/^C2 我方 岩盾衛士/}).click();
  assert.match(await page.locator('#opening-summary').innerText(),/◎ D3/);
  const caster=page.getByRole('button',{name:/^E3 敵軍 星火術士/});
  const scoutSummary=page.locator('#opening-summary');
  await caster.press('Enter');
  const beforeSwap=await scoutSummary.innerText();
  assert.match(beforeSwap,/敵軍 E3 星火術士.*◎ C2 岩盾衛士/);
  assert.equal(await page.locator('.cell.selected').count(),0);
  assert.equal(await page.locator('.scouted-enemy').count(),1);
  assert.match(await page.locator('.enemy-target').getAttribute('aria-label'),/^C2 我方 岩盾衛士/);
  await page.getByRole('button',{name:/^C2 我方 岩盾衛士/}).click();
  await page.getByRole('button',{name:/^A2 我方 風羽斥候/}).click();
  await caster.press('Enter');
  const afterSwap=await scoutSummary.innerText();
  assert.match(afterSwap,/◎ C2 風羽斥候/);
  await capture('enemy-preview');
  await caster.press('Enter');
  assert.ok(await scoutSummary.isHidden());
  assert.equal(await page.locator('.scout-mark,.enemy-target').count(),0);
  // Restore the formation for the original campaign regression.
  await page.getByRole('button',{name:/^A2 我方 岩盾衛士/}).click();
  await page.getByRole('button',{name:/^C2 我方 風羽斥候/}).click();
  await caster.click();
  receipt.enemyPreview={beforeSwap,afterSwap};
  assert.equal(await page.locator('#gold').innerText(),'1');
  await route.selectOption('shore');
  assert.ok(await page.locator('#opening-summary').isHidden());
  await page.getByRole('button',{name:/招募星火術士/}).click();
  await visible('金幣不足，還差 3 金。');
  assert.equal(await page.locator('#gold').innerText(),'1');
  await page.getByRole('button',{name:/^C2 我方 岩盾衛士/}).click();
  const c2=page.getByRole('button',{name:/^C2 我方 岩盾衛士/});
  const a2=page.getByRole('button',{name:/^A2 我方/});
  const summary=page.locator('#opening-summary');
  assert.match(await summary.innerText(),/C2 岩盾衛士.*◎ D1.*◇ D1、F2/);
  assert.equal(await page.getByRole('button',{name:/開場目標.*來襲來源/}).count(),1);
  await capture('prepare');
  await a2.click();
  assert.match(await summary.innerText(),/A2 岩盾衛士.*◎ D1.*◇ 無/);
  await a2.press('Enter');
  await page.getByRole('button',{name:/^C2 我方 風羽斥候/}).press('Enter');
  assert.match(await summary.innerText(),/◇ D1、F2/);
  await c2.click();
  await c2.click();
  assert.equal(await summary.isVisible(),false);
  await page.getByRole('button',{name:/^C2 我方 岩盾衛士/}).click();
  const sound=button('音效');
  assert.equal(await sound.getAttribute('aria-pressed'),'false');
  assert.equal(await page.evaluate(()=>audioProbe.contexts),0);
  await sound.press('Enter');
  await visible('音效：開');
  let mutedCount=0;
  for(let round=1;round<=5;round++) {
    await button('開始戰鬥').click();
    if(round===1) {
      await visible('交戰紀錄');
      assert.ok(await refresh.isDisabled());
      assert.equal(await summary.isVisible(),false);
      assert.equal(await page.locator('.intent-mark').count(),0);
      assert.equal(await page.locator('#shop button:enabled,#bench button:enabled').count(),0);
      await page.locator('.cell.hit').first().waitFor();await capture('battle');
    }
    await page.locator('#result').waitFor({timeout:70000});
    const result=await page.locator('#result').innerText();
    receipt.rounds.push({round,result,life:Number(await page.locator('#life').innerText()),gold:Number(await page.locator('#gold').innerText())});
    if(round===1) {
      assert.match(result,/回合勝利/);assert.equal(receipt.rounds[0].life,10);assert.equal(receipt.rounds[0].gold,6);
      await page.waitForFunction(()=>audioProbe.peak>.005 && audioProbe.recording.length>=audioProbe.rate*2);
      const audio=await page.evaluate(()=>({rate:audioProbe.rate,peak:audioProbe.peak,lengths:[...new Set(audioProbe.lengths)]}));
      for (const ms of [120,180,200,400]) assert.ok(audio.lengths.includes(ms),'Expected cue duration '+ms);
      await saveCombatAudio(page);
      receipt.audio={...audio};
      await capture('result');
      receipt.recap={classic:await inspectRecap(1,['16','25','5/30'],true)};
      automaticReports.classic=await page.locator('#recap-summary').innerText();
    }
    assert.ok(await route.isDisabled());
    if(round===5) await inspectRecap(5);
    if(round===2) {
      assert.equal(await page.evaluate(()=>audioProbe.lengths.length),mutedCount);
      await sound.click();
      await visible('音效：開');
    }
    if(round===1) {
      await sound.click();
      await visible('音效：關');
      mutedCount=await page.evaluate(()=>audioProbe.lengths.length);
    }
    if(round<5) {
      await button('下一回合').click();
      assert.ok(await recapOpen.isHidden());
      assert.equal(await page.locator('#recap-sides tr').count(),0);
    }
  }
  assert.match(receipt.rounds[4].result,/戰役勝利/);
  assert.equal(await page.evaluate(()=>audioProbe.lengths.at(-1)),400);
  const beforeRestart=await page.evaluate(()=>audioProbe.lengths.length);
  await history.locator('summary').press('Enter');
  const historyRows=await history.locator('tbody tr').allInnerTexts();
  assert.equal(historyRows.length,5);
  assert.match(historyRows[0],/1\s+回合勝利\s+2\s+5\s+6\s+10/);
  assert.match(historyRows[4],/5\s+回合敗北\s+2\s+0\s+26\s+2/);
  await capture('campaign-history');
  receipt.history=historyRows;
  const firstArchive=await archived(1,'苔岸前哨');
  assert.deepEqual(firstArchive,{summary:automaticReports.classic,tables:receipt.recap.classic});
  receipt.archived={first:firstArchive.summary,fromRound:5};
  await archived(5,'晨星堡壘');
  await history.locator('summary').click();
  await capture('ending');await button('再玩一局').click();
  assert.ok(await recapOpen.isHidden());
  assert.equal(await page.locator('#recap-sides tr').count(),0);
  assert.ok(await history.isHidden());
  assert.equal(await history.locator('tbody tr').count(),0);
  // Observe the fresh game across more than the longest opening cooldown.
  await page.waitForTimeout(1600);
  assert.equal(await page.evaluate(()=>audioProbe.lengths.length),beforeRestart);
  assert.equal(await sound.getAttribute('aria-pressed'),'true');
  receipt.audio.mutedRoundNewSources=0;
  receipt.audio.restartNewSources=0;
  receipt.audio.finalCueMs=400;
  receipt.restart={gold:await page.locator('#gold').innerText(),life:await page.locator('#life').innerText(),
    reserve:await page.locator('#bench-count').innerText(),shop:await page.locator('.card[data-kind]').count(),
    deployed:await page.getByRole('button',{name:/我方 .*生命/}).count(),round:await page.locator('#round-label').innerText(),
    phase:await page.locator('#phase').innerText(),combatLog:await page.getByText('交戰紀錄',{exact:true}).count()};
  assert.deepEqual(receipt.restart,{gold:'6',life:'10',reserve:'0 / 6 格',shop:3,deployed:0,round:'戰役　/　回合 01 — 05',phase:'準備部署',combatLog:0});
  await page.getByRole('button',{name:/招募岩盾衛士/}).click();
  await button('開始戰鬥').click();
  await button('空陣仍出戰').click();
  await page.locator('#result').waitFor();
  assert.equal(await page.locator('#life').innerText(),'8');
  const empty=await inspectRecap(1);
  assert.match(empty[0],/未部署單位/);
  assert.match(empty[1],/敵軍 · 有效輸出 0/);
  assert.equal(await page.evaluate(()=>audioProbe.lengths.at(-1)),420);
  await button('重新開局').click();
  receipt.roundRestart={
    gold:await page.locator('#gold').innerText(),life:await page.locator('#life').innerText(),
    reserve:await page.locator('#bench-count').innerText(),shop:await page.locator('.card[data-kind]').count(),
    phase:await page.locator('#phase').innerText(),summary:await page.locator('#result').isVisible()
  };
  assert.deepEqual(receipt.roundRestart,{gold:'6',life:'10',reserve:'0 / 6 格',shop:3,phase:'準備部署',summary:false});
  // Build a two-star guard from three normal shops, keeping the first two on the bench.
  const buyGuard=page.getByRole('button',{name:/^招募岩盾衛士/});
  for (let i=0;i<2;i++) {
    await buyGuard.click();
    await button('開始戰鬥').click();
    await button('空陣仍出戰').click();
    await button('下一回合').click();
  }
  await page.getByRole('button',{name:'備戰格 2 岩盾衛士',exact:true}).click();
  await page.getByRole('button',{name:/^C2 我方 空格/}).click();
  assert.match(await buyGuard.innerText(),/買入升二星.*90 生命.*8 傷害/);
  await buyGuard.click();
  await visible('三合一！C2 的岩盾衛士已升為二星。');
  const veteran=page.getByRole('button',{name:/^C2 我方 二星岩盾衛士 90 生命/});
  await veteran.waitFor();
  await veteran.click();
  assert.match(await page.locator('#info').innerText(),/90 生命，單次 8 傷害/);
  assert.equal(await page.locator('#bench-count').innerText(),'0 / 6 格');
  assert.equal(await page.locator('#gold').innerText(),'7');
  await capture('promotion');
  await button('開始戰鬥').click();
  await page.locator('#result').waitFor({timeout:70000});
  await button('下一回合').click();
  await veteran.waitFor();
  receipt.promotion={cell:'C2',rank:2,hp:90,damage:8,goldAfterPurchase:7,recoveredRound:4};
  await button('開始戰鬥').click();
  await page.locator('#result').waitFor({timeout:70000});
  await button('重新開局').click();
  assert.equal(await page.locator('.rank-mark').count(),0);
  assert.equal(await page.locator('#gold').innerText(),'6');
  // Two regular guards plus one from a paid refresh can merge in round two.
  await buyGuard.click();
  await button('開始戰鬥').click();
  await button('空陣仍出戰').click();
  assert.ok(await refresh.isDisabled());
  await button('下一回合').click();
  await buyGuard.click();
  const offers=()=>page.locator('#shop .card').evaluateAll(cards=>cards.map(card=>card.dataset.kind ?? null));
  const before=await offers();
  await refresh.press('Enter');
  await visible('已花 2 金刷新三張招募卡，剩餘 3 金。');
  const after=await offers();
  assert.deepEqual(before,['spark','scout',null]);
  assert.deepEqual(after,['spark','guard','spark']);
  assert.match(await buyGuard.innerText(),/買入升二星/);
  await capture('reroll');
  await buyGuard.click();
  await button('備戰格 1 二星岩盾衛士').waitFor();
  const sold=await offers();
  await visible('刷新尚差 2 金');
  await refresh.click();
  await visible('無法刷新，還差 2 金。');
  assert.deepEqual(await offers(),sold);
  assert.equal(await page.locator('#gold').innerText(),'0');
  receipt.refresh={round:2,before,after,goldAfterMerge:0,bench:await page.locator('#bench-count').innerText()};
  await button('開始戰鬥').click();
  await button('空陣仍出戰').click();
  await button('重新開局').click();
  assert.equal(await page.locator('#gold').innerText(),'6');
  assert.equal(await page.locator('#bench-count').innerText(),'0 / 6 格');
  await refresh.dblclick();
  assert.equal(await page.locator('#gold').innerText(),'4');
  assert.deepEqual(await offers(),['spark','scout','scout']);
  // Start a fresh campaign from the settlement screen and select maneuver rules.
  await button('開始戰鬥').click();
  await button('空陣仍出戰').click();
  await button('重新開局').click();
  const mode=page.getByRole('combobox',{name:'戰鬥規則'});
  await mode.selectOption({label:'機動戰'});
  assert.match(await page.locator('.card').first().innerText(),/射程 1/);
  await deploy('岩盾衛士','C2');await deploy('風羽斥候','A2');
  await c2.click();
  assert.match(await summary.innerText(),/距離 2 格，將移動接敵/);
  await page.getByRole('button',{name:/^F2 敵軍 岩盾衛士/}).click();
  assert.match(await summary.innerText(),/距離 3 格，開場擬移至 E2/);
  receipt.enemyPreview.approach=await summary.innerText();
  receipt.maneuver={rounds:[]};
  let mutedInBattle=0;
  for(let round=1;round<=5;round++) {
    await button('開始戰鬥').click();
    assert.ok(await mode.isDisabled());
    if (round===1) {
      const moved=page.getByRole('button',{name:/^C1 我方 岩盾衛士 .*生命/});
      await moved.waitFor();
      assert.equal(await moved.locator('.side-mark').innerText(),'我');
      await capture('maneuver');
      await sound.click();
      await visible('音效：關');
      await page.waitForFunction(()=>audioProbe.lastContext.state==='closed');
      mutedInBattle=await page.evaluate(()=>audioProbe.lengths.length);
      receipt.maneuver.firstMove={unit:'岩盾衛士',from:'C2',to:'C1'};
    }
    await page.locator('#result').waitFor({timeout:70000});
    receipt.maneuver.rounds.push(await page.locator('#result').innerText());
    if (round===1) {
      assert.equal(await page.evaluate(()=>audioProbe.lengths.length),mutedInBattle);
      receipt.recap.maneuver=await inspectRecap(1,['16','30','陣亡 0/30']);
      automaticReports.maneuver=await page.locator('#recap-summary').innerText();
      receipt.audio.mutedInBattle=true;
      await sound.click();
      await visible('音效：開');
    }
    if (round<5) {
      await button('下一回合').click();
      await page.getByRole('button',{name:/^C2 我方 岩盾衛士 30 生命/}).waitFor();
      await page.getByRole('button',{name:/^A2 我方 風羽斥候 13 生命/}).waitFor();
      assert.ok(await mode.isDisabled());
    }
  }
  assert.match(receipt.maneuver.rounds[4],/戰役勝利/);
  await button('再玩一局').click();
  assert.ok(await mode.isEnabled());
  assert.equal(await mode.inputValue(),'maneuver');
  assert.equal(await page.locator('#gold').innerText(),'6');
  assert.equal(await page.getByRole('button',{name:/我方 .*生命/}).count(),0);
  await mode.selectOption({label:'經典陣地戰'});
  const holder=page.getByRole('combobox',{name:'持有者'});
  assert.ok(await holder.isDisabled());
  await buyGuard.click();
  await holder.selectOption({label:'備戰格 1 · 岩盾衛士'});
  await page.getByRole('button',{name:'備戰格 1 岩盾衛士 苔晶護符'}).waitFor();
  await page.getByRole('button',{name:/^招募風羽斥候/}).click();
  await holder.selectOption({label:'備戰格 2 · 風羽斥候'});
  assert.match(await page.locator('#info').innerText(),/19 生命，單次 4 傷害/);
  await holder.selectOption('');
  assert.equal(await page.locator('.charm-mark').count(),0);
  await holder.selectOption({label:'備戰格 1 · 岩盾衛士'});
  await button('開始戰鬥').click();
  await button('空陣仍出戰').click();
  assert.ok(await holder.isDisabled());
  await button('下一回合').click();
  await buyGuard.click();
  await button('備戰格 3 岩盾衛士').click();
  await page.getByRole('button',{name:/^C2 我方 空格/}).click();
  await button('開始戰鬥').click();
  await page.locator('#result').waitFor({timeout:70000});
  await button('下一回合').click();
  assert.match(await buyGuard.innerText(),/96 生命.*9 傷害/);
  await buyGuard.click();
  const equipped=page.getByRole('button',{name:/^C2 我方 二星岩盾衛士 96 生命 苔晶護符/});
  await equipped.click();
  assert.match(await page.locator('#info').innerText(),/96 生命，單次 9 傷害/);
  assert.equal(await holder.locator('option:checked').innerText(),'C2 · 二星岩盾衛士');
  assert.equal(await page.locator('.charm-mark').count(),1);
  await capture('gear');
  await button('開始戰鬥').click();
  assert.ok(await holder.isDisabled());
  await page.locator('#result').waitFor({timeout:70000});
  await button('下一回合').click();
  await equipped.waitFor();
  await history.locator('summary').click();
  const old=await archived(1,'苔岸前哨');
  assert.doesNotMatch(old.tables[0],/二星/);
  const upgraded=await archived(3,'霧石渡口');
  assert.match(upgraded.tables[0],/C2 二星岩盾衛士 · 晶/);
  await button('查看第 3 回合戰報').press('Enter');
  await capture('archived-recap');
  await button('關閉戰報').press('Enter');
  receipt.archived.upgraded=upgraded.summary;
  await history.locator('summary').click();
  receipt.gear={wearer:await holder.locator('option:checked').innerText(),hp:96,damage:9,recoveredRound:4};
  await button('開始戰鬥').click();
  await page.locator('#result').waitFor({timeout:70000});
  await button('重新開局').click();
  assert.ok(await holder.isDisabled());
  assert.equal(await holder.inputValue(),'');
  assert.equal(await page.locator('.charm-mark').count(),0);
  await route.selectOption('ridge');
  await deploy('岩盾衛士','C3');
  await button('開始戰鬥').click();
  assert.ok(await route.isDisabled());
  await button('查看戰報').click();
  const ridgeEnemies=await recap.locator('table[data-side="enemy"] tbody th').allTextContents();
  assert.deepEqual(ridgeEnemies,['D3 岩盾衛士','E3 星火術士']);
  await button('關閉戰報').click();
  await button('下一回合').click();
  assert.ok(await route.isDisabled());
  await page.getByRole('heading',{name:'冰鏡臺地'}).waitFor();
  await history.locator('summary').click();
  const ridgeFirst=await archived(1,'雪松哨口');
  assert.match(ridgeFirst.tables[1],/E3 星火術士/);
  receipt.ridge={opening:ridgeEnemies,next:await page.locator('#stage').innerText()};
  assert.deepEqual(errors,[]);
  assert.ok([...requests.keys()].every(url=>url.startsWith(origin+'/')||url.startsWith('data:')||url.startsWith('blob:')));
  for(const file of ['character-male-a.glb','Textures/colormap.png']) {
    const fail=await browser.newPage();await fail.route('**/assets/'+file,route=>route.abort());
    await fail.goto(origin);
    await fail.locator('#asset-warning').getByText(/角色素材載入失敗/).waitFor();
    await fail.getByRole('button',{name:'新遊戲',exact:true}).click();
    await fail.getByRole('button',{name:/招募岩盾衛士/}).click();
    await fail.getByRole('button',{name:/備戰格 1 岩盾衛士/}).click();
    await fail.getByRole('button',{name:/^C2 我方 空格/}).click();
    await fail.getByRole('button',{name:/^C2 我方 岩盾衛士 30 生命/}).waitFor();
    await fail.getByRole('button',{name:'開始戰鬥',exact:true}).click();
    await fail.locator('#result').waitFor({timeout:70000});
    receipt.fallback.push({file,result:await fail.locator('#result').innerText()});await fail.close();
  }
  const flat=await browser.newPage();
  await flat.addInitScript(() => {
    window.AudioContext=class {constructor(){throw new Error('Audio output unavailable');}};
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args) {
      return type.startsWith('webgl') ? null : original.call(this,type,...args);
    };
  });
  await flat.goto(origin);
  await flat.locator('.flat').waitFor();
  await flat.locator('#battle-mode').selectOption('classic');
  await flat.getByRole('button',{name:'音效',exact:true}).click();
  assert.ok(await flat.getByRole('button',{name:'音效',exact:true}).isDisabled());
  await flat.getByRole('button',{name:'新遊戲',exact:true}).click();
  const flatScout=flat.getByRole('button',{name:/^D1 敵軍/});
  await flatScout.click();
  assert.match(await flat.locator('#opening-summary').innerText(),/目前無可接戰的我方目標/);
  await flat.getByRole('button',{name:/招募岩盾衛士/}).click();
  await flat.getByRole('button',{name:/備戰格 1 岩盾衛士/}).click();
  await flat.getByRole('button',{name:/^C2 我方 空格/}).click();
  assert.match(await flat.locator('#opening-summary').innerText(),/◇ D1、F2/);
  assert.equal(await flat.locator('.intent-mark').count(),2);
  await flatScout.press('Enter');
  await flat.getByRole('button',{name:/招募星火術士/}).click();
  assert.match(await flat.locator('#info-title').innerText(),/風羽斥候/);
  assert.match(await flat.locator('#opening-summary').innerText(),/敵軍 D1 .*◎ C2 岩盾衛士/);
  assert.equal(await flat.locator('.scout-mark').innerText(),'偵察');
  await flat.getByRole('button',{name:'開始戰鬥',exact:true}).click();
  await flatScout.click();
  assert.ok(await flat.locator('#opening-summary').isHidden());
  assert.equal(await flat.locator('.scout-mark,.enemy-target,.intent-mark').count(),0);
  await flat.locator('#result').waitFor({timeout:70000});
  receipt.audio.unavailableResult=await flat.locator('#result').innerText();
  await flat.close();
  receipt.pause={};
  for(const mode of ['classic','maneuver']) {
    receipt.pause[mode]=await inspectPausedBattle(browser,origin,mode,receipt.recap[mode]);
    assert.equal(receipt.pause[mode].result,automaticReports[mode]);
  }
  receipt.melee=[await inspectMelee(browser,origin),await inspectMelee(browser,origin,true)];
  receipt.firstPlay=await inspectFirstPlay(browser,origin);
  receipt.contextLoss=await inspectContextLoss(browser,origin,receipt.recap.maneuver);
  await writeFile('evidence/playthrough.json',JSON.stringify(receipt,null,2)+'\n');
  console.log(JSON.stringify(receipt));
  const campaigns = await replayCampaignPairs(browser,origin);
  await writeFile('evidence/campaign-pairs.tsv',campaigns);
  assert.equal(campaigns,await readFile('docs/playtest/campaign-pairs.tsv','utf8'));
} finally {await browser?.close();server.kill();}
