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
    assert.match(lines[0],/0.6 秒/);assert.ok(lines.some(line=>line.includes('陣亡')));
    await button(/^關閉戰報$/).click();await button(/^下一回合$/).click();
    await page.locator('#campaign-history summary').click();
    await button('查看第 1 回合戰報').click();
    assert.deepEqual(await page.locator('#recap-lines li').allTextContents(),lines);
    return {story,events:lines.length,first:lines[0],last:lines.at(-1)};
  } finally {await page.close();}
}
