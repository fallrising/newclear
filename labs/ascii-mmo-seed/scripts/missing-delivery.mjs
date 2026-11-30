import assert from 'node:assert/strict';

// Harness-only fault: drop the next outgoing giveHerb before the native WS sees it.
// Reload discards the shim. Capture only game commands (no join/resume secrets).
async function trace(page, drop) {
  await page.evaluate(drop => {
    const native = WebSocket.prototype.send;
    window.deliveryPackets = [];
    WebSocket.prototype.send = function(data) {
      const m = JSON.parse(data);
      if (m.type === 'cmd') {
        window.deliveryPackets.push(m);
        if (drop && m.kind === 'giveHerb') { this.close(1000,'test_unsent'); return; }
      }
      return native.call(this,data);
    };
  },drop);
}

export async function resolveMissing(a,b,snapshot) {
  const before = await snapshot(b);
  assert.deepEqual(before.players.map(p=>p.inventory.herb),[0,1]);
  const result = [];
  for (const retry of [false,true]) {
    await trace(b,true);
    await b.click('#giveHerb');
    await b.waitForFunction(()=>document.querySelector('#status').textContent.includes('ws=3'));
    const [original] = await b.evaluate(()=>window.deliveryPackets);
    assert.equal(original.kind,'giveHerb');
    await b.reload(); await b.click('#resume');
    await b.waitForSelector('#pouch',{visible:true});
    assert.ok((await b.$eval('#pouchLabel',el=>el.textContent)).includes(`#${original.id} →`));
    assert.deepEqual(await snapshot(a),before);
    assert.deepEqual(await snapshot(b),before);
    await trace(b,false);
    await b.click(retry?'#retryDelivery':'#discardDelivery');
    await b.waitForFunction(()=>document.querySelector('#status').textContent.includes('pending=0'));
    const packets=await b.evaluate(()=>window.deliveryPackets);
    assert.deepEqual(packets,retry?[original]:[]);
    if(retry) for(const page of [a,b]) await page.waitForFunction(rev=>JSON.parse(document.querySelector('#snapshot').textContent).rev===rev,{},before.rev+1);
    const after=await snapshot(b);
    assert.deepEqual(after,await snapshot(a));
    if(!retry) assert.deepEqual(after,before);
    assert.deepEqual(after.players.map(p=>p.inventory.herb),retry?[1,0]:[0,1]);
    result.push({choice:retry?'retry':'discard',originalId:original.id,commandsSent:packets.length,rev:after.rev,herbs:after.players.map(p=>p.inventory.herb)});
  }
  return result;
}
