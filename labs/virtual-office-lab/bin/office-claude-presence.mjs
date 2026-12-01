#!/usr/bin/env node
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {constants, lstat, open} from 'node:fs/promises';
import {constants as osConstants, homedir} from 'node:os';
import {dirname, join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';

const claudeHook = fileURLToPath(new URL('./office-claude.mjs', import.meta.url));

async function metadata(path) {
  // Native session files are atomically replaced. Ignore partial writes, pipes
  // and symlinks, and never search other PIDs, working directories or transcripts.
  let handle;
  try {
    handle = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    const stat = await handle.stat();
    if (!stat.isFile() || stat.uid !== process.getuid() || stat.size > 65536) return;
    if (stat.mode & 0o022) {
      // Claude may create 0664 files inside its owner-only sessions directory.
      const parent = await lstat(dirname(path));
      if (!parent.isDirectory() || parent.uid !== process.getuid() || (parent.mode & 0o077)) return;
    }
    const data = Buffer.alloc(stat.size + 1);
    const {bytesRead} = await handle.read(data);
    if (bytesRead !== stat.size) return;
    return JSON.parse(data.toString('utf8', 0, bytesRead));
  } catch {
    // At startup, during a replacement or after exit the file can be absent.
  } finally {
    await handle?.close();
  }
}

export function observePresence(graceMs = 1500) {
  let active;
  let idleSince;
  return (native, state, now) => {
    if (!native || !['busy', 'waiting', 'idle'].includes(native.status) || typeof native.sessionId !== 'string') {
      active = undefined;
      idleSince = undefined;
      return;
    }
    const session = createHash('sha256').update(native.sessionId).digest('hex');
    const running = state?.interactive === true && state.phase === 'running' &&
      state.session === session && Number.isSafeInteger(state.turn) && state.turn > 0;
    if (native.status === 'busy' || native.status === 'waiting') {
      idleSince = undefined;
      active = running ? {session, turn: state.turn} : undefined;
      return;
    }
    if (!active || !running || session !== active.session || state.turn !== active.turn) {
      active = undefined;
      idleSince = undefined;
      return;
    }
    idleSince ??= now;
    if (now - idleSince < graceMs) return;
    const interrupted = active;
    active = undefined;
    return interrupted;
  };
}

function waitForChild(child) {
  return new Promise(resolve => {
    child.once('error', () => resolve(127));
    child.once('close', (code, signal) => resolve(code ?? (128 + (osConstants.signals[signal] ?? 0))));
  });
}

async function monitor(dir, pid, signal) {
  const root = process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
  const nativePath = join(root, 'sessions', `${pid}.json`);
  const statePath = join(dir, 'state.json');
  const observe = observePresence();
  while (!signal.aborted) {
    const native = await metadata(nativePath);
    const state = native?.pid === pid ? await metadata(statePath) : undefined;
    const result = observe(state ? native : undefined, state, performance.now());
    if (result && !signal.aborted) {
      // The hook rechecks the digest, phase and generation under its normal lock.
      const notifier = spawn(process.execPath, [claudeHook, 'idle-interactive', dir, result.session, String(result.turn)],
        {stdio: ['ignore', 'ignore', 'inherit']});
      await waitForChild(notifier);
    }
    try { await delay(100, undefined, {signal}); }
    catch (error) { if (!signal.aborted) throw error; }
  }
}

async function run([dir, separator, binary, ...args]) {
  if (!dir || separator !== '--' || !binary) throw new Error('invalid interactive launch');
  const child = spawn(binary, args, {stdio: 'inherit'});
  const closed = waitForChild(child);
  const controller = new AbortController();
  // The host and supervisor share the foreground TTY/process group. Forward
  // directly targeted termination as well. Keyboard input stays with the host.
  const signals = ['SIGTERM', 'SIGHUP', 'SIGINT'];
  const handlers = signals.map(signal => () => child.kill(signal));
  signals.forEach((s, i) => process.on(s, handlers[i]));
  const watching = child.pid ? monitor(dir, child.pid, controller.signal).catch(() => {
    console.error('office: interactive interruption observation unavailable');
  }) : undefined;
  try { return await closed; }
  finally {
    controller.abort();
    await watching;
    signals.forEach((s, i) => process.off(s, handlers[i]));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run(process.argv.slice(2)).then(code => { process.exitCode = code; }).catch(() => {
    console.error('office: unable to run the interactive host');
    process.exitCode = 125;
  });
}
