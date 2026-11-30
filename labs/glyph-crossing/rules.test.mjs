import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const source = await readFile(new URL('rules.js', import.meta.url), 'utf8');
const { start, step, ready } = vm.runInNewContext(
  source + '\n({start:newCrossing, step:reduceCrossing, ready:canRepairBridge})'
);
const walk = (state, ...keys) => keys.reduce(step, state);
const wood = walk(start(), 'ArrowRight', 'ArrowUp', 'e');

test('the hammer and repair share one actionable cell', () => {
  for (let x=0; x<4; x++) for (let y=0; y<7; y++) {
    const carrying = {...wood, x, y};
    const expected = x===3 && y===3;
    assert.equal(ready(carrying), expected);
    const result = step(carrying, 'e');
    assert.equal(result.bridge, expected);
    assert.equal(result.wood, expected ? 0 : 1);
    assert.equal(ready({...carrying,wood:0}), false);
  }
});

test('even a repaired bridge can only be crossed along its deck', () => {
  for (let y=0; y<7; y++) {
    for (const [x,key] of [[3,'ArrowRight'],[5,'ArrowLeft']]) {
      assert.equal(step({...wood,x,y,bridge:true,wood:0},key).x,y===3 ? 4 : x);
    }
  }
});

test('board edges block movement and only reset reopens a completed game', () => {
  for (const [x,y,key] of [[0,3,'ArrowLeft'],[8,3,'ArrowRight'],[1,0,'ArrowUp'],[1,6,'ArrowDown']]) {
    const moved=step({...start(),x,y},key);
    assert.deepEqual([moved.x,moved.y],[x,y]);
  }
  const won=walk(wood,'ArrowRight','ArrowDown','e',...Array(4).fill('ArrowRight'));
  assert.equal(won.won,true);
  for (const key of ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','e']) assert.equal(step(won,key),won);
  assert.deepEqual(step(won,'r'),start());
});
