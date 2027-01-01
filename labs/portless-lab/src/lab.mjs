import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, rm, readFile } from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

export const labDirectory = fileURLToPath(new URL('../', import.meta.url));
const cliPath = path.join(labDirectory, 'node_modules/portless/dist/cli.js');
const serverPath = path.join(labDirectory, 'src/server.mjs');

export function highPort(value) {
  if (!/^\d+$/.test(String(value))) throw new Error('Proxy port must be an integer');
  const number = Number(value);
  if (number < 1024 || number > 65535) throw new Error('Proxy port must be between 1024 and 65535');
  return number;
}

export async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const port = server.address().port;
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

export function isolatedEnvironment(stateDirectory, proxyPort, original = process.env) {
  const env = Object.fromEntries(Object.entries(original).filter(([key]) =>
    key !== 'PORTLESS' && !key.startsWith('PORTLESS_') && !['HOST', 'PORT'].includes(key)));
  return {
    ...env,
    PORTLESS_STATE_DIR: stateDirectory,
    PORTLESS_PORT: String(highPort(proxyPort)),
    PORTLESS_HTTPS: '0', PORTLESS_SYNC_HOSTS: '0', PORTLESS_LAN: '0',
    PORTLESS_BIND_ALL: '0', PORTLESS_UNPRIVILEGED: '0', PORTLESS_WILDCARD: '0',
    PORTLESS_TLD: 'localhost', PORTLESS_QUIET: '1', NO_COLOR: '1',
  };
}

function spawnOwned(command, args, options) {
  const child = spawn(command, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'] });
  const handle = { child, stdout: '', stderr: '', closed: false, code: null, signal: null, error: null, cleanupFailure: null };
  child.stdout.on('data', (chunk) => { handle.stdout = (handle.stdout + chunk).slice(-65536); });
  child.stderr.on('data', (chunk) => { handle.stderr = (handle.stderr + chunk).slice(-65536); });
  child.on('error', (error) => { handle.error = error; });
  child.once('exit', (code, signal) => {
    Object.assign(handle, { code, signal });
    if (signal === 'SIGKILL') markUnverifiedCleanup(handle);
  });
  handle.exit = new Promise((resolve) => child.once('close', (code, signal) => {
    Object.assign(handle, { closed: true, code, signal });
    resolve(handle);
  }));
  return handle;
}

function describe(handle) {
  return handle.error?.message ?? `exit=${handle.code} signal=${handle.signal}\n${handle.stderr}\n${handle.stdout}`;
}

export async function poll(check, { timeout = 10000, process: handle, description = 'condition' } = {}) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (handle?.closed) throw new Error(`${description}: ${describe(handle)}`);
    const result = await check();
    if (result) return result;
    await delay(50);
  }
  throw new Error(`Timed out waiting for ${description}${handle ? `\n${describe(handle)}` : ''}`);
}

function markUnverifiedCleanup(handle) {
  handle.cleanupFailure ??= new Error(`Owned process ${handle.child.pid} needed or received SIGKILL; descendant shutdown is unverified; state retained at ${handle.workspace}`);
  return handle.cleanupFailure;
}

async function stopOwned(handle) {
  if (handle.cleanupFailure) throw handle.cleanupFailure;
  if (handle.closed) return;
  handle.child.kill('SIGTERM');
  const exited = await Promise.race([handle.exit.then(() => true), delay(8000, false, { ref: false })]);
  if (handle.cleanupFailure) throw handle.cleanupFailure;
  if (exited) return;
  // The wrapper and its backend may have separate process groups. Killing only
  // the wrapper cannot prove the backend stopped, even if its close event fires.
  const failure = markUnverifiedCleanup(handle);
  handle.child.kill('SIGKILL');
  await Promise.race([handle.exit, delay(2000, undefined, { ref: false })]);
  throw failure;
}

export function request(proxyPort, hostname, requestPath = '/info', method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1', port: proxyPort, path: requestPath, method,
      headers: { Host: `${hostname}:${proxyPort}` }, agent: false,
    }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { body += chunk; });
      res.on('error', reject);
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.setTimeout(1500, () => req.destroy(new Error('HTTP probe timed out')));
    req.once('error', reject);
    req.end();
  });
}

async function probe(proxyPort, hostname, requestPath, expected) {
  try {
    const response = await request(proxyPort, hostname, requestPath);
    return expected(response) ? response : false;
  } catch (error) {
    if (['ECONNREFUSED', 'ECONNRESET'].includes(error.code)) return false;
    throw error;
  }
}

export async function createLab({ proxyPort, baseEnvironment = process.env } = {}) {
  const version = JSON.parse(await readFile(path.join(labDirectory, 'node_modules/portless/package.json'), 'utf8')).version;
  if (version !== '0.19.0') throw new Error(`Expected portless 0.19.0; found ${version}`);
  const port = highPort(proxyPort ?? await freePort());
  // Portless may chmod its state directory to 0755. The owned parent stays 0700.
  const root = await mkdtemp(path.join(os.tmpdir(), 'portless-lab-'));
  const stateDirectory = path.join(root, 'state');
  await mkdir(stateDirectory, { mode: 0o700 });
  const env = isolatedEnvironment(stateDirectory, port, baseEnvironment);
  const owned = [];
  const appHandles = new Set();
  let closed = false;
  let closing;
  const spawnCli = (args, cwd = labDirectory) => {
    if (closed) throw new Error('Lab is closed');
    const handle = spawnOwned(process.execPath, [cliPath, ...args], { cwd, env });
    handle.workspace = root;
    owned.push(handle);
    return handle;
  };
  const close = () => {
    if (closing) return closing;
    closed = true;
    closing = (async () => {
      const failures = [];
      for (const handle of owned.toReversed()) {
        try { await stopOwned(handle); } catch (error) { failures.push(error); }
      }
      if (failures.length) throw new AggregateError(failures, `Cleanup could not confirm descendant shutdown; state retained at ${root}`);
      await rm(root, { recursive: true, force: false });
    })();
    return closing;
  };
  const run = async (args, { cwd = labDirectory, allowFailure = false } = {}) => {
    const handle = spawnCli(args, cwd);
    const completed = await Promise.race([handle.exit.then(() => true), delay(10000, false, { ref: false })]);
    if (!completed) {
      await stopOwned(handle);
      throw new Error(`Portless command timed out: ${args.join(' ')}`);
    }
    if (handle.code !== 0 && !allowFailure) throw new Error(`Portless command failed: ${describe(handle)}`);
    return { code: handle.code, stdout: handle.stdout, stderr: handle.stderr };
  };
  try {
    const proxy = spawnCli(['proxy', 'start', '--foreground', '--no-tls', '--port', String(port)]);
    await poll(() => probe(port, 'localhost', '/', (response) => response.headers['x-portless'] === '1'), {
      process: proxy, description: 'owned Portless proxy',
    });
    // The PID file proves this isolated state belongs to our process, not another proxy on that port.
    const proxyPid = Number((await readFile(path.join(stateDirectory, 'proxy.pid'), 'utf8')).trim());
    if (proxyPid !== proxy.child.pid) throw new Error('Proxy state is not owned by this lab');
    return {
      root, stateDirectory, proxyPort: port, env, proxy, owned, run, close,
      request: (hostname, requestPath, method) => request(port, hostname, requestPath, method),
      async startApp(name, { cwd = labDirectory, worktree = false, app = name } = {}) {
        if (!/^[a-z0-9.-]+$/.test(name)) throw new Error('Invalid app name');
        const args = ['run', '--name', name, '--no-stdin'];
        if (!worktree) args.push('--no-worktree');
        args.push(process.execPath, serverPath, app);
        const handle = spawnCli(args, cwd);
        appHandles.add(handle);
        try {
          const lookup = JSON.parse((await run(['get', name, '--json', ...(!worktree ? ['--no-worktree'] : [])], { cwd })).stdout);
          const hostname = new URL(lookup.url).hostname;
          await poll(async () => {
            const { routes } = JSON.parse((await run(['list', '--json'])).stdout);
            return routes.some((route) => route.hostname === hostname && route.pid === handle.child.pid);
          }, { process: handle, description: `owned route for ${name}` });
          const response = await poll(() => probe(port, hostname, '/health', (r) => r.status === 200), {
            process: handle, description: `app ${name}`,
          });
          return Object.assign(handle, { hostname, url: lookup.url, info: JSON.parse(response.body) });
        } catch (error) {
          await stopOwned(handle);
          throw error;
        }
      },
      async stopApp(handle) {
        if (!appHandles.has(handle)) throw new Error('Not an app owned by this lab');
        await stopOwned(handle);
        await poll(async () => {
          const { routes } = JSON.parse((await run(['list', '--json'])).stdout);
          return !routes.some((route) => route.hostname === handle.hostname);
        }, { description: `route removal for ${handle.hostname}` });
      },
    };
  } catch (error) {
    try { await close(); } catch (cleanupError) {
      throw new AggregateError([error, cleanupError], 'Lab startup and cleanup failed');
    }
    throw error;
  }
}
