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

async function setup(dir, agentId, env, interactive) {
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
  const state = {
    session: null, phase: 'idle', failed: false, publishing: false, pending: [], reported: null,
  };
  if (interactive) Object.assign(state, {interactive: true, turn: 0});
  await writeFile(join(dir, 'state.json'), JSON.stringify(state), options);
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
  if (event === 'SessionEnd') {
    observed.normalExit = payload.reason === 'other';
    observed.switchingSession = payload.reason === 'clear' || payload.reason === 'resume';
  }
  if (event === 'PostToolUseFailure') observed.interrupted = payload.is_interrupt === true;
  return observed;
}

function finishInteractive(state, {switchingSession, exitCode}) {
  const startupFailed = state.turn === 0 && exitCode !== undefined && exitCode !== 0;
  state.failed ||= state.phase === 'running' || startupFailed;
  state.phase = switchingSession ? 'idle' : 'closed';
  state.pending = [];
  if (switchingSession) state.session = null;
  return state.failed ? 'error' : null;
}

function update(state, observation, lockTimedOut) {
  if (observation?.event === 'ProcessExit') {
    if (!state.interactive) throw new Error('an interactive session is required');
    state.failed ||= lockTimedOut;
    return finishInteractive(state, observation);
  }
  if (state.phase === 'closed') return null;
  if (!observation) {
    if (state.phase === 'idle') return null;
    state.failed = true;
    return 'error';
  }
  const {session, event, tool, status, background, normalExit, interrupted, turn} = observation;
  if (state.session && state.session !== session) return null;
  if (event === 'ObservedIdle') {
    if (!state.interactive || state.phase !== 'running' || state.turn !== turn) return null;
    // The launcher observed this turn's native busy-to-idle transition without a Stop.
    state.phase = 'stopped';
    state.failed = true;
    state.pending = [];
    return 'error';
  }
  if (event === 'UserPromptSubmit') {
    Object.assign(state, {session, phase: 'running', failed: lockTimedOut, pending: [], reported: null});
    if (state.interactive) state.turn++;
    return lockTimedOut ? 'error' : 'thinking';
  }
  if (state.phase === 'idle') return null;
  if (lockTimedOut) state.failed = true;
  if (event === 'SessionEnd') {
    if (state.interactive) return finishInteractive(state, observation);
    const finished = normalExit && state.phase === 'stopped' && !state.failed;
    state.phase = 'closed';
    state.pending = [];
    return finished ? 'done' : 'error';
  }
  if (event === 'Stop') {
    // In print mode another Stop hook may continue the response before the process exits.
    state.phase = 'stopped';
    if (state.pending.length || background || (state.interactive && state.reported === 'needs-you')) {
      state.failed = true;
    }
    if (state.failed) return 'error';
    return state.interactive ? 'done' : null;
  }

  if (state.interactive && state.phase === 'stopped') {
    if (state.failed || event === 'PostToolUse') return state.failed ? 'error' : null;
    // Other Stop hooks can resume work. Subsequent tool activity opens a new observation.
    if (event === 'PreToolUse' || event === 'PermissionRequest') state.turn++;
  }
  state.phase = 'running';

  switch (event) {
    case 'PreToolUse':
      if (background || state.pending.length >= maxPendingTools) state.failed = true;
      else if (!state.pending.includes(tool)) state.pending.push(tool);
      if (state.failed) return 'error';
      if (state.interactive && state.reported === 'needs-you') return null;
      return status ?? (state.interactive && state.reported === 'done' ? 'thinking' : null);
    case 'PermissionRequest':
      return state.failed ? 'error' : 'needs-you';
    case 'PostToolUse':
      if (!state.pending.includes(tool)) state.failed = true;
      state.pending = state.pending.filter(id => id !== tool);
      if (state.failed) return 'error';
      // PermissionRequest carries no tool ID. An unrelated parallel result may
      // arrive while the requested tool is still awaiting the user's decision.
      if (state.interactive && state.pending.length) return null;
      return state.reported === 'needs-you' ? 'thinking' : null;
    case 'PermissionDenied':
    case 'PostToolUseFailure':
    case 'StopFailure':
      state.failed = true;
      if (state.interactive && (interrupted || event === 'StopFailure')) state.phase = 'stopped';
      return 'error';
  }
}

function faultTurn(state, observation) {
  if (!state.interactive) return undefined;
  return state.turn + (observation?.event === 'UserPromptSubmit' ? 1 : 0);
}

function faultPath(dir, session, turn) {
  return join(dir, `lock-timeout-${session}${turn === undefined ? '' : `-${turn}`}`);
}

async function hasFault(dir, session, turn) {
  if (!session) return false;
  try {
    await lstat(faultPath(dir, session, turn));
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
      if ((error.errcode & 0xff) === 5 && observation?.event !== 'ObservedIdle') {
        // SQLITE_BUSY includes extended codes. A delayed presence sample can
        // belong to a prior turn, so it cannot leave a timeout marker.
        const snapshot = JSON.parse(await readFile(statePath, 'utf8'));
        const session = observation?.session ?? snapshot.session;
        if (session) {
          try {
            await writeFile(faultPath(dir, session, faultTurn(snapshot, observation)), '', {mode: 0o600, flag: 'wx'});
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
    const lockTimedOut = await hasFault(dir, state.session ?? observation?.session, faultTurn(state, observation));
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

async function main([command, directory, value, turn, ...extra]) {
  if (!directory || !value || extra.length || (turn !== undefined && command !== 'idle-interactive')) {
    throw new Error('invalid arguments');
  }
  const dir = await privateDir(directory);
  if (command === 'settings' || command === 'settings-interactive') {
    return setup(dir, value, process.env, command === 'settings-interactive');
  }
  if (command === 'finish-interactive' && /^(?:0|[1-9][0-9]{0,2})$/u.test(value) && Number(value) <= 255) {
    return handle(dir, {event: 'ProcessExit', exitCode: Number(value)});
  }
  if (command === 'idle-interactive' && /^[a-f0-9]{64}$/u.test(value) &&
      /^[1-9][0-9]*$/u.test(turn) && Number.isSafeInteger(Number(turn))) {
    return handle(dir, {event: 'ObservedIdle', session: value, turn: Number(turn)});
  }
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
