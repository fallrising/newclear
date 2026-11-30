import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { basename, dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket, { WebSocketServer } from 'ws';
import { GlyphDb, PublicError } from './db.js';
import { error, PROTOCOL_VERSION, reject, type ClientMessage, type CommandMessage, type ErrorCode, type ServerMessage } from './protocol.js';

const moduleDir = fileURLToPath(new URL('.', import.meta.url));
const ROOT = basename(moduleDir) === 'src' && basename(dirname(moduleDir)) === 'dist'
  ? join(moduleDir, '..', '..')
  : join(moduleDir, '..');
const PUBLIC = join(ROOT, 'public');
const DB_PATH = process.env.GLYPH_DB ?? join(ROOT, 'glyph.sqlite');
const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? '127.0.0.1';
const RESET_KEY = process.env.GLYPH_RESET_KEY ?? 'local-reset';
const FAILPOINT_AFTER_JOIN = 'after_join_commit_before_welcome';
const FAIL_AFTER_CMD_ID = process.env.GLYPH_FAIL_AFTER_CMD_ID;

if (HOST !== '127.0.0.1' && HOST !== '::1' && HOST !== 'localhost') {
  throw new Error('glyph-commons refuses non-loopback HOST; use 127.0.0.1, ::1, or localhost');
}

const db = new GlyphDb(DB_PATH);
const clients = new Map<WebSocket, { room: string; actorId: string }>();

const http = createServer(async (req, res) => {
  try {
    if (req.url?.startsWith('/admin/reset') && req.method === 'POST') return await handleReset(req, res);
    if (req.url?.startsWith('/admin/snapshot') && req.method === 'GET') return await handleSnapshot(req, res);
    return await serveStatic(req, res);
  } catch (err) {
    const reason = err instanceof PublicError ? err.reason : 'BAD_REQUEST';
    writeJson(res, 400, { v: 1, type: 'error', reason });
  }
});

const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 16 * 1024 });

wss.on('connection', (ws) => {
  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(String(raw)) as ClientMessage;
      if (msg.v !== PROTOCOL_VERSION) return send(ws, error('BAD_VERSION'));
      if (msg.type === 'join') return handleJoin(ws, msg);
      if (msg.type === 'resume') return handleResume(ws, msg);
      if (msg.type === 'cmd') return handleCommand(ws, msg);
      return send(ws, error('BAD_REQUEST'));
    } catch (err) {
      if (err instanceof PublicError) return send(ws, error(err.reason));
      return send(ws, error('BAD_REQUEST'));
    }
  });
  ws.on('error', () => {
    clients.delete(ws);
    ws.close(1002, 'protocol_error');
  });
  ws.on('close', () => clients.delete(ws));
});

function handleJoin(ws: WebSocket, msg: ClientMessage & { type: 'join' }): void {
  const joined = db.join(msg.room, msg.joinId);
  clients.set(ws, { room: joined.room, actorId: joined.actorId });
  if (msg.failpoint === FAILPOINT_AFTER_JOIN) {
    ws.close(1011, FAILPOINT_AFTER_JOIN);
    if (joined.newSeat) broadcastSnapshot(joined.room, joined.snapshot);
    return;
  }
  send(ws, { v: 1, type: 'welcome', selfActorId: joined.actorId, token: joined.token, snapshot: joined.snapshot });
  if (joined.newSeat) broadcastSnapshot(joined.room, joined.snapshot);
}

function handleResume(ws: WebSocket, msg: ClientMessage & { type: 'resume' }): void {
  const joined = db.resume(msg.token);
  clients.set(ws, { room: joined.room, actorId: joined.actorId });
  send(ws, { v: 1, type: 'welcome', selfActorId: joined.actorId, token: joined.token, snapshot: joined.snapshot });
}

function handleCommand(ws: WebSocket, msg: CommandMessage): void {
  const session = clients.get(ws);
  if (!session) return send(ws, reject(msg.id, 'INVALID_TOKEN'));
  if (!validCommandId(msg.id)) return send(ws, reject(msg.id, 'BAD_REQUEST'));
  const result = db.apply(session.room, session.actorId, msg);
  if (FAIL_AFTER_CMD_ID === msg.id && result.ok && !result.duplicate) {
    process.kill(process.pid, 'SIGKILL');
    return;
  }
  if (!result.ok) return send(ws, reject(msg.id, result.reason ?? 'BAD_REQUEST'));
  send(ws, { v: 1, type: 'ack', id: msg.id, rev: result.rev ?? result.snapshot?.rev ?? 0 });
  if (result.snapshot && !result.duplicate) broadcastSnapshot(session.room, result.snapshot);
}

function broadcastSnapshot(room: string, snapshot: ServerMessage): void {
  for (const [ws, session] of clients) {
    if (session.room === room && ws.readyState === WebSocket.OPEN) send(ws, snapshot);
  }
}

async function handleReset(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.headers['x-reset-key'] !== RESET_KEY) return writeJson(res, 403, { v: 1, type: 'error', reason: 'INVALID_TOKEN' });
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? '127.0.0.1'}`);
  const room = url.searchParams.get('room') ?? 'default';
  const snapshot = db.resetRoom(room);
  for (const [ws, session] of clients) {
    if (session.room === room) {
      clients.delete(ws);
      ws.close(4001, 'room_reset');
    }
  }
  writeJson(res, 200, snapshot);
}

async function handleSnapshot(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? '127.0.0.1'}`);
  const room = url.searchParams.get('room') ?? 'default';
  writeJson(res, 200, db.readOnlySnapshot(room));
}

async function serveStatic(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? '127.0.0.1'}`);
  const pathname = url.pathname === '/' ? '/panel-a.html' : url.pathname;
  const safePath = normalize(pathname).replace(/^([/\\])+/, '');
  const file = join(PUBLIC, safePath);
  if (!file.startsWith(PUBLIC)) return notFound(res);
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': mime(file), 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    notFound(res);
  }
}

function notFound(res: ServerResponse): void {
  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
  res.end('not found');
}

function writeJson(res: ServerResponse, status: number, value: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(value));
}

function send(ws: WebSocket, value: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(value));
}

function validCommandId(id: unknown): id is string {
  return typeof id === 'string' && /^[A-Za-z0-9_.:-]{1,96}$/.test(id);
}

function mime(path: string): string {
  switch (extname(path)) {
    case '.html': return 'text/html; charset=utf-8';
    case '.js': return 'text/javascript; charset=utf-8';
    case '.css': return 'text/css; charset=utf-8';
    default: return 'application/octet-stream';
  }
}

http.listen(PORT, HOST, () => {
  // No secrets are printed here.
  console.log(`glyph-commons listening on http://${HOST}:${PORT}`);
  console.log(`reset key is configured via GLYPH_RESET_KEY; default is for loopback-only tests`);
});

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

function shutdown(): void {
  for (const ws of wss.clients) ws.close(1001, 'server_shutdown');
  setTimeout(() => {
    for (const ws of wss.clients) ws.terminate();
  }, 1000).unref();
  wss.close();
  http.close(() => {
    db.close();
    process.exit(0);
  });
}
