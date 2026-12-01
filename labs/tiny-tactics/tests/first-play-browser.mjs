import assert from 'node:assert/strict';

export async function inspectFirstPlay(browser, origin) {
  const page=await browser.newPage({viewport:{width:1366,height:960}});
  const button=name=>page.getByRole('button',{name});
  async function drag(source,destination) {
    await source.scrollIntoViewIfNeeded();
    const a=await source.boundingBox(), b=await destination.boundingBox();
    await page.mouse.move(a.x+a.width/2,a.y+a.height/2);
    await page.mouse.down();
    await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:8});
    await page.mouse.up();
  }
  try {
    await page.goto(origin);await page.locator('.card img').nth(2).waitFor();
    assert.match(await page.locator('#guide-copy').innerText(),/單人自走棋/);
    await button(/^招募岩盾衛士/).click();
    assert.match(await page.locator('#guide-title').innerText(),/衛士.*上場/);
    await button(/^開始戰鬥$/).click();
    assert.ok(await page.getByRole('dialog',{name:'我方還沒有棋子上場'}).isVisible());
    await button(/^回去部署$/).click();
    assert.equal(await page.locator('#life').innerText(),'10');
    await drag(button(/^備戰格 1 岩盾衛士/),button(/^C2 我方 空格/));
    await button(/^C2 我方 岩盾衛士/).waitFor();
    const scout=button(/^招募風羽斥候/);
    await drag(scout,button(/^D2 敵軍/));
    assert.equal(await page.locator('#gold').innerText(),'3');
    await drag(scout,button(/^A2 我方 空格/));
    assert.equal(await page.locator('#gold').innerText(),'1');
    await drag(button(/^C2 我方 岩盾衛士/),button(/^A2 我方 風羽斥候/));
    await button(/^C2 我方 風羽斥候/).waitFor();
    await drag(button(/^A2 我方 岩盾衛士/),button(/^C2 我方 風羽斥候/));
    await button(/^開始戰鬥$/).click();
    await page.locator('.cell.hit').first().waitFor();
    assert.match(await page.locator('#story-copy').innerText(),/秒/);
    await page.locator('#result').waitFor({timeout:70000});
    const story=await page.locator('#story-copy').innerText();
    assert.match(story,/名存活.*有效傷害/);
    await button(/^查看戰報$/).click();
    await page.locator('#recap-events summary').click();
    const lines=await page.locator('#recap-lines li').allInnerTexts();
    assert.match(lines[0],/0.5 秒.*移動/);assert.ok(lines.some(line=>line.includes('陣亡')));
    await button(/^關閉戰報$/).click();await button(/^下一回合$/).click();
    await page.locator('#campaign-history summary').click();
    await button('查看第 1 回合戰報').click();
    assert.deepEqual(await page.locator('#recap-lines li').allTextContents(),lines);
    // A drag from the lobby can start a campaign directly after a completed drill.
    await page.clock.install();
    await page.goto(origin);await page.locator('.card img').nth(2).waitFor();
    await button('首戰排陣練習').click();await button('誰來守前排？').click();
    await button('開始演練').click();await page.clock.fastForward(61000);
    await button('回主畫面').click();
    await drag(button(/^招募岩盾衛士/),button(/^C2 我方 空格/));
    await drag(button(/^招募風羽斥候/),button(/^A2 我方 空格/));
    await button(/^開始戰鬥$/).click();await page.clock.fastForward(61000);
    await button(/^查看戰報$/).click();
    assert.deepEqual(await page.locator('#recap-lines li').allTextContents(),lines);
    await inspectTouch(browser,origin);
    return {story,drillExitReplay:true,touchDeployed:'C2',events:lines.length,first:lines[0],last:lines.at(-1)};
  } finally {await page.close();}
}


async function inspectTouch(browser,origin) {
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try {
    const button=name=>page.getByRole('button',{name});
    await page.goto(origin);await page.locator('.card img').nth(2).waitFor();
    await button('新遊戲').tap();await button('前往招募商店').tap();await button(/^招募岩盾衛士/).tap();
    const source=button(/^備戰格 1 岩盾衛士/);
    await source.evaluate(node=>node.scrollIntoView({block:'end'}));
    const a=await source.boundingBox(),b=await button(/^C2 我方 空格/).boundingBox();
    const from={x:a.x+a.width/2,y:a.y+a.height/2};
    const to={x:b.x+b.width/2,y:b.y+b.height/2};
    assert.ok([from.y,to.y].every(y=>y>0 && y<844));
    const client=await page.context().newCDPSession(page);
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[from]});
    for (let step=1;step<=8;step++) {
      const fraction=step/8;
      const point={x:from.x+(to.x-from.x)*fraction,y:from.y+(to.y-from.y)*fraction};
      await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point]});
    }
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await button(/^C2 我方 岩盾衛士/).waitFor();
    assert.equal(await page.locator('#gold').innerText(),'3');
  } finally { await page.close(); }
}
