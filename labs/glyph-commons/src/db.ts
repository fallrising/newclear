import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { CommandMessage, ErrorCode, Snapshot } from './protocol.js';
import { applyCommand, initialWorld, snapshotOf, SPAWN, type MutableWorld } from './world.js';

const MAX_ACTORS = 4;

export interface JoinResult {
  room: string;
  actorId: string;
  token: string;
  snapshot: Snapshot;
  newSeat: boolean;
}

export interface StoredCommandResult {
  duplicate: boolean;
  ok: boolean;
  rev?: number;
  reason?: ErrorCode;
  snapshot?: Snapshot;
}

interface ActorRow {
  actor_id: string;
  x: number;
  y: number;
  wood: number;
}

interface RoomRow {
  id: string;
  rev: number;
  tree: 'standing' | 'stump';
  bridge: 'broken' | 'fixed';
  beacon: 'off' | 'lit';
}

interface CommandRow {
  payload_hash: string;
  ok: 0 | 1;
  rev: number | null;
  reason: ErrorCode | null;
}

interface SessionRow {
  room_id: string;
  actor_id: string;
}

export class GlyphDb {
  private db: DatabaseSync;

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec('PRAGMA journal_mode = WAL');
    this.db.exec('PRAGMA foreign_keys = ON');
    this.migrate();
  }

  close(): void {
    this.db.close();
  }

  join(room: string, joinId: string): JoinResult {
    if (!validRoom(room) || typeof joinId !== 'string' || joinId.length < 16 || joinId.length > 512) throw new PublicError('BAD_REQUEST');
    const joinHash = hashSecret(joinId);
    return this.tx(() => {
      this.ensureRoom(room);
      const actorRow = this.db.prepare('SELECT actor_id FROM actors WHERE room_id = ? AND join_hash = ?')
        .get(room, joinHash) as unknown as { actor_id: string } | undefined;
      let actorId = actorRow?.actor_id;
      let newSeat = false;

      if (!actorId) {
        const existing = this.db.prepare('SELECT actor_id FROM actors WHERE room_id = ? ORDER BY actor_id').all(room) as unknown as Array<{ actor_id: string }>;
        if (existing.length >= MAX_ACTORS) throw new PublicError('ROOM_FULL');
        actorId = firstOpenActorId(existing.map((r) => r.actor_id));
        this.db.prepare('INSERT INTO actors(room_id, actor_id, join_hash, x, y, wood) VALUES (?, ?, ?, ?, ?, 0)')
          .run(room, actorId, joinHash, SPAWN.x, SPAWN.y);
        this.db.prepare('UPDATE rooms SET rev = rev + 1 WHERE id = ?').run(room);
        newSeat = true;
      }

      const token = randomToken();
      this.db.prepare('INSERT INTO sessions(room_id, token_hash, actor_id) VALUES (?, ?, ?)')
        .run(room, hashSecret(token), actorId);
      return { room, actorId, token, snapshot: this.snapshot(room), newSeat };
    });
  }

  resume(token: string): JoinResult {
    if (typeof token !== 'string' || !token) throw new PublicError('INVALID_TOKEN');
    const tokenHash = hashSecret(token);
    return this.tx(() => {
      const session = this.db.prepare('SELECT room_id, actor_id FROM sessions WHERE token_hash = ?')
        .get(tokenHash) as unknown as SessionRow | undefined;
      if (!session) throw new PublicError('INVALID_TOKEN');
      const newToken = randomToken();
      this.db.prepare('INSERT INTO sessions(room_id, token_hash, actor_id) VALUES (?, ?, ?)')
        .run(session.room_id, hashSecret(newToken), session.actor_id);
      return { room: session.room_id, actorId: session.actor_id, token: newToken, snapshot: this.snapshot(session.room_id), newSeat: false };
    });
  }

  apply(room: string, actorId: string, cmd: CommandMessage): StoredCommandResult {
    const payloadHash = hashPayload({ v: cmd.v, type: cmd.type, id: cmd.id, kind: cmd.kind, args: cmd.args ?? null });
    return this.tx(() => {
      const prior = this.db.prepare('SELECT payload_hash, ok, rev, reason FROM commands WHERE room_id = ? AND actor_id = ? AND cmd_id = ?')
        .get(room, actorId, cmd.id) as unknown as CommandRow | undefined;
      if (prior) {
        if (prior.payload_hash !== payloadHash) return { duplicate: true, ok: false, reason: 'ID_CONFLICT' };
        if (prior.ok) return { duplicate: true, ok: true, rev: prior.rev ?? this.snapshot(room).rev, snapshot: this.snapshot(room) };
        return { duplicate: true, ok: false, reason: prior.reason ?? 'BAD_REQUEST' };
      }

      const world = this.loadWorld(room);
      const result = applyCommand(world, actorId, cmd);
      if (!result.ok) {
        this.db.prepare('INSERT INTO commands(room_id, actor_id, cmd_id, payload_hash, ok, rev, reason) VALUES (?, ?, ?, ?, 0, NULL, ?)')
          .run(room, actorId, cmd.id, payloadHash, result.reason);
        return { duplicate: false, ok: false, reason: result.reason };
      }

      this.saveWorld(room, world);
      this.db.prepare('INSERT INTO commands(room_id, actor_id, cmd_id, payload_hash, ok, rev, reason) VALUES (?, ?, ?, ?, 1, ?, NULL)')
        .run(room, actorId, cmd.id, payloadHash, result.rev);
      return { duplicate: false, ok: true, rev: result.rev, snapshot: result.snapshot };
    });
  }

  snapshot(room: string): Snapshot {
    this.ensureRoom(room);
    return snapshotOf(this.loadWorld(room));
  }

  readOnlySnapshot(room: string): Snapshot {
    if (!validRoom(room)) throw new PublicError('BAD_REQUEST');
    const r = this.db.prepare('SELECT id, rev, tree, bridge, beacon FROM rooms WHERE id = ?').get(room) as unknown as RoomRow | undefined;
    if (!r) return snapshotOf(initialWorld());
    const players = this.db.prepare('SELECT actor_id, x, y, wood FROM actors WHERE room_id = ? ORDER BY actor_id').all(room) as unknown as ActorRow[];
    return snapshotOf({
      rev: r.rev,
      tree: r.tree,
      bridge: r.bridge,
      beacon: r.beacon,
      players: players.map((p) => ({ id: p.actor_id, x: p.x, y: p.y, wood: p.wood })),
    });
  }

  resetRoom(room: string): Snapshot {
    if (!validRoom(room)) throw new PublicError('BAD_REQUEST');
    return this.tx(() => {
      this.db.prepare('DELETE FROM commands WHERE room_id = ?').run(room);
      this.db.prepare('DELETE FROM sessions WHERE room_id = ?').run(room);
      this.db.prepare('DELETE FROM actors WHERE room_id = ?').run(room);
      this.db.prepare('DELETE FROM rooms WHERE id = ?').run(room);
      this.ensureRoom(room);
      return this.snapshot(room);
    });
  }

  private loadWorld(room: string): MutableWorld {
    this.ensureRoom(room);
    const r = this.db.prepare('SELECT id, rev, tree, bridge, beacon FROM rooms WHERE id = ?').get(room) as unknown as RoomRow;
    const players = this.db.prepare('SELECT actor_id, x, y, wood FROM actors WHERE room_id = ? ORDER BY actor_id').all(room) as unknown as ActorRow[];
    return {
      rev: r.rev,
      tree: r.tree,
      bridge: r.bridge,
      beacon: r.beacon,
      players: players.map((p) => ({ id: p.actor_id, x: p.x, y: p.y, wood: p.wood })),
    };
  }

  private saveWorld(room: string, world: MutableWorld): void {
    this.db.prepare('UPDATE rooms SET rev = ?, tree = ?, bridge = ?, beacon = ? WHERE id = ?')
      .run(world.rev, world.tree, world.bridge, world.beacon, room);
    const update = this.db.prepare('UPDATE actors SET x = ?, y = ?, wood = ? WHERE room_id = ? AND actor_id = ?');
    for (const p of world.players) update.run(p.x, p.y, p.wood, room, p.id);
  }

  private ensureRoom(room: string): void {
    if (!validRoom(room)) throw new PublicError('BAD_REQUEST');
    this.db.prepare('INSERT OR IGNORE INTO rooms(id, rev, tree, bridge, beacon) VALUES (?, 0, \'standing\', \'broken\', \'off\')').run(room);
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS rooms (
        id TEXT PRIMARY KEY,
        rev INTEGER NOT NULL,
        tree TEXT NOT NULL CHECK (tree IN ('standing', 'stump')),
        bridge TEXT NOT NULL CHECK (bridge IN ('broken', 'fixed')),
        beacon TEXT NOT NULL CHECK (beacon IN ('off', 'lit'))
      );
      CREATE TABLE IF NOT EXISTS actors (
        room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
        actor_id TEXT NOT NULL,
        join_hash TEXT NOT NULL,
        x INTEGER NOT NULL,
        y INTEGER NOT NULL,
        wood INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY(room_id, actor_id),
        UNIQUE(room_id, join_hash)
      );
      CREATE TABLE IF NOT EXISTS sessions (
        room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
        token_hash TEXT PRIMARY KEY,
        actor_id TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(room_id, actor_id) REFERENCES actors(room_id, actor_id) ON DELETE CASCADE
      );
      CREATE TABLE IF NOT EXISTS commands (
        room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
        actor_id TEXT NOT NULL,
        cmd_id TEXT NOT NULL,
        payload_hash TEXT NOT NULL,
        ok INTEGER NOT NULL CHECK (ok IN (0, 1)),
        rev INTEGER,
        reason TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY(room_id, actor_id, cmd_id),
        FOREIGN KEY(room_id, actor_id) REFERENCES actors(room_id, actor_id) ON DELETE CASCADE
      );
    `);
  }

  private tx<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }
}

export class PublicError extends Error {
  constructor(public reason: ErrorCode) {
    super(reason);
  }
}

export function hashSecret(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function hashPayload(value: unknown): string {
  return hashSecret(stableStringify(value));
}

function randomToken(): string {
  return randomBytes(32).toString('base64url');
}

function validRoom(room: string): boolean {
  return typeof room === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(room);
}

function firstOpenActorId(ids: string[]): string {
  for (let i = 1; i <= MAX_ACTORS; i += 1) {
    const id = `p${i}`;
    if (!ids.includes(id)) return id;
  }
  throw new PublicError('ROOM_FULL');
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`;
}
