import test from 'node:test';
import assert from 'node:assert/strict';
import { kafka } from '../src/adapters/kafka.js';

function run(actions, initial = kafka.initialState()) {
  return actions.reduce((state, action) => kafka.transition(state, action).state, initial);
}

function freeze(value) {
  if (value !== null && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

function atPath(state, field) {
  return field.split('.').reduce((value, key) => value[key], state);
}

function assertInvariants(state) {
  assert.deepEqual(JSON.parse(JSON.stringify(state)), state, '狀態只含 JSON 資料');
  assert.equal(state.leader, 'a');
  assert.equal(state.minISR, 2);
  assert.equal(new Set(state.isr).size, state.isr.length);
  assert.ok(state.isr.includes('a'));
  const leaderRecords = state.replicas.a.records;
  assert.equal(state.highWatermark, leaderRecords.length);
  assert.deepEqual(leaderRecords.map(({ offset }) => offset), leaderRecords.map((_, index) => index));
  for (const [id, replica] of Object.entries(state.replicas)) {
    assert.deepEqual(replica.records, leaderRecords.slice(0, replica.records.length), `${id} 保留完整前綴`);
    if (state.isr.includes(id)) {
      assert.equal(replica.online, true);
      assert.deepEqual(replica.records, leaderRecords, '成功寫入包含每個 ISR');
    }
  }
  assert.ok(state.committedOffset >= 0 && state.committedOffset <= state.highWatermark);
  if (state.consumer.online) {
    assert.ok(state.consumer.position >= state.committedOffset);
    assert.ok(state.consumer.position <= state.highWatermark);
  } else {
    assert.equal(state.consumer.position, null);
    assert.equal(state.consumer.inFlight, null);
  }
  const pending = state.consumer.inFlight;
  if (pending !== null) {
    assert.equal(state.consumer.position, pending.offset + 1);
    assert.equal(state.committedOffset, pending.offset);
    assert.equal(pending.value, leaderRecords[pending.offset].value);
  }
  state.externalEffects.forEach((effect, index) => {
    assert.equal(effect.sequence, index + 1);
    assert.equal(effect.value, leaderRecords[effect.offset].value);
  });
}

test('初始狀態每次建立獨立的巢狀資料', () => {
  const first = kafka.initialState();
  const second = kafka.initialState();
  assert.deepEqual(first, second);
  first.replicas.b.records.push({ offset: 0, value: '測試修改' });
  first.consumer.position = 99;
  first.isr.pop();
  assert.deepEqual(second, kafka.initialState());
});

test('acks=all 在 ISR=3 時包含三個副本，不能只等 minISR 的兩個', () => {
  const original = freeze(kafka.initialState());
  const { state, event } = kafka.transition(original, 'produce');
  assert.equal(event.level, 'success');
  for (const id of ['a', 'b', 'c']) {
    assert.deepEqual(state.replicas[id].records, [{ offset: 0, value: '合成訊息 1' }]);
  }
  assert.deepEqual(original.replicas.a.records, []);
  assert.equal(state.highWatermark, 1);
  assert.deepEqual(event.links, ['produce', 'replicate-b', 'replicate-c']);
});

test('兩個 ISR 仍可寫；剩一個時拒絕且不改模型紀錄', () => {
  const stopped = kafka.transition(kafka.initialState(), 'stop-c');
  assert.deepEqual(stopped.event.links, [], '副本停止沒有複製流量，不應把複製線標成 active');
  const two = run(['stop-c', 'produce']);
  assert.equal(two.replicas.a.records.length, 1);
  assert.equal(two.replicas.b.records.length, 1);
  assert.equal(two.replicas.c.records.length, 0);
  const one = run(['stop-b'], two);
  const refused = kafka.transition(freeze(one), 'produce');
  assert.equal(one.replicas.a.online, true);
  assert.equal(refused.event.level, 'warning');
  assert.deepEqual(refused.state, one);
  assert.deepEqual(refused.event.changes, []);
});

test('啟動不等於加入 ISR；追上會補齊紀錄，之後才恢復寫入', () => {
  const stopped = run(['stop-b', 'produce', 'produce', 'stop-c']);
  const started = run(['start-b'], stopped);
  assert.equal(started.replicas.b.online, true);
  assert.deepEqual(started.isr, ['a']);
  assert.equal(started.replicas.b.records.length, 0);
  assert.equal(kafka.transition(started, 'produce').event.level, 'warning');
  const caughtUp = run(['catch-up-b'], started);
  assert.deepEqual(caughtUp.isr, ['a', 'b']);
  assert.deepEqual(caughtUp.replicas.b.records, caughtUp.replicas.a.records);
  const writable = run(['produce'], caughtUp);
  assert.equal(writable.highWatermark, 3);
  assert.deepEqual(writable.replicas.a.records, writable.replicas.b.records);
  assert.equal(writable.replicas.c.records.length, 2);
});

test('C 的追上也補齊完整前綴；停止不會刪除已複製資料', () => {
  const state = run(['produce', 'stop-c', 'produce', 'start-c']);
  assert.deepEqual(state.replicas.c.records.map(({ offset }) => offset), [0]);
  assert.deepEqual(state.isr, ['a', 'b']);
  const caughtUp = run(['catch-up-c'], state);
  assert.deepEqual(caughtUp.isr, ['a', 'b', 'c']);
  assert.deepEqual(caughtUp.replicas.c.records, caughtUp.replicas.a.records);
});

test('poll 只推進程序位置，不提交 offset、不製造業務效果或刪除紀錄', () => {
  const before = run(['produce']);
  const after = run(['poll'], before);
  assert.equal(after.consumer.position, 1);
  assert.equal(after.committedOffset, 0);
  assert.equal(after.consumer.inFlight.offset, 0);
  assert.equal(after.consumer.inFlight.processed, false);
  assert.deepEqual(after.externalEffects, []);
  assert.deepEqual(after.replicas, before.replicas);
});

test('處理後、提交前故障會保留外部效果，並從舊 offset 重投', () => {
  const processed = run(['produce', 'poll', 'process']);
  assert.equal(processed.externalEffects.length, 1);
  assert.equal(processed.committedOffset, 0);
  const crashed = run(['crash-consumer'], processed);
  assert.deepEqual(crashed.consumer, { online: false, position: null, inFlight: null });
  assert.deepEqual(crashed.externalEffects, processed.externalEffects);
  assert.equal(crashed.committedOffset, 0);
  const restarted = run(['restart-consumer', 'poll'], crashed);
  assert.equal(restarted.consumer.inFlight.offset, 0);
  const repeated = kafka.transition(restarted, 'process');
  assert.equal(repeated.event.level, 'warning');
  assert.deepEqual(repeated.state.externalEffects.map(({ offset }) => offset), [0, 0]);
  assert.equal(repeated.state.committedOffset, 0);
});

test('提交的是下一位置；提交後重啟不重投已完成紀錄', () => {
  const state = run(['produce', 'produce', 'poll', 'process', 'commit-offset']);
  assert.equal(state.committedOffset, 1);
  assert.equal(state.consumer.inFlight, null);
  const next = run(['crash-consumer', 'restart-consumer', 'poll'], state);
  assert.equal(next.consumer.inFlight.offset, 1);
  assert.equal(next.consumer.position, 2);
  assert.equal(next.committedOffset, 1);
  assert.deepEqual(next.externalEffects.map(({ offset }) => offset), [0]);
});

test('拉取後但處理前故障不會憑空產生業務效果', () => {
  const state = run(['produce', 'poll', 'crash-consumer', 'restart-consumer', 'poll', 'process']);
  assert.deepEqual(state.externalEffects.map(({ offset }) => offset), [0]);
  assert.equal(state.committedOffset, 0);
});

test('ISR 下降不撤回已可讀紀錄；offset 儲存不套用資料分割區的 minISR', () => {
  const state = run(['produce', 'stop-b', 'stop-c', 'poll', 'process', 'commit-offset']);
  assert.deepEqual(state.isr, ['a']);
  assert.equal(state.highWatermark, 1);
  assert.equal(state.committedOffset, 1);
  assert.equal(state.externalEffects.length, 1);
});

const refusals = [
  ['無紀錄時拉取', [], 'poll'],
  ['未拉取就處理', [], 'process'],
  ['未處理就提交', ['produce', 'poll'], 'commit-offset'],
  ['沒有在途紀錄卻提交', [], 'commit-offset'],
  ['重複啟動 B', [], 'start-b'],
  ['重複啟動 C', [], 'start-c'],
  ['已同步的 B 重複追上', [], 'catch-up-b'],
  ['已同步的 C 重複追上', [], 'catch-up-c'],
  ['離線 B 嘗試追上', ['stop-b'], 'catch-up-b'],
  ['離線 C 嘗試追上', ['stop-c'], 'catch-up-c'],
  ['重複停止 B', ['stop-b'], 'stop-b'],
  ['重複停止 C', ['stop-c'], 'stop-c'],
  ['已有在途紀錄再次拉取', ['produce', 'poll'], 'poll'],
  ['同一在途紀錄重複處理', ['produce', 'poll', 'process'], 'process'],
  ['在線時重啟消費者', [], 'restart-consumer'],
  ['離線時重複故障', ['crash-consumer'], 'crash-consumer'],
  ['離線時拉取', ['crash-consumer'], 'poll'],
  ['離線時處理', ['crash-consumer'], 'process'],
  ['離線時提交', ['crash-consumer'], 'commit-offset'],
];

for (const [name, setup, action] of refusals) {
  test(`明確拒絕：${name}`, () => {
    const before = freeze(run(setup));
    const result = kafka.transition(before, action);
    assert.deepEqual(result.state, before);
    assert.equal(result.event.level, 'warning');
    assert.deepEqual(result.event.changes, []);
    assert.ok(result.event.reason.length > 0);
  });
}

test('未知 action 拋出明確錯誤，不當成成功或已知操作', () => {
  for (const id of ['unknown', 'stop-a', '', '__proto__', null]) {
    assert.throws(() => kafka.transition(kafka.initialState(), id), /未知 Kafka 操作/);
  }
});

test('ISR 情境使用真實 action，最後恢復兩個 ISR 與三筆紀錄', () => {
  const scenario = kafka.scenarios.find(({ id }) => id === 'isr-gate');
  const final = run(scenario.steps.map(({ action }) => action));
  assert.deepEqual(final.isr, ['a', 'b']);
  assert.equal(final.highWatermark, 3);
  assert.equal(final.replicas.a.records.length, 3);
  assert.equal(final.replicas.b.records.length, 3);
  assert.equal(final.replicas.c.records.length, 1);
  assert.equal(final.replicas.c.online, false);
  assert.equal(final.committedOffset, 0);
});

test('重投情境最後有兩次業務效果，但只有一筆 Kafka 紀錄與 committed offset=1', () => {
  const scenario = kafka.scenarios.find(({ id }) => id === 'offset-replay');
  const final = run(scenario.steps.map(({ action }) => action));
  assert.equal(final.highWatermark, 1);
  assert.deepEqual(final.externalEffects.map(({ offset }) => offset), [0, 0]);
  assert.equal(final.committedOffset, 1);
  assert.equal(final.consumer.position, 1);
  assert.equal(final.consumer.inFlight, null);
  const resumed = run(['crash-consumer', 'restart-consumer'], final);
  assert.equal(kafka.transition(resumed, 'poll').event.level, 'warning');
});

test('自由操作與情境重播保持不變條件、純函式與可核對的事件', () => {
  const sequences = [
    ...kafka.scenarios.map(({ steps }) => steps.map(({ action }) => action)),
    [...kafka.actions.map(({ id }) => id), ...kafka.actions.map(({ id }) => id).reverse()],
    ['stop-b', 'produce', 'start-b', 'stop-b', 'start-b', 'catch-up-b', 'produce',
      'poll', 'process', 'commit-offset', 'poll', 'crash-consumer', 'restart-consumer',
      'poll', 'process', 'commit-offset', 'stop-c', 'start-c', 'catch-up-c'],
  ];
  for (const actions of sequences) {
    let state = kafka.initialState();
    for (const action of actions) {
      const original = structuredClone(state);
      const first = kafka.transition(freeze(state), action);
      const second = kafka.transition(state, action);
      assert.deepEqual(first, second, '相同輸入得到相同狀態與事件');
      assert.deepEqual(state, original, 'transition 不修改輸入');
      assertInvariants(first.state);
      const view = kafka.view(freeze(first.state));
      assert.deepEqual(kafka.view(first.state), view);
      assert.deepEqual(JSON.parse(JSON.stringify(view)), view);
      const nodeIds = view.nodes.map(({ id }) => id);
      const edgeIds = view.edges.map(({ id }) => id);
      assert.equal(new Set(nodeIds).size, nodeIds.length);
      assert.equal(new Set(edgeIds).size, edgeIds.length);
      assert.ok(first.event.focus.every((id) => nodeIds.includes(id)));
      assert.ok(first.event.links.every((id) => edgeIds.includes(id)));
      assert.ok(['info', 'success', 'warning'].includes(first.event.level));
      if (JSON.stringify(first.state) !== JSON.stringify(state)) assert.ok(first.event.changes.length > 0);
      for (const change of first.event.changes) {
        assert.deepEqual(change.before, atPath(state, change.field));
        assert.deepEqual(change.after, atPath(first.state, change.field));
        assert.notDeepEqual(change.before, change.after, '事件只列出實際變化');
      }
      for (const node of view.nodes) {
        assert.ok(node.x >= 30 && node.x <= 810 && node.y >= 30 && node.y <= 360);
        assert.ok(node.details.length <= 4);
        assert.ok(['healthy', 'busy', 'warning', 'offline'].includes(node.status));
        for (const { value } of node.details) {
          assert.ok(typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value)));
        }
      }
      for (const edge of view.edges) assert.ok(nodeIds.includes(edge.from) && nodeIds.includes(edge.to));
      state = first.state;
    }
    assert.deepEqual(state, run(actions));
  }
});
