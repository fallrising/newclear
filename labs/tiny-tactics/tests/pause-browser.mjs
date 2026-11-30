import assert from 'node:assert/strict';

export async function inspectPausedBattle(browser,origin,mode,baseline) {
  const page=await browser.newPage({viewport:{width:1366,height:900},locale:'zh-TW'});
  try {
    const start=new Date('2026-01-01T00:00:00Z');
    await page.clock.install({time:start});
    await page.goto(origin);
    const button=name=>page.getByRole('button',{name,exact:true});
    await page.locator('#battle-mode').selectOption(mode);
    await button('新遊戲').click();
    for (const [kind,cell] of [['岩盾衛士','C2'],['風羽斥候','A2']]) {
      await page.getByRole('button',{name:new RegExp('^招募'+kind)}).click();
      await page.getByRole('button',{name:new RegExp('^備戰格 [1-6] '+kind)}).click();
      await page.getByRole('button',{name:new RegExp('^'+cell+' 我方 空格')}).click();
    }
    await page.clock.pauseAt(new Date(start.getTime()+60000));
    await button('開始戰鬥').press('Enter');
    const time=page.locator('#battle-time'),step=button('下一個行動');
    await button('暫停戰鬥').press('Enter');
    assert.equal(await time.innerText(),'0.0 秒');
    assert.equal(await page.locator('#shop button:enabled,#bench button:enabled').count(),0);
    assert.ok(await page.locator('#refresh').isDisabled());
    const formation=()=>page.locator('#cells button').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label')));
    const before=await formation();
    await page.clock.fastForward(10000);
    assert.deepEqual(await formation(),before);
    assert.equal(await time.innerText(),'0.0 秒');
    await step.press('Enter');
    const first={time:await time.innerText(),lines:await page.locator('#info p').allInnerTexts()};
    assert.equal(first.time,mode==='classic'?'0.6 秒':'0.5 秒');
    assert.equal(first.lines.length,mode==='classic'?2:3);
    if (mode==='maneuver') assert.ok(first.lines.every(line=>line.includes('移動')));
    await page.clock.fastForward(3000);
    assert.deepEqual(await page.locator('#info p').allInnerTexts(),first.lines);
    assert.equal(await time.innerText(),first.time);
    let simultaneous;
    if (mode==='classic') {
      await step.press('Enter');
      simultaneous=await page.locator('#info p').allInnerTexts();
      assert.equal(await time.innerText(),'1.2 秒');
      assert.equal(simultaneous.length,4);
      await page.screenshot({path:'evidence/paused.png',fullPage:true});
      for(let i=0;i<100 && await step.isVisible();i++) await step.press('Enter');
    } else {
      await button('繼續戰鬥').press('Enter');
      await page.clock.runFor(60);
      await button('暫停戰鬥').press('Enter');
      assert.equal(await time.innerText(),'0.5 秒');
      await page.clock.fastForward(4000);
      await button('繼續戰鬥').press('Enter');
      await page.clock.runFor(40);
      assert.equal(await time.innerText(),'0.6 秒');
      await button('暫停戰鬥').press('Enter');
      await page.clock.fastForward(5000);
      assert.equal(await time.innerText(),'0.6 秒');
      await button('繼續戰鬥').press('Enter');
      await page.clock.runFor(10000);
    }
    assert.ok(await page.locator('#result').isVisible());
    assert.ok(await step.isHidden());
    await button('查看戰報').press('Enter');
    assert.deepEqual(await page.locator('#recap table').allInnerTexts(),baseline);
    const result=await page.locator('#recap-summary').innerText();
    await button('關閉戰報').press('Enter');
    await button('下一回合').press('Enter');
    assert.ok(await time.isHidden());
    assert.equal(await page.locator('#info p').count(),0);
    await button('開始戰鬥').press('Enter');
    assert.ok(await button('暫停戰鬥').isVisible());
    assert.equal(await time.innerText(),'0.0 秒');
    return {first,simultaneous,result};
  } finally {await page.close();}
}
