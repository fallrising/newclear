import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GlyphDb, PublicError } from '../src/db.js';
import type { CommandMessage } from '../src/protocol.js';

function cmd(id: string, kind: CommandMessage['kind'], args: unknown = {}): CommandMessage {
  return { v: 1, type: 'cmd', id, kind, args };
}

function fresh(): GlyphDb { return new GlyphDb(':memory:'); }

test('AC-1 two actors complete first level with consistent revs', () => {
  const db = fresh();
  const a = db.join('r1', 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
  const b = db.join('r1', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb');
  assert.equal(a.actorId, 'p1');
  assert.equal(b.actorId, 'p2');

  assert.equal(db.apply('r1', 'p1', cmd('a1', 'move', { dir: 'N' })).ok, true);
  assert.equal(db.apply('r1', 'p1', cmd('a2', 'move', { dir: 'E' })).ok, true);
  const harvest = db.apply('r1', 'p1', cmd('a3', 'harvest'));
  assert.equal(harvest.ok, true);
  assert.equal(harvest.snapshot?.tree, 'stump');
  assert.equal(harvest.snapshot?.players.find((p) => p.id === 'p1')?.wood, 1);
  assert.equal(db.apply('r1', 'p2', cmd('b1', 'harvest')).reason, 'TREE_EMPTY');

  assert.equal(db.apply('r1', 'p1', cmd('a4', 'move', { dir: 'W' })).ok, true);
  const give = db.apply('r1', 'p1', cmd('a5', 'give', { actorId: 'p2' }));
  assert.equal(give.ok, true);
  assert.equal(give.snapshot?.players.find((p) => p.id === 'p1')?.wood, 0);
  assert.equal(give.snapshot?.players.find((p) => p.id === 'p2')?.wood, 1);

  assert.equal(db.apply('r1', 'p2', cmd('b2', 'move', { dir: 'E' })).ok, true);
  assert.equal(db.apply('r1', 'p2', cmd('b3', 'move', { dir: 'E' })).ok, true);
  const build = db.apply('r1', 'p2', cmd('b4', 'build'));
  assert.equal(build.ok, true);
  assert.equal(build.snapshot?.bridge, 'fixed');
  assert.equal(build.snapshot?.players.find((p) => p.id === 'p2')?.wood, 0);

  for (const [id, dir] of [['b5', 'E'], ['b6', 'E'], ['b7', 'E'], ['b8', 'E']] as const) {
    assert.equal(db.apply('r1', 'p2', cmd(id, 'move', { dir })).ok, true);
  }
  const atTower = db.snapshot('r1');
  assert.equal(atTower.beacon, 'lit');
  const litRev = atTower.rev;
  assert.equal(db.apply('r1', 'p2', cmd('b9', 'move', { dir: 'W' })).ok, true);
  assert.equal(db.apply('r1', 'p2', cmd('b10', 'move', { dir: 'E' })).ok, true);
  assert.equal(db.snapshot('r1').beacon, 'lit');
  assert.equal(db.snapshot('r1').rev, litRev + 2);
  db.close();
});

test('AC-2 same joinId and command replay are recoverable/idempotent', () => {
  const db = fresh();
  const first = db.join('r2', 'cccccccccccccccccccccccccccccccc');
  const retry = db.join('r2', 'cccccccccccccccccccccccccccccccc');
  assert.equal(retry.actorId, first.actorId);
  assert.equal(retry.snapshot.players.length, 1);

  const move = cmd('same', 'move', { dir: 'N' });
  const once = db.apply('r2', first.actorId, move);
  const twice = db.apply('r2', first.actorId, move);
  assert.equal(once.ok, true);
  assert.equal(twice.ok, true);
  assert.equal(twice.rev, once.rev);
  assert.equal(db.snapshot('r2').rev, once.rev);
  assert.equal(db.apply('r2', first.actorId, cmd('same', 'move', { dir: 'S' })).reason, 'ID_CONFLICT');
  assert.equal(db.snapshot('r2').rev, once.rev);
  db.close();
});

test('file DB restart keeps token and command idempotency', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'glyph-')), 'restart.sqlite');
  const db1 = new GlyphDb(path);
  const joined = db1.join('r4', 'ffffffffffffffffffffffffffffffff');
  const first = db1.apply('r4', joined.actorId, cmd('persist-1', 'move', { dir: 'N' }));
  assert.equal(first.ok, true);
  db1.close();

  const db2 = new GlyphDb(path);
  const resumed = db2.resume(joined.token);
  assert.equal(resumed.actorId, joined.actorId);
  assert.equal(resumed.snapshot.players.find((p) => p.id === joined.actorId)?.y, 2);
  const replay = db2.apply('r4', joined.actorId, cmd('persist-1', 'move', { dir: 'N' }));
  assert.equal(replay.ok, true);
  assert.equal(replay.rev, first.rev);
  assert.equal(db2.apply('r4', joined.actorId, cmd('persist-1', 'move', { dir: 'S' })).reason, 'ID_CONFLICT');
  assert.equal(db2.snapshot('r4').rev, first.rev);
  db2.close();
});

test('invalid token and fifth seat are rejected', () => {
  const db = fresh();
  assert.throws(() => db.resume('not-a-token'), (err) => err instanceof PublicError && err.reason === 'INVALID_TOKEN');
  for (let i = 0; i < 4; i += 1) db.join('r3', `${i}`.repeat(32));
  assert.throws(() => db.join('r3', 'eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee'), (err) => err instanceof PublicError && err.reason === 'ROOM_FULL');
  db.close();
});
