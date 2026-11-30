// Replay the recorded player actions against this checkout's rules without calling pi.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = await readFile(new URL('../rules.js', import.meta.url), 'utf8');
const rules = vm.runInNewContext(source + '\n({start:newCrossing, step:reduceCrossing})');
const args = process.argv.slice(2);
if (args.length !== 0 && args.length !== 2) throw new Error('Usage: node review-visual-cues.mjs [BASELINE_DIR CANDIDATE_DIR]');
const original = fileURLToPath(new URL('../evidence/visual-cues/', import.meta.url));
const phases = {before: args[0] ?? join(original, 'before'), after: args[1] ?? join(original, 'after')};
const routes = {deepseek:'deepseek-flash', openai:'gpt-6.2-sol'};

console.log('| Phase | Route | Run | Outcome | Keys | Harvest | Repair | Finish | Failed E |');
console.log('|---|---|---:|---|---:|---:|---:|---:|---:|');
for (const [phase, directory] of Object.entries(phases)) {
  for (const [provider, model] of Object.entries(routes)) {
    for (const run of [1, 2]) {
      const file = join(directory, provider + '-' + run + '.json');
      const record = JSON.parse(await readFile(file, 'utf8'));
      assert.deepEqual([record.actual.provider, record.actual.id, record.actual.thinking,
        record.observationType, record.profile, record.seed], [provider, model, 'low', 'image', 'visual-cues', 7]);
      assert.deepEqual(record.budget, {observations:12, keysPerBatch:4, seconds:240});
      assert(record.formatCorrections.length <= 1 && record.observations <= record.budget.observations);
      assert(record.outcome !== 'running' && record.elapsedMs > 0);

      let state = rules.start(), presses = 0, failed = 0;
      const milestones = {};
      for (const batch of record.steps) {
        assert.deepEqual(batch.executed.map(action => action.key), batch.proposed.slice(0, batch.executed.length));
        for (const {key, status} of batch.executed) {
          state = rules.step(state, key);
          presses++;
          const bridge = state.bridge ? '已修' : '中斷';
          assert.equal(status, state.message + '　座標 ' + state.x + ',' + state.y + '　木材 ' + state.wood + '　橋 ' + bridge);
          if (state.cut) milestones.harvest ??= presses;
          if (state.bridge) milestones.repair ??= presses;
          if (state.won) milestones.finish ??= presses;
          if (key === 'e' && state.message.includes('無法施工')) failed++;
        }
      }
      assert.deepEqual([presses, failed, state.won, record.outcome === 'solved'],
        [record.keypresses, record.failedInteractions, record.solved, record.solved]);
      const cells = [phase, provider, run, record.outcome, presses,
        milestones.harvest ?? '—', milestones.repair ?? '—', milestones.finish ?? '—', failed];
      console.log('| ' + cells.join(' | ') + ' |');
    }
  }
}
