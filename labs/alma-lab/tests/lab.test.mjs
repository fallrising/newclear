import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, rmSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { runLab, verifySources } from '../run.mjs';

test('pinned upstream source and MIT notice match the lock', () => {
  assert.equal(Object.keys(verifySources().files).length, 4);
});

test('a changed module is rejected before upstream evaluation', () => {
  const temp = mkdtempSync(join(tmpdir(), 'alma-lab-'));
  try {
    cpSync(new URL('../upstream.lock.json', import.meta.url), join(temp, 'upstream.lock.json'));
    cpSync(new URL('../vendor', import.meta.url), join(temp, 'vendor'), { recursive: true });
    appendFileSync(join(temp, 'vendor/alma/electron/headless/cli.ts'), '\n// synthetic changed source\n');
    assert.throws(() => verifySources(temp), /Source changed: electron\/headless\/cli.ts/);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

test('real upstream scenarios repeat identically and restore process clock', async () => {
  const originalClock = Date.now;
  const first = await runLab();
  assert.equal(Date.now, originalClock);
  assert.equal(first.scenario_count, 12);
  assert.ok(first.scenarios.every(s => s.status === 'passed'));
  assert.deepEqual(await runLab(), first);
});
