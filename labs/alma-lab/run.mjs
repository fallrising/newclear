import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const PIN = '33f2be8e8e49b757c16cc49e7852f2dab109e00c';
const FILES = [
  'LICENSE',
  'electron/headless/cli.ts',
  'electron/tools/emptySubagentResult.ts',
  'shared/lib/threadStateLedger.ts',
];

export function verifySources(root = ROOT) {
  const lock = JSON.parse(readFileSync(resolve(root, 'upstream.lock.json'), 'utf8'));
  assert.equal(lock.repository, 'https://github.com/yetone/alma');
  assert.equal(lock.commit, PIN);
  assert.equal(lock.license, 'MIT');
  assert.deepEqual(Object.keys(lock.files).sort(), [...FILES].sort());
  for (const [path, expected] of Object.entries(lock.files)) {
    const bytes = readFileSync(resolve(root, 'vendor/alma', path));
    const digest = createHash('sha256').update(bytes).digest('hex');
    assert.equal(digest, expected.sha256, `Source changed: ${path}`);
    const blob = createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
    assert.equal(blob, expected.git_blob, `Git blob mismatch: ${path}`);
  }
  return lock;
}

export async function runLab() {
  assert.equal(Number(process.versions.node.split('.')[0]), 24, 'Use Node 24 LTS');
  const lock = verifySources(); // Check every module BEFORE evaluating any upstream code.
  const cli = await import('./vendor/alma/electron/headless/cli.ts');
  const ledger = await import('./vendor/alma/shared/lib/threadStateLedger.ts');
  const budget = await import('./vendor/alma/electron/tools/emptySubagentResult.ts');
  const scenarios = [];
  const originalNow = Date.now;
  let now = 1000;
  const message = (id, role = 'assistant', content = id, metadata = {}) => ({
    id, threadId: 'synthetic-thread', message: { role, content }, metadata,
  });
  const thread = messages => ({ id: 'synthetic-thread', title: 'Synthetic lab', messages });
  const scenario = (id, fn) => {
    ledger.__resetLedgerForTests();
    now = 1000;
    const observation = fn();
    scenarios.push({ id, status: 'passed', observation });
  };
  // A deterministic clock controls ordering, not the upstream reconciliation algorithm.
  Date.now = () => now;
  try {
    scenario('cli-defaults', () => {
      const parsed = cli.parseArgs([], {}); // Never read the caller's environment.
      assert.equal(parsed.command, 'serve');
      assert.equal(parsed.port, 23001);
      assert.equal(parsed.dataDir, undefined);
      assert.equal(parsed.e2e, true);
      assert.equal(parsed.daemon, false);
      return { command: parsed.command, port: parsed.port };
    });
    scenario('cli-explicit-over-environment', () => {
      const parsed = cli.parseArgs(['status', '--port=23101', '--data-dir', '/synthetic/alma'], {
        ALMA_PORT: '23201', ALMA_DATA_DIR: '/synthetic/old', ALMA_DAEMON: 'yes',
      });
      assert.equal(parsed.error, undefined);
      assert.equal(parsed.command, 'status');
      assert.equal(parsed.port, 23101);
      assert.equal(parsed.dataDir, '/synthetic/alma');
      assert.equal(parsed.daemon, true);
      return { command: parsed.command, port: parsed.port, dataDir: parsed.dataDir };
    });
    scenario('cli-errors-and-help', () => {
      assert.match(cli.parseArgs(['--port', '0'], {}).error, /port number/);
      assert.match(cli.parseArgs(['--data-dir'], {}).error, /needs a directory/);
      assert.match(cli.parseArgs(['not-a-command'], {}).error, /Unknown command/);
      assert.equal(cli.parseArgs(['--help'], {}).command, 'help');
      return 'Invalid values report errors; help selects help without opening a database.';
    });
    scenario('subagent-final-report-reserve', () => {
      const messages = [{ role: 'user', content: 'Synthetic bounded task' }];
      assert.equal(budget.finalReportStep(7, 10, messages), null);
      const final = budget.finalReportStep(9, 10, messages);
      assert.equal(final.toolChoice, 'none');
      assert.match(final.messages.at(-1).content, /final answer/);
      assert.equal(messages.length, 1);
      assert.match(budget.budgetStep(8, 10, messages).messages.at(-1).content, /Step budget/);
      return { maxSteps: 10, reportStep: 9, toolChoice: final.toolChoice };
    });
    scenario('subagent-empty-is-incomplete', () => {
      const text = budget.describeEmptySubagentResult({
        toolNames: ['Read', 'Read', 'Edit'], finishReason: 'length', steps: 10,
      });
      assert.match(text, /INCOMPLETE/);
      assert.match(text, /Read×2/);
      assert.match(text, /output limit/);
      return text;
    });
    scenario('ledger-stale-fetch-keeps-stream', () => {
      const user = message('user-1', 'user');
      now = 1100;
      ledger.markLiveWrite('assistant-1');
      const live = thread([user, message('assistant-1', 'assistant', 'streamed answer')]);
      const result = ledger.reconcileSnapshot(live, thread([user]), 1000);
      assert.deepEqual(result.thread.messages.map(m => m.id), ['user-1', 'assistant-1']);
      assert.deepEqual(result.dropped, []);
      return result.thread.messages.map(m => m.id);
    });
    scenario('ledger-new-snapshot-may-drop', () => {
      ledger.markLiveWrite('old-branch');
      now = 1200;
      const result = ledger.reconcileSnapshot(thread([message('old-branch')]), thread([]), 1100);
      assert.deepEqual(result.dropped, ['old-branch']);
      assert.deepEqual(result.thread.messages, []);
      assert.deepEqual(ledger.findIllegitimatelyLostMessages(thread([message('old-branch')]), result.thread), []);
      return { authoritativeDrops: result.dropped };
    });
    scenario('ledger-cache-updates-metadata-only', () => {
      const live = thread([message('assistant-1')]);
      const result = ledger.applyCacheMetadata(live, { ...thread([]), title: 'Updated title' });
      assert.equal(result.title, 'Updated title');
      assert.deepEqual(result.messages, live.messages);
      return { title: result.title, messages: result.messages.length };
    });
    scenario('ledger-optimistic-claim-deduplicates', () => {
      const live = thread([message('optimistic-1', 'user', 'hello', { depth: 1, slotId: 'client-slot' })]);
      const persisted = message('persisted-1', 'user', 'hello', { depth: 4, slotId: 'server-slot', optimisticId: 'optimistic-1' });
      const result = ledger.mergeMessageIntoThread(live, persisted);
      assert.equal(result.messages.length, 1);
      assert.equal(result.messages[0].id, 'persisted-1');
      assert.equal(result.messages[0].metadata.slotId, 'client-slot');
      const snapshot = ledger.reconcileSnapshot(live, thread([persisted]), 1100);
      assert.deepEqual(snapshot.thread.messages.map(m => m.id), ['persisted-1']);
      return { count: result.messages.length, retainedSlot: result.messages[0].metadata.slotId };
    });
    scenario('ledger-tombstone-stays-deleted', () => {
      ledger.addTombstone('deleted-1');
      const result = ledger.reconcileSnapshot(null, thread([message('deleted-1'), message('kept-1')]), 1000);
      assert.deepEqual(result.thread.messages.map(m => m.id), ['kept-1']);
      return result.thread.messages.map(m => m.id);
    });
    scenario('ledger-entry-fence-and-repeat-fetch', () => {
      assert.equal(ledger.isGenuineEntryFetch('synthetic-thread', 'synthetic-thread', 1000, 1100, undefined), false);
      assert.equal(ledger.isGenuineEntryFetch('synthetic-thread', 'synthetic-thread', 1200, 1100, undefined), true);
      assert.equal(ledger.isGenuineEntryFetch('synthetic-thread', 'synthetic-thread', 1200, 1100, 1200), false);
      assert.equal(ledger.decideSnapshotApplication({ isGenuineFetch: false, hasLiveState: false, isNewChatHandshake: false }), 'block');
      return 'Stale route cache is blocked; an already applied fetch is not applied as authoritative twice.';
    });
    scenario('ledger-vanish-guard-restores-order', () => {
      ledger.markLiveWrite('user-1');
      const live = thread([message('user-1', 'user'), message('assistant-1')]);
      const next = thread([message('assistant-1')]);
      const lost = ledger.findIllegitimatelyLostMessages(live, next);
      assert.deepEqual(lost.map(m => m.id), ['user-1']);
      const restored = ledger.restoreLostMessages(next, lost, live);
      assert.deepEqual(restored.messages.map(m => m.id), ['user-1', 'assistant-1']);
      return restored.messages.map(m => m.id);
    });
  } finally {
    Date.now = originalNow;
    ledger.__resetLedgerForTests();
  }
  return {
    schema_version: 1, upstream: lock.repository, commit: lock.commit, version: lock.version,
    runtime: process.version, inputs: 'synthetic; no server, model or provider calls',
    scenario_count: scenarios.length, scenarios,
  };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    console.log(JSON.stringify(await runLab(), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
