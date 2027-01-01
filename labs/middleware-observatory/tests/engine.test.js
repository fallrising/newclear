import test from 'node:test';
import assert from 'node:assert/strict';
import { Experiment, MAX_ACTIONS } from '../src/engine.js';

// Only the engine boundary is faked; middleware semantics have their own tests.
const counter = {
  id: 'counter', initialState: () => ({ value: 0 }),
  actions: [{ id: 'increment', description: '加一' }, { id: 'fail', description: '失敗' }],
  transition(state, action) {
    if (action === 'fail') throw new Error('fixture failure');
    return { state: { value: state.value + 1 }, event: { title: '加一', changes: [{ field: 'value', before: state.value, after: state.value + 1 }] } };
  },
  scenarios: [{ id: 'three', steps: Array.from({ length: 3 }, () => ({ action: 'increment', caption: '再加一' })) }],
};

test('guide actions, rewind and replay preserve actual state and events', () => {
  const experiment = new Experiment(counter, 'three');
  while (experiment.canStep) experiment.step();
  const end = experiment.current;
  assert.equal(end.state.value, 3);
  assert.equal(experiment.history.length, 4);
  experiment.seek(0);
  assert.equal(experiment.current.state.value, 0);
  while (experiment.canStep) experiment.step();
  assert.deepEqual(experiment.current, end);
  assert.equal(experiment.history.length, 4);
  assert.throws(() => experiment.step(), /沒有下一步/);
});

test('manual intervention from the past truncates future and exits guide', () => {
  const experiment = new Experiment(counter, 'three');
  experiment.step(); experiment.step(); experiment.step();
  experiment.seek(1);
  experiment.act('increment');
  assert.equal(experiment.history.length, 3);
  assert.equal(experiment.current.state.value, 2);
  assert.equal(experiment.current.mode, 'sandbox');
  assert.equal(experiment.canStep, false);
  assert.deepEqual(experiment.exportRecord().actions, ['increment', 'increment']);
  experiment.reset();
  assert.equal(experiment.current.mode, 'guided');
  assert.equal(experiment.history.length, 1);
});

test('errors preserve current state, future history and cursor', () => {
  const experiment = new Experiment(counter, 'three');
  experiment.step(); experiment.step(); experiment.back();
  const before = experiment.history;
  assert.throws(() => experiment.act('fail'), /fixture failure/);
  assert.throws(() => experiment.act('unknown'), /未知操作/);
  assert.throws(() => experiment.seek(-1), /範圍/);
  assert.throws(() => experiment.seek(100), /範圍/);
  assert.throws(() => experiment.seek(0.5), /範圍/);
  assert.deepEqual(experiment.history, before);
  assert.equal(experiment.cursor, 1);
  assert.throws(() => new Experiment(counter, 'missing'), /未知情境/);
});

test('snapshots and exports are detached, with a bounded history', () => {
  const experiment = new Experiment(counter, 'three');
  const publicState = experiment.current;
  publicState.state.value = -100;
  assert.equal(experiment.current.state.value, 0);
  for (let i = 0; i < MAX_ACTIONS; i++) experiment.act('increment');
  assert.throws(() => experiment.act('increment'), /上限/);
  assert.equal(experiment.history.length, MAX_ACTIONS + 1);
  const record = experiment.exportRecord();
  record.state.value = -1;
  assert.equal(experiment.current.state.value, MAX_ACTIONS);
  experiment.seek(10); experiment.act('increment');
  assert.equal(experiment.history.length, 12);
  assert.equal(experiment.current.state.value, 11);
});
