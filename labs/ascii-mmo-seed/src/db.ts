import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  ChatLine,
  CommandMessage,
  ErrorCode,
  Inventory,
  MonsterKind,
  MonsterState,
  ResourceKind,
  ResourceState,
  Snapshot,
} from './protocol.js';
import { addPlayer, initialWorld, applyCommand, snapshotOf, type MutableWorld } from './world.js';

const MAX_ACTORS = 8;
const MIN_SECRET_LENGTH = 16;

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

interface ActorIdRow { actor_id: string }
interface SessionRow { room_id: string; actor_id: string }
interface RoomRow { id: string; rev: number; next_chat_seq: number }
interface ActorRow {
  actor_id: string;
  name: string;
  x: number;
  y: number;
  hp: number;
  inventory_json: string;
}
interface ResourceRow {
  node_id: string;
  kind: ResourceKind;
  x: number;
  y: number;
  state: ResourceState;
}
interface MonsterRow {
  monster_id: string;
  kind: MonsterKind;
  x: number;
  y: number;
  hp: number;
  state: MonsterState;
}
interface ChatRow { seq: number; actor_id: string; text: string }
interface CommandRow {
  payload_hash: string;
  ok: 0 | 1;
  rev: number | null;
  reason: ErrorCode | null;
}

export class AsciiMmoDb {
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

  join(room: string, joinId: string, name?: string): JoinResult {
    if (!validRoom(room) || !validSecret(joinId)) throw new PublicError('BAD_REQUEST');
    const joinHash = hashSecret(joinId);
    const displayName = normalizeName(name);

    return this.tx(() => {
      this.ensureRoom(room);
      const actorRow = this.db.prepare('SELECT actor_id FROM actors WHERE room_id = ? AND join_hash = ?')
        .get(room, joinHash) as unknown as ActorIdRow | undefined;
      let actorId = actorRow?.actor_id;
      let newSeat = false;

      if (!actorId) {
        const existing = this.db.prepare('SELECT actor_id FROM actors WHERE room_id = ? ORDER BY actor_id')
          .all(room) as unknown as ActorIdRow[];
        if (existing.length >= MAX_ACTORS) throw new PublicError('ROOM_FULL');
        actorId = firstOpenActorId(existing.map((row) => row.actor_id));
        const world = this.loadWorld(room);
        addPlayer(world, actorId, displayName ?? actorId);
        this.saveWorld(room, world);
        const actor = world.players.find((player) => player.id === actorId);
        if (!actor) throw new Error(`failed to create actor: ${actorId}`);
        this.db.prepare('UPDATE actors SET join_hash = ? WHERE room_id = ? AND actor_id = ?')
          .run(joinHash, room, actorId);
        newSeat = true;
      } else if (displayName) {
        this.db.prepare('UPDATE actors SET name = ? WHERE room_id = ? AND actor_id = ?')
          .run(displayName, room, actorId);
      }

      const token = randomToken();
      this.db.prepare('INSERT INTO sessions(room_id, token_hash, actor_id) VALUES (?, ?, ?)')
        .run(room, hashSecret(token), actorId);
      return { room, actorId, token, snapshot: this.snapshot(room), newSeat };
    });
  }

  resume(token: string): JoinResult {
    if (!validSecret(token)) throw new PublicError('INVALID_TOKEN');
    return this.tx(() => {
      const session = this.db.prepare('SELECT room_id, actor_id FROM sessions WHERE token_hash = ?')
        .get(hashSecret(token)) as unknown as SessionRow | undefined;
      if (!session) throw new PublicError('INVALID_TOKEN');
      const newToken = randomToken();
      this.db.prepare('INSERT INTO sessions(room_id, token_hash, actor_id) VALUES (?, ?, ?)')
        .run(session.room_id, hashSecret(newToken), session.actor_id);
      return { room: session.room_id, actorId: session.actor_id, token: newToken, snapshot: this.snapshot(session.room_id), newSeat: false };
    });
  }

  // Read the original command outcome only; a missing receipt never runs the command.
  lookupCommand(room: string, actorId: string, cmd: CommandMessage): StoredCommandResult | undefined {
    const prior = this.db.prepare('SELECT payload_hash, ok, rev, reason FROM commands WHERE room_id = ? AND actor_id = ? AND cmd_id = ?')
      .get(room, actorId, cmd.id) as unknown as CommandRow | undefined;
    if (!prior) return undefined;
    const hash = hashPayload({ v: cmd.v, type: cmd.type, id: cmd.id, kind: cmd.kind, args: cmd.args ?? null });
    if (prior.payload_hash !== hash) return { duplicate:true, ok:false, reason:'ID_CONFLICT' };
    return prior.ok ? { duplicate:true, ok:true, rev:prior.rev! } : { duplicate:true, ok:false, reason:prior.reason! };
  }

  apply(room: string, actorId: string, cmd: CommandMessage): StoredCommandResult {
    if (!validRoom(room) || !validCommand(cmd)) return { duplicate: false, ok: false, reason: 'BAD_REQUEST' };
    const payloadHash = hashPayload({ v: cmd.v, type: cmd.type, id: cmd.id, kind: cmd.kind, args: cmd.args ?? null });

    return this.tx(() => {
      this.ensureRoom(room);
      const prior = this.lookupCommand(room, actorId, cmd);
      if (prior) return prior.ok ? { ...prior, snapshot:this.snapshot(room) } : prior;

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

  resetRoom(room: string): Snapshot {
    if (!validRoom(room)) throw new PublicError('BAD_REQUEST');
    return this.tx(() => {
      this.db.prepare('DELETE FROM commands WHERE room_id = ?').run(room);
      this.db.prepare('DELETE FROM sessions WHERE room_id = ?').run(room);
      this.db.prepare('DELETE FROM chat WHERE room_id = ?').run(room);
      this.db.prepare('DELETE FROM monsters WHERE room_id = ?').run(room);
      this.db.prepare('DELETE FROM resources WHERE room_id = ?').run(room);
      this.db.prepare('DELETE FROM actors WHERE room_id = ?').run(room);
      this.db.prepare('DELETE FROM rooms WHERE id = ?').run(room);
      this.ensureRoom(room);
      return this.snapshot(room);
    });
  }

  private loadWorld(room: string): MutableWorld {
    this.ensureRoom(room);
    const roomRow = this.db.prepare('SELECT id, rev, next_chat_seq FROM rooms WHERE id = ?').get(room) as unknown as RoomRow;
    const actors = this.db.prepare('SELECT actor_id, name, x, y, hp, inventory_json FROM actors WHERE room_id = ? ORDER BY actor_id')
      .all(room) as unknown as ActorRow[];
    const resources = this.db.prepare('SELECT node_id, kind, x, y, state FROM resources WHERE room_id = ? ORDER BY node_id')
      .all(room) as unknown as ResourceRow[];
    const monsters = this.db.prepare('SELECT monster_id, kind, x, y, hp, state FROM monsters WHERE room_id = ? ORDER BY monster_id')
      .all(room) as unknown as MonsterRow[];
    const chat = this.db.prepare('SELECT seq, actor_id, text FROM chat WHERE room_id = ? ORDER BY seq')
      .all(room) as unknown as ChatRow[];

    return {
      rev: roomRow.rev,
      nextChatSeq: roomRow.next_chat_seq,
      players: actors.map((actor) => ({
        id: actor.actor_id,
        name: actor.name,
        x: actor.x,
        y: actor.y,
        hp: actor.hp,
        inventory: parseInventory(actor.inventory_json),
      })),
      resources: resources.map((resource) => ({ id: resource.node_id, kind: resource.kind, x: resource.x, y: resource.y, state: resource.state })),
      monsters: monsters.map((monster) => ({ id: monster.monster_id, kind: monster.kind, x: monster.x, y: monster.y, hp: monster.hp, state: monster.state })),
      chat: chat.map((line) => ({ seq: line.seq, actorId: line.actor_id, text: line.text })),
    };
  }

  private saveWorld(room: string, world: MutableWorld): void {
    this.db.prepare('UPDATE rooms SET rev = ?, next_chat_seq = ? WHERE id = ?').run(world.rev, world.nextChatSeq, room);

    const upsertActor = this.db.prepare(`
      INSERT INTO actors(room_id, actor_id, join_hash, name, x, y, hp, inventory_json)
      VALUES (?, ?, '', ?, ?, ?, ?, ?)
      ON CONFLICT(room_id, actor_id) DO UPDATE SET
        name = excluded.name,
        x = excluded.x,
        y = excluded.y,
        hp = excluded.hp,
        inventory_json = excluded.inventory_json
    `);
    for (const player of world.players) {
      upsertActor.run(room, player.id, player.name, player.x, player.y, player.hp, JSON.stringify(player.inventory));
    }

    const updateResource = this.db.prepare('UPDATE resources SET state = ? WHERE room_id = ? AND node_id = ?');
    for (const resource of world.resources) updateResource.run(resource.state, room, resource.id);

    const updateMonster = this.db.prepare('UPDATE monsters SET hp = ?, state = ? WHERE room_id = ? AND monster_id = ?');
    for (const monster of world.monsters) updateMonster.run(monster.hp, monster.state, room, monster.id);

    this.db.prepare('DELETE FROM chat WHERE room_id = ?').run(room);
    const insertChat = this.db.prepare('INSERT INTO chat(room_id, seq, actor_id, text) VALUES (?, ?, ?, ?)');
    for (const line of world.chat) insertChat.run(room, line.seq, line.actorId, line.text);
  }

  private ensureRoom(room: string): void {
    if (!validRoom(room)) throw new PublicError('BAD_REQUEST');
    const inserted = this.db.prepare('INSERT OR IGNORE INTO rooms(id, rev, next_chat_seq) VALUES (?, 0, 1)').run(room);
    if (inserted.changes === 0) return;

    const world = initialWorld();
    const insertResource = this.db.prepare('INSERT INTO resources(room_id, node_id, kind, x, y, state) VALUES (?, ?, ?, ?, ?, ?)');
    for (const resource of world.resources) insertResource.run(room, resource.id, resource.kind, resource.x, resource.y, resource.state);
    const insertMonster = this.db.prepare('INSERT INTO monsters(room_id, monster_id, kind, x, y, hp, state) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const monster of world.monsters) insertMonster.run(room, monster.id, monster.kind, monster.x, monster.y, monster.hp, monster.state);
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS rooms (
        id TEXT PRIMARY KEY,
        rev INTEGER NOT NULL,
        next_chat_seq INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS actors (
        room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
        actor_id TEXT NOT NULL,
        join_hash TEXT NOT NULL,
        name TEXT NOT NULL,
        x INTEGER NOT NULL,
        y INTEGER NOT NULL,
        hp INTEGER NOT NULL,
        inventory_json TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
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
      CREATE TABLE IF NOT EXISTS resources (
        room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
        node_id TEXT NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('tree', 'stone', 'herb')),
        x INTEGER NOT NULL,
        y INTEGER NOT NULL,
        state TEXT NOT NULL CHECK (state IN ('available', 'depleted')),
        PRIMARY KEY(room_id, node_id)
      );
      CREATE TABLE IF NOT EXISTS monsters (
        room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
        monster_id TEXT NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('slime')),
        x INTEGER NOT NULL,
        y INTEGER NOT NULL,
        hp INTEGER NOT NULL,
        state TEXT NOT NULL CHECK (state IN ('alive', 'dead')),
        PRIMARY KEY(room_id, monster_id)
      );
      CREATE TABLE IF NOT EXISTS chat (
        room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
        seq INTEGER NOT NULL,
        actor_id TEXT NOT NULL,
        text TEXT NOT NULL,
        PRIMARY KEY(room_id, seq)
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

function validSecret(value: string): boolean {
  return typeof value === 'string' && value.length >= MIN_SECRET_LENGTH && value.length <= 512;
}

function validCommand(cmd: CommandMessage): boolean {
  return cmd?.v === 1 && cmd.type === 'cmd' && typeof cmd.id === 'string' && cmd.id.length > 0 && cmd.id.length <= 128;
}

function firstOpenActorId(ids: string[]): string {
  for (let i = 1; i <= MAX_ACTORS; i += 1) {
    const id = `p${i}`;
    if (!ids.includes(id)) return id;
  }
  throw new PublicError('ROOM_FULL');
}

function normalizeName(name: string | undefined): string | undefined {
  if (typeof name !== 'string') return undefined;
  const normalized = name.trim().replace(/\s+/g, ' ').slice(0, 24);
  return normalized.length > 0 ? normalized : undefined;
}

function parseInventory(json: string): Inventory {
  const parsed = JSON.parse(json) as Partial<Inventory>;
  return {
    wood: Number(parsed.wood ?? 0),
    stone: Number(parsed.stone ?? 0),
    herb: Number(parsed.herb ?? 0),
    slimeGel: Number(parsed.slimeGel ?? 0),
    potion: Number(parsed.potion ?? 0),
  };
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(obj[key])}`).join(',')}}`;
}
