import test from 'node:test';
import assert from 'node:assert/strict';
import { mysql } from '../src/adapters/mysql.js';

function run(actions, start = mysql.initialState()) {
  return actions.reduce((state, action) => mysql.transition(state, action).state, start);
}

function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

const waitingActions = ['begin-t1', 'update-t1', 'begin-t2', 'update-t2'];

test('MySQL scenarios finish at 70 for commit and 80 for rollback with no lock', () => {
  const expected = { 'commit-handoff': 70, 'rollback-handoff': 80 };
  for (const scenario of mysql.scenarios) {
    const end = run(scenario.steps.map(({ action }) => action));
    assert.equal(end.committedValue, expected[scenario.id]);
    assert.equal(end.lockOwner, null);
    assert.equal(end.waitingUpdate, null);
    assert.equal(end.transactions.T2.status, 'committed');
  }
});

test('waiting UPDATE retains its delta and does not mutate committed or private values', () => {
  const state = run(waitingActions);
  assert.equal(state.committedValue, 100);
  assert.equal(state.lockOwner, 'T1');
  assert.equal(state.transactions.T1.localValue, 90);
  assert.equal(state.transactions.T2.status, 'waiting');
  assert.equal(state.transactions.T2.localValue, null);
  assert.deepEqual(state.waitingUpdate, { tx: 'T2', delta: -20 });
});

test('commit resumes waiter from the latest committed value without auto-committing it', () => {
  const state = run([...waitingActions, 'update-t1', 'commit-t1']);
  assert.equal(state.committedValue, 80);
  assert.equal(state.transactions.T2.localValue, 60);
  assert.equal(state.transactions.T2.status, 'active');
  assert.equal(state.lockOwner, 'T2');
  assert.equal(state.waitingUpdate, null);
  assert.equal(run(['commit-t2'], state).committedValue, 60);
});

test('rollback discards only the owner changes and transfers the lock to waiter', () => {
  const state = run([...waitingActions, 'rollback-t1']);
  assert.equal(state.committedValue, 100);
  assert.equal(state.transactions.T1.status, 'rolledback');
  assert.equal(state.transactions.T1.localValue, null);
  assert.equal(state.transactions.T2.localValue, 80);
  assert.equal(state.lockOwner, 'T2');
  assert.equal(run(['rollback-t2'], state).committedValue, 100);
});

test('lock behavior works with T2 owning and T1 waiting too', () => {
  const state = run(['begin-t2', 'update-t2', 'begin-t1', 'update-t1', 'commit-t2']);
  assert.equal(state.committedValue, 80);
  assert.equal(state.lockOwner, 'T1');
  assert.equal(state.transactions.T1.localValue, 70);
  assert.equal(run(['commit-t1'], state).committedValue, 70);
});

test('ordinary reads see own writes or current committed data without taking a lock', () => {
  const state = run(['begin-t1', 'update-t1', 'read-t1', 'begin-t2', 'read-t2']);
  assert.equal(state.transactions.T1.lastRead, 90);
  assert.equal(state.transactions.T2.lastRead, 100);
  assert.equal(state.lockOwner, 'T1');
  const later = run(['commit-t1', 'read-t2'], state);
  assert.equal(later.transactions.T2.lastRead, 90);
  assert.equal(later.lockOwner, null);
});

test('a waiting connection cannot execute another command and refusal leaves state unchanged', () => {
  const state = freeze(run(waitingActions));
  for (const action of mysql.actions.filter(({ id }) => id.endsWith('-t2'))) {
    const result = mysql.transition(state, action.id);
    assert.deepEqual(result.state, state);
    assert.equal(result.event.level, 'warning');
    assert.deepEqual(result.event.changes, []);
  }
});

test('an unstarted transaction cannot update/read/commit/rollback; unknown action throws', () => {
  const state = freeze(mysql.initialState());
  for (const action of mysql.actions.filter(({ id }) => !id.startsWith('begin-'))) {
    const result = mysql.transition(state, action.id);
    assert.deepEqual(result.state, state);
    assert.equal(result.event.level, 'warning');
  }
  assert.throws(() => mysql.transition(state, 'drop-table'), /未知的 MySQL 操作/);
});

test('transactions can restart, but repeated BEGIN and repeated COMMIT cannot silently alter data', () => {
  let state = run(['begin-t1', 'update-t1']);
  assert.deepEqual(mysql.transition(state, 'begin-t1').state, state);
  state = run(['commit-t1'], state);
  assert.equal(state.committedValue, 90);
  assert.deepEqual(mysql.transition(state, 'commit-t1').state, state);
  state = run(['begin-t1', 'update-t1', 'rollback-t1'], state);
  assert.equal(state.committedValue, 90);
  assert.equal(state.lockOwner, null);
});

test('ending a read-only transaction cannot release another transaction lock', () => {
  const state = run(['begin-t1', 'update-t1', 'begin-t2', 'read-t2', 'rollback-t2']);
  assert.equal(state.lockOwner, 'T1');
  assert.equal(state.transactions.T1.localValue, 90);
  assert.equal(state.committedValue, 100);
});

test('all scenario transitions are pure, deterministic, JSON-safe and point to real view elements', () => {
  assert.notEqual(mysql.initialState().transactions, mysql.initialState().transactions);
  for (const scenario of mysql.scenarios) {
    let state = mysql.initialState();
    for (const step of scenario.steps) {
      const original = structuredClone(state);
      freeze(state);
      const result = mysql.transition(state, step.action);
      assert.deepEqual(state, original);
      assert.deepEqual(mysql.transition(state, step.action), result);
      assert.deepEqual(JSON.parse(JSON.stringify(result)), result);
      const view = mysql.view(result.state);
      const nodes = new Set(view.nodes.map(({ id }) => id));
      const edges = new Set(view.edges.map(({ id }) => id));
      assert.ok(result.event.focus.every((id) => nodes.has(id)));
      assert.ok(result.event.links.every((id) => edges.has(id)));
      assert.ok(result.event.changes.length > 0);
      for (const change of result.event.changes) assert.notDeepEqual(change.before, change.after);
      state = result.state;
    }
  }
});
