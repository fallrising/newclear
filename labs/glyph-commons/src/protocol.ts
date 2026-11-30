export const PROTOCOL_VERSION = 1 as const;

export type ErrorCode =
  | 'BAD_VERSION'
  | 'INVALID_TOKEN'
  | 'ROOM_FULL'
  | 'OUT_OF_RANGE'
  | 'NO_WOOD'
  | 'ID_CONFLICT'
  | 'BAD_REQUEST'
  | 'NOT_ADJACENT'
  | 'TREE_EMPTY'
  | 'BRIDGE_FIXED'
  | 'UNKNOWN_ACTOR';

export type Direction = 'N' | 'S' | 'E' | 'W';
export type CommandKind = 'move' | 'harvest' | 'build' | 'give';

export interface PlayerState {
  id: string;
  x: number;
  y: number;
  wood: number;
}

export interface Snapshot {
  v: 1;
  type: 'snapshot';
  rev: number;
  players: PlayerState[];
  tree: 'standing' | 'stump';
  bridge: 'broken' | 'fixed';
  beacon: 'off' | 'lit';
}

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
  failpoint?: string;
}

export interface ResumeMessage {
  v: 1;
  type: 'resume';
  token: string;
}

export type ClientMessage = JoinMessage | ResumeMessage | CommandMessage;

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

export type ServerMessage = WelcomeMessage | Snapshot | AckMessage | RejectMessage | ErrorMessage;

export function reject(id: string | undefined, reason: ErrorCode): RejectMessage {
  return { v: PROTOCOL_VERSION, type: 'reject', id, reason };
}

export function error(reason: ErrorCode, message?: string): ErrorMessage {
  return { v: PROTOCOL_VERSION, type: 'error', reason, ...(message ? { message } : {}) };
}
