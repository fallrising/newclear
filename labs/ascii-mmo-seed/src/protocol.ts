export const PROTOCOL_VERSION = 1 as const;

export type Direction = 'N' | 'S' | 'E' | 'W';

export type CommandKind = 'move' | 'gather' | 'attack' | 'craft' | 'giveHerb' | 'exchangeStone' | 'drinkPotion' | 'rest' | 'say';

export type ErrorCode =
  | 'BAD_REQUEST'
  | 'BAD_VERSION'
  | 'BLOCKED'
  | 'DEAD'
  | 'ID_CONFLICT'
  | 'INVALID_TOKEN'
  | 'NOT_EXHAUSTED'
  | 'FULL_HP'
  | 'NO_ITEM'
  | 'NO_RESOURCE'
  | 'NOT_ADJACENT'
  | 'OUT_OF_RANGE'
  | 'ROOM_FULL'
  | 'TARGET_GONE'
  | 'UNKNOWN_ACTOR';

export interface CommandMessage {
  v: 1;
  type: 'cmd';
  id: string;
  kind: CommandKind;
  args?: unknown;
}

export interface JoinMessage {
  v: 1;
  type: 'join';
  room: string;
  joinId: string;
  name?: string;
}

export interface ResumeMessage {
  v: 1;
  type: 'resume';
  token: string;
}

export type ClientMessage = JoinMessage | ResumeMessage | CommandMessage | {v:1; type:'checkDelivery'; command:CommandMessage};

export interface Inventory {
  wood: number;
  stone: number;
  herb: number;
  slimeGel: number;
  potion: number;
}

export interface PlayerState {
  id: string;
  name: string;
  x: number;
  y: number;
  hp: number;
  inventory: Inventory;
}

export type ResourceKind = 'tree' | 'stone' | 'herb';
export type ResourceState = 'available' | 'depleted';

export interface ResourceNodeState {
  id: string;
  kind: ResourceKind;
  x: number;
  y: number;
  state: ResourceState;
}

export type MonsterKind = 'slime';
export type MonsterState = 'alive' | 'dead';

export interface MonsterStateView {
  id: string;
  kind: MonsterKind;
  x: number;
  y: number;
  hp: number;
  state: MonsterState;
}

export interface ChatLine {
  seq: number;
  actorId: string;
  text: string;
}

export interface Snapshot {
  v: 1;
  type: 'snapshot';
  rev: number;
  width: number;
  height: number;
  players: PlayerState[];
  resources: ResourceNodeState[];
  monsters: MonsterStateView[];
  chat: ChatLine[];
}

export interface WelcomeMessage {
  v: 1;
  type: 'welcome';
  selfActorId: string;
  token: string;
  snapshot: Snapshot;
}

export interface AckMessage {
  v: 1;
  type: 'ack';
  id: string;
  rev: number;
}

export interface RejectMessage {
  v: 1;
  type: 'reject';
  id?: string;
  reason: ErrorCode;
}

export interface ErrorMessage {
  v: 1;
  type: 'error';
  reason: ErrorCode;
  message?: string;
}

export type ServerMessage = {v:1; type:'deliveryUnknown'; id:string} | WelcomeMessage | Snapshot | AckMessage | RejectMessage | ErrorMessage;

export function reject(id: string | undefined, reason: ErrorCode): RejectMessage {
  return { v: PROTOCOL_VERSION, type: 'reject', id, reason };
}

export function error(reason: ErrorCode, message?: string): ErrorMessage {
  return { v: PROTOCOL_VERSION, type: 'error', reason, ...(message ? { message } : {}) };
}
