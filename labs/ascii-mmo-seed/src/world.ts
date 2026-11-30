import type {
  ChatLine,
  CommandMessage,
  Direction,
  ErrorCode,
  Inventory,
  MonsterStateView,
  PlayerState,
  ResourceNodeState,
  Snapshot,
} from './protocol.js';

export const WIDTH = 32;
export const HEIGHT = 18;
export const SPAWN = { x: 4, y: 9 } as const;
export const CAMPFIRE = { x: 7, y: 9 } as const;
export const MAX_CHAT_LINES = 20;
export const MAX_HP = 10;
const POTION_HEAL = 3;

export interface MutableWorld {
  rev: number;
  nextChatSeq: number;
  players: PlayerState[];
  resources: ResourceNodeState[];
  monsters: MonsterStateView[];
  chat: ChatLine[];
}

export type CommandResult =
  | { ok: true; rev: number; snapshot: Snapshot }
  | { ok: false; reason: ErrorCode };

export function emptyInventory(): Inventory {
  return { wood: 0, stone: 0, herb: 0, slimeGel: 0, potion: 0 };
}

export function initialWorld(): MutableWorld {
  return {
    rev: 0,
    nextChatSeq: 1,
    players: [],
    resources: [
      { id: 'tree-1', kind: 'tree', x: 10, y: 7, state: 'available' },
      { id: 'tree-2', kind: 'tree', x: 12, y: 11, state: 'available' },
      { id: 'herb-1', kind: 'herb', x: 6, y: 6, state: 'available' },
      { id: 'herb-2', kind: 'herb', x: 14, y: 8, state: 'available' },
      { id: 'stone-1', kind: 'stone', x: 18, y: 10, state: 'available' },
    ],
    monsters: [
      { id: 'slime-1', kind: 'slime', x: 14, y: 9, hp: 3, state: 'alive' },
      { id: 'slime-2', kind: 'slime', x: 20, y: 7, hp: 3, state: 'alive' },
    ],
    chat: [],
  };
}

export function addPlayer(world: MutableWorld, id: string, name = id): PlayerState {
  if (world.players.some((player) => player.id === id)) throw new Error(`duplicate actor id: ${id}`);
  const player: PlayerState = { id, name, x: SPAWN.x, y: SPAWN.y, hp: MAX_HP, inventory: emptyInventory() };
  world.players.push(player);
  world.rev += 1;
  return { ...player, inventory: { ...player.inventory } };
}

export function snapshotOf(world: MutableWorld): Snapshot {
  return {
    v: 1,
    type: 'snapshot',
    rev: world.rev,
    width: WIDTH,
    height: HEIGHT,
    players: world.players
      .map((player) => ({ ...player, inventory: { ...player.inventory } }))
      .sort((a, b) => a.id.localeCompare(b.id)),
    resources: world.resources.map((node) => ({ ...node })).sort((a, b) => a.id.localeCompare(b.id)),
    monsters: world.monsters.map((monster) => ({ ...monster })).sort((a, b) => a.id.localeCompare(b.id)),
    chat: world.chat.map((line) => ({ ...line })),
  };
}

export function applyCommand(world: MutableWorld, actorId: string, cmd: CommandMessage): CommandResult {
  const actor = world.players.find((player) => player.id === actorId);
  if (!actor) return { ok: false, reason: 'UNKNOWN_ACTOR' };
  if (actor.hp <= 0) return { ok: false, reason: 'DEAD' };

  switch (cmd.kind) {
    case 'move': return applyMove(world, actor, cmd.args);
    case 'gather': return applyGather(world, actor, cmd.args);
    case 'attack': return applyAttack(world, actor, cmd.args);
    case 'giveHerb': {
      const targetId = targetIdFromArgs(cmd.args);
      if (!targetId || targetId === actor.id) return { ok: false, reason: 'BAD_REQUEST' };
      const recipient = world.players.find(p => p.id === targetId);
      if (!recipient) return { ok: false, reason: 'UNKNOWN_ACTOR' };
      if (manhattan(actor, recipient) > 1) return { ok: false, reason: 'NOT_ADJACENT' };
      if (actor.inventory.herb < 1) return { ok: false, reason: 'NO_ITEM' };
      actor.inventory.herb--;
      recipient.inventory.herb++;
      return bump(world);
    }
    case 'rest': {
      if (manhattan(actor, CAMPFIRE) > 1) return { ok:false, reason:'NOT_ADJACENT' };
      const herb = world.resources.find(n => n.id === 'herb-1');
      const slime = world.monsters.find(m => m.id === 'slime-1');
      if (herb?.state !== 'depleted' || slime?.state !== 'dead') return { ok:false, reason:'NOT_EXHAUSTED' };
      if (world.players.some(p => manhattan(p,herb) === 0 || manhattan(p,slime) === 0)) return { ok:false, reason:'BLOCKED' };
      herb.state = 'available'; slime.state = 'alive'; slime.hp = 3;
      return bump(world);
    }
    case 'exchangeStone': {
      if (manhattan(actor, CAMPFIRE) > 1) return { ok: false, reason: 'NOT_ADJACENT' };
      if (actor.inventory.stone < 1) return { ok: false, reason: 'NO_ITEM' };
      actor.inventory.stone--;
      actor.inventory.potion++;
      return bump(world);
    }
    case 'drinkPotion': {
      if (actor.inventory.potion < 1) return { ok: false, reason: 'NO_ITEM' };
      if (actor.hp >= MAX_HP) return { ok: false, reason: 'FULL_HP' };
      actor.inventory.potion--;
      actor.hp = Math.min(MAX_HP, actor.hp + POTION_HEAL);
      return bump(world);
    }
    case 'craft': return applyCraft(world, actor, cmd.args);
    case 'say': return applySay(world, actor, cmd.args);
    default: return { ok: false, reason: 'BAD_REQUEST' };
  }
}

function applyMove(world: MutableWorld, actor: PlayerState, args: unknown): CommandResult {
  const dir = directionFromArgs(args);
  if (!dir) return { ok: false, reason: 'BAD_REQUEST' };
  const [dx, dy] = delta(dir);
  const nx = actor.x + dx;
  const ny = actor.y + dy;
  if (!inBounds(nx, ny)) return { ok: false, reason: 'OUT_OF_RANGE' };
  if (isBlocked(world, nx, ny)) return { ok: false, reason: 'BLOCKED' };
  actor.x = nx;
  actor.y = ny;
  return bump(world);
}

function applyGather(world: MutableWorld, actor: PlayerState, args: unknown): CommandResult {
  const targetId = targetIdFromArgs(args);
  if (!targetId) return { ok: false, reason: 'BAD_REQUEST' };
  const node = world.resources.find((resource) => resource.id === targetId);
  if (!node) return { ok: false, reason: 'TARGET_GONE' };
  if (node.state !== 'available') return { ok: false, reason: 'NO_RESOURCE' };
  if (manhattan(actor, node) !== 1) return { ok: false, reason: 'NOT_ADJACENT' };

  if (node.kind === 'tree') actor.inventory.wood += 1;
  if (node.kind === 'stone') actor.inventory.stone += 1;
  if (node.kind === 'herb') actor.inventory.herb += 1;
  node.state = 'depleted';
  return bump(world);
}

function applyAttack(world: MutableWorld, actor: PlayerState, args: unknown): CommandResult {
  const targetId = targetIdFromArgs(args);
  if (!targetId) return { ok: false, reason: 'BAD_REQUEST' };
  const monster = world.monsters.find((candidate) => candidate.id === targetId);
  if (!monster) return { ok: false, reason: 'TARGET_GONE' };
  if (monster.state !== 'alive') return { ok: false, reason: 'TARGET_GONE' };
  if (manhattan(actor, monster) > 1) return { ok: false, reason: 'NOT_ADJACENT' };

  monster.hp = Math.max(0, monster.hp - 2);
  if (monster.hp === 0) {
    monster.state = 'dead';
    actor.inventory.slimeGel += 1;
  } else {
    actor.hp = Math.max(0, actor.hp - 1);
  }
  return bump(world);
}

function applyCraft(world: MutableWorld, actor: PlayerState, args: unknown): CommandResult {
  const recipe = recipeFromArgs(args);
  if (recipe !== 'potion') return { ok: false, reason: 'BAD_REQUEST' };
  if (manhattan(actor, CAMPFIRE) > 1) return { ok: false, reason: 'NOT_ADJACENT' };
  if (actor.inventory.herb < 1 || actor.inventory.slimeGel < 1) return { ok: false, reason: 'NO_ITEM' };
  actor.inventory.herb -= 1;
  actor.inventory.slimeGel -= 1;
  actor.inventory.potion += 1;
  return bump(world);
}

function applySay(world: MutableWorld, actor: PlayerState, args: unknown): CommandResult {
  const text = textFromArgs(args);
  if (!text) return { ok: false, reason: 'BAD_REQUEST' };
  world.chat.push({ seq: world.nextChatSeq, actorId: actor.id, text });
  world.nextChatSeq += 1;
  if (world.chat.length > MAX_CHAT_LINES) world.chat.splice(0, world.chat.length - MAX_CHAT_LINES);
  return bump(world);
}

function bump(world: MutableWorld): Extract<CommandResult, { ok: true }> {
  world.rev += 1;
  return { ok: true, rev: world.rev, snapshot: snapshotOf(world) };
}

function inBounds(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < WIDTH && y < HEIGHT;
}

function isBlocked(world: MutableWorld, x: number, y: number): boolean {
  if (x === CAMPFIRE.x && y === CAMPFIRE.y) return true;
  if (x === 16 && y >= 2 && y <= 15 && y !== 9) return true;
  return world.resources.some((resource) => resource.state === 'available' && resource.x === x && resource.y === y);
}

export function manhattan(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function directionFromArgs(args: unknown): Direction | undefined {
  if (!args || typeof args !== 'object') return undefined;
  const dir = (args as { dir?: unknown }).dir;
  return dir === 'N' || dir === 'S' || dir === 'E' || dir === 'W' ? dir : undefined;
}

function targetIdFromArgs(args: unknown): string | undefined {
  if (!args || typeof args !== 'object') return undefined;
  const targetId = (args as { targetId?: unknown }).targetId;
  return typeof targetId === 'string' && targetId.length > 0 ? targetId : undefined;
}

function recipeFromArgs(args: unknown): string | undefined {
  if (!args || typeof args !== 'object') return undefined;
  const recipe = (args as { recipe?: unknown }).recipe;
  return typeof recipe === 'string' && recipe.length > 0 ? recipe : undefined;
}

function textFromArgs(args: unknown): string | undefined {
  if (!args || typeof args !== 'object') return undefined;
  const raw = (args as { text?: unknown }).text;
  if (typeof raw !== 'string') return undefined;
  const text = raw.trim().replace(/\s+/g, ' ').slice(0, 120);
  return text.length > 0 ? text : undefined;
}

function delta(dir: Direction): [number, number] {
  switch (dir) {
    case 'N': return [0, -1];
    case 'S': return [0, 1];
    case 'E': return [1, 0];
    case 'W': return [-1, 0];
  }
}
