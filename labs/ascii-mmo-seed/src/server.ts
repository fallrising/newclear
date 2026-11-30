import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { basename, dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket, { WebSocketServer } from 'ws';
import { AsciiMmoDb, PublicError } from './db.js';
import {
  error,
  PROTOCOL_VERSION,
  reject,
  type ClientMessage,
  type CommandMessage,
  type ServerMessage,
} from './protocol.js';

export interface ServerOptions {
  host?: string;
  port?: number;
  dbPath?: string;
  resetKey?: string;
  // Local harness only; never selectable by a client packet.
  disconnectAfterDeliveryCommit?: boolean;
}

export interface RunningServer {
  http: Server;
  wss: WebSocketServer;
  db: AsciiMmoDb;
  url: string;
  close(): Promise<void>;
}

const moduleDir = fileURLToPath(new URL('.', import.meta.url));
const ROOT = basename(moduleDir) === 'src' && basename(dirname(moduleDir)) === 'dist'
  ? join(moduleDir, '..', '..')
  : join(moduleDir, '..');
const PUBLIC = join(ROOT, 'public');

export async function startServer(options: ServerOptions = {}): Promise<RunningServer> {
  const host = options.host ?? process.env.HOST ?? '127.0.0.1';
  const port = options.port ?? Number(process.env.PORT ?? 8788);
  const dbPath = options.dbPath ?? process.env.ASCII_MMO_DB ?? join(ROOT, 'ascii-mmo.sqlite');
  const resetKey = options.resetKey ?? process.env.ASCII_MMO_RESET_KEY ?? 'local-reset';
  const failAfterCmdId = process.env.ASCII_MMO_FAIL_AFTER_CMD_ID;
  assertLoopbackHost(host);

  const db = new AsciiMmoDb(dbPath);
  const clients = new Map<WebSocket, { room: string; actorId: string }>();

  const http = createServer(async (req, res) => {
    try {
      if (req.url?.startsWith('/admin/reset') && req.method === 'POST') return handleReset(req, res, db, clients, resetKey);
      if (req.url?.startsWith('/admin/snapshot') && req.method === 'GET') return handleSnapshot(req, res, db);
      return await serveStatic(req, res);
    } catch (err) {
      const reason = err instanceof PublicError ? err.reason : 'BAD_REQUEST';
      return writeJson(res, 400, error(reason));
    }
  });

  const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 16 * 1024 });

  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as ClientMessage;
        if (msg.v !== PROTOCOL_VERSION) return send(ws, error('BAD_VERSION'));
        if (msg.type === 'join') return handleJoin(ws, msg, db, clients);
        if (msg.type === 'resume') return handleResume(ws, msg, db, clients);
        if (msg.type === 'checkDelivery') {
          const session = clients.get(ws);
          if (!session) return send(ws,error('INVALID_TOKEN'));
          const c = msg.command;
          if (c?.v !== 1 || c.type !== 'cmd' || c.kind !== 'giveHerb' || !validCommandId(c.id)) return send(ws,error('BAD_REQUEST'));
          const prior = db.lookupCommand(session.room,session.actorId,c);
          if (!prior) return send(ws,{v:1,type:'deliveryUnknown',id:c.id});
          return send(ws,prior.ok ? {v:1,type:'ack',id:c.id,rev:prior.rev!} : reject(c.id,prior.reason!));
        }
        if (msg.type === 'cmd') return handleCommand(ws, msg, db, clients, failAfterCmdId, options.disconnectAfterDeliveryCommit);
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

  await new Promise<void>((resolve) => http.listen(port, host, resolve));
  const address = http.address();
  const actualPort = typeof address === 'object' && address ? address.port : port;
  return {
    http,
    wss,
    db,
    url: `http://${host}:${actualPort}`,
    close: async () => {
      for (const ws of wss.clients) ws.terminate();
      await new Promise<void>((resolve) => wss.close(() => resolve()));
      await new Promise<void>((resolve) => http.close(() => resolve()));
      db.close();
    },
  };
}

// A welcome establishes a single authoritative socket per actor in this process.
// Remove old bindings synchronously before handling any new status query.
function bindActor(ws: WebSocket, session: {room:string;actorId:string}, clients: Map<WebSocket,{room:string;actorId:string}>): void {
  for (const [other,prior] of clients) {
    if (other !== ws && prior.room === session.room && prior.actorId === session.actorId) {
      clients.delete(other);
      other.terminate();
    }
  }
  clients.set(ws,session);
}

function handleJoin(
  ws: WebSocket,
  msg: ClientMessage & { type: 'join' },
  db: AsciiMmoDb,
  clients: Map<WebSocket, { room: string; actorId: string }>,
): void {
  const joined = db.join(msg.room, msg.joinId, msg.name);
  bindActor(ws, { room: joined.room, actorId: joined.actorId },clients);
  send(ws, { v: 1, type: 'welcome', selfActorId: joined.actorId, token: joined.token, snapshot: joined.snapshot });
  if (joined.newSeat) broadcastSnapshot(joined.room, joined.snapshot, clients);
}

function handleResume(
  ws: WebSocket,
  msg: ClientMessage & { type: 'resume' },
  db: AsciiMmoDb,
  clients: Map<WebSocket, { room: string; actorId: string }>,
): void {
  const joined = db.resume(msg.token);
  bindActor(ws, { room: joined.room, actorId: joined.actorId },clients);
  send(ws, { v: 1, type: 'welcome', selfActorId: joined.actorId, token: joined.token, snapshot: joined.snapshot });
}

function handleCommand(
  ws: WebSocket,
  msg: CommandMessage,
  db: AsciiMmoDb,
  clients: Map<WebSocket, { room: string; actorId: string }>,
  failAfterCmdId: string | undefined,
  disconnectAfterDeliveryCommit?: boolean,
): void {
  const session = clients.get(ws);
  if (!session) return send(ws, reject(msg.id, 'INVALID_TOKEN'));
  if (!validCommandId(msg.id)) return send(ws, reject(msg.id, 'BAD_REQUEST'));
  const result = db.apply(session.room, session.actorId, msg);
  if (failAfterCmdId === msg.id && result.ok && !result.duplicate) {
    process.kill(process.pid, 'SIGKILL');
    return;
  }
  if (!result.ok) return send(ws, reject(msg.id, result.reason ?? 'BAD_REQUEST'));
  if (disconnectAfterDeliveryCommit && msg.kind === 'giveHerb' && !result.duplicate && result.snapshot) {
    clients.delete(ws);
    ws.terminate();
    broadcastSnapshot(session.room,result.snapshot,clients);
    return;
  }
  send(ws, { v: 1, type: 'ack', id: msg.id, rev: result.rev ?? result.snapshot?.rev ?? 0 });
  if (result.snapshot && !result.duplicate) broadcastSnapshot(session.room, result.snapshot, clients);
}

function broadcastSnapshot(room: string, snapshot: ServerMessage, clients: Map<WebSocket, { room: string; actorId: string }>): void {
  for (const [ws, session] of clients) {
    if (session.room === room && ws.readyState === WebSocket.OPEN) send(ws, snapshot);
  }
}

function handleReset(
  req: IncomingMessage,
  res: ServerResponse,
  db: AsciiMmoDb,
  clients: Map<WebSocket, { room: string; actorId: string }>,
  resetKey: string,
): void {
  if (req.headers['x-reset-key'] !== resetKey) return writeJson(res, 403, error('INVALID_TOKEN'));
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

function handleSnapshot(req: IncomingMessage, res: ServerResponse, db: AsciiMmoDb): void {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? '127.0.0.1'}`);
  const room = url.searchParams.get('room') ?? 'default';
  writeJson(res, 200, db.snapshot(room));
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

function assertLoopbackHost(host: string): void {
  if (host !== '127.0.0.1' && host !== '::1' && host !== 'localhost') {
    throw new Error('ascii-mmo-seed refuses non-loopback HOST; use 127.0.0.1, ::1, or localhost');
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const running = await startServer();
  console.log(`ascii-mmo-seed listening on ${running.url}`);
  console.log('reset key is configured via ASCII_MMO_RESET_KEY; default is for loopback-only tests');

  const shutdown = (): void => {
    running.close().finally(() => process.exit(0));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}
