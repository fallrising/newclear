import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { access, mkdir, rm, stat, writeFile } from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import test from 'node:test';
import { createLab, freePort, highPort, isolatedEnvironment, labDirectory, poll, request } from '../src/lab.mjs';

async function occupy(port) {
  const server = net.createServer((socket) => socket.destroy());
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  return server;
}
const release = (server) => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
function running(pid) {
  try { process.kill(pid, 0); return true; } catch (error) {
    if (error.code === 'ESRCH') return false;
    throw error;
  }
}
const git = (cwd, args) => execFileSync('git', ['-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', '-C', cwd, ...args], {
  encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 10000,
  env: Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_'))),
});

test('lab environment rejects low ports and disables inherited sharing/config', () => {
  assert.throws(() => highPort('80'));
  assert.throws(() => highPort('1355oops'));
  assert.throws(() => highPort('65536'));
  const env = isolatedEnvironment('/synthetic/state', 1355, {
    HOME: '/synthetic/home', PATH: '/usr/bin', HOST: '0.0.0.0', PORT: '80',
    PORTLESS: '0', PORTLESS_FUNNEL: '1', PORTLESS_LAN: '1',
    PORTLESS_TAILSCALE: '1', PORTLESS_PREFIX: 'unexpected', PORTLESS_UNPRIVILEGED: '1',
  });
  assert.equal(env.HOME, '/synthetic/home');
  assert.equal(env.PORTLESS_HTTPS, '0');
  assert.equal(env.PORTLESS_SYNC_HOSTS, '0');
  assert.equal(env.PORTLESS_LAN, '0');
  assert.equal(env.PORTLESS_BIND_ALL, '0');
  assert.equal(env.PORTLESS_UNPRIVILEGED, '0');
  assert.equal(env.PORTLESS_TLD, 'localhost');
  for (const key of ['PORTLESS', 'HOST', 'PORT', 'PORTLESS_FUNNEL', 'PORTLESS_TAILSCALE', 'PORTLESS_PREFIX']) {
    assert.equal(env[key], undefined);
  }
});

test('real Portless routes two apps, preserves URL across port change, then removes routes', { timeout: 45000 }, async (t) => {
  const lab = await createLab();
  t.after(() => lab.close());
  assert.equal((await stat(lab.root)).mode & 0o777, 0o700);
  const web = await lab.startApp('web');
  const api = await lab.startApp('api');
  assert.notEqual(web.info.port, api.info.port);
  assert.equal(web.info.app, 'web');
  assert.equal(api.info.app, 'api');
  assert.equal(web.info.host, '127.0.0.1');
  assert.equal(api.info.host, '127.0.0.1');
  assert.equal(JSON.parse((await lab.request('web.localhost')).body).app, 'web');
  assert.equal(JSON.parse((await lab.request('api.localhost')).body).app, 'api');
  await assert.rejects(lab.startApp('web'), /owned route|already|registered|conflict/i);
  assert.equal(JSON.parse((await lab.request('web.localhost')).body).pid, web.info.pid);
  assert.match((await lab.request('web.localhost', '/')).body, /Portless lab: web/);
  assert.equal((await lab.request('missing.localhost')).status, 404);
  const before = JSON.parse((await lab.run(['list', '--json'])).stdout).routes;
  assert.equal(before.length, 2);
  assert.equal(before.find((route) => route.hostname === 'web.localhost').pid, web.child.pid);
  const lookup = JSON.parse((await lab.run(['get', 'web', '--no-worktree', '--json'])).stdout);
  assert.equal(lookup.url, web.url);
  assert.equal(lookup.port, web.info.port);
  // get is a name lookup, not readiness: a missing app still has a calculable URL.
  const absent = JSON.parse((await lab.run(['get', 'missing', '--no-worktree', '--json'])).stdout);
  assert.match(absent.url, /missing\.localhost/);
  assert.equal(absent.port, undefined);

  await lab.stopApp(web);
  assert.equal(running(web.info.pid), false);
  assert.equal((await lab.request('web.localhost')).status, 404);
  const blocker = await occupy(web.info.port);
  let restarted;
  try {
    restarted = await lab.startApp('web');
    assert.equal(restarted.url, web.url);
    assert.notEqual(restarted.info.port, web.info.port);
    assert.equal(JSON.parse((await lab.request('web.localhost')).body).app, 'web');
  } finally { await release(blocker); }
  await lab.stopApp(restarted);
  await lab.stopApp(api);
  assert.equal(JSON.parse((await lab.run(['list', '--json'])).stdout).routes.length, 0);
  await lab.close();
  assert.equal(running(lab.proxy.child.pid), false);
  assert.equal(running(restarted.info.pid), false);
  assert.equal(running(api.info.pid), false);
  await assert.rejects(access(lab.root), { code: 'ENOENT' });
});

test('real linked worktrees receive different names for the same app', { timeout: 45000 }, async (t) => {
  const lab = await createLab();
  t.after(() => lab.close());
  const repository = path.join(lab.root, 'fixture');
  await mkdir(repository);
  await writeFile(path.join(repository, 'package.json'), JSON.stringify({ name: 'fixture' }));
  git(repository, ['init', '--initial-branch=main']);
  git(repository, ['add', 'package.json']);
  git(repository, ['-c', 'user.name=Portless Lab', '-c', 'user.email=lab@example.invalid', 'commit', '-m', 'Synthetic fixture']);
  const redPath = path.join(lab.root, 'red');
  const bluePath = path.join(lab.root, 'blue');
  git(repository, ['worktree', 'add', '-b', 'feature/red', redPath]);
  git(repository, ['worktree', 'add', '-b', 'feature/blue', bluePath]);
  const red = await lab.startApp('web', { cwd: redPath, worktree: true, app: 'red' });
  const blue = await lab.startApp('web', { cwd: bluePath, worktree: true, app: 'blue' });
  assert.equal(red.hostname, 'red.web.localhost');
  assert.equal(blue.hostname, 'blue.web.localhost');
  assert.notEqual(red.url, blue.url);
  assert.equal(JSON.parse((await lab.request(red.hostname)).body).app, 'red');
  assert.equal(JSON.parse((await lab.request(blue.hostname)).body).app, 'blue');
  const routes = JSON.parse((await lab.run(['list', '--json'])).stdout).routes;
  assert.deepEqual(routes.map((route) => route.hostname).sort(), ['blue.web.localhost', 'red.web.localhost']);
  await lab.stopApp(red);
  await lab.stopApp(blue);
});

test('occupied proxy port fails without reusing or stopping its listener', { timeout: 20000 }, async () => {
  const port = await freePort();
  const blocker = await occupy(port);
  try {
    await assert.rejects(createLab({ proxyPort: port }), /proxy|EADDRINUSE|port|Timed out/i);
    assert.equal(blocker.listening, true);
  } finally { await release(blocker); }
});

test('app startup failure removes its route and leaves another owned app alive', { timeout: 30000 }, async (t) => {
  const lab = await createLab();
  t.after(() => lab.close());
  const good = await lab.startApp('good');
  await assert.rejects(lab.startApp('bad', { app: 'invalid name' }), /Invalid demo app name|app bad/);
  await poll(async () => {
    const { routes } = JSON.parse((await lab.run(['list', '--json'])).stdout);
    return routes.every((route) => route.hostname !== 'bad.localhost');
  }, { description: 'failed app route cleanup' });
  assert.equal(JSON.parse((await lab.request('good.localhost')).body).app, 'good');
  assert.equal((await lab.request('bad.localhost')).status, 404);
  await lab.stopApp(good);
});

test('demo starts real services and cleans up on SIGINT', { timeout: 30000 }, async () => {
  const port = await freePort();
  const demo = spawn(process.execPath, ['scripts/demo.mjs'], {
    cwd: labDirectory, env: { ...process.env, LAB_PROXY_PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  let errors = '';
  let closed = false;
  demo.stdout.on('data', (chunk) => { output += chunk; });
  demo.stderr.on('data', (chunk) => { errors += chunk; });
  const exit = new Promise((resolve, reject) => {
    demo.once('error', reject);
    demo.once('close', (code, signal) => { closed = true; resolve({ code, signal }); });
  });
  try {
    await poll(() => {
      if (closed) throw new Error(`Demo exited: ${errors}`);
      return output.includes('"ready":true');
    }, { description: 'demo ready' });
    assert.match(output, /web\.localhost/);
    assert.match(output, /api\.localhost/);
    demo.kill('SIGINT');
    assert.equal((await exit).code, 0, errors);
    const released = await occupy(port);
    await release(released);
  } finally {
    if (!closed) { demo.kill('SIGTERM'); await exit; }
  }
});

// This deliberately creates the real orphan risk: the stopped wrapper cannot
// forward SIGTERM to its backend, so cleanup must preserve recovery state.
test('forced wrapper termination retains failure and state until manual recovery', { timeout: 30000, skip: process.platform === 'win32' }, async () => {
  const lab = await createLab();
  let app;
  try {
    app = await lab.startApp('frozen');
    assert.equal(app.child.kill('SIGSTOP'), true);
    await assert.rejects(lab.stopApp(app), /SIGKILL; descendant shutdown is unverified; state retained/);
    assert.equal(app.signal, 'SIGKILL');
    // The independent backend really remains reachable after its wrapper dies.
    const response = await request(app.info.port, app.hostname);
    assert.equal(JSON.parse(response.body).pid, app.info.pid);
    let failure;
    await assert.rejects(lab.close(), (error) => {
      failure = error;
      assert.ok(error instanceof AggregateError);
      assert.ok(error.message.includes(lab.root));
      assert.match(error.errors[0].message, /descendant shutdown is unverified/);
      return true;
    });
    await access(lab.stateDirectory);
    await assert.rejects(lab.close(), (error) => error === failure);
    await access(lab.stateDirectory);
  } finally {
    // These PIDs and paths were created by this test; never target global state.
    if (app) {
      app.child.kill('SIGCONT');
      if (running(app.info.pid)) process.kill(app.info.pid, 'SIGTERM');
      await poll(() => app.closed, { description: 'test-owned wrapper pipes closed' });
      const released = await occupy(app.info.port);
      await release(released);
    }
    try { await lab.close(); } catch (error) {
      if (!(error instanceof AggregateError) || !error.message.includes('state retained')) throw error;
    }
    await rm(lab.root, { recursive: true, force: true });
  }
});
