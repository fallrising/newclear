import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { adapters, resolveRoute } from '../src/registry.js';

const root = fileURLToPath(new URL('../', import.meta.url));
async function syntax(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await syntax(path);
    else if (entry.name.endsWith('.js')) {
      const result = spawnSync(process.execPath, ['--check', path], { encoding: 'utf8' });
      assert.equal(result.status, 0, result.stderr || `Syntax error: ${path}`);
    }
  }
}
for (const path of ['src', 'scripts', 'tests']) await syntax(join(root, path));

const idPattern = /^[a-z][a-z0-9-]*$/;
function uniqueIds(items) {
  const ids = items.map((item) => item.id);
  ids.forEach((id) => assert.match(id, idPattern));
  assert.equal(new Set(ids).size, ids.length, 'Duplicate identifier');
  return new Set(ids);
}
function json(value) { assert.deepEqual(JSON.parse(JSON.stringify(value)), value, 'Must be finite JSON data'); }
function freeze(value) {
  if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
}
function text(value) { assert.ok(typeof value === 'string' && value.trim().length > 0); }
function checkView(adapter, state, event) {
  const before = structuredClone(state);
  const view = adapter.view(freeze(state));
  assert.deepEqual(state, before, 'view mutated state');
  json(view);
  text(view.summary);
  const nodes = uniqueIds(view.nodes);
  const edges = uniqueIds(view.edges);
  assert.ok(nodes.size > 1);
  for (const node of view.nodes) {
    text(node.label); text(node.role); text(node.explanation);
    assert.ok(['healthy', 'busy', 'warning', 'offline'].includes(node.status));
    assert.ok(node.x >= 30 && node.x <= 810 && node.y >= 30 && node.y <= 360, `Node out of bounds: ${node.id}`);
    assert.ok(node.details.length > 0);
    for (const detail of node.details) {
      text(detail.label);
      assert.ok(typeof detail.value === 'string' || Number.isFinite(detail.value));
    }
  }
  for (const edge of view.edges) { assert.ok(nodes.has(edge.from) && nodes.has(edge.to)); text(edge.label); }
  for (const metric of view.metrics) { text(metric.label); assert.ok(typeof metric.value === 'string' || Number.isFinite(metric.value)); }
  if (event) {
    json(event); text(event.title); text(event.actor); text(event.reason);
    assert.ok(['info', 'success', 'warning'].includes(event.level));
    event.focus.forEach((id) => assert.ok(nodes.has(id), `Missing focus: ${id}`));
    event.links.forEach((id) => assert.ok(edges.has(id), `Missing link: ${id}`));
    event.changes.forEach((change) => { text(change.field); assert.notDeepEqual(change.before, change.after, 'Change must actually differ'); });
  }
}
let transitions = 0;
uniqueIds(adapters);
for (const adapter of adapters) {
  for (const field of ['title', 'subtitle', 'description', 'accent']) text(adapter[field]);
  assert.match(adapter.accent, /^#[0-9a-f]{6}$/i);
  const actions = uniqueIds(adapter.actions);
  uniqueIds(adapter.scenarios);
  assert.ok(adapter.scenarios.length >= 2);
  for (const action of adapter.actions) {
    text(action.label); text(action.description);
    assert.ok(['primary', 'normal', 'fault', 'recovery'].includes(action.kind));
  }
  for (const list of [adapter.assumptions, adapter.limitations, adapter.sources]) assert.ok(list.length > 0);
  for (const source of adapter.sources) { text(source.title); assert.equal(new URL(source.url).protocol, 'https:'); }
  assert.throws(() => adapter.transition(adapter.initialState(), 'unknown-action'));
  const initial = adapter.initialState();
  assert.notEqual(initial, adapter.initialState()); json(initial);
  for (const scenario of adapter.scenarios) {
    for (const field of ['title', 'description', 'question', 'answer']) text(scenario[field]);
    assert.ok(scenario.steps.length > 1 && scenario.steps.length <= 200);
    let state = adapter.initialState();
    const checkEveryAction = () => {
      json(state); checkView(adapter, state);
      for (const action of adapter.actions) {
        const before = structuredClone(state);
        const result = adapter.transition(freeze(state), action.id);
        assert.deepEqual(state, before, `${adapter.id}/${action.id} mutated input`);
        assert.deepEqual(result, adapter.transition(state, action.id), 'Non-deterministic transition');
        json(result); checkView(adapter, result.state, result.event);
        transitions++;
      }
    };
    checkEveryAction();
    for (const step of scenario.steps) {
      assert.ok(actions.has(step.action)); text(step.caption);
      const result = adapter.transition(state, step.action);
      state = result.state;
      checkEveryAction();
    }
    assert.equal(resolveRoute(`#${adapter.id}/${scenario.id}`).scenario, scenario);
  }
}
for (const bad of ['#missing', '#kafka/missing', '#x/y', '#kafka/offset-replay/extra', '#%00']) assert.throws(() => resolveRoute(bad));
console.log(`PASS: JavaScript syntax, ${adapters.length} adapter contracts, ${transitions} action/state probes and route boundaries.`);
