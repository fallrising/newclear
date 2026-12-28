import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { runLab, verifySources } from '../run.mjs';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const MODULE = 'packages/core/agent/src/consumed-work.ts';

function withCopy(action) {
  const temp = mkdtempSync(join(ROOT, '.test-copy-'));
  try {
    cpSync(join(ROOT, 'upstream.lock.json'), join(temp, 'upstream.lock.json'));
    cpSync(join(ROOT, 'vendor'), join(temp, 'vendor'), { recursive: true });
    return action(temp);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

test('exact source set and upstream Git blobs match the lock', () => {
  const lock = verifySources();
  assert.equal(lock.commit, 'a27af8b2726eccfcbdbffc1c79b5100248bb81bc');
  assert.equal(Object.keys(lock.files).length, 4);
});

test('changed source is rejected, including when its lock SHA256 is rewritten', () => {
  withCopy(root => {
    const path = join(root, 'vendor/deepseek-harness', MODULE);
    const bytes = Buffer.concat([readFileSync(path), Buffer.from('\nthrow new Error("synthetic pollution evaluated");\n')]);
    writeFileSync(path, bytes);
    assert.throws(() => verifySources(root), /Source changed/);
    const lock = JSON.parse(readFileSync(join(root, 'upstream.lock.json'), 'utf8'));
    lock.files[MODULE].sha256 = createHash('sha256').update(bytes).digest('hex');
    writeFileSync(join(root, 'upstream.lock.json'), JSON.stringify(lock));
    assert.throws(() => verifySources(root), /Git blob mismatch/);
  });
});

test('the lock cannot redefine an upstream blob or source file set', () => {
  withCopy(root => {
    const path = join(root, 'upstream.lock.json');
    const lock = JSON.parse(readFileSync(path, 'utf8'));
    lock.files[MODULE].git_blob = '0'.repeat(40);
    writeFileSync(path, JSON.stringify(lock));
    assert.throws(() => verifySources(root), /Pinned Git blob changed/);
    delete lock.files[MODULE];
    writeFileSync(path, JSON.stringify(lock));
    assert.throws(() => verifySources(root));
  });
});

test('all synthetic upstream scenarios repeat identically and clean temporary writes', async () => {
  const parent = mkdtempSync(join(ROOT, '.test-runs-'));
  try {
    const first = await runLab({ temporaryParent: parent });
    assert.equal(first.scenario_count, 12);
    assert.ok(first.scenarios.every(scenario => scenario.status === 'passed'));
    assert.deepEqual(readdirSync(parent), []);
    assert.deepEqual(await runLab({ temporaryParent: parent }), first);
    assert.deepEqual(readdirSync(parent), []);
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
});

test('source failure occurs before upstream evaluation or temporary run allocation', async () => {
  const parent = mkdtempSync(join(ROOT, '.test-denied-'));
  const copy = join(parent, 'copy');
  try {
    cpSync(join(ROOT, 'upstream.lock.json'), join(parent, 'upstream.lock.json'));
    cpSync(join(ROOT, 'vendor'), join(parent, 'vendor'), { recursive: true });
    const marker = join(parent, 'upstream-was-evaluated');
    const path = join(parent, 'vendor/deepseek-harness', MODULE);
    writeFileSync(path, readFileSync(path, 'utf8') + `\nawait import('node:fs').then(fs => fs.writeFileSync(${JSON.stringify(marker)}, 'pollution'));\n`);
    await assert.rejects(runLab({ sourceRoot: parent, temporaryParent: copy }), /Source changed/);
    assert.equal(existsSync(marker), false);
    assert.equal(existsSync(copy), false);
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
});
