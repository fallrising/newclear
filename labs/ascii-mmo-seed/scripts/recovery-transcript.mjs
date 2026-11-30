#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import WebSocket from 'ws';

const root = resolve(new URL('..', import.meta.url).pathname);
const port = Number(process.env.PORT || 8797);
const room = 'recovery';
const cmdId = 'crash-move-1';
const dbPath = join(mkdtempSync(join(tmpdir(), 'ascii-mmo-recovery-db-')), 'ascii-mmo.sqlite');
const outDir = join(root, 'docs', 'evidence');
mkdirSync(outDir, { recursive: true });

const transcript = [];
let serverLog1 = '';
let serverLog2 = '';

function record(event) {
  transcript.push({ t: transcript.length + 1, ...event });
}

function spawnServer(extraEnv = {}) {
  const child = spawn(process.execPath, ['--experimental-sqlite', 'dist/src/server.js'], {
    cwd: root,
    env: { ...process.env, PORT: String(port), ASCII_MMO_DB: dbPath, ASCII_MMO_RESET_KEY: 'recovery-reset', ...extraEnv },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (d) => {
    if (extraEnv.ASCII_MMO_FAIL_AFTER_CMD_ID) serverLog1 += String(d);
    else serverLog2 += String(d);
  });
  child.stderr.on('data', (d) => {
    if (extraEnv.ASCII_MMO_FAIL_AFTER_CMD_ID) serverLog1 += String(d);
    else serverLog2 += String(d);
  });
  return child;
}

async function main() {
  const server1 = spawnServer({ ASCII_MMO_FAIL_AFTER_CMD_ID: cmdId });
  await waitHttp(() => serverLog1);

  const ws1 = await openWs();
  send(ws1, { v: 1, type: 'join', room, joinId: 'rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr', name: 'Recovery' });
  const welcome = await readUntil(ws1, 'welcome');
  const token = welcome.token;
  record({ event: 'join', actorId: welcome.selfActorId, snapshot: redactSnapshot(welcome.snapshot), token: '(redacted)' });

  send(ws1, { v: 1, type: 'cmd', id: cmdId, kind: 'move', args: { dir: 'N' } });
  record({ event: 'send-command-before-crash', command: { id: cmdId, kind: 'move', args: { dir: 'N' } } });
  const exit = await waitExit(server1);
  record({ event: 'server-crashed-after-command-commit-before-ack', exit });
  try { ws1.terminate(); } catch {}

  const server2 = spawnServer();
  await waitHttp(() => serverLog2);
  const ws2 = await openWs();
  send(ws2, { v: 1, type: 'resume', token });
  const resumed = await readUntil(ws2, 'welcome');
  record({ event: 'resume-after-restart', actorId: resumed.selfActorId, snapshot: redactSnapshot(resumed.snapshot), token: '(rotated-redacted)' });

  send(ws2, { v: 1, type: 'cmd', id: cmdId, kind: 'move', args: { dir: 'N' } });
  const replayAck = await readUntil(ws2, 'ack');
  record({ event: 'replay-same-command', response: replayAck });

  const afterReplay = await fetchJson(`http://127.0.0.1:${port}/admin/snapshot?room=${room}`);
  record({ event: 'snapshot-after-replay', snapshot: redactSnapshot(afterReplay) });

  send(ws2, { v: 1, type: 'cmd', id: cmdId, kind: 'move', args: { dir: 'S' } });
  const conflict = await readUntil(ws2, 'reject');
  record({ event: 'same-id-different-payload', response: conflict });

  const afterConflict = await fetchJson(`http://127.0.0.1:${port}/admin/snapshot?room=${room}`);
  record({ event: 'snapshot-after-conflict', snapshot: redactSnapshot(afterConflict) });

  const player = afterConflict.players.find((p) => p.id === resumed.selfActorId);
  const pass = resumed.selfActorId === welcome.selfActorId
    && resumed.snapshot.rev === 2
    && resumed.snapshot.players.find((p) => p.id === welcome.selfActorId)?.y === 8
    && replayAck.rev === 2
    && conflict.reason === 'ID_CONFLICT'
    && afterReplay.rev === 2
    && afterConflict.rev === 2
    && player?.y === 8;

  const evidence = {
    project: 'labs/ascii-mmo-seed',
    date: '2026-11-30',
    case: 'server crash after command commit before ack, restart resume and replay',
    room,
    pass,
    dbPath: '(temp-file-db)',
    transcript,
    notes: 'Server 1 uses ASCII_MMO_FAIL_AFTER_CMD_ID to SIGKILL after DB commit and before ack/broadcast. Raw token/joinId values are not recorded.',
  };
  writeFileSync(join(outDir, 'recovery-transcript.json'), JSON.stringify(evidence, null, 2) + '\n');
  ws2.close();
  server2.kill('SIGTERM');
  await sleep(200);
  if (!pass) throw new Error(JSON.stringify(evidence, null, 2));
}

async function waitHttp(logFn, timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/admin/snapshot?room=${room}`);
      if (r.ok) return;
    } catch {}
    await sleep(100);
  }
  throw new Error(`server not ready: ${logFn()}`);
}

async function openWs() {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  await new Promise((resolve, reject) => {
    ws.once('open', resolve);
    ws.once('error', reject);
  });
  return ws;
}

function send(ws, value) {
  ws.send(JSON.stringify(value));
}

function nextJson(ws, timeoutMs = 2000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timed out waiting for ws message')), timeoutMs);
    ws.once('message', (raw) => {
      clearTimeout(timer);
      resolve(JSON.parse(String(raw)));
    });
    ws.once('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

async function readUntil(ws, type) {
  for (let i = 0; i < 8; i += 1) {
    const msg = await nextJson(ws);
    if (msg.type === type) return msg;
  }
  throw new Error(`did not receive ${type}`);
}

function waitExit(child, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('server did not crash in time')), timeoutMs);
    child.once('exit', (code, signal) => {
      clearTimeout(timer);
      resolve({ code, signal });
    });
  });
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  return await res.json();
}

function redactSnapshot(snapshot) {
  return JSON.parse(JSON.stringify(snapshot));
}

try {
  await main();
} catch (err) {
  writeFileSync(join(outDir, 'recovery-transcript.failed.json'), JSON.stringify({ error: String(err), transcript, serverLog1, serverLog2 }, null, 2) + '\n');
  throw err;
}
