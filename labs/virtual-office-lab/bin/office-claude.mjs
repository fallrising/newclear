#!/usr/bin/env node
import {createHash} from 'node:crypto';
import {lstat, readFile, rename, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import {officeUrl, readToken, run as report} from './office-report.mjs';

const events = [
  'UserPromptSubmit', 'PreToolUse', 'PermissionRequest', 'PermissionDenied',
  'PostToolUse', 'PostToolUseFailure', 'Stop', 'StopFailure', 'SessionEnd',
];
const toolStatus = new Map([
  ['Bash', 'terminal'], ['PowerShell', 'terminal'],
  ['Edit', 'coding'], ['Write', 'coding'], ['NotebookEdit', 'coding'],
  ['WebFetch', 'browsing'], ['WebSearch', 'browsing'],
]);
const reportTimeoutMs = 4000;
const lockTimeoutMs = 5000;
const hookTimeoutSeconds = 12;
const maxHookBytes = 1024 * 1024;
const maxPendingTools = 64;

async function privateDir(directory) {
  const path = resolve(directory);
  const stat = await lstat(path);
  if (!stat.isDirectory() || (stat.mode & 0o077) || stat.uid !== process.getuid()) {
    throw new Error('an owner-only settings directory is required');
  }
  return path;
}

async function setup(dir, agentId, env) {
  const roster = JSON.parse(await readFile(new URL('../roster.json', import.meta.url), 'utf8'));
  if (!roster.bots.some(bot => bot.id === agentId) || !env.OFFICE_TOKEN_FILE) {
    throw new Error('use a roster alias and token file');
  }
  const target = {agentId, origin: officeUrl(env.OFFICE_URL), tokenFile: resolve(env.OFFICE_TOKEN_FILE)};
  await readToken({OFFICE_TOKEN_FILE: target.tokenFile});

  const hooks = {};
  for (const event of events) {
    hooks[event] = [{hooks: [{
      type: 'command', command: process.execPath,
      args: ['--disable-warning=ExperimentalWarning', fileURLToPath(import.meta.url), 'hook', dir, event],
      timeout: hookTimeoutSeconds, onFailure: 'continue',
    }]}];
  }
  const options = {mode: 0o600, flag: 'wx'};
  await writeFile(join(dir, 'target.json'), JSON.stringify(target), options);
  await writeFile(join(dir, 'state.json'), JSON.stringify({
    session: null, phase: 'idle', failed: false, publishing: false, pending: [], reported: null,
  }), options);
  await writeFile(join(dir, 'lock.sqlite'), '', options);
  await writeFile(join(dir, 'settings.json'), `${JSON.stringify({hooks}, null, 2)}\n`, options);
}

function digestId(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/u.test(value)) {
    throw new Error('invalid native identifier');
  }
  return createHash('sha256').update(value).digest('hex');
}

async function readEvent(event, input) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of input) {
    bytes += chunk.length;
    if (bytes > maxHookBytes) throw new Error('hook input exceeds limit');
    chunks.push(chunk);
  }
  const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (payload?.hook_event_name !== event) throw new Error('unexpected hook event');
  const session = digestId(payload.session_id);
  if (payload.agent_id) return null;

  const observed = {session, event, status: toolStatus.get(payload.tool_name)};
  if (event === 'PreToolUse' || event === 'PostToolUse') observed.tool = digestId(payload.tool_use_id);
  if (event === 'PreToolUse' && ['Bash', 'PowerShell', 'Agent'].includes(payload.tool_name)) {
    observed.background = payload.tool_input?.run_in_background === true;
  }
  if (event === 'Stop') observed.background = Boolean(payload.background_tasks?.length);
  if (event === 'SessionEnd') observed.normalExit = payload.reason === 'other';
  return observed;
}

function update(state, observation, lockTimedOut) {
  if (state.phase === 'closed') return null;
  if (!observation) {
    if (state.phase === 'idle') return null;
    state.failed = true;
    return 'error';
  }
  const {session, event, tool, status, background, normalExit} = observation;
  if (state.session && state.session !== session) return null;
  if (event === 'UserPromptSubmit') {
    Object.assign(state, {session, phase: 'running', failed: lockTimedOut, pending: [], reported: null});
    return lockTimedOut ? 'error' : 'thinking';
  }
  if (state.phase === 'idle') return null;
  if (lockTimedOut) state.failed = true;
  if (event === 'SessionEnd') {
    const finished = normalExit && state.phase === 'stopped' && !state.failed;
    state.phase = 'closed';
    state.pending = [];
    return finished ? 'done' : 'error';
  }
  if (event === 'Stop') {
    // Other Stop hooks may continue the turn. Only SessionEnd confirms completion.
    state.phase = 'stopped';
    if (state.pending.length || background) state.failed = true;
    return state.failed ? 'error' : null;
  }
  state.phase = 'running';

  switch (event) {
    case 'PreToolUse':
      if (background || state.pending.length >= maxPendingTools) state.failed = true;
      else if (!state.pending.includes(tool)) state.pending.push(tool);
      return state.failed ? 'error' : status;
    case 'PermissionRequest':
      return state.failed ? 'error' : 'needs-you';
    case 'PostToolUse':
      if (!state.pending.includes(tool)) state.failed = true;
      state.pending = state.pending.filter(id => id !== tool);
      return state.failed ? 'error' : state.reported === 'needs-you' ? 'thinking' : null;
    case 'PermissionDenied':
    case 'PostToolUseFailure':
    case 'StopFailure':
      state.failed = true;
      return 'error';
  }
}

function faultPath(dir, session) {
  return join(dir, `lock-timeout-${session}`);
}

async function hasFault(dir, session) {
  if (!session) return false;
  try {
    await lstat(faultPath(dir, session));
    return true;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return false;
  }
}

async function handle(dir, observation) {
  const statePath = join(dir, 'state.json');
  const lock = new DatabaseSync(join(dir, 'lock.sqlite'));
  try {
    // A reserved SQLite write lock serializes callbacks and is released on process exit.
    try {
      lock.exec(`PRAGMA busy_timeout=${lockTimeoutMs}; BEGIN IMMEDIATE`);
    } catch (error) {
      if ((error.errcode & 0xff) === 5) { // SQLITE_BUSY, including its extended codes.
        // The atomic snapshot also identifies the bound session for malformed payloads.
        const session = observation?.session ?? JSON.parse(await readFile(statePath, 'utf8')).session;
        if (session) {
          try {
            await writeFile(faultPath(dir, session), '', {mode: 0o600, flag: 'wx'});
          } catch (faultError) {
            if (faultError.code !== 'EEXIST') throw faultError;
          }
        }
      }
      throw error;
    }
    const tempStatePath = join(dir, 'next-state.json');
    const state = JSON.parse(await readFile(statePath, 'utf8'));
    async function save() {
      await writeFile(tempStatePath, JSON.stringify(state), {mode: 0o600});
      await rename(tempStatePath, statePath);
    }
    if (state.publishing) state.failed = true;
    const lockTimedOut = await hasFault(dir, state.session ?? observation?.session);
    const status = update(state, observation, lockTimedOut);
    state.publishing = Boolean(status && status !== state.reported);
    await save();
    if (!state.publishing) return;

    const {agentId, origin, tokenFile} = JSON.parse(await readFile(join(dir, 'target.json'), 'utf8'));
    const env = {OFFICE_URL: origin, OFFICE_TOKEN_FILE: tokenFile};
    const deadline = AbortSignal.timeout(reportTimeoutMs);
    const fetchWithinDeadline = (url, init) => fetch(url, {
      ...init, signal: AbortSignal.any([init.signal, deadline]),
    });
    try {
      await report([agentId, status, 'Claude Code lifecycle'], env, fetchWithinDeadline,
        ms => delay(ms, undefined, {signal: deadline}));
    } catch (error) {
      // An incomplete observation must not subsequently look like a clean turn.
      state.failed = true;
      state.publishing = false;
      await save();
      throw error;
    }
    state.reported = status;
    state.publishing = false;
    await save();
  } finally {
    lock.close();
  }
}

async function main([command, directory, value, ...extra]) {
  if (!directory || !value || extra.length) throw new Error('invalid arguments');
  const dir = await privateDir(directory);
  if (command === 'settings') return setup(dir, value, process.env);
  if (command !== 'hook' || !events.includes(value)) throw new Error('invalid arguments');

  let observation;
  try {
    observation = await readEvent(value, process.stdin);
  } catch (error) {
    await handle(dir, null);
    throw error;
  }
  if (observation) await handle(dir, observation);
}

main(process.argv.slice(2)).catch(() => {
  console.error('office-claude failed; check session setup and reporter availability');
  process.exitCode = 1;
});
