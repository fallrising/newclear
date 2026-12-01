import assert from 'node:assert/strict';

export async function inspectMelee(browser,origin,flat=false) {
  const page=await browser.newPage({viewport:{width:1366,height:920},reducedMotion:flat?'reduce':'no-preference'});
  try {
    if (flat) await page.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args) {
        return type.startsWith('webgl')?null:get.call(this,type,...args);
      };
    });
    const start=new Date('2026-01-01T00:00:00Z');
    await page.clock.install({time:start});
    await page.goto(origin);
    await page.locator(flat?'.flat':'.card img').first().waitFor();
    assert.equal(await page.locator('#battle-mode').inputValue(),'maneuver');
    const button=name=>page.getByRole('button',{name});
    await button(/^新遊戲$/).click();
    for (const [kind,cell] of [['岩盾衛士','C2'],['風羽斥候','A2']]) {
      await button(new RegExp('^招募'+kind)).click();
      await button(new RegExp('^備戰格 [1-6] '+kind)).click();
      await button(new RegExp('^'+cell+' 我方 空格')).click();
    }
    await page.clock.pauseAt(new Date(+start+60000));
    await button(/^開始戰鬥$/).press('Enter');
    await page.clock.runFor(500);
    const moves=await page.locator('#info p').allTextContents();
    assert.ok(moves.some(line=>line.includes('岩盾衛士 移動 C2 → C1')));
    // Capture at insertion. CSS animation time runs independently of the simulation clock.
    const seen=page.evaluate(()=>new Promise(resolve=>{
      const observer=new MutationObserver(records=>{
        for (const record of records) for (const node of record.addedNodes) {
          if (!(node instanceof HTMLElement) || !node.matches('.shield-impact[data-side="ally"]')) continue;
          observer.disconnect();
          const animation=node.getAnimations()[0];
          resolve({frames:animation.effect.getKeyframes(),pointer:getComputedStyle(node).pointerEvents});
        }
      });
      observer.observe(document.getElementById('field'),{childList:true});
    }));
    await page.clock.runFor(700);
    const strikes=await page.locator('#info p').allTextContents();
    assert.ok(strikes.some(line=>line.includes('我 C1 岩盾衛士 → D1')));
    const {frames,pointer}=await seen;
    assert.ok(flat?frames.every(f=>f.opacity==='1'):frames.some(f=>f.scale==='1.06'));
    assert.equal(pointer,'none');
    await page.locator('.shield-impact').first().waitFor({state:'detached',timeout:5000});
    await page.clock.fastForward(61000);
    await button(/^下一回合$/).press('Enter');
    assert.equal(await page.locator('.shield-impact').count(),0);
    assert.equal(await button(/^C2 我方 岩盾衛士 30 生命/).count(),1);
    return {moves,strikes,render:flat?'平面、減少動態':'WebGL'};
  } finally {await page.close();}
}
