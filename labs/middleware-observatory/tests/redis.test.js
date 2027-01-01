import assert from 'node:assert/strict';
import test from 'node:test';
import { redis } from '../src/adapters/redis.js';

function run(actions, start = redis.initialState()) {
  return actions.reduce((state, action) => redis.transition(state, action).state, start);
}

function freeze(value) {
  if (value !== null && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

function field(state, path) {
  return path.split('.').reduce((value, key) => value[key], state);
}

function assertEvent(before, transition) {
  const { state, event } = transition;
  const view = redis.view(state);
  assert.ok(['info', 'success', 'warning'].includes(event.level));
  assert.ok(event.title && event.actor && event.reason);
  for (const id of event.focus) assert.ok(view.nodes.some((node) => node.id === id), id);
  for (const id of event.links) assert.ok(view.edges.some((edge) => edge.id === id), id);
  for (const change of event.changes) {
    assert.notDeepEqual(change.before, change.after, change.field);
    assert.deepEqual(change.before, field(before, change.field));
    assert.deepEqual(change.after, field(state, change.field));
  }
  if (event.changes.length === 0) {
    assert.equal(event.level, 'warning');
    assert.deepEqual(state, before);
  } else {
    assert.notDeepEqual(state, before);
  }
}

test('initial state is independent JSON data with an empty cache and synthetic DB v1', () => {
  const first = redis.initialState();
  const second = redis.initialState();
  assert.deepEqual(first.db, { value: 'v1', version: 1 });
  assert.equal(first.now, 0);
  assert.equal(first.cache, null);
  assert.equal(first.lastRead, null);
  assert.deepEqual(JSON.parse(JSON.stringify(first)), first);
  first.db.value = 'changed';
  first.stats.reads = 10;
  assert.deepEqual(second, redis.initialState());
});

test('a miss reads the DB and fills a five-second cache; a hit neither reads DB nor renews TTL', () => {
  const miss = redis.transition(redis.initialState(), 'read');
  assert.deepEqual(miss.state.cache, { value: 'v1', version: 1, expiresAt: 5 });
  assert.deepEqual(miss.state.lastRead, { value: 'v1', version: 1, source: 'db', outcome: 'miss', at: 0 });
  assert.deepEqual(miss.state.stats, { reads: 1, hits: 0, misses: 1, staleReads: 0, dbReads: 1 });
  assert.deepEqual(miss.event.links, ['app-cache', 'app-db']);

  const hit = redis.transition(miss.state, 'read');
  assert.equal(hit.state.lastRead.outcome, 'hit');
  assert.equal(hit.state.lastRead.source, 'cache');
  assert.deepEqual(hit.state.cache, miss.state.cache);
  assert.equal(hit.state.stats.hits, 1);
  assert.equal(hit.state.stats.dbReads, 1);
  assert.deepEqual(hit.event.links, ['app-cache']);
});

test('DB-only updates leave Redis untouched, so an unexpired hit can return stale data', () => {
  const cached = run(['read']);
  const written = redis.transition(cached, 'write-db');
  assert.deepEqual(written.state.db, { value: 'v2', version: 2 });
  assert.deepEqual(written.state.cache, cached.cache);
  assert.deepEqual(written.state.stats, cached.stats);
  assert.deepEqual(written.event.links, ['app-db']);

  const stale = redis.transition(written.state, 'read');
  assert.equal(stale.state.lastRead.value, 'v1');
  assert.equal(stale.state.lastRead.outcome, 'stale');
  assert.equal(stale.state.lastRead.source, 'cache');
  assert.equal(stale.state.stats.hits, 1);
  assert.equal(stale.state.stats.staleReads, 1);
  assert.equal(stale.state.stats.dbReads, 1);
  assert.equal(stale.state.cache.expiresAt, 5);
  assert.equal(stale.event.level, 'warning');
  assert.deepEqual(stale.event.links, ['app-cache']);
});

test('invalidation deletes only the cache, and a later miss fills the newest DB version', () => {
  const state = run(['read', 'advance-time', 'advance-time', 'write-db']);
  const invalidated = redis.transition(state, 'invalidate');
  assert.equal(invalidated.state.cache, null);
  assert.deepEqual(invalidated.state.db, state.db);
  assert.deepEqual(invalidated.state.stats, state.stats);
  assert.equal(invalidated.state.now, 2);

  const fresh = redis.transition(invalidated.state, 'read');
  assert.deepEqual(fresh.state.cache, { value: 'v2', version: 2, expiresAt: 7 });
  assert.equal(fresh.state.lastRead.outcome, 'miss');
  assert.equal(fresh.state.lastRead.value, 'v2');
  assert.equal(fresh.state.stats.dbReads, 2);
});

test('invalidating an absent key is an explicit warning with no state changes', () => {
  for (const state of [redis.initialState(), run(['read', 'invalidate'])]) {
    const before = structuredClone(state);
    const rejected = redis.transition(freeze(state), 'invalidate');
    assert.deepEqual(rejected.state, before);
    assert.equal(rejected.event.level, 'warning');
    assert.deepEqual(rejected.event.changes, []);
    assertEvent(before, rejected);
  }
});

test('GET at t=4 does not renew expiration, and a read at exactly t=5 must miss', () => {
  const almostExpired = run(['read', 'advance-time', 'advance-time', 'advance-time', 'advance-time']);
  assert.equal(almostExpired.now, 4);
  assert.equal(almostExpired.cache.expiresAt, 5);
  const hit = redis.transition(almostExpired, 'read');
  assert.equal(hit.state.lastRead.outcome, 'hit');
  assert.equal(hit.state.cache.expiresAt, 5);
  assert.equal(hit.state.now, 4);

  const expired = redis.transition(hit.state, 'advance-time');
  assert.equal(expired.state.now, 5);
  assert.equal(expired.state.cache, null);
  assert.equal(expired.state.stats.dbReads, 1);
  assert.ok(expired.event.changes.some((change) => change.field === 'cache' && change.after === null));
  const cacheNode = redis.view(expired.state).nodes.find((node) => node.id === 'cache');
  assert.equal(cacheNode.status, 'healthy', 'an absent key does not mean Redis is offline');
  assert.equal(cacheNode.details.find((detail) => detail.label === 'TTL').value, '-2（鍵不存在）');

  const miss = redis.transition(expired.state, 'read');
  assert.equal(miss.state.lastRead.outcome, 'miss');
  assert.equal(miss.state.lastRead.source, 'db');
  assert.equal(miss.state.stats.dbReads, 2);
  assert.equal(miss.state.cache.expiresAt, 10);
});

test('expiration prevents stale data from being served even after the deadline was passed', () => {
  const state = run(['read', 'write-db', 'write-db', ...Array(7).fill('advance-time')]);
  assert.equal(state.now, 7);
  assert.equal(state.cache, null);
  const refreshed = redis.transition(state, 'read').state;
  assert.equal(refreshed.lastRead.outcome, 'miss');
  assert.equal(refreshed.lastRead.value, 'v3');
  assert.equal(refreshed.cache.expiresAt, 12);
  assert.equal(refreshed.stats.staleReads, 0);
});

test('read treats an expired stored record as a miss, independently of physical removal', () => {
  const state = run(['read', 'write-db']);
  state.now = 5;
  const snapshot = structuredClone(state);
  const refreshed = redis.transition(freeze(state), 'read');
  assert.equal(refreshed.state.lastRead.outcome, 'miss');
  assert.equal(refreshed.state.lastRead.value, 'v2');
  assert.equal(refreshed.state.cache.expiresAt, 10);
  assert.deepEqual(state, snapshot);
});

test('only advance-time changes logical time; observation is pure', () => {
  const state = run(['read', 'read', 'write-db', 'read', 'invalidate', 'read']);
  assert.equal(state.now, 0);
  const snapshot = structuredClone(state);
  assert.deepEqual(redis.view(freeze(state)), redis.view(state));
  assert.deepEqual(state, snapshot);
  assert.equal(redis.transition(state, 'advance-time').state.now, 1);
});

test('unknown actions throw rather than silently changing the clock or state', () => {
  const state = freeze(redis.initialState());
  for (const action of ['reset', '__proto__', '', null, undefined]) {
    assert.throws(() => redis.transition(state, action), /未知 Redis 操作/);
  }
  assert.deepEqual(state, redis.initialState());
});

test('malformed state is rejected explicitly at the adapter boundary', () => {
  const bad = redis.initialState();
  bad.now = Number.NaN;
  assert.throws(() => redis.transition(bad, 'read'), /Redis 模型狀態無效/);
  assert.throws(() => redis.view({}), /Redis 模型狀態無效/);
});

test('arbitrary action order remains deterministic, immutable and faithful to event evidence', () => {
  function explore(state, depth) {
    if (depth === 0) return;
    const before = structuredClone(state);
    freeze(state);
    for (const action of redis.actions) {
      const first = redis.transition(state, action.id);
      const second = redis.transition(state, action.id);
      assert.deepEqual(first, second);
      assert.deepEqual(state, before);
      assert.deepEqual(JSON.parse(JSON.stringify(first)), first);
      assertEvent(state, first);
      assert.equal(first.state.stats.reads, first.state.stats.hits + first.state.stats.misses);
      assert.equal(first.state.stats.dbReads, first.state.stats.misses);
      assert.ok(first.state.stats.staleReads <= first.state.stats.hits);
      explore(first.state, depth - 1);
    }
  }
  explore(redis.initialState(), 4);
});

test('state and event snapshots do not alias earlier state or each other', () => {
  const state = redis.initialState();
  const transition = redis.transition(state, 'read');
  transition.event.changes.find((change) => change.field === 'cache').after.value = 'changed';
  assert.equal(transition.state.cache.value, 'v1');
  transition.state.db.value = 'changed';
  assert.equal(state.db.value, 'v1');
  assert.equal(state.cache, null);
});

test('both published scenarios replay real actions and reach the promised outcomes', () => {
  assert.deepEqual(redis.scenarios.map((scenario) => scenario.id), ['stale-invalidation', 'ttl-boundary']);
  for (const scenario of redis.scenarios) {
    assert.ok(scenario.question && scenario.answer && scenario.description);
    for (const step of scenario.steps) {
      assert.ok(redis.actions.some((action) => action.id === step.action));
      assert.ok(step.caption);
    }
    const actions = scenario.steps.map((step) => step.action);
    assert.deepEqual(run(actions), run(actions));
  }

  const staleFlow = redis.scenarios[0].steps.map((step) => step.action);
  const staleCheckpoint = run(staleFlow.slice(0, 3));
  assert.equal(staleCheckpoint.lastRead.outcome, 'stale');
  assert.equal(staleCheckpoint.lastRead.value, 'v1');
  const fresh = run(staleFlow);
  assert.deepEqual(fresh.db, { value: 'v2', version: 2 });
  assert.deepEqual(fresh.cache, { value: 'v2', version: 2, expiresAt: 5 });
  assert.equal(fresh.lastRead.outcome, 'hit');
  assert.deepEqual(fresh.stats, { reads: 4, hits: 2, misses: 2, staleReads: 1, dbReads: 2 });

  const expiry = run(redis.scenarios[1].steps.map((step) => step.action));
  assert.equal(expiry.now, 5);
  assert.deepEqual(expiry.cache, { value: 'v1', version: 1, expiresAt: 10 });
  assert.equal(expiry.lastRead.outcome, 'miss');
  assert.deepEqual(expiry.stats, { reads: 3, hits: 1, misses: 2, staleReads: 0, dbReads: 2 });
});

test('view uses contract geometry, real relationships, finite metrics and official sources', () => {
  const state = freeze(run(['read', 'write-db', 'read']));
  const view = redis.view(state);
  assert.deepEqual(JSON.parse(JSON.stringify(view)), view);
  for (const node of view.nodes) {
    assert.ok(node.x >= 30 && node.x <= 810);
    assert.ok(node.y >= 30 && node.y <= 360);
    assert.ok(['healthy', 'busy', 'warning', 'offline'].includes(node.status));
    assert.ok(node.explanation);
    for (const detail of node.details) {
      assert.ok(typeof detail.value === 'string' || Number.isFinite(detail.value));
    }
  }
  for (const edge of view.edges) {
    assert.ok(view.nodes.some((node) => node.id === edge.from));
    assert.ok(view.nodes.some((node) => node.id === edge.to));
    assert.notEqual(edge.from, 'db', 'DB does not push data directly into this cache');
  }
  for (const metric of view.metrics) {
    assert.ok(typeof metric.value === 'string' || Number.isFinite(metric.value));
  }
  assert.ok(redis.assumptions.length > 0 && redis.limitations.length > 0);
  assert.equal(redis.sources.length, 3);
  for (const source of redis.sources) assert.equal(new URL(source.url).hostname, 'redis.io');
});
