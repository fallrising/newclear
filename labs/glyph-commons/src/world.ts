import type { CommandMessage, Direction, ErrorCode, PlayerState, Snapshot } from './protocol.js';

export const WIDTH = 9;
export const HEIGHT = 7;
export const SPAWN = { x: 1, y: 3 } as const;
export const TREE = { x: 2, y: 1 } as const;
export const BUILD_SITE = { x: 3, y: 3 } as const;
export const BRIDGE = { x: 4, y: 3 } as const;
export const TOWER = { x: 7, y: 3 } as const;

export interface MutableWorld {
  rev: number;
  players: PlayerState[];
  tree: 'standing' | 'stump';
  bridge: 'broken' | 'fixed';
  beacon: 'off' | 'lit';
}

export type CommandResult =
  | { ok: true; rev: number; snapshot: Snapshot }
  | { ok: false; reason: ErrorCode };

export function snapshotOf(world: MutableWorld): Snapshot {
  return {
    v: 1,
    type: 'snapshot',
    rev: world.rev,
    players: world.players.map((p) => ({ ...p })).sort((a, b) => a.id.localeCompare(b.id)),
    tree: world.tree,
    bridge: world.bridge,
    beacon: world.beacon,
  };
}

export function initialWorld(): MutableWorld {
  return { rev: 0, players: [], tree: 'standing', bridge: 'broken', beacon: 'off' };
}

export function canEnter(x: number, y: number, bridge: 'broken' | 'fixed'): boolean {
  if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) return false;
  if (x === BRIDGE.x && y === BRIDGE.y) return bridge === 'fixed';
  if (x === 4) return false;
  return true;
}

export function manhattan(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function applyCommand(world: MutableWorld, actorId: string, cmd: CommandMessage): CommandResult {
  const actor = world.players.find((p) => p.id === actorId);
  if (!actor) return { ok: false, reason: 'UNKNOWN_ACTOR' };

  switch (cmd.kind) {
    case 'move': {
      const dir = directionFromArgs(cmd.args);
      if (!dir) return { ok: false, reason: 'BAD_REQUEST' };
      const [dx, dy] = delta(dir);
      const nx = actor.x + dx;
      const ny = actor.y + dy;
      if (!canEnter(nx, ny, world.bridge)) return { ok: false, reason: 'OUT_OF_RANGE' };
      actor.x = nx;
      actor.y = ny;
      if (actor.x === TOWER.x && actor.y === TOWER.y && world.beacon === 'off') world.beacon = 'lit';
      return bump(world);
    }
    case 'harvest': {
      if (world.tree !== 'standing') return { ok: false, reason: 'TREE_EMPTY' };
      if (manhattan(actor, TREE) !== 1) return { ok: false, reason: 'NOT_ADJACENT' };
      actor.wood += 1;
      world.tree = 'stump';
      return bump(world);
    }
    case 'give': {
      const recipientId = recipientFromArgs(cmd.args);
      if (!recipientId) return { ok: false, reason: 'BAD_REQUEST' };
      const recipient = world.players.find((p) => p.id === recipientId);
      if (!recipient) return { ok: false, reason: 'UNKNOWN_ACTOR' };
      if (recipient.id === actor.id) return { ok: false, reason: 'BAD_REQUEST' };
      if (manhattan(actor, recipient) > 1) return { ok: false, reason: 'NOT_ADJACENT' };
      if (actor.wood < 1) return { ok: false, reason: 'NO_WOOD' };
      actor.wood -= 1;
      recipient.wood += 1;
      return bump(world);
    }
    case 'build': {
      if (world.bridge === 'fixed') return { ok: false, reason: 'BRIDGE_FIXED' };
      if (actor.x !== BUILD_SITE.x || actor.y !== BUILD_SITE.y) return { ok: false, reason: 'OUT_OF_RANGE' };
      if (actor.wood < 1) return { ok: false, reason: 'NO_WOOD' };
      actor.wood -= 1;
      world.bridge = 'fixed';
      return bump(world);
    }
    default:
      return { ok: false, reason: 'BAD_REQUEST' };
  }
}

function bump(world: MutableWorld): Extract<CommandResult, { ok: true }> {
  world.rev += 1;
  return { ok: true, rev: world.rev, snapshot: snapshotOf(world) };
}

function directionFromArgs(args: unknown): Direction | undefined {
  if (!args || typeof args !== 'object') return undefined;
  const dir = (args as { dir?: unknown }).dir;
  return dir === 'N' || dir === 'S' || dir === 'E' || dir === 'W' ? dir : undefined;
}

function recipientFromArgs(args: unknown): string | undefined {
  if (!args || typeof args !== 'object') return undefined;
  const actorId = (args as { actorId?: unknown }).actorId;
  return typeof actorId === 'string' && actorId.length > 0 ? actorId : undefined;
}

function delta(dir: Direction): [number, number] {
  switch (dir) {
    case 'N': return [0, -1];
    case 'S': return [0, 1];
    case 'E': return [1, 0];
    case 'W': return [-1, 0];
  }
}
