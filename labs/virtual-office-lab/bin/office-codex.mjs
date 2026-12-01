#!/usr/bin/env node
import {spawn} from 'node:child_process';
import {Transform, Writable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';
import {officeUrl, readToken, run as report} from './office-report.mjs';

// Value-taking exec options let us distinguish a prompt or subcommand from an option value.
const valueOptions = new Set([
  '-c', '--config', '--enable', '--disable', '--remote', '--remote-auth-token-env',
  '-i', '--image', '-m', '--model', '--local-provider', '-p', '--profile', '-s', '--sandbox',
  '-C', '--cd', '--add-dir', '--thread-source', '--cyber-access-program', '--output-schema',
  '--color', '-o', '--output-last-message',
]);
const subcommands = new Set(['resume', 'fork', 'review', 'help']);
const maxEventBytes = 1024 * 1024;
const maxOpenItems = 128;
const activity = new Map([
  ['command_execution', 'terminal'], ['file_change', 'coding'], ['web_search', 'browsing'],
]);
const withStatus = new Set(['command_execution', 'file_change', 'mcp_tool_call', 'collab_tool_call']);
const usageFields = ['input_tokens', 'cached_input_tokens', 'output_tokens', 'reasoning_output_tokens'];
const object = value => Boolean(value && typeof value === 'object' && !Array.isArray(value));
const identifier = value => typeof value === 'string' && value.length > 0 && value.length <= 256;

function observe(emit) {
  let phase = 'new';
  let failed = false;
  const openItems = new Map();
  const invalid = () => { throw new Error('invalid Codex event'); };
  return {
    record(event) {
      switch (event?.type) {
        case 'thread.started':
          if (phase !== 'new' || !identifier(event.thread_id)) invalid();
          phase = 'thread';
          return;
        case 'turn.started':
          if (phase !== 'thread') invalid();
          phase = 'turn';
          if (!failed) emit('thinking');
          return;
        case 'turn.completed':
          if (phase !== 'turn' || openItems.size || !object(event.usage) ||
            !usageFields.every(field => Number.isSafeInteger(event.usage[field]) && event.usage[field] >= 0)) invalid();
          phase = 'completed';
          return;
        case 'error':
        case 'turn.failed':
          failed = true;
          return;
        case 'item.started':
        case 'item.updated':
        case 'item.completed':
          break;
        default:
          invalid();
      }

      const {item, type} = event;
      if (!object(item) || !identifier(item.id) || !identifier(item.type)) invalid();
      // Startup warnings and model reroutes share this native item type. The lag
      // warning explicitly signals lost observations, so it invalidates a turn.
      if (type === 'item.completed' && item.type === 'error') {
        if (typeof item.message !== 'string') invalid();
        if (/^in-process app-server event stream lagged; dropped \d+ events$/u.test(item.message)) failed = true;
        return;
      }
      if (phase !== 'turn') invalid();
      const started = openItems.get(item.id);
      if (started && started !== item.type) invalid();
      if (type === 'item.started') {
        if (started || openItems.size >= maxOpenItems) invalid();
        openItems.set(item.id, item.type);
      } else if (type === 'item.updated') {
        if (!started) invalid();
      } else {
        openItems.delete(item.id);
      }
      if (withStatus.has(item.type)) {
        if (type === 'item.completed') {
          if (!['completed', 'failed', 'declined'].includes(item.status)) invalid();
        } else if (item.status !== 'in_progress') invalid();
      }
      const status = activity.get(item.type);
      const completionOnly = type === 'item.completed' && !started && item.status !== 'declined';
      if (status && !failed && (type === 'item.started' || completionOnly)) emit(status);
    },
    completed: () => !failed && phase === 'completed',
  };
}

function inspect(observation) {
  // Retain at most one record. Private stdout is forwarded even if parsing fails.
  const record = Buffer.alloc(maxEventBytes);
  const decode = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true});
  let length = 0;
  let failed = false;
  const stream = new Transform({
    transform(chunk, encoding, callback) {
      let start = 0;
      try {
        while (!failed && start < chunk.length) {
          const newline = chunk.indexOf(10, start);
          const end = newline === -1 ? chunk.length : newline;
          if (length + end - start > record.length) {
            failed = true;
            break;
          }
          length += chunk.copy(record, length, start, end);
          if (newline === -1) break;
          observation.record(JSON.parse(decode.decode(record.subarray(0, length))));
          length = 0;
          start = newline + 1;
        }
      } catch {
        failed = true;
      }
      callback(null, chunk);
    },
  });
  return {stream, completed: () => !failed && length === 0 && observation.completed()};
}

async function execute(args, env, output, observation, cancellation) {
  const childEnv = Object.fromEntries(Object.entries(env).filter(([key]) => !key.toUpperCase().startsWith('OFFICE_')));
  const grouped = process.platform !== 'win32';
  const inspector = inspect(observation);
  let child;
  try {
    child = spawn('codex', ['exec', '--json', ...args], {
      env: childEnv, stdio: ['inherit', 'pipe', 'inherit'], shell: false, detached: grouped,
    });
  } catch {
    return {exitCode: 127, completed: false};
  }
  let stopTimer;
  const stopOutput = new AbortController();
  const kill = signal => {
    try {
      if (grouped && child.pid) process.kill(-child.pid, signal);
      else child.kill(signal);
    } catch (error) {
      // The process group may already have exited.
      if (error.code !== 'ESRCH') stopOutput.abort();
    }
  };
  const stop = () => {
    kill(cancellation.reason);
    stopTimer = setTimeout(() => {
      kill('SIGKILL');
      stopOutput.abort();
    }, 5000);
  };
  cancellation.addEventListener('abort', stop, {once: true});
  if (cancellation.aborted) stop();
  let startFailed = false;
  const closed = new Promise(resolve => {
    child.once('error', () => { startFailed = true; });
    child.once('exit', () => {
      if (cancellation.aborted && grouped) kill('SIGKILL');
    });
    child.once('close', (code, signal) => resolve(startFailed ? 127 : signal ? 128 : code ?? 127));
  });
  // Forward with backpressure without letting the pipeline close caller stdout.
  const local = new Writable({write: (chunk, encoding, callback) => output.write(chunk, encoding, callback)});
  const outputError = error => local.destroy(error);
  output.on('error', outputError);
  const forwarded = pipeline(child.stdout, inspector.stream, local, {signal: stopOutput.signal})
    .then(() => true, () => { kill('SIGKILL'); return false; });
  try {
    const [exitCode, outputOk] = await Promise.all([closed, forwarded]);
    return {exitCode, completed: outputOk && inspector.completed()};
  } finally {
    clearTimeout(stopTimer);
    output.off('error', outputError);
    cancellation.removeEventListener('abort', stop);
  }
}

function send(status, env) {
  const deadline = AbortSignal.timeout(4000);
  return report(['codex', status, 'Codex CLI lifecycle'], env,
    (url, init) => fetch(url, {...init, signal: AbortSignal.any([deadline, init.signal])}),
    milliseconds => delay(milliseconds, undefined, {signal: deadline}));
}

function execArgs([separator, ...args]) {
  const invalid = () => { throw new Error('usage: office-codex -- [CODEX_EXEC_OPTIONS...] [PROMPT]'); };
  if (separator !== '--') invalid();
  let value = false;
  let positional = false;
  for (const arg of args) {
    if (arg === '--') break;
    if (arg === '--help' || arg === '--version' || /^-[hV]+$/u.test(arg)) invalid();
    if (value) {
      value = false;
    } else if (valueOptions.has(arg)) {
      value = true;
    } else if (!positional && (arg === '-' || !arg.startsWith('-'))) {
      if (subcommands.has(arg)) invalid();
      positional = true;
    }
  }
  return args;
}

export async function run(argv, env = process.env, output = process.stdout) {
  const args = execArgs(argv);
  const reporterEnv = {OFFICE_URL: officeUrl(env.OFFICE_URL), OFFICE_TOKEN: await readToken(env)};
  const cancellation = new AbortController();
  let finishing = false;
  const interrupt = () => { if (!finishing) cancellation.abort('SIGINT'); };
  const terminate = () => { if (!finishing) cancellation.abort('SIGTERM'); };
  process.on('SIGINT', interrupt);
  process.on('SIGTERM', terminate);
  try {
    // Each observed activity is sent once per turn. The bounded queue leaves
    // room in the API quota for the final update and cannot reorder it.
    const seen = new Set();
    let pending = Promise.resolve();
    let reportFailed = false;
    const emit = status => {
      if (seen.has(status)) return;
      seen.add(status);
      pending = pending.then(async () => {
        if (cancellation.signal.aborted || reportFailed) return;
        try {
          await send(status, reporterEnv);
        } catch {
          reportFailed = true;
        }
      });
    };
    const observation = observe(emit);
    const {exitCode: childCode, completed} = await execute(args, env, output, observation, cancellation.signal);
    await pending;
    finishing = true;
    const exitCode = cancellation.signal.aborted ? (cancellation.signal.reason === 'SIGINT' ? 130 : 143)
      : childCode || (!completed ? 1 : reportFailed ? 125 : 0);
    try {
      await send(exitCode === 0 ? 'done' : 'error', reporterEnv);
      return {exitCode, reported: true, reportFailed};
    } catch {
      return {exitCode: exitCode || 125, reported: false, reportFailed: true};
    }
  } finally {
    process.off('SIGINT', interrupt);
    process.off('SIGTERM', terminate);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run(process.argv.slice(2)).then(result => {
    if (result.reportFailed) console.error('office-codex: lifecycle report failed; public state may be stale');
    if (result.exitCode === 1 && result.reported) console.error('office-codex: a clean turn could not be verified');
    process.exitCode = result.exitCode;
  }).catch(() => {
    console.error('office-codex: check invocation and reporter configuration');
    process.exitCode = 125;
  });
}
