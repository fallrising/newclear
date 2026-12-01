const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const game = process.env.PASSAGE_GAME_DIR || path.resolve(__dirname,'..');
const source = fs.readFileSync(path.join(game,'reef-rescue.js'),'utf8');
const ReefRun = vm.runInNewContext(source + '\nReefRun');
for (const fps of [30,60,120]) {
  const run = new ReefRun();
  const events = new Set();
  let caught = false;
  for (let frame=0; frame<fps*40 && !run.finished; frame++) {
    // Pick up the tender and try to hold the dock lane for the entire voyage.
    const delta = (caught ? ReefRun.PIER_X : 300) - run.x;
    const event = run.step(1/fps,Math.abs(delta)<6 ? 0 : Math.sign(delta),false);
    if (event) events.add(event);
    if (!caught) caught = run.cast()==='caught';
    if (event==='lost') {
      assert(!run.towing);
      assert.equal(run.cast(),'coiling');
    }
  }
  assert(caught && run.finished);
  assert(events.has('rock') && events.has('lost') && events.has('finish'));
  assert.equal(run.status,'lost');
  run.reset();
  assert.equal(run.status,'drifting');
  assert.equal(run.distance,0);
  assert.equal(run.recoiling,0);
  console.log('PASS',fps,'fps: holding the dock lane scrapes the bank and loses the tow');
}
