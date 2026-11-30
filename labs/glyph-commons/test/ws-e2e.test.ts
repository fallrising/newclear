import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn, type ChildProcess } from 'node:child_process';
import WebSocket from 'ws';

interface ServerHandle {
  port: number;
  dbPath: string;
  child: ChildProcess;
  baseUrl: string;
}

interface OpenSocket {
  ws: WebSocket;
  messages: unknown[];
}

const ROOM = 'ac2ws';

function cmd(id: string, kind: string, args: unknown = {}): unknown {
  return { v: 1, type: 'cmd', id, kind, args };
}

test('AC-2 WebSocket failpoint, restart resume, replay and ID_CONFLICT', async () => {
  const server = await startServer();
  const joinId = 'join-ac2-ws-'.padEnd(40, 'x');
  let retryToken = '';
  try {
    const failed = await openSocket(server.port);
    failed.ws.send(JSON.stringify({ v: 1, type: 'join', room: ROOM, joinId, failpoint: 'after_join_commit_before_welcome' }));
    const [code, reason] = await once(failed.ws, 'close') as [number, Buffer];
    assert.equal(code, 1011);
    assert.equal(reason.toString(), 'after_join_commit_before_welcome');
    assert.deepEqual(failed.messages, []);

    const joined = await openSocket(server.port);
    joined.ws.send(JSON.stringify({ v: 1, type: 'join', room: ROOM, joinId }));
    const welcome = await waitFor(joined, (msg) => hasType(msg, 'welcome'));
    assert.equal(get(welcome, 'selfActorId'), 'p1');
    retryToken = String(get(welcome, 'token'));
    assert.equal(get(welcome, 'snapshot.rev'), 1);
    assert.equal((get(welcome, 'snapshot.players') as unknown[]).length, 1);

    const move = cmd('persist-move', 'move', { dir: 'N' });
    joined.ws.send(JSON.stringify(move));
    const ack = await waitFor(joined, (msg) => hasType(msg, 'ack') && get(msg, 'id') === 'persist-move');
    assert.equal(get(ack, 'rev'), 2);
    const snapshot = await waitFor(joined, (msg) => hasType(msg, 'snapshot') && get(msg, 'rev') === 2);
    assert.equal(get(snapshot, 'players.0.y'), 2);
    joined.ws.close();
  } finally {
    await stopServer(server);
  }

  const restarted = await startServer(server.dbPath);
  try {
    const resumed = await openSocket(restarted.port);
    resumed.ws.send(JSON.stringify({ v: 1, type: 'resume', token: retryToken }));
    const welcomeAfterRestart = await waitFor(resumed, (msg) => hasType(msg, 'welcome'));
    assert.equal(get(welcomeAfterRestart, 'selfActorId'), 'p1');
    assert.equal(get(welcomeAfterRestart, 'snapshot.rev'), 2);
    assert.equal(get(welcomeAfterRestart, 'snapshot.players.0.y'), 2);

    resumed.ws.send(JSON.stringify(cmd('persist-move', 'move', { dir: 'N' })));
    const replayAck = await waitFor(resumed, (msg) => hasType(msg, 'ack') && get(msg, 'id') === 'persist-move');
    assert.equal(get(replayAck, 'rev'), 2);
    await assertNoMessage(resumed, (msg) => hasType(msg, 'snapshot') && Number(get(msg, 'rev')) > 2, 250);

    resumed.ws.send(JSON.stringify(cmd('persist-move', 'move', { dir: 'S' })));
    const conflict = await waitFor(resumed, (msg) => hasType(msg, 'reject') && get(msg, 'id') === 'persist-move');
    assert.equal(get(conflict, 'reason'), 'ID_CONFLICT');

    const finalSnapshot = await fetchJson(`${restarted.baseUrl}/admin/snapshot?room=${ROOM}`);
    assert.equal(get(finalSnapshot, 'rev'), 2);
    assert.equal(get(finalSnapshot, 'players.0.y'), 2);
    resumed.ws.close();
  } finally {
    await stopServer(restarted);
  }
});

test('WebSocket invalid token and fifth seat are explicit failures', async () => {
  const server = await startServer();
  try {
    const bad = await openSocket(server.port);
    bad.ws.send(JSON.stringify({ v: 1, type: 'resume', token: 'not-a-valid-token' }));
    const invalid = await waitFor(bad, (msg) => hasType(msg, 'error'));
    assert.equal(get(invalid, 'reason'), 'INVALID_TOKEN');
    bad.ws.close();

    const sockets: OpenSocket[] = [];
    for (let i = 0; i < 4; i += 1) {
      const sock = await openSocket(server.port);
      sockets.push(sock);
      sock.ws.send(JSON.stringify({ v: 1, type: 'join', room: 'full', joinId: `seat-${i}`.padEnd(32, String(i)) }));
      const welcome = await waitFor(sock, (msg) => hasType(msg, 'welcome'));
      assert.equal(get(welcome, 'selfActorId'), `p${i + 1}`);
    }

    const fifth = await openSocket(server.port);
    fifth.ws.send(JSON.stringify({ v: 1, type: 'join', room: 'full', joinId: 'seat-4'.padEnd(32, '4') }));
    const full = await waitFor(fifth, (msg) => hasType(msg, 'error'));
    assert.equal(get(full, 'reason'), 'ROOM_FULL');
    fifth.ws.close();
    for (const sock of sockets) sock.ws.close();
  } finally {
    await stopServer(server);
  }
});

async function startServer(existingDbPath?: string): Promise<ServerHandle> {
  const port = 9300 + Math.floor(Math.random() * 1000);
  const dbPath = existingDbPath ?? join(mkdtempSync(join(tmpdir(), 'glyph-ws-')), 'glyph.sqlite');
  const child = spawn(process.execPath, ['--experimental-sqlite', 'dist/src/server.js'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port), GLYPH_DB: dbPath, GLYPH_RESET_KEY: 'test-reset' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stderr = '';
  child.stderr.on('data', (chunk) => { stderr += String(chunk); });
  child.stdout.on('data', () => undefined);
  child.on('exit', (code, signal) => {
    if (code && code !== 0) process.stderr.write(`glyph server exited ${code}/${signal}: ${stderr}\n`);
  });
  const baseUrl = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`server exited early ${child.exitCode}: ${stderr}`);
    try {
      const res = await fetch(`${baseUrl}/admin/snapshot?room=probe`);
      if (res.ok) return { port, dbPath, child, baseUrl };
    } catch {
      // keep polling
    }
    await sleep(80);
  }
  await stopServer({ port, dbPath, child, baseUrl });
  throw new Error(`server did not start: ${stderr}`);
}

async function stopServer(server: ServerHandle): Promise<void> {
  if (server.child.exitCode !== null) return;
  server.child.kill('SIGTERM');
  await Promise.race([once(server.child, 'exit'), sleep(3000).then(() => server.child.kill('SIGKILL'))]);
}

async function openSocket(port: number): Promise<OpenSocket> {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  const messages: unknown[] = [];
  ws.on('message', (raw) => messages.push(JSON.parse(String(raw))));
  await once(ws, 'open');
  return { ws, messages };
}

async function waitFor(sock: OpenSocket, predicate: (msg: unknown) => boolean, timeoutMs = 4000): Promise<unknown> {
  const deadline = Date.now() + timeoutMs;
  let index = 0;
  while (Date.now() < deadline) {
    while (index < sock.messages.length) {
      const msg = sock.messages[index++];
      if (predicate(msg)) return msg;
    }
    if (sock.ws.readyState === WebSocket.CLOSED) throw new Error('socket closed while waiting');
    await sleep(25);
  }
  throw new Error(`timed out waiting for message; saw ${JSON.stringify(sock.messages)}`);
}

async function assertNoMessage(sock: OpenSocket, predicate: (msg: unknown) => boolean, durationMs: number): Promise<void> {
  const seen = sock.messages.length;
  await sleep(durationMs);
  const unexpected = sock.messages.slice(seen).find(predicate);
  assert.equal(unexpected, undefined, `unexpected message: ${JSON.stringify(unexpected)}`);
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url);
  assert.equal(res.status, 200);
  return res.json();
}

function hasType(msg: unknown, type: string): boolean {
  return get(msg, 'type') === type;
}

function get(value: unknown, path: string): unknown {
  let cursor = value as Record<string, unknown> | unknown[] | undefined;
  for (const part of path.split('.')) {
    if (cursor === undefined || cursor === null) return undefined;
    if (Array.isArray(cursor)) cursor = cursor[Number(part)] as Record<string, unknown> | unknown[] | undefined;
    else cursor = (cursor as Record<string, unknown>)[part] as Record<string, unknown> | unknown[] | undefined;
  }
  return cursor;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
