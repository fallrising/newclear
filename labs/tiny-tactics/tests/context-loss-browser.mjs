import assert from 'node:assert/strict';

async function loseContext(page) {
  await page.locator('#terrain canvas').evaluate(canvas=>{
    const gl=canvas.getContext('webgl2');
    const extension=gl?.getExtension('WEBGL_lose_context');
    if (!extension || gl.isContextLost()) throw Error('Expected a live WebGL2 context');
    extension.loseContext();
  });
  await page.locator('#field.flat').waitFor({timeout:5000});
  assert.equal(await page.locator('#terrain canvas').count(),0);
  assert.match(await page.locator('#asset-warning').innerText(),/3D 顯示中斷/);
}

export async function inspectContextLoss(browser,origin,baseline) {
  const loading=await browser.newPage();
  let release;
  const gate=new Promise(resolve=>{release=resolve;});
  const errors=[];
  loading.on('pageerror',err=>errors.push(err.message));
  try {
    await loading.route('**/*.glb',async route=>{await gate;await route.continue();});
    const blocked=loading.waitForRequest('**/*.glb');
    await loading.goto(origin,{waitUntil:'domcontentloaded'});
    await blocked;
    await loseContext(loading);
    await loading.getByRole('button',{name:'新遊戲',exact:true}).click();
    await loading.getByRole('button',{name:/招募岩盾衛士/}).click();
    release();
    await loading.waitForLoadState('networkidle');
    assert.equal(await loading.locator('#terrain canvas,.card img').count(),0);
    assert.equal(await loading.locator('#gold').innerText(),'3');
    await loading.getByRole('button',{name:/備戰格 1 岩盾衛士/}).click();
    await loading.getByRole('button',{name:/^C2 我方 空格/}).click();
    assert.equal(await loading.locator('.cell .token').count(),3);
  } finally {release();await loading.close();}

  // Lose the real context between portrait readbacks, before the loss event is delivered.
  const portraits=await browser.newPage();
  portraits.on('pageerror',err=>errors.push(err.message));
  try {
    await portraits.addInitScript(()=>{
      const read=HTMLCanvasElement.prototype.toDataURL;
      HTMLCanvasElement.prototype.toDataURL=function(...args) {
        const image=read.apply(this,args);
        if (this.parentElement?.id==='terrain') {
          HTMLCanvasElement.prototype.toDataURL=read;
          this.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
        }
        return image;
      };
    });
    await portraits.goto(origin);
    await portraits.locator('#field.flat').waitFor();
    assert.equal(await portraits.locator('.card img').count(),0);
    assert.deepEqual(await portraits.locator('.card .pic').allTextContents(),['盾','羽','星']);
    assert.match(await portraits.locator('#asset-warning').innerText(),/3D 顯示中斷/);
  } finally {await portraits.close();}

  const page=await browser.newPage({viewport:{width:1366,height:900},locale:'zh-TW'});
  page.on('pageerror',err=>errors.push(err.message));
  const button=name=>page.getByRole('button',{name,exact:true});
  try {
    const start=new Date('2026-01-01T00:00:00Z');
    await page.clock.install({time:start});
    await page.goto(origin);
    await page.locator('.card img').nth(2).waitFor();
    await page.locator('#battle-mode').selectOption('maneuver');
    await button('新遊戲').click();
    for(const [kind,cell] of [['岩盾衛士','C2'],['風羽斥候','A2']]) {
      await page.getByRole('button',{name:new RegExp('^招募'+kind)}).click();
      await page.getByRole('button',{name:new RegExp('^備戰格 [1-6] '+kind)}).click();
      await page.getByRole('button',{name:new RegExp('^'+cell+' 我方 空格')}).click();
    }
    await page.clock.pauseAt(new Date(start.getTime()+60000));
    await button('開始戰鬥').press('Enter');
    await page.clock.runFor(600);
    const board=()=>page.locator('#cells button').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label')));
    const before=await board();
    const at=await page.locator('#battle-time').innerText();
    assert.equal(at,'0.6 秒');
    await loseContext(page);
    assert.deepEqual(await board(),before);
    assert.equal(await page.locator('#battle-time').innerText(),at);
    assert.equal(await page.locator('#gold').innerText(),'1');
    assert.equal(await page.locator('.cell .token').count(),4);
    assert.ok(await button('暫停戰鬥').isVisible());
    await page.screenshot({path:'evidence/context-loss.png',fullPage:true});
    await page.clock.runFor(10000);
    await button('查看戰報').press('Enter');
    const tables=await page.locator('#recap table').allInnerTexts();
    assert.deepEqual(tables,baseline);
    const result=await page.locator('#recap-summary').innerText();
    await button('關閉戰報').press('Enter');
    await button('下一回合').press('Enter');
    await page.getByRole('button',{name:/^C2 我方 岩盾衛士 30 生命/}).waitFor();
    await button('開始戰鬥').press('Enter');
    await page.clock.runFor(60000);
    await button('重新開局').press('Enter');
    assert.equal(await page.locator('#gold').innerText(),'6');
    assert.equal(await page.locator('#history-rows tr').count(),0);
    assert.equal(await page.locator('#terrain canvas').count(),0);
    assert.deepEqual(errors,[]);
    return {lostAt:at,result,loadingBenchPurchase:true,partialPortraitsPublished:false,restartGold:6};
  } finally {await page.close();}
}
