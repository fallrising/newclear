import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {chmod, mkdtemp, readFile, readdir, rm, stat, writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {digest, handle, initialState} from '../src/core.mjs';

const script = fileURLToPath(new URL('../bin/office-claude.mjs', import.meta.url));
const roster = JSON.parse(await readFile(new URL('../roster.json', import.meta.url), 'utf8'));
const token = 'c'.repeat(40);
const sessionId = 'private-session-id';
const tool = {tool_use_id: 'private-tool-id', tool_name: 'Bash'};
const adapterArgs = (...args) => ['--disable-warning=ExperimentalWarning', script, ...args];
const setupArgs = (dir, mode = 'settings') => adapterArgs(mode, dir, 'content');

function launch(command, args, input = '', env = {}) {
  const child = spawn(command, args, {env, stdio: 'pipe', signal: AbortSignal.timeout(15000)});
  const result = new Promise((resolve, reject) => {
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.on('error', reject);
    child.stdin.on('error', reject);
    child.on('close', code => resolve({code, stdout, stderr}));
    child.stdin.end(input);
  });
  return {child, result};
}

async function fixture(t, mode) {
  const dir = await mkdtemp(join(tmpdir(), "office Claude's config "));
  t.after(() => rm(dir, {recursive: true, force: true}));
  const tokenFile = join(dir, 'token');
  await writeFile(tokenFile, token, {mode: 0o600});

  let state = initialState();
  const store = {
    read: () => structuredClone(state),
    transact(fn) {
      const next = structuredClone(state);
      const result = fn(next);
      state = next;
      return result;
    },
  };
  const wire = [];
  let rejectNextPost = false;
  let stallNextRead;
  const workerEnv = {OFFICE_MODE: 'live', AGENT_TOKEN_HASHES: JSON.stringify({content: await digest(token)})};
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks).toString();
    if (stallNextRead && req.method === 'GET') {
      const observed = stallNextRead;
      stallNextRead = null;
      observed();
      return;
    }
    if (rejectNextPost && req.method === 'POST') {
      rejectNextPost = false;
      res.writeHead(409).end('private-response');
      return;
    }
    const request = new Request(`http://127.0.0.1${req.url}`, {
      method: req.method, headers: req.headers, ...(body ? {body} : {}),
    });
    const response = await handle(request, workerEnv, store, roster);
    if (body && response.ok) wire.push(body);
    res.writeHead(response.status, Object.fromEntries(response.headers)).end(await response.text());
  });
  t.after(async () => {
    if (!server.listening) return;
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  });
  await once(server.listen(0, '127.0.0.1'), 'listening');

  const origin = `http://127.0.0.1:${server.address().port}`;
  const setupEnv = {OFFICE_URL: origin, OFFICE_TOKEN_FILE: tokenFile};
  const setup = await launch(process.execPath, setupArgs(dir, mode), '', setupEnv).result;
  assert.deepEqual(setup, {code: 0, stdout: '', stderr: ''});
  const config = await readFile(join(dir, 'settings.json'), 'utf8');
  const {hooks} = JSON.parse(config);
  function start(event, data = {}) {
    const {command, args, onFailure} = hooks[event][0].hooks[0];
    assert.equal(onFailure, 'continue');
    const defaults = event === 'SessionEnd' ? {reason: 'other'} : {};
    return launch(command, args, JSON.stringify({session_id: sessionId, hook_event_name: event, ...defaults, ...data}));
  }
  function invoke(event, data) {
    return start(event, data).result;
  }
  async function hook(event, data) {
    assert.deepEqual(await invoke(event, data), {code: 0, stdout: '', stderr: ''});
  }
  return {
    dir, config, hook, invoke, start, wire, setupEnv,
    async adapter(command, ...args) {
      const {result} = launch(process.execPath, adapterArgs(command, dir, ...args));
      assert.deepEqual(await result, {code: 0, stdout: '', stderr: ''});
    },
    async snapshot() {
      return JSON.parse(await readFile(join(dir, 'state.json'), 'utf8'));
    },
    rejectNextPost: () => { rejectNextPost = true; },
    stallNextRead: () => new Promise(resolve => { stallNextRead = resolve; }),
    statuses: () => wire.map(body => JSON.parse(body).status),
    async publicBot() {
      const state = await (await fetch(`${origin}/state`)).json();
      return state.bots.find(bot => bot.id === 'content');
    },
  };
}

test('native command hooks report observed lifecycle through the loopback API without private payloads', async t => {
  const office = await fixture(t);
  const sensitive = 'PRIVATE-HOOK-SAMPLE';
  const cwd = `/home/${sensitive}`;
  await office.hook('UserPromptSubmit', {cwd, transcript_path: `${cwd}/log`, prompt: sensitive});
  await office.hook('PreToolUse', {...tool, tool_input: {command: sensitive, file_path: cwd}});
  await office.hook('PostToolUse', {...tool, tool_response: {stdout: sensitive}});
  await office.hook('Stop', {last_assistant_message: sensitive});
  assert.deepEqual(office.statuses(), ['thinking', 'terminal']);
  await office.hook('SessionEnd');

  assert.deepEqual(office.statuses(), ['thinking', 'terminal', 'done']);
  const bot = await office.publicBot();
  assert.equal(bot.revision, 3);
  assert.equal(bot.status, 'done');
  for (const body of office.wire) {
    assert.deepEqual(Object.keys(JSON.parse(body)).sort(), [
      'agentId', 'collaborators', 'eventId', 'expectedRevision', 'status', 'taskType',
    ]);
    assert.equal(JSON.parse(body).taskType, 'general');
  }
  const visible = JSON.stringify({bot, wire: office.wire, settings: office.config});
  const privateState = await readFile(join(office.dir, 'state.json'), 'utf8');
  for (const value of [sensitive, cwd, token, sessionId, tool.tool_use_id]) {
    assert.ok(!visible.includes(value));
    assert.ok(!privateState.includes(value));
  }
  assert.equal((await stat(join(office.dir, 'state.json'))).mode & 0o777, 0o600);
  assert.deepEqual((await readdir(office.dir)).sort(), ['lock.sqlite', 'settings.json', 'state.json', 'target.json', 'token']);
});

test('a failed tool remains error at Stop even after a later successful tool', async t => {
  const office = await fixture(t);
  await office.hook('UserPromptSubmit');
  await office.hook('PreToolUse', tool);
  await office.hook('PostToolUseFailure', {...tool, error: 'private-command-output'});
  const retry = {...tool, tool_use_id: 'retry-id'};
  await office.hook('PreToolUse', retry);
  await office.hook('PostToolUse', retry);
  await office.hook('Stop');
  assert.deepEqual(office.statuses(), ['thinking', 'terminal', 'error']);
  assert.equal((await office.publicBot()).status, 'error');
  await office.hook('UserPromptSubmit');
  await office.hook('Stop');
  await office.hook('SessionEnd');
  assert.deepEqual(office.statuses(), ['thinking', 'terminal', 'error', 'thinking', 'done']);
});

test('a denied or missing tool result and an API failure cannot produce done', async t => {
  const office = await fixture(t);
  await office.hook('UserPromptSubmit');
  await office.hook('PreToolUse', tool);
  await office.hook('PermissionRequest', tool);
  await office.hook('Stop');
  await office.hook('UserPromptSubmit');
  await office.hook('StopFailure', {error: 'server_error', error_details: 'private-service-error'});
  await office.hook('Stop');
  assert.deepEqual(office.statuses(), ['thinking', 'terminal', 'needs-you', 'error', 'thinking', 'error']);
  assert.ok(!JSON.stringify(office.wire).includes('private-service-error'));
});

test('session end without Stop records interruption and the same settings cannot be reused', async t => {
  const office = await fixture(t);
  await office.hook('Stop');
  await office.hook('UserPromptSubmit');
  await office.hook('PreToolUse', tool);
  await office.hook('SessionEnd', {reason: 'other'});
  await office.hook('Stop');
  await office.hook('UserPromptSubmit');
  await office.hook('UserPromptSubmit', {session_id: 'second-session'});
  assert.deepEqual(office.statuses(), ['thinking', 'terminal', 'error']);
});

test('parallel tools are serialized, and callbacks for another session or subagent are ignored', async t => {
  const office = await fixture(t);
  const secondTool = {...tool, tool_use_id: 'parallel-tool'};
  await office.hook('UserPromptSubmit');
  await office.hook('PostToolUseFailure', {agent_id: 'subagent', error: 'private-subagent-error'});
  await office.hook('UserPromptSubmit', {session_id: 'foreign-session'});
  await office.hook('SessionEnd', {session_id: 'foreign-session'});
  await Promise.all([office.hook('PreToolUse', tool), office.hook('PreToolUse', secondTool)]);
  await Promise.all([office.hook('PostToolUse', secondTool), office.hook('PostToolUse', tool)]);
  await office.hook('Stop');
  await office.hook('SessionEnd');
  assert.deepEqual(office.statuses(), ['thinking', 'terminal', 'done']);
});

test('work after a clean Stop needs a new Stop before SessionEnd', async t => {
  const office = await fixture(t);
  await office.hook('UserPromptSubmit');
  await office.hook('Stop');
  await office.hook('PreToolUse', tool);
  await office.hook('PostToolUse', tool);
  await office.hook('SessionEnd');
  assert.deepEqual(office.statuses(), ['thinking', 'terminal', 'error']);
});

test('StopFailure after a continued Stop remains error at SessionEnd', async t => {
  const office = await fixture(t);
  await office.hook('UserPromptSubmit');
  await office.hook('Stop');
  await office.hook('PreToolUse', tool);
  await office.hook('PostToolUse', tool);
  await office.hook('Stop', {stop_hook_active: true});
  await office.hook('StopFailure', {error: 'server_error'});
  await office.hook('SessionEnd');
  assert.deepEqual(office.statuses(), ['thinking', 'terminal', 'error']);
});

test('SIGKILL releases the SQLite lock and a follow-on hook reports the incomplete turn', async t => {
  const office = await fixture(t);
  await office.hook('UserPromptSubmit');
  const reading = office.stallNextRead();
  const {child, result} = office.start('PreToolUse', tool);
  await Promise.race([reading, result.then(() => assert.fail('hook exited before acquiring the lock'))]);
  assert.equal(child.kill('SIGKILL'), true);
  assert.equal((await result).code, null);
  await office.hook('PostToolUse', tool);
  await office.hook('Stop');
  await office.hook('SessionEnd');
  assert.deepEqual(office.statuses(), ['thinking', 'error']);
});

test('a bounded SQLite lock timeout prevents a later clean Stop from publishing done', async t => {
  const office = await fixture(t);
  await office.hook('UserPromptSubmit');
  const lockOwner = new DatabaseSync(join(office.dir, 'lock.sqlite'));
  try {
    lockOwner.exec('BEGIN IMMEDIATE');
    const started = performance.now();
    const result = await office.invoke('PreToolUse', tool);
    const elapsed = performance.now() - started;
    assert.equal(result.code, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /^office-claude failed;/u);
    assert.ok(elapsed >= 4500 && elapsed < 11000, `unexpected lock wait: ${elapsed} ms`);

    const names = await readdir(office.dir);
    const markers = names.filter(name => /^lock-timeout-[a-f0-9]{64}$/u.test(name));
    assert.equal(markers.length, 1);
    assert.equal((await stat(join(office.dir, markers[0]))).mode & 0o777, 0o600);
    assert.ok(!names.some(name => name.includes(sessionId)));
    const state = JSON.parse(await readFile(join(office.dir, 'state.json'), 'utf8'));
    assert.equal(state.failed, false);
    assert.deepEqual(state.pending, []);
  } finally {
    lockOwner.close();
  }

  await office.hook('Stop');
  assert.deepEqual(office.statuses(), ['thinking', 'error']);
  await office.hook('SessionEnd');
  assert.equal((await office.publicBot()).status, 'error');
});

test('bad hook input or a rejected observation fails visibly without a permission decision', async t => {
  const office = await fixture(t);
  const diagnostic = {code: 1, stdout: '', stderr: 'office-claude failed; check session setup and reporter availability\n'};
  await office.hook('UserPromptSubmit');
  assert.deepEqual(await office.invoke('PreToolUse', {tool_input: {command: 'private-command'}}), diagnostic);
  await office.hook('Stop');
  await office.hook('UserPromptSubmit');
  office.rejectNextPost();
  assert.deepEqual(await office.invoke('PreToolUse', tool), diagnostic);
  await office.hook('PostToolUse', tool);
  await office.hook('Stop');
  assert.deepEqual(office.statuses(), ['thinking', 'error', 'thinking', 'error']);
});

test('setup rejects a shared directory and leaves the existing settings in place', async t => {
  const office = await fixture(t);
  const args = setupArgs(office.dir);
  assert.equal((await launch(process.execPath, args, '', office.setupEnv).result).code, 1);
  await chmod(office.dir, 0o755);
  assert.equal((await launch(process.execPath, args, '', office.setupEnv).result).code, 1);
  assert.equal(await readFile(join(office.dir, 'settings.json'), 'utf8'), office.config);
});

test('interactive hooks settle each response before exit and start a fresh turn in the same TUI', async t => {
  const office = await fixture(t, 'settings-interactive');
  const privateContent = 'PRIVATE-INTERACTIVE-SAMPLE';
  const parallelTool = {tool_use_id: 'parallel-edit-id', tool_name: 'Edit'};
  await office.hook('UserPromptSubmit', {prompt: privateContent, transcript_path: `/${privateContent}/session`});
  await office.hook('PreToolUse', {...tool, tool_input: {command: privateContent}});
  await office.hook('PermissionRequest', {tool_name: 'Bash', tool_input: {command: privateContent}});
  await office.hook('PreToolUse', parallelTool);
  await office.hook('PostToolUse', parallelTool);
  assert.equal((await office.publicBot()).status, 'needs-you');
  await office.hook('PostToolUse', {...tool, tool_response: {stdout: privateContent}});
  await office.hook('Stop', {last_assistant_message: privateContent});
  assert.equal((await office.publicBot()).status, 'done');

  await office.hook('UserPromptSubmit', {prompt: privateContent});
  await office.hook('Stop');
  assert.equal((await office.publicBot()).status, 'done');
  assert.equal((await office.snapshot()).turn, 2);
  await office.hook('SessionEnd', {reason: 'prompt_input_exit'});
  await office.adapter('finish-interactive', '0');
  assert.deepEqual(office.statuses(), ['thinking', 'terminal', 'needs-you', 'thinking', 'done', 'thinking', 'done']);
  const observed = JSON.stringify({wire: office.wire, bot: await office.publicBot(), state: await office.snapshot()});
  for (const value of [privateContent, sessionId, tool.tool_use_id, token]) {
    assert.ok(!observed.includes(value));
  }
});

test('interactive permission rejection and tool or API failures leave the turn in error until a new prompt', async t => {
  const office = await fixture(t, 'settings-interactive');
  await office.hook('UserPromptSubmit');
  await office.hook('PreToolUse', tool);
  await office.hook('PermissionRequest', {tool_name: 'Bash'});
  // A manual denial does not run PermissionDenied or supply a successful result.
  await office.hook('Stop');
  await office.hook('UserPromptSubmit');
  await office.hook('StopFailure', {error: 'server_error', error_details: 'PRIVATE-API-ERROR'});
  await office.hook('Stop');
  await office.hook('UserPromptSubmit');
  await office.hook('PreToolUse', tool);
  await office.hook('PostToolUseFailure', {...tool, is_interrupt: true});
  await office.hook('Stop');
  await office.hook('UserPromptSubmit');
  await office.hook('Stop');
  assert.deepEqual(office.statuses(), [
    'thinking', 'terminal', 'needs-you', 'error', 'thinking', 'error',
    'thinking', 'terminal', 'error', 'thinking', 'done',
  ]);
  assert.ok(!JSON.stringify(office.wire).includes('PRIVATE-API-ERROR'));
});

test('interactive presence cancellation is scoped to the current session and turn', async t => {
  const office = await fixture(t, 'settings-interactive');
  const session = await digest(sessionId);
  const unrelatedSession = await digest('unrelated-native-session');
  await office.adapter('idle-interactive', session, '1');
  await office.hook('UserPromptSubmit');
  await office.hook('Stop');
  await office.adapter('idle-interactive', session, '1');
  await office.hook('UserPromptSubmit');
  await office.adapter('idle-interactive', session, '1');
  await office.adapter('idle-interactive', unrelatedSession, '2');
  assert.equal((await office.publicBot()).status, 'thinking');
  await office.adapter('idle-interactive', session, '2');
  await office.hook('Stop');
  await office.hook('PreToolUse', tool);
  await office.hook('PostToolUse', tool);
  assert.equal((await office.publicBot()).status, 'error');
  await office.hook('UserPromptSubmit');
  await office.hook('Stop');
  assert.deepEqual(office.statuses(), ['thinking', 'done', 'thinking', 'error', 'thinking', 'done']);
});

test('interactive native session changes rebind the same TUI without reviving completed work', async t => {
  const office = await fixture(t, 'settings-interactive');
  const next = {session_id: 'second-private-session'};
  const third = {session_id: 'third-private-session'};
  await office.hook('UserPromptSubmit');
  await office.hook('Stop');
  await office.hook('SessionEnd', {reason: 'clear'});
  await office.hook('UserPromptSubmit', next);
  await office.hook('SessionEnd', {...next, reason: 'resume'});
  await office.hook('UserPromptSubmit', third);
  await office.hook('Stop', next);
  await office.hook('Stop', third);
  await office.hook('SessionEnd', third);
  await office.hook('UserPromptSubmit', {session_id: 'outside-closed-tui'});
  assert.deepEqual(office.statuses(), ['thinking', 'done', 'thinking', 'error', 'thinking', 'done']);
  assert.equal((await office.snapshot()).turn, 3);
});

test('interactive finalizer reports an unfinished turn when the exit hook was interrupted', async t => {
  const office = await fixture(t, 'settings-interactive');
  await office.hook('UserPromptSubmit');
  await office.hook('PreToolUse', tool);
  office.rejectNextPost();
  assert.equal((await office.invoke('SessionEnd')).code, 1);
  await office.adapter('finish-interactive', '130');
  await office.adapter('finish-interactive', '130');
  await office.hook('Stop');
  assert.deepEqual(office.statuses(), ['thinking', 'terminal', 'error']);
});

test('interactive tool activity after Stop reopens the observation with a new generation', async t => {
  const office = await fixture(t, 'settings-interactive');
  const session = await digest(sessionId);
  await office.hook('UserPromptSubmit');
  await office.hook('Stop');
  await office.hook('PreToolUse', {...tool, tool_name: 'Read'});
  await office.hook('PostToolUse', {...tool, tool_name: 'Read'});
  await office.adapter('idle-interactive', session, '1');
  assert.equal((await office.publicBot()).status, 'thinking');
  await office.hook('Stop', {stop_hook_active: true});
  assert.deepEqual(office.statuses(), ['thinking', 'done', 'thinking', 'done']);
  assert.equal((await office.snapshot()).turn, 2);
});

test('interactive lock timeout fails one turn while the same TUI can complete a later turn', async t => {
  const office = await fixture(t, 'settings-interactive');
  await office.hook('UserPromptSubmit');
  const lockOwner = new DatabaseSync(join(office.dir, 'lock.sqlite'));
  try {
    lockOwner.exec('BEGIN IMMEDIATE');
    assert.equal((await office.invoke('PreToolUse', tool)).code, 1);
  } finally {
    lockOwner.close();
  }
  await office.hook('Stop');
  await office.hook('UserPromptSubmit');
  await office.hook('Stop');
  assert.deepEqual(office.statuses(), ['thinking', 'error', 'thinking', 'done']);
});
