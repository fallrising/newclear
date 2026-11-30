import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import type { CommandMessage } from '../src/protocol.js';
import { AsciiMmoDb, PublicError } from '../src/db.js';

function cmd(id: string, kind: CommandMessage['kind'], args?: unknown): CommandMessage {
  return { v: 1, type: 'cmd', id, kind, args };
}

function fresh(): AsciiMmoDb {
  return new AsciiMmoDb(':memory:');
}

test('join maps stable joinId to one actor and enforces eight seats', () => {
  const db = fresh();
  const first = db.join('r1', 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'Alpha');
  const retry = db.join('r1', 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'Alpha Retry');
  assert.equal(first.actorId, 'p1');
  assert.equal(retry.actorId, 'p1');
  assert.equal(retry.newSeat, false);
  assert.equal(retry.snapshot.players.length, 1);
  assert.equal(retry.snapshot.players[0]?.name, 'Alpha Retry');

  for (let i = 2; i <= 8; i += 1) {
    const joined = db.join('r1', `${i}`.repeat(32), `P${i}`);
    assert.equal(joined.actorId, `p${i}`);
  }
  assert.throws(
    () => db.join('r1', 'zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz'),
    (err) => err instanceof PublicError && err.reason === 'ROOM_FULL',
  );
  db.close();
});

test('SQLite apply persists world rules and command idempotency', () => {
  const db = fresh();
  const joined = db.join('r2', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb');

  const actor = db.snapshot('r2').players.find((player) => player.id === joined.actorId)!;
  actor.x = 9;
  actor.y = 7;
  // Move there through the persisted snapshot is not allowed, so use legal commands for DB coverage below.
  assert.equal(db.apply('r2', joined.actorId, cmd('m1', 'move', { dir: 'E' })).ok, true);
  assert.equal(db.apply('r2', joined.actorId, cmd('m1', 'move', { dir: 'E' })).duplicate, true);

  const firstRev = db.snapshot('r2').rev;
  const conflict = db.apply('r2', joined.actorId, cmd('m1', 'move', { dir: 'W' }));
  assert.equal(conflict.ok, false);
  assert.equal(conflict.reason, 'ID_CONFLICT');
  assert.equal(db.snapshot('r2').rev, firstRev);

  const bad = db.apply('r2', joined.actorId, cmd('bad-gather', 'gather', { targetId: 'tree-1' }));
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, 'NOT_ADJACENT');
  assert.equal(db.apply('r2', joined.actorId, cmd('bad-gather', 'gather', { targetId: 'tree-1' })).duplicate, true);
  assert.equal(db.snapshot('r2').rev, firstRev);
  db.close();
});

test('file DB restart keeps token, actor, inventory, resources, monsters, chat, and replay results', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'ascii-mmo-')), 'seed.sqlite');
  const db1 = new AsciiMmoDb(path);
  const joined = db1.join('persist', 'cccccccccccccccccccccccccccccccc', 'Persisted');

  // Place adjacent to herb-1 by legal movement from spawn (4,9) to (5,6), then gather herb at (6,6).
  for (const [id, dir] of [['n1', 'N'], ['n2', 'N'], ['n3', 'N'], ['e1', 'E']] as const) {
    assert.equal(db1.apply('persist', joined.actorId, cmd(id, 'move', { dir })).ok, true);
  }
  const herb = db1.apply('persist', joined.actorId, cmd('g-herb', 'gather', { targetId: 'herb-1' }));
  assert.equal(herb.ok, true);

  // Move to slime-1 adjacency (13,9), kill it, then return next to campfire (6,9) and craft.
  for (const [id, dir] of [
    ['e2', 'E'], ['e3', 'E'], ['e4', 'E'], ['e5', 'E'], ['e6', 'E'], ['e7', 'E'], ['e8', 'E'], ['e9', 'E'],
    ['s1', 'S'], ['s2', 'S'], ['s3', 'S'],
  ] as const) {
    assert.equal(db1.apply('persist', joined.actorId, cmd(id, 'move', { dir })).ok, true);
  }
  assert.equal(db1.apply('persist', joined.actorId, cmd('hit-1', 'attack', { targetId: 'slime-1' })).ok, true);
  const kill = db1.apply('persist', joined.actorId, cmd('hit-2', 'attack', { targetId: 'slime-1' }));
  assert.equal(kill.ok, true);

  for (const [id, dir] of [
    ['w1', 'W'], ['w2', 'W'], ['w3', 'W'], ['w4', 'W'], ['w5', 'W'],
    ['n4', 'N'], ['w6', 'W'], ['w7', 'W'], ['s4', 'S'],
  ] as const) {
    assert.equal(db1.apply('persist', joined.actorId, cmd(id, 'move', { dir })).ok, true);
  }
  const craft = db1.apply('persist', joined.actorId, cmd('craft-1', 'craft', { recipe: 'potion' }));
  assert.equal(craft.ok, true);
  const say = db1.apply('persist', joined.actorId, cmd('say-1', 'say', { text: 'hello sqlite' }));
  assert.equal(say.ok, true);
  const revBeforeClose = db1.snapshot('persist').rev;
  db1.close();

  const db2 = new AsciiMmoDb(path);
  const resumed = db2.resume(joined.token);
  assert.equal(resumed.actorId, joined.actorId);
  const player = resumed.snapshot.players.find((candidate) => candidate.id === joined.actorId)!;
  assert.equal(player.name, 'Persisted');
  assert.deepEqual(player.inventory, { wood: 0, stone: 0, herb: 0, slimeGel: 0, potion: 1 });
  assert.equal(resumed.snapshot.resources.find((node) => node.id === 'herb-1')?.state, 'depleted');
  assert.equal(resumed.snapshot.monsters.find((monster) => monster.id === 'slime-1')?.state, 'dead');
  assert.equal(resumed.snapshot.chat.at(-1)?.text, 'hello sqlite');

  const replay = db2.apply('persist', joined.actorId, cmd('craft-1', 'craft', { recipe: 'potion' }));
  assert.equal(replay.ok, true);
  assert.equal(replay.duplicate, true);
  assert.equal(replay.rev, craft.rev);
  assert.equal(db2.apply('persist', joined.actorId, cmd('craft-1', 'craft', { recipe: 'bad' })).reason, 'ID_CONFLICT');
  assert.equal(db2.snapshot('persist').rev, revBeforeClose);
  db2.close();
});

test('invalid resume token is rejected without leaking a seat', () => {
  const db = fresh();
  assert.throws(() => db.resume('short'), (err) => err instanceof PublicError && err.reason === 'INVALID_TOKEN');
  const joined = db.join('r3', 'dddddddddddddddddddddddddddddddd');
  assert.equal(joined.actorId, 'p1');
  db.close();
});
