#!/usr/bin/env node
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp, rm, stat} from 'node:fs/promises';
import {createConnection, createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {isAbsolute, join, resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';
import {officeUrl, readToken, run as report} from './office-report.mjs';
import {inspectWebSocket, observeTurns} from '../src/codex-interactive-events.mjs';

const configKeys = new Map([
  ['-m', 'model'], ['--model', 'model'], ['-s', 'sandbox_mode'], ['--sandbox', 'sandbox_mode'],
  ['-a', 'approval_policy'], ['--ask-for-approval', 'approval_policy'],
]);
const overrides = new Set(['-c', '--config', '--enable', '--disable']);
const switches = new Set(['--no-alt-screen', '--strict-config', '--search']);
const subcommands = new Set(('agents exec e review login logout mcp plugin app-server remote-control completion ' +
  'update doctor sandbox debug apply a resume queue archive delete migrate-rollouts migrate-nfs-db ' +
  'unarchive fork cloud exec-server features help').split(' '));
const signals = new Map([['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]);

export function invocation([separator, binary, ...args]) {
  const invalid = () => { throw new Error('expected a fresh local Codex TUI invocation'); };
  if (separator !== '--' || !binary || !isAbsolute(binary)) invalid();
  const backend = [];
  let cwd = process.cwd();
  let haveDir = false;
  let havePrompt = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--') {
      if (args.length - i > (havePrompt ? 1 : 2)) invalid();
      break;
    }
    const match = /^(--[^=]+|-[cmasC])(?:=?(.+))?$/us.exec(arg);
    const option = match?.[1];
    if (switches.has(arg)) {
      if (arg === '--strict-config') backend.push(arg);
      if (arg === '--search') backend.push('-c', 'web_search="live"');
    } else if (overrides.has(option) || configKeys.has(option) || ['-C', '--cd'].includes(option)) {
      const value = match[2] ?? args[++i];
      if (!value || value.startsWith('-')) invalid();
      if (overrides.has(option)) backend.push(option, value);
      else if (configKeys.has(option)) backend.push('-c', `${configKeys.get(option)}=${JSON.stringify(value)}`);
      else {
        haveDir = true;
        cwd = resolve(value);
      }
    } else if (arg.startsWith('-') || havePrompt || subcommands.has(arg)) {
      invalid();
    } else {
      havePrompt = true;
    }
  }
  return {binary, args: haveDir ? args : ['--cd', cwd, ...args], cwd, backend};
}

function child(binary, args, settings) {
  const subprocess = spawn(binary, args, settings);
  const closed = new Promise(resolve => {
    subprocess.once('error', () => resolve(127));
    subprocess.once('close', (code, signal) => resolve(signal ? signals.get(signal) ?? 128 : code ?? 127));
  });
  return {subprocess, closed};
}

function kill(subprocess, signal, group = false) {
  if (!subprocess?.pid || subprocess.exitCode !== null || subprocess.signalCode !== null) return;
  if (group) {
    try {
      process.kill(-subprocess.pid, signal);
    } catch (error) {
      if (error.code !== 'ESRCH') throw error;
    }
  } else {
    subprocess.kill(signal);
  }
}

async function stop(backend) {
  if (!backend) return;
  kill(backend.subprocess, 'SIGTERM', true);
  await Promise.race([backend.closed, delay(2500, undefined, {ref: false})]);
  kill(backend.subprocess, 'SIGKILL', true);
  await backend.closed;
}

export function createPublisher(send) {
  const queue = [];
  const failedTurns = new WeakSet();
  const closing = new AbortController();
  let pending;
  let failed = false;
  const drain = async () => {
    while (queue.length && !closing.signal.aborted) {
      const {status, scope} = queue.shift();
      const deadline = AbortSignal.any([AbortSignal.timeout(4000), closing.signal]);
      try {
        await send(status === 'done' && failedTurns.has(scope) ? 'error' : status, deadline);
      } catch {
        failedTurns.add(scope);
        failed = true;
      }
    }
    pending = undefined;
  };
  return {
    emit(status, scope) {
      const previous = queue.at(-1);
      if (previous?.status === status && previous.scope === scope) return;
      if (queue.length === 8) {
        failedTurns.add(queue.shift().scope);
        failed = true;
      }
      queue.push({status, scope});
      pending ??= Promise.resolve().then(drain);
    },
    async finish() {
      const timeout = setTimeout(() => closing.abort(), 4500).unref();
      try {
        await pending;
        return failed || queue.length > 0;
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}

function relay(listenPath, targetPath, events, onInvalid) {
  let client;
  let server;
  let closing = false;
  const listener = createServer(socket => {
    if (client) {
      socket.destroy();
      return;
    }
    client = socket;
    server = createConnection(targetPath);
    client.on('data', inspectWebSocket(true, events.client, onInvalid));
    server.on('data', inspectWebSocket(false, events.server, onInvalid));
    client.on('error', onInvalid);
    server.on('error', onInvalid);
    client.once('close', () => {
      events.end();
      server.destroy();
    });
    server.once('close', () => {
      events.end();
      client.destroy();
    });
    client.pipe(server).pipe(client);
  });
  listener.on('error', () => { if (!closing) onInvalid(); });
  listener.listen(listenPath);
  return {
    ready: once(listener, 'listening'),
    close() {
      closing = true;
      client?.destroy();
      server?.destroy();
      listener.close();
    },
  };
}

async function awaitSocket(path, backend, signal) {
  const ready = async () => {
    for (;;) {
      signal.throwIfAborted();
      try {
        // The native Unix listener publishes a symlink to its protected socket.
        if ((await stat(path)).isSocket()) return true;
        throw new Error('unexpected app-server socket');
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      await delay(50, undefined, {signal});
    }
  };
  const cancel = new AbortController();
  signal = AbortSignal.any([signal, cancel.signal, AbortSignal.timeout(10000)]);
  try {
    if (!await Promise.race([backend.closed.then(() => false), ready()])) throw new Error('app-server startup failed');
  } finally {
    cancel.abort();
  }
}

export async function run(argv, env = process.env) {
  const {binary, args, cwd, backend: config} = invocation(argv);
  const reporterEnv = {OFFICE_URL: officeUrl(env.OFFICE_URL), OFFICE_TOKEN: await readToken(env)};
  const reporter = createPublisher((status, deadline) =>
    report(['codex', status, 'Codex TUI lifecycle'], reporterEnv,
      (url, init) => fetch(url, {...init, signal: AbortSignal.any([deadline, init.signal])}),
      milliseconds => delay(milliseconds, undefined, {signal: deadline})));
  const childEnv = Object.fromEntries(Object.entries(env).filter(([key]) => !key.toUpperCase().startsWith('OFFICE_')));
  const directory = await mkdtemp(join(tmpdir(), 'office-codex-'));
  const signal = new AbortController();
  let observationFailed = false;
  let backend;
  let proxy;
  let tui;
  let forceExit;
  const events = observeTurns(reporter.emit);
  const handlers = new Map([...signals.keys()].map(name => [name, () => {
    if (signal.signal.aborted) return;
    signal.abort(name);
    events.end();
    kill(tui?.subprocess, name);
    forceExit = setTimeout(() => kill(tui?.subprocess, 'SIGKILL'), 2500).unref();
  }]));
  for (const [name, handler] of handlers) process.on(name, handler);
  try {
    const upstream = join(directory, 'backend.sock');
    const socket = join(directory, 'tui.sock');
    backend = child(binary, ['app-server', ...config, '--disable', 'app_server_websocket_compression',
      '--listen', `unix://${upstream}`], {
      cwd, env: {...childEnv, CODEX_INTERNAL_APP_SERVER_REMOTE_CONTROL_DISABLED: '1'},
      detached: true, stdio: 'ignore',
    });
    await awaitSocket(upstream, backend, signal.signal);
    proxy = relay(socket, upstream, events, () => {
      observationFailed = true;
      events.end();
    });
    await proxy.ready;
    signal.signal.throwIfAborted();
    tui = child(binary, ['--remote', `unix://${socket}`, ...args], {env: childEnv, stdio: 'inherit'});
    const code = await tui.closed;
    return signals.get(signal.signal.reason) ?? code;
  } catch (error) {
    if (signal.signal.aborted) return signals.get(signal.signal.reason);
    throw error;
  } finally {
    try {
      clearTimeout(forceExit);
      proxy?.close();
      events.end();
      await stop(backend);
      await rm(directory, {recursive: true, force: true});
      const reportFailed = await reporter.finish();
      if (observationFailed || reportFailed) console.error('office-codex: observation or reporting failed; public state may be stale');
    } finally {
      for (const [name, handler] of handlers) process.off(name, handler);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run(process.argv.slice(2)).then(exitCode => {
    process.exitCode = exitCode;
  }).catch(() => {
    console.error('office-codex: check the interactive arguments, Codex version and local reporter configuration');
    process.exitCode = 125;
  });
}
