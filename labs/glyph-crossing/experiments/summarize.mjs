// Read one trial batch without contacting any model or launching a browser.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) throw new Error('Usage: node experiments/summarize.mjs RESULTS_DIRECTORY');

console.log('| Route | Arm | Outcome | Observations | Keys | Failed E | Blocked moves | Furthest observed stage |');
console.log('|---|---|---|---:|---:|---:|---:|---|');
for (const provider of ['deepseek', 'opencode-go', 'openai']) {
  for (const arm of ['hud', 'pixels']) {
    const result = JSON.parse(await readFile(join(dir, provider + '-' + arm + '.json'), 'utf8'));
    assert.equal(result.provider, provider);
    assert.equal(result.arm, arm);
    const actions = result.steps.flatMap(step => step.executed);
    for (const step of result.steps) {
      assert.deepEqual(step.executed.map(a => a.key), step.proposed.slice(0, step.executed.length));
    }
    const failed = actions.filter(a => a.key === 'e' && a.status.includes('無法施工')).length;
    const blocked = actions.filter(a => a.key.startsWith('Arrow') &&
      (a.status.includes('不能通行') || a.status.includes('在枯樹旁按 E'))).length;
    assert.equal(actions.length, result.keypresses);
    assert.equal(failed, result.failedInteractions);
    const won = actions.some(a => a.status.includes('第一關完成'));
    assert.equal(won, result.solved);
    assert.equal(won, result.outcome === 'solved');
    let stage = actions.length ? 'explored' : '—';
    if (actions.some(a => a.status.includes('取得枯木'))) stage = 'harvested';
    if (actions.some(a => a.status.includes('橋板已鋪好'))) stage = 'repaired';
    if (won) stage = 'finished';
    console.log('| ' + [provider + '/' + result.model, arm, result.outcome, result.observations,
      actions.length, failed, blocked, stage].join(' | ') + ' |');
  }
}
