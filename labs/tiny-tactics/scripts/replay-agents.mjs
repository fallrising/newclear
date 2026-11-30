// Reapply recorded player inputs to a running local game, without calling a model.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';

const route=process.argv[2] ?? 'shore';
assert.ok(['shore','ridge'].includes(route),'Choose shore or ridge');
const file=route==='ridge'?'ridge-campaigns.json':'agent-campaigns.json';
const sessions=JSON.parse(await readFile(new URL('../docs/playtest/'+file,import.meta.url),'utf8'));
const browser=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  for (const session of sessions) {
    const page=await browser.newPage({viewport:{width:1366,height:900},locale:'zh-TW'});
    const button=name=>page.getByRole('button',{name,exact:true});
    await page.goto('http://127.0.0.1:4173/');
    await page.locator('.card img').nth(2).waitFor();
    const routeSelect=page.getByRole('combobox',{name:'戰役路線'});
    assert.equal(session.route ?? 'shore',route);
    await routeSelect.selectOption(route);
    await page.locator('#battle-mode').selectOption(session.mode);
    await button('新遊戲').click();
    for (const round of session.rounds) {
      if (route==='ridge') {
        assert.equal(await page.locator('#stage').innerText(),round.stage);
        const enemies=await page.getByRole('button',{name:/^[D-F][1-3] 敵軍 .*生命/})
          .evaluateAll(buttons=>buttons.map(button=>button.getAttribute('aria-label')));
        assert.deepEqual(enemies,round.enemies);
      }
      for (const [control,value] of round.clicks) {
        switch (control) {
          case 'shop': await page.locator('#shop button').nth(value-1).click(); break;
          case 'bench': await page.locator('#bench button').nth(value-1).click(); break;
          case 'cell':
            assert.match(value,/^[A-C][1-3]$/);
            await page.getByRole('button',{name:new RegExp('^'+value+' 我方')}).click();
            break;
          case 'holder': await page.locator('#gear-holder').selectOption({label:value}); break;
          case 'refresh': await page.locator('#refresh').click(); break;
          default: throw Error('Unknown player input: '+control);
        }
      }
      await button('開始戰鬥').click();
      await page.locator('#result').waitFor({timeout:70000});
      assert.equal(await page.locator('#result').innerText(),round.result);
      const panel=page.locator('#campaign-history');
      if (!await panel.evaluate(node=>node.open)) await panel.locator('summary').click();
      assert.equal(await panel.locator('tbody tr').count(),round.round);
      assert.equal(await panel.locator('tbody tr').last().innerText(),round.ledger);
      console.log(session.model,round.ledger);
      if (round.round<session.rounds.length) await button('下一回合').click();
    }
    await button('再玩一局').click();
    assert.equal(await routeSelect.inputValue(),route);
    assert.ok(await routeSelect.isEnabled());
    assert.equal(await page.locator('#life').innerText(),session.restart.life);
    assert.equal(await page.locator('#gold').innerText(),session.restart.gold);
    assert.equal(await page.locator('#history-rows tr').count(),session.restart.historyRows);
    await page.close();
  }
} finally { await browser.close(); }
