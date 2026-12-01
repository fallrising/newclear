import test from 'node:test';
import assert from 'node:assert/strict';
import {present, isNight} from '../src/presentation.mjs';
const bot = (id, extra = {}) => ({id, name: id, role: 'public', summary: '固定摘要', seat: 'desk-1', status: 'coding', reportedStatus: 'coding', stale: false, alert: false, collaborators: [], ...extra});
const state = bots => ({schemaVersion: 1, mode: 'live', simulated: false, serverTime: '2026-10-31T15:00:00Z', bots});
test('all eight statuses have text; alert survives stale idle', () => {
  for (const status of ['coding', 'terminal', 'browsing', 'thinking', 'needs-you', 'error', 'idle', 'done']) {
    assert.ok(present(state([bot('a', {status, reportedStatus: status})])).bots[0].label);
  }
  const output = present(state([bot('a', {status: 'idle', reportedStatus: 'error', stale: true, alert: true})]), {nightEnabled: true}).bots[0];
  assert.equal(output.label, '出錯'); assert.equal(output.zone, 'desk');
  assert.deepEqual(output.badges, ['資料過期', '需要注意']); assert.equal(output.movable, false);
});
test('night is opt-in and uses Singapore 22:00–08:00 boundaries', () => {
  for (const [time, expected] of [['13:59', false], ['14:00', true], ['23:59', true], ['00:00', false]]) {
    assert.equal(isNight(`2026-10-31T${time}:00Z`), expected);
  }
  const input = state([bot('a', {status: 'idle', reportedStatus: 'idle'})]);
  assert.equal(present(input).bots[0].zone, 'rest');
  assert.equal(present(input, {nightEnabled: true}).bots[0].zone, 'exit');
  assert.equal(present(state([bot('a')]), {nightEnabled: true}).bots[0].zone, 'desk');
});
test('never-reported live tools keep their seats and show no activity', () => {
  const fresh = bot('a', {status: 'idle', reportedStatus: 'idle', stale: true, seat: 'desk-4', revision: 0, lastSeen: null});
  const earlier = bot('b', {status: 'idle', reportedStatus: 'idle', stale: true, revision: 1, lastSeen: '2026-10-30T15:00:00Z'});
  const output = present(state([fresh, earlier]), {nightEnabled: true});
  const [unreported, stale] = output.bots;
  assert.equal(output.expandedLayout, true);
  assert.equal(unreported.unreported, true);
  assert.equal(unreported.label, '尚無回報');
  assert.equal(unreported.summary, '');
  assert.equal(unreported.zone, 'desk');
  assert.equal(unreported.movable, false);
  assert.deepEqual(unreported.badges, []);
  assert.equal(stale.unreported, false);
  assert.equal(stale.zone, 'exit');
  assert.deepEqual(stale.badges, ['資料過期']);
  const sim = present({...state([fresh]), mode: 'demo', simulated: true}).bots[0];
  assert.equal(sim.unreported, false);
  assert.equal(sim.label, '空閒');
});
test('process states describe CLI lifecycle, including the last reported outcome', () => {
  const examples = [
    ['terminal', '程序執行中', '終端中'],
    ['done', '程序已退出（0）', '已完成'],
    ['error', '程序執行失敗', '出錯'],
  ];
  for (const [status, processLabel, defaultLabel] of examples) {
    const process = bot('a', {status, reportedStatus: status, role: 'CLI 程序'});
    assert.equal(present(state([process])).bots[0].label, processLabel);
    const stale = present(state([{...process, status: 'idle', stale: true}])).bots[0];
    assert.equal(stale.label, `上次回報：${processLabel}`);
    assert.ok(stale.badges.includes('資料過期'));
    for (const role of ['原生 Hook', 'CLI 原生 JSONL 事件', '總調度']) {
      assert.equal(present(state([{...process, role}])).bots[0].label, defaultLabel);
    }
  }
});
test('one-sided collaborators cannot move peers; stable reciprocal pairs fit four seats', () => {
  assert.equal(present(state([bot('a', {collaborators: ['b']}), bot('b')])).bots[0].zone, 'desk');
  const bots = ['a', 'b', 'c', 'd', 'e', 'f'].map(id => bot(id, {collaborators: ['a', 'b', 'c', 'd', 'e', 'f'].filter(peer => peer !== id)}));
  const input = state(bots); const snapshot = structuredClone(input);
  const output = present(input);
  assert.deepEqual(output, present(state([...bots].reverse())));
  assert.equal(output.bots.filter(b => b.zone === 'meeting').length, 4);
  assert.equal(new Set(output.bots.filter(b => b.zone === 'meeting').map(b => JSON.stringify(b.position))).size, 4);
  output.bots[0].position[0] = 999;
  assert.deepEqual(input, snapshot); assert.notEqual(present(input).bots[0].position[0], 999);
});
test('stale, alert, idle, done and disconnected bots do not collaborate', () => {
  for (const extra of [{stale: true}, {alert: true}, {status: 'idle'}, {status: 'done'}]) {
    assert.ok(present(state([bot('a', {collaborators: ['b'], ...extra}), bot('b', {collaborators: ['a']})])).bots.every(b => b.zone !== 'meeting'));
  }
  const output = present(state([bot('a')]), {connected: false, nightEnabled: true});
  assert.equal(output.simulated, false); assert.equal(output.bots[0].movable, false); assert.match(output.banner, /連線中斷/);
  const idle = state([bot('a', {status: 'idle', stale: true})]);
  assert.equal(present(idle, {connected: false, nightEnabled: true}).bots[0].zone, 'desk');
  const demo = present({...idle, mode: 'demo', simulated: true}, {connected: false});
  assert.equal(demo.mode, 'demo'); assert.ok(demo.bots[0].badges.includes('模擬資料'));
  const inconsistent = present(state([bot('a', {status: 'error'})]), {nightEnabled: true}).bots[0];
  assert.equal(inconsistent.alert, true); assert.equal(inconsistent.label, '出錯'); assert.equal(inconsistent.zone, 'desk');
});
test('invalid mode fails closed; unrecognized seats have text-only fallback', () => {
  assert.throws(() => present(state([]), {connected: 'false'}));
  assert.throws(() => present(state([null])));
  assert.throws(() => present({...state([]), mode: 'unknown'}));
  assert.throws(() => present({...state([]), simulated: true}));
  assert.throws(() => present(state([bot('a'), bot('a')])));
  const output = present(state([bot('a', {name: '<img onerror=alert(1)>', seat: '__proto__'})]));
  assert.equal(output.bots[0].position, null);
  assert.equal(output.bots[0].name, '<img onerror=alert(1)>'); // data, not markup; renderer must use textContent
});
