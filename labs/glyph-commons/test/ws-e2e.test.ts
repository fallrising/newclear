import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, readFileSync } from 'node:fs';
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

test('AC-2 crash after build commit before ack is recoverable and idempotent', async () => {
  const initial = await startServer();
  const p1Join = 'build-p1'.padEnd(32, '1');
  const p2Join = 'build-p2'.padEnd(32, '2');
  let p2Token = '';
  const dbPath = initial.dbPath;
  try {
    const p1 = await openSocket(initial.port);
    const p2 = await openSocket(initial.port);
    await joinActor(p1, ROOM, p1Join, 'p1');
    p2Token = await joinActor(p2, ROOM, p2Join, 'p2');
    await sendCmd(p1, cmd('setup-p1-n', 'move', { dir: 'N' }));
    await sendCmd(p1, cmd('setup-p1-e', 'move', { dir: 'E' }));
    await sendCmd(p1, cmd('setup-harvest', 'harvest'));
    await sendCmd(p1, cmd('setup-p1-w', 'move', { dir: 'W' }));
    await sendCmd(p1, cmd('setup-give', 'give', { actorId: 'p2' }));
    await sendCmd(p2, cmd('setup-p2-e1', 'move', { dir: 'E' }));
    const atSite = await sendCmd(p2, cmd('setup-p2-e2', 'move', { dir: 'E' }));
    assert.equal(get(atSite, 'bridge'), 'broken');
    assert.equal(get(atSite, 'players.1.wood'), 1);
    p1.ws.close();
    p2.ws.close();
  } finally {
    await stopServer(initial);
  }

  const crashing = await startServer(dbPath, { GLYPH_FAIL_AFTER_CMD_ID: 'crash-build' });
  let resumedToken = p2Token;
  try {
    const p2 = await openSocket(crashing.port);
    p2.ws.send(JSON.stringify({ v: 1, type: 'resume', token: p2Token }));
    const welcome = await waitFor(p2, (msg) => hasType(msg, 'welcome'));
    resumedToken = String(get(welcome, 'token'));
    p2.ws.send(JSON.stringify(cmd('crash-build', 'build')));
    const [code] = await once(p2.ws, 'close') as [number, Buffer];
    assert.equal(code, 1006);
    assert.equal(p2.messages.some((msg) => hasType(msg, 'ack') && get(msg, 'id') === 'crash-build'), false);
    assert.equal(p2.messages.some((msg) => hasType(msg, 'snapshot') && get(msg, 'bridge') === 'fixed'), false);
  } finally {
    await stopServer(crashing);
  }

  const recovered = await startServer(dbPath);
  try {
    const p2 = await openSocket(recovered.port);
    p2.ws.send(JSON.stringify({ v: 1, type: 'resume', token: resumedToken }));
    const welcome = await waitFor(p2, (msg) => hasType(msg, 'welcome'));
    assert.equal(get(welcome, 'selfActorId'), 'p2');
    assert.equal(get(welcome, 'snapshot.bridge'), 'fixed');
    assert.equal(get(welcome, 'snapshot.players.1.wood'), 0);
    assert.equal(get(welcome, 'snapshot.rev'), 10);

    p2.ws.send(JSON.stringify(cmd('crash-build', 'build')));
    const replayAck = await waitFor(p2, (msg) => hasType(msg, 'ack') && get(msg, 'id') === 'crash-build');
    assert.equal(get(replayAck, 'rev'), 10);
    await assertNoMessage(p2, (msg) => hasType(msg, 'snapshot') && Number(get(msg, 'rev')) > 10, 250);

    p2.ws.send(JSON.stringify(cmd('crash-build', 'move', { dir: 'W' })));
    const conflict = await waitFor(p2, (msg) => hasType(msg, 'reject') && get(msg, 'id') === 'crash-build');
    assert.equal(get(conflict, 'reason'), 'ID_CONFLICT');
    const finalSnapshot = await fetchJson(`${recovered.baseUrl}/admin/snapshot?room=${ROOM}`);
    assert.equal(get(finalSnapshot, 'bridge'), 'fixed');
    assert.equal(get(finalSnapshot, 'rev'), 10);
    p2.ws.close();
  } finally {
    await stopServer(recovered);
  }
});

test('AC-2 crash after give commit conserves wood on replay', async () => {
  const initial = await startServer();
  const dbPath = initial.dbPath;
  let p1Token = '';
  try {
    const p1 = await openSocket(initial.port);
    const p2 = await openSocket(initial.port);
    p1Token = await joinActor(p1, 'givecrash', 'give-p1'.padEnd(32, '1'), 'p1');
    await joinActor(p2, 'givecrash', 'give-p2'.padEnd(32, '2'), 'p2');
    await sendCmd(p1, cmd('give-setup-n', 'move', { dir: 'N' }));
    await sendCmd(p1, cmd('give-setup-e', 'move', { dir: 'E' }));
    await sendCmd(p1, cmd('give-setup-harvest', 'harvest'));
    await sendCmd(p1, cmd('give-setup-w', 'move', { dir: 'W' }));
    p1.ws.close();
    p2.ws.close();
  } finally {
    await stopServer(initial);
  }

  const crashing = await startServer(dbPath, { GLYPH_FAIL_AFTER_CMD_ID: 'crash-give' });
  let resumedToken = p1Token;
  try {
    const p1 = await openSocket(crashing.port);
    p1.ws.send(JSON.stringify({ v: 1, type: 'resume', token: p1Token }));
    const welcome = await waitFor(p1, (msg) => hasType(msg, 'welcome'));
    resumedToken = String(get(welcome, 'token'));
    p1.ws.send(JSON.stringify(cmd('crash-give', 'give', { actorId: 'p2' })));
    const [code] = await once(p1.ws, 'close') as [number, Buffer];
    assert.equal(code, 1006);
    assert.equal(p1.messages.some((msg) => hasType(msg, 'ack') && get(msg, 'id') === 'crash-give'), false);
  } finally {
    await stopServer(crashing);
  }

  const recovered = await startServer(dbPath);
  try {
    const p1 = await openSocket(recovered.port);
    p1.ws.send(JSON.stringify({ v: 1, type: 'resume', token: resumedToken }));
    const welcome = await waitFor(p1, (msg) => hasType(msg, 'welcome'));
    assert.equal(get(welcome, 'snapshot.rev'), 7);
    assert.equal(get(welcome, 'snapshot.players.0.wood'), 0);
    assert.equal(get(welcome, 'snapshot.players.1.wood'), 1);

    p1.ws.send(JSON.stringify(cmd('crash-give', 'give', { actorId: 'p2' })));
    const replayAck = await waitFor(p1, (msg) => hasType(msg, 'ack') && get(msg, 'id') === 'crash-give');
    assert.equal(get(replayAck, 'rev'), 7);
    p1.ws.send(JSON.stringify(cmd('crash-give', 'give', { actorId: 'p1' })));
    const conflict = await waitFor(p1, (msg) => hasType(msg, 'reject') && get(msg, 'id') === 'crash-give');
    assert.equal(get(conflict, 'reason'), 'ID_CONFLICT');
    const finalSnapshot = await fetchJson(`${recovered.baseUrl}/admin/snapshot?room=givecrash`);
    assert.equal(get(finalSnapshot, 'players.0.wood'), 0);
    assert.equal(get(finalSnapshot, 'players.1.wood'), 1);
    const totalWood = (get(finalSnapshot, 'players') as Array<{ wood: number }>).reduce((sum, p) => sum + p.wood, 0);
    assert.equal(totalWood, 1);
    assert.equal(get(finalSnapshot, 'rev'), 7);
    p1.ws.close();
  } finally {
    await stopServer(recovered);
  }
});

test('AC-1 concurrent harvest over WebSocket produces one wood and converged snapshots', async () => {
  const server = await startServer();
  try {
    const p1 = await openSocket(server.port);
    const p2 = await openSocket(server.port);
    await joinActor(p1, 'race', 'race-p1'.padEnd(32, '1'), 'p1');
    await joinActor(p2, 'race', 'race-p2'.padEnd(32, '2'), 'p2');
    await sendCmd(p1, cmd('race-p1-n', 'move', { dir: 'N' }));
    await sendCmd(p1, cmd('race-p1-e', 'move', { dir: 'E' }));
    await sendCmd(p2, cmd('race-p2-n1', 'move', { dir: 'N' }));
    await sendCmd(p2, cmd('race-p2-n2', 'move', { dir: 'N' }));

    p1.ws.send(JSON.stringify(cmd('race-harvest-1', 'harvest')));
    p2.ws.send(JSON.stringify(cmd('race-harvest-2', 'harvest')));
    const outcomes = await Promise.all([
      waitFor(p1, (msg) => (hasType(msg, 'ack') || hasType(msg, 'reject')) && get(msg, 'id') === 'race-harvest-1'),
      waitFor(p2, (msg) => (hasType(msg, 'ack') || hasType(msg, 'reject')) && get(msg, 'id') === 'race-harvest-2'),
    ]);
    assert.equal(outcomes.filter((msg) => hasType(msg, 'ack')).length, 1);
    assert.equal(outcomes.filter((msg) => get(msg, 'reason') === 'TREE_EMPTY').length, 1);
    const finalSnapshot = await fetchJson(`${server.baseUrl}/admin/snapshot?room=race`);
    assert.equal(get(finalSnapshot, 'tree'), 'stump');
    const totalWood = (get(finalSnapshot, 'players') as Array<{ wood: number }>).reduce((sum, p) => sum + p.wood, 0);
    assert.equal(totalWood, 1);
    const p1Snap = await waitFor(p1, (msg) => hasType(msg, 'snapshot') && get(msg, 'rev') === get(finalSnapshot, 'rev'));
    const p2Snap = await waitFor(p2, (msg) => hasType(msg, 'snapshot') && get(msg, 'rev') === get(finalSnapshot, 'rev'));
    assert.deepEqual(p1Snap, p2Snap);
    p1.ws.close();
    p2.ws.close();
  } finally {
    await stopServer(server);
  }
});

test('AC-3 versioned replay fixture reproduces each rev and snapshot', async () => {
  const fixture = JSON.parse(readFileSync('docs/replay/ac1-two-player.json', 'utf8')) as {
    room: string;
    actors: Array<{ label: string; joinId: string; actorId: string }>;
    initialRevAfterJoin: number;
    steps: Array<{ actor: string; cmd: unknown; expect: unknown }>;
  };
  const server = await startServer();
  try {
    const sockets = new Map<string, OpenSocket>();
    for (const actor of fixture.actors) {
      const sock = await openSocket(server.port);
      sockets.set(actor.label, sock);
      await joinActor(sock, fixture.room, actor.joinId, actor.actorId);
    }
    assert.equal(get(await fetchJson(`${server.baseUrl}/admin/snapshot?room=${fixture.room}`), 'rev'), fixture.initialRevAfterJoin);

    for (const step of fixture.steps) {
      const sock = sockets.get(step.actor);
      assert.ok(sock, `missing actor ${step.actor}`);
      sock.ws.send(JSON.stringify(step.cmd));
      const ack = await waitFor(sock, (msg) => hasType(msg, 'ack') && get(msg, 'id') === get(step.cmd, 'id'));
      assert.equal(get(ack, 'rev'), get(step.expect, 'rev'));
      const snapshot = await waitFor(sock, (msg) => hasType(msg, 'snapshot') && get(msg, 'rev') === get(step.expect, 'rev'));
      assertSnapshotMatches(snapshot, step.expect);
    }
    for (const sock of sockets.values()) sock.ws.close();
  } finally {
    await stopServer(server);
  }
});

test('WebSocket protocol rejections preserve rev and report explicit reasons', async () => {
  const server = await startServer();
  try {
    const badVersion = await openSocket(server.port);
    badVersion.ws.send(JSON.stringify({ v: 99, type: 'join', room: 'rejects', joinId: 'reject-bad-version'.padEnd(32, 'x') }));
    const badVersionError = await waitFor(badVersion, (msg) => hasType(msg, 'error'));
    assert.equal(get(badVersionError, 'reason'), 'BAD_VERSION');
    badVersion.ws.close();

    const p1 = await openSocket(server.port);
    await joinActor(p1, 'rejects', 'reject-p1'.padEnd(32, '1'), 'p1');
    let before = await fetchJson(`${server.baseUrl}/admin/snapshot?room=rejects`);
    await expectReject(p1, cmd('reject-far-harvest', 'harvest'), 'NOT_ADJACENT');
    await assertRev(server, 'rejects', get(before, 'rev'));

    await sendCmd(p1, cmd('reject-e1', 'move', { dir: 'E' }));
    await sendCmd(p1, cmd('reject-e2', 'move', { dir: 'E' }));
    before = await fetchJson(`${server.baseUrl}/admin/snapshot?room=rejects`);
    await expectReject(p1, cmd('reject-build-no-wood', 'build'), 'NO_WOOD');
    await assertRev(server, 'rejects', get(before, 'rev'));

    before = await fetchJson(`${server.baseUrl}/admin/snapshot?room=rejects`);
    await expectReject(p1, cmd('reject-river', 'move', { dir: 'E' }), 'OUT_OF_RANGE');
    await assertRev(server, 'rejects', get(before, 'rev'));
    p1.ws.close();

    const fixed = await openSocket(server.port);
    await joinActor(fixed, 'fixedreject', 'fixed-p1'.padEnd(32, '1'), 'p1');
    await sendCmd(fixed, cmd('fixed-n', 'move', { dir: 'N' }));
    await sendCmd(fixed, cmd('fixed-e', 'move', { dir: 'E' }));
    await sendCmd(fixed, cmd('fixed-harvest', 'harvest'));
    await sendCmd(fixed, cmd('fixed-s', 'move', { dir: 'S' }));
    await sendCmd(fixed, cmd('fixed-e2', 'move', { dir: 'E' }));
    await sendCmd(fixed, cmd('fixed-build', 'build'));
    before = await fetchJson(`${server.baseUrl}/admin/snapshot?room=fixedreject`);
    await expectReject(fixed, cmd('fixed-build-again', 'build'), 'BRIDGE_FIXED');
    await assertRev(server, 'fixedreject', get(before, 'rev'));
    fixed.ws.close();
  } finally {
    await stopServer(server);
  }
});

test('WebSocket negative command matrix replays rejects without changing rev', async () => {
  const server = await startServer();
  try {
    const p1 = await openSocket(server.port);
    const p2 = await openSocket(server.port);
    await joinActor(p1, 'matrix', 'matrix-p1'.padEnd(32, '1'), 'p1');
    await joinActor(p2, 'matrix', 'matrix-p2'.padEnd(32, '2'), 'p2');

    let before = await fetchJson(`${server.baseUrl}/admin/snapshot?room=matrix`);
    await expectReject(p1, { v: 1, type: 'cmd', id: 'matrix-bad-kind', kind: 'dance', args: {} }, 'BAD_REQUEST');
    await assertRev(server, 'matrix', get(before, 'rev'));
    await expectReject(p1, { v: 1, type: 'cmd', id: 'matrix-bad-kind', kind: 'dance', args: {} }, 'BAD_REQUEST');
    await assertRev(server, 'matrix', get(before, 'rev'));

    before = await fetchJson(`${server.baseUrl}/admin/snapshot?room=matrix`);
    await expectReject(p1, cmd('matrix-give-self', 'give', { actorId: 'p1' }), 'BAD_REQUEST');
    await assertRev(server, 'matrix', get(before, 'rev'));

    before = await fetchJson(`${server.baseUrl}/admin/snapshot?room=matrix`);
    await expectReject(p1, cmd('matrix-give-missing', 'give', {}), 'BAD_REQUEST');
    await assertRev(server, 'matrix', get(before, 'rev'));

    await sendCmd(p1, cmd('matrix-n', 'move', { dir: 'N' }));
    await sendCmd(p1, cmd('matrix-e', 'move', { dir: 'E' }));
    await sendCmd(p1, cmd('matrix-harvest', 'harvest'));
    before = await fetchJson(`${server.baseUrl}/admin/snapshot?room=matrix`);
    await expectReject(p1, cmd('matrix-harvest-again', 'harvest'), 'TREE_EMPTY');
    await assertRev(server, 'matrix', get(before, 'rev'));

    await sendCmd(p1, cmd('matrix-w', 'move', { dir: 'W' }));
    await sendCmd(p1, cmd('matrix-give-ok', 'give', { actorId: 'p2' }));
    before = await fetchJson(`${server.baseUrl}/admin/snapshot?room=matrix`);
    await expectReject(p1, cmd('matrix-give-no-wood', 'give', { actorId: 'p2' }), 'NO_WOOD');
    await assertRev(server, 'matrix', get(before, 'rev'));

    const legal = await sendCmd(p2, cmd('matrix-legal-after-rejects', 'move', { dir: 'E' }));
    assert.equal(get(legal, 'rev'), Number(get(before, 'rev')) + 1);
    p1.ws.close();
    p2.ws.close();
  } finally {
    await stopServer(server);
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

async function joinActor(sock: OpenSocket, room: string, joinId: string, expectedActorId: string): Promise<string> {
  sock.ws.send(JSON.stringify({ v: 1, type: 'join', room, joinId }));
  const welcome = await waitFor(sock, (msg) => hasType(msg, 'welcome') && get(msg, 'selfActorId') === expectedActorId);
  return String(get(welcome, 'token'));
}

async function sendCmd(sock: OpenSocket, message: unknown): Promise<unknown> {
  const id = String(get(message, 'id'));
  sock.ws.send(JSON.stringify(message));
  const ack = await waitFor(sock, (msg) => hasType(msg, 'ack') && get(msg, 'id') === id);
  const rev = get(ack, 'rev');
  return waitFor(sock, (msg) => hasType(msg, 'snapshot') && get(msg, 'rev') === rev);
}

async function expectReject(sock: OpenSocket, message: unknown, reason: string): Promise<unknown> {
  const id = String(get(message, 'id'));
  sock.ws.send(JSON.stringify(message));
  const rejected = await waitFor(sock, (msg) => hasType(msg, 'reject') && get(msg, 'id') === id);
  assert.equal(get(rejected, 'reason'), reason);
  return rejected;
}

async function assertRev(server: ServerHandle, room: string, rev: unknown): Promise<void> {
  const snapshot = await fetchJson(`${server.baseUrl}/admin/snapshot?room=${room}`);
  assert.equal(get(snapshot, 'rev'), rev);
}

function assertSnapshotMatches(snapshot: unknown, expected: unknown): void {
  assert.equal(get(snapshot, 'rev'), get(expected, 'rev'));
  assert.equal(get(snapshot, 'tree'), get(expected, 'tree'));
  assert.equal(get(snapshot, 'bridge'), get(expected, 'bridge'));
  assert.equal(get(snapshot, 'beacon'), get(expected, 'beacon'));
  const expectedPlayers = get(expected, 'players') as Record<string, { x: number; y: number; wood: number }>;
  for (const [id, expectedPlayer] of Object.entries(expectedPlayers)) {
    const player = (get(snapshot, 'players') as Array<{ id: string; x: number; y: number; wood: number }>).find((p) => p.id === id);
    assert.deepEqual(player, { id, ...expectedPlayer });
  }
}

async function startServer(existingDbPath?: string, extraEnv: Record<string, string> = {}): Promise<ServerHandle> {
  const port = 9300 + Math.floor(Math.random() * 1000);
  const dbPath = existingDbPath ?? join(mkdtempSync(join(tmpdir(), 'glyph-ws-')), 'glyph.sqlite');
  const child = spawn(process.execPath, ['--experimental-sqlite', 'dist/src/server.js'], {
    cwd: process.cwd(),
    env: { ...process.env, ...extraEnv, PORT: String(port), GLYPH_DB: dbPath, GLYPH_RESET_KEY: 'test-reset' },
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
