import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const PIN = 'a27af8b2726eccfcbdbffc1c79b5100248bb81bc';
// These IDs came from GitHub's pinned file responses, independently of the lock.
const BLOBS = {
  'LICENSE': 'c1f7a78e89e4e4dc7b86664c3b3c76eb5eee1785',
  'packages/core/agent/src/consumed-work.ts': 'cf263190652ce9de28f2364e5ef48fd85dfe634f',
  'packages/jobs/jobs-local/src/ring.ts': 'fb4bcb3c5b05f7afb34a3dbed838ea81ef1a35f4',
  'packages/storage/storage-json/src/atomic.ts': '7522cb729fcfdb34c5ee58f94318823c151a0f8c',
};

/** Verify the complete pinned source set before evaluating any upstream module. */
export function verifySources(root = ROOT) {
  const lock = JSON.parse(readFileSync(join(root, 'upstream.lock.json'), 'utf8'));
  assert.deepEqual(Object.keys(lock).sort(), ['schema_version', 'repository', 'commit', 'version', 'license', 'files'].sort());
  assert.equal(lock.schema_version, 1);
  assert.equal(lock.repository, 'https://github.com/deepseek-ai/deepseek-harness');
  assert.equal(lock.commit, PIN);
  assert.equal(lock.version, '0.4.0-rc.1');
  assert.equal(lock.license, 'MIT');
  assert.deepEqual(Object.keys(lock.files).sort(), Object.keys(BLOBS).sort());
  for (const [path, blob] of Object.entries(BLOBS)) {
    const expected = lock.files[path];
    assert.deepEqual(Object.keys(expected).sort(), ['git_blob', 'sha256']);
    assert.equal(expected.git_blob, blob, `Pinned Git blob changed: ${path}`);
    assert.match(expected.sha256, /^[a-f0-9]{64}$/);
    const source = join(root, 'vendor/deepseek-harness', path);
    assert.ok(lstatSync(source).isFile(), `Source must be a regular file: ${path}`);
    const bytes = readFileSync(source);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), expected.sha256, `Source changed: ${path}`);
    assert.equal(createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex'), blob, `Git blob mismatch: ${path}`);
  }
  return lock;
}

// Synthetic event fragments cover only fields consumed by this upstream fold.
// They are not asserted to pass the full Harness SessionEvent schema.
const event = (type, data, seq) => ({ type, data, seq });
const begin = (turn, seq = 0) => event('turn/start', { turn }, seq);
const step = (turn, seq = 1) => event('step/start', { turn, step: 1 }, seq);
const end = (turn, kind, seq = 2) => event('turn/end', { turn, reason: { kind } }, seq);
const splice = (seq, extra = {}) => event('agent/inbox/spliced', {
  target: 'next-turn', start: 0, removedCount: 1, inserted: [], ...extra,
}, seq);

export async function runLab({ sourceRoot = ROOT, temporaryParent = ROOT } = {}) {
  const [major, minor, patch] = process.versions.node.split('.').map(Number);
  assert.ok(major === 24 && (minor > 22 || (minor === 22 && patch >= 3)), 'Use Node 24.22.3 or newer Node 24 LTS');
  const lock = verifySources(sourceRoot);
  const upstream = path => pathToFileURL(join(sourceRoot, 'vendor/deepseek-harness', path)).href;
  const work = await import(upstream('packages/core/agent/src/consumed-work.ts'));
  const { OutputRing } = await import(upstream('packages/jobs/jobs-local/src/ring.ts'));
  const { writeAtomic } = await import(upstream('packages/storage/storage-json/src/atomic.ts'));
  const scenarios = [];
  const scenario = async (id, action) => {
    const observation = await action();
    scenarios.push({ id, status: 'passed', observation });
  };
  const temp = await mkdtemp(join(temporaryParent, '.dsh-run-'));
  try {
    await scenario('work-empty-log', () => {
      assert.deepEqual(work.foldConsumedWork([]), { droppedUnrun: false });
      return { accountingTurn: null, droppedUnrun: false };
    });
    await scenario('work-stepped-turn-completed', () => {
      const result = work.foldConsumedWork([begin(1), step(1), end(1, 'completed')]);
      assert.equal(result.end.data.turn, 1);
      assert.equal(result.end.data.reason.kind, 'completed');
      assert.equal(result.droppedUnrun, false);
      return { accountingTurn: 1, reason: 'completed' };
    });
    await scenario('work-claimed-before-step-blocked', () => {
      const result = work.foldConsumedWork([begin(2), splice(1), end(2, 'blocked')]);
      assert.equal(result.end.data.turn, 2);
      assert.equal(result.end.data.reason.kind, 'blocked');
      assert.equal(result.droppedUnrun, false);
      return { accountingTurn: 2, reason: 'blocked', enteredModelStep: false };
    });
    await scenario('work-claimed-interrupted-or-failed', () => {
      const reasons = ['aborted', 'interrupted', 'error'];
      for (const reason of reasons) {
        const result = work.foldConsumedWork([begin(3), splice(1), end(3, reason)]);
        assert.equal(result.end.data.reason.kind, reason);
        assert.equal(result.droppedUnrun, false);
      }
      return { accountedWithoutModelStep: reasons };
    });
    await scenario('work-empty-completed-claim-is-not-execution', () => {
      const result = work.foldConsumedWork([begin(4), splice(1), end(4, 'completed')]);
      assert.equal(result.end, undefined);
      assert.equal(result.droppedUnrun, false);
      return { accountingTurn: null, enteredModelStep: false };
    });
    await scenario('work-cancellation-versus-replacement', () => {
      const prefix = [begin(5), step(5), end(5, 'completed')];
      const canceled = work.foldConsumedWork([...prefix, splice(3, { outcome: 'canceled' })]);
      assert.equal(canceled.end.data.turn, 5);
      assert.equal(canceled.droppedUnrun, true);
      const replaced = work.foldConsumedWork([...prefix, splice(3, { outcome: 'canceled', inserted: [{ id: 'synthetic-replacement' }] })]);
      assert.equal(replaced.droppedUnrun, false);
      return { canceledUnrun: canceled.droppedUnrun, replacedStillPending: !replaced.droppedUnrun };
    });
    await scenario('work-incremental-and-batch-replay', () => {
      const events = [begin(6), splice(1), end(6, 'interrupted'), splice(3, { outcome: 'canceled' }), begin(7, 4), step(7, 5), end(7, 'completed', 6)];
      let state;
      for (const item of events) state = work.foldConsumedWorkForEvent(state, item);
      const batch = work.foldConsumedWork(events);
      assert.deepEqual({ end: state.end, droppedUnrun: state.droppedUnrun }, batch);
      assert.equal(batch.end.data.turn, 7);
      assert.equal(batch.droppedUnrun, false);
      return { accountingTurn: 7, droppedUnrun: false, incrementalEqualsBatch: true };
    });
    await scenario('output-retention-and-absolute-offsets', () => {
      const ring = new OutputRing();
      ring.append('開始\n', { channel: 'stdout' }, 10);
      ring.append('OK\n', { channel: 'stderr' }, 10);
      ring.append('完成\n', { channel: 'stdout' }, 10);
      const read = ring.readFrom(0);
      assert.equal(ring.total, 17);
      assert.equal(ring.earliest, 7);
      assert.equal(ring.retainedBytes, 10);
      assert.deepEqual(read, { chunks: [{ at: 7, text: 'OK\n', channel: 'stderr' }, { at: 10, text: '完成\n', channel: 'stdout' }], next: 17, lossy: true });
      assert.deepEqual(ring.readFrom(0), read); // Reads do not consume retained output.
      return read;
    });
    await scenario('output-oversized-unicode-tail', () => {
      const ring = new OutputRing();
      ring.append('abc你好', undefined, 5);
      assert.equal(ring.retainedBytes, 3);
      assert.equal(ring.total, 9);
      assert.equal(ring.earliest, 6);
      const read = ring.readFrom(0);
      assert.deepEqual(read, { chunks: [{ at: 6, text: '好', gapBefore: true }], next: 9, lossy: true });
      assert.equal(read.chunks[0].text.includes('\uFFFD'), false);
      return read;
    });
    await scenario('output-resume-and-empty-append', () => {
      const ring = new OutputRing();
      ring.append('abc', undefined, 20);
      const cursor = ring.readFrom(0).next;
      assert.equal(ring.append('', undefined, 20), false);
      ring.append('def', { channel: 'stdout' }, 20);
      assert.deepEqual(ring.readFrom(cursor), { chunks: [{ at: 3, text: 'def', channel: 'stdout' }], next: 6, lossy: false });
      // A cursor inside a retained chunk returns the whole overlapping chunk.
      assert.deepEqual(ring.readFrom(4), { chunks: [{ at: 3, text: 'def', channel: 'stdout' }], next: 6, lossy: false });
      assert.deepEqual(ring.readFrom(6), { chunks: [], next: 6, lossy: false });
      assert.equal(ring.total, 6);
      return { priorCursor: cursor, next: 6, lossy: false, atEnd: [] };
    });
    await scenario('storage-atomic-replace-and-normal-reopen', async () => {
      const directory = join(temp, 'replace');
      await mkdir(directory);
      const path = join(directory, 'synthetic-events.json');
      const before = [begin(8), splice(1), end(8, 'interrupted')];
      const after = [...before, begin(9, 3), step(9, 4), end(9, 'completed', 5)];
      await writeAtomic(path, JSON.stringify(before));
      assert.deepEqual(JSON.parse(await readFile(path, 'utf8')), before);
      await writeAtomic(path, JSON.stringify(after));
      const reopened = JSON.parse(await readFile(path, 'utf8'));
      assert.deepEqual(reopened, after);
      assert.equal(work.foldConsumedWork(reopened).end.data.turn, 9);
      assert.deepEqual(await readdir(directory), ['synthetic-events.json']);
      if (process.platform !== 'win32') assert.equal((await stat(path)).mode & 0o777, 0o600);
      return { storedEvents: reopened.length, reopenedAccountingTurn: 9, temporarySiblingsRemaining: 0 };
    });
    await scenario('storage-failed-replacement-cleans-temp', async () => {
      const directory = join(temp, 'failure');
      const occupied = join(directory, 'occupied');
      await mkdir(occupied, { recursive: true });
      await writeFile(join(occupied, 'synthetic-sentinel.txt'), 'preserved', 'utf8');
      // Renaming a regular temporary file over this occupied directory must fail.
      await assert.rejects(writeAtomic(occupied, 'replacement'), error => ['EISDIR', 'EPERM', 'ENOTEMPTY', 'EEXIST'].includes(error.code));
      assert.equal(await readFile(join(occupied, 'synthetic-sentinel.txt'), 'utf8'), 'preserved');
      assert.deepEqual(await readdir(directory), ['occupied']);
      return { replacement: 'rejected', originalSentinel: 'preserved', temporarySiblingsRemaining: 0 };
    });
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
  return {
    schema_version: 1, upstream: lock.repository, commit: lock.commit, version: lock.version,
    runtime: process.version, inputs: 'synthetic session-event fragments, job output and JSON; no model, plugin or network calls',
    scenario_count: scenarios.length, scenarios,
  };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    console.log(JSON.stringify(await runLab(), null, 2));
  } catch (error) {
    console.error(error instanceof assert.AssertionError ? error.message : `Lab failed: ${error.code ?? error.name}`);
    process.exitCode = 1;
  }
}
