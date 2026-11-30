import assert from 'node:assert/strict';
import test from 'node:test';
import type { CommandMessage } from '../src/protocol.js';
import { CAMPFIRE, addPlayer, applyCommand, initialWorld, snapshotOf } from '../src/world.js';

function cmd(id: string, kind: CommandMessage['kind'], args?: unknown): CommandMessage {
  return { v: 1, type: 'cmd', id, kind, args };
}

test('rest requires the fire, both exhausted nodes, and vacant respawn tiles', () => {
  const world = initialWorld();
  addPlayer(world,'p1'); addPlayer(world,'p2');
  const [actor,other] = world.players;
  const herb = world.resources.find(n=>n.id==='herb-1')!;
  const slime = world.monsters.find(m=>m.id==='slime-1')!;
  const rejected = (reason:string) => {
    const before = snapshotOf(world);
    assert.deepEqual(applyCommand(world,'p1',cmd('r','rest')), {ok:false,reason});
    assert.deepEqual(snapshotOf(world),before);
  };
  rejected('NOT_ADJACENT');
  actor.x=CAMPFIRE.x+1; actor.y=CAMPFIRE.y;
  herb.state='depleted'; rejected('NOT_EXHAUSTED');
  herb.state='available'; slime.state='dead'; slime.hp=0; rejected('NOT_EXHAUSTED');
  herb.state='depleted';
  for(const node of [herb,slime]){other.x=node.x;other.y=node.y;rejected('BLOCKED')}
});

test('camp supply exchanges exactly one carried stone, without consuming crafting ingredients', () => {
  const world=initialWorld(); addPlayer(world,'p1');
  const actor=world.players[0]; actor.inventory.stone=2;
  const trade=()=>applyCommand(world,'p1',cmd('s','exchangeStone'));
  const reject=(reason:string)=>{const before=snapshotOf(world); assert.deepEqual(trade(),{ok:false,reason}); assert.deepEqual(snapshotOf(world),before)};
  reject('NOT_ADJACENT');
  actor.x=CAMPFIRE.x-1; actor.y=CAMPFIRE.y-1; reject('NOT_ADJACENT');
  actor.y=CAMPFIRE.y; actor.hp=0; reject('DEAD');
  actor.hp=4; actor.inventory.herb=1; actor.inventory.slimeGel=2; actor.inventory.potion=3;
  const rev=world.rev; assert.ok(trade().ok); assert.equal(world.rev,rev+1);
  assert.deepEqual(actor.inventory,{wood:0,stone:1,herb:1,slimeGel:2,potion:4}); assert.equal(actor.hp,4);
  assert.ok(trade().ok); assert.equal(actor.inventory.stone,0);
  reject('NO_ITEM');
});

test('drink uses exactly one potion, heals at most three, and never revives', () => {
  const world = initialWorld();
  addPlayer(world, 'p1');
  const actor = world.players[0]!;
  const drink = () => applyCommand(world, actor.id, cmd('drink','drinkPotion'));
  for (const [hp, count, reason] of [[10,1,'FULL_HP'],[4,0,'NO_ITEM'],[0,1,'DEAD']] as const) {
    actor.hp=hp; actor.inventory.potion=count;
    const before=snapshotOf(world);
    assert.deepEqual(drink(), {ok:false, reason});
    assert.deepEqual(snapshotOf(world),before);
  }
  actor.hp=4; actor.inventory.potion=3;
  assert.equal(drink().ok,true);
  assert.equal(actor.hp,7); assert.equal(actor.inventory.potion,2);
  actor.hp=9;
  assert.equal(drink().ok,true);
  assert.equal(actor.hp,10); assert.equal(actor.inventory.potion,1);
});

test('players join at village gate and snapshots are deterministic', () => {
  const world = initialWorld();
  addPlayer(world, 'p2', 'Beta');
  addPlayer(world, 'p1', 'Alpha');

  const snapshot = snapshotOf(world);
  assert.equal(snapshot.rev, 2);
  assert.equal(snapshot.width, 32);
  assert.equal(snapshot.height, 18);
  assert.deepEqual(snapshot.players.map((player) => player.id), ['p1', 'p2']);
  assert.deepEqual(snapshot.players.map((player) => [player.x, player.y]), [[4, 9], [4, 9]]);
});

test('move rejects blocked resource tiles and out-of-range steps without bumping rev', () => {
  const world = initialWorld();
  addPlayer(world, 'p1');
  const actor = world.players[0]!;
  actor.x = 9;
  actor.y = 7;
  const before = world.rev;

  assert.deepEqual(applyCommand(world, 'p1', cmd('c1', 'move', { dir: 'E' })), { ok: false, reason: 'BLOCKED' });
  assert.equal(world.rev, before);

  actor.x = 0;
  actor.y = 0;
  assert.deepEqual(applyCommand(world, 'p1', cmd('c2', 'move', { dir: 'W' })), { ok: false, reason: 'OUT_OF_RANGE' });
  assert.equal(world.rev, before);
});

test('gather consumes one resource node once and updates inventory', () => {
  const world = initialWorld();
  addPlayer(world, 'p1');
  const actor = world.players[0]!;
  actor.x = 9;
  actor.y = 7;

  const first = applyCommand(world, 'p1', cmd('g1', 'gather', { targetId: 'tree-1' }));
  assert.equal(first.ok, true);
  assert.equal(actor.inventory.wood, 1);
  assert.equal(world.resources.find((node) => node.id === 'tree-1')?.state, 'depleted');

  const revAfterFirst = world.rev;
  assert.deepEqual(applyCommand(world, 'p1', cmd('g2', 'gather', { targetId: 'tree-1' })), { ok: false, reason: 'NO_RESOURCE' });
  assert.equal(world.rev, revAfterFirst);
  assert.equal(actor.inventory.wood, 1);
});

test('attack slime requires adjacency, applies counter damage, and drops slime gel on kill', () => {
  const world = initialWorld();
  addPlayer(world, 'p1');
  const actor = world.players[0]!;

  assert.deepEqual(applyCommand(world, 'p1', cmd('a0', 'attack', { targetId: 'slime-1' })), { ok: false, reason: 'NOT_ADJACENT' });

  actor.x = 13;
  actor.y = 9;
  const first = applyCommand(world, 'p1', cmd('a1', 'attack', { targetId: 'slime-1' }));
  assert.equal(first.ok, true);
  assert.equal(actor.hp, 9);
  assert.equal(world.monsters.find((monster) => monster.id === 'slime-1')?.hp, 1);
  assert.equal(actor.inventory.slimeGel, 0);

  const second = applyCommand(world, 'p1', cmd('a2', 'attack', { targetId: 'slime-1' }));
  assert.equal(second.ok, true);
  assert.equal(world.monsters.find((monster) => monster.id === 'slime-1')?.state, 'dead');
  assert.equal(actor.inventory.slimeGel, 1);

  const revAfterKill = world.rev;
  assert.deepEqual(applyCommand(world, 'p1', cmd('a3', 'attack', { targetId: 'slime-1' })), { ok: false, reason: 'TARGET_GONE' });
  assert.equal(world.rev, revAfterKill);
});

test('craft potion at campfire consumes herb and slime gel', () => {
  const world = initialWorld();
  addPlayer(world, 'p1');
  const actor = world.players[0]!;
  actor.x = CAMPFIRE.x - 1;
  actor.y = CAMPFIRE.y;

  assert.deepEqual(applyCommand(world, 'p1', cmd('c0', 'craft', { recipe: 'potion' })), { ok: false, reason: 'NO_ITEM' });

  actor.inventory.herb = 1;
  actor.inventory.slimeGel = 1;
  const crafted = applyCommand(world, 'p1', cmd('c1', 'craft', { recipe: 'potion' }));
  assert.equal(crafted.ok, true);
  assert.deepEqual(actor.inventory, { wood: 0, stone: 0, herb: 0, slimeGel: 0, potion: 1 });
});

test('say normalizes and truncates chat, keeping a short history', () => {
  const world = initialWorld();
  addPlayer(world, 'p1');
  const longText = ` ${'hello '.repeat(40)} `;

  for (let i = 0; i < 25; i += 1) {
    const result = applyCommand(world, 'p1', cmd(`s${i}`, 'say', { text: i === 24 ? longText : `line ${i}` }));
    assert.equal(result.ok, true);
  }

  assert.equal(world.chat.length, 20);
  assert.equal(world.chat[0]?.seq, 6);
  assert.equal(world.chat.at(-1)?.seq, 25);
  assert.equal(world.chat.at(-1)?.text.length, 120);
  assert.equal(world.chat.at(-1)?.text.startsWith('hello hello'), true);
});
