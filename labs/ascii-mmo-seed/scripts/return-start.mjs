import assert from 'node:assert/strict';

// Named fixture: only travel OUT to the stone and gather. Never takes a return step.
export async function prepareReturn(page) {
  const route=[...Array(7).fill('south'),...Array(14).fill('east'),...Array(5).fill('north'),'gather'];
  for(const button of route){
    const rev=await page.$eval('#snapshot',el=>JSON.parse(el.textContent).rev);
    await page.click('#'+button);
    await page.waitForFunction(r=>JSON.parse(document.querySelector('#snapshot').textContent).rev===r+1,{timeout:4000},rev);
  }
  const snapshot=await page.$eval('#snapshot',el=>JSON.parse(el.textContent));
  const p=snapshot.players.find(p=>p.id==='p1'); assert.ok(p?.hp>0);
  assert.deepEqual([p.x,p.y,p.inventory.stone,p.inventory.potion],[18,11,1,0]);
  assert.equal(snapshot.resources.find(n=>n.id==='stone-1')?.state,'depleted');
  await page.click('#homeBearing');
  assert.equal(await page.$eval('#homeBearing',el=>el.getAttribute('aria-pressed')),'true');
  return {source:'scripted outbound movement, gather and pin only',rev:snapshot.rev,actor:p.id,hp:p.hp,x:p.x,y:p.y,stone:p.inventory.stone,potion:p.inventory.potion};
}
