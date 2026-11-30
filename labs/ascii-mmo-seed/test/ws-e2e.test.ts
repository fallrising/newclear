import assert from 'node:assert/strict';
import test from 'node:test';
import WebSocket from 'ws';
import { startServer, type RunningServer } from '../src/server.js';
import type { ServerMessage } from '../src/protocol.js';

async function withServer(fn: (server: RunningServer) => Promise<void>): Promise<void> {
  const server = await startServer({ host: '127.0.0.1', port: 0, dbPath: ':memory:', resetKey: 'test-reset' });
  try {
    await fn(server);
  } finally {
    await server.close();
  }
}

interface TestWs {
  ws: WebSocket;
  queue: ServerMessage[];
  waiters: Array<(msg: ServerMessage) => void>;
}

async function openWs(server: RunningServer): Promise<TestWs> {
  const ws = new WebSocket(server.url.replace('http://', 'ws://') + '/ws');
  const client: TestWs = { ws, queue: [], waiters: [] };
  ws.on('message', (raw) => {
    const msg = JSON.parse(String(raw)) as ServerMessage;
    const waiter = client.waiters.shift();
    if (waiter) waiter(msg);
    else client.queue.push(msg);
  });
  await new Promise<void>((resolve, reject) => {
    ws.once('open', resolve);
    ws.once('error', reject);
  });
  return client;
}

function nextJson(client: TestWs): Promise<ServerMessage> {
  const queued = client.queue.shift();
  if (queued) return Promise.resolve(queued);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timed out waiting for WebSocket message')), 1000);
    client.waiters.push((msg) => {
      clearTimeout(timer);
      resolve(msg);
    });
  });
}

async function readUntil(client: TestWs, type: ServerMessage['type']): Promise<ServerMessage> {
  for (let i = 0; i < 8; i += 1) {
    const msg = await nextJson(client);
    if (msg.type === type) return msg;
  }
  throw new Error(`did not receive ${type}`);
}

function send(client: TestWs, value: unknown): void {
  client.ws.send(JSON.stringify(value));
}

function close(client: TestWs): void {
  client.ws.close();
}

test('WS supply run: settle at camp and return original ack on replay', async () => {
  await withServer(async server=>{
    const a=await openWs(server);
    try {
      send(a,{v:1,type:'join',room:'supply',joinId:'c'.repeat(32)});
      await readUntil(a,'welcome');
      let seq=0;
      const action=async(kind:string,args:object={},id=`step-${++seq}`)=>{
        send(a,{v:1,type:'cmd',id,kind,args});
        const ack=await readUntil(a,'ack'); assert.equal(ack.type,'ack'); assert.equal(ack.id,id);
        return ack;
      };
      const walk=async(route:string)=>{for(const dir of route) await action('move',{dir})};
      // Southern river crossing, then the north neighbor of the return trail.
      await walk('S'.repeat(7)+'E'.repeat(14)+'N'.repeat(5));
      await action('gather',{targetId:'stone-1'});
      await walk('S'.repeat(5)+'W'.repeat(8)+'N'.repeat(6)+'WWW');
      const first=await action('exchangeStone',{},'trade');
      const settled=server.db.snapshot('supply');
      assert.equal(settled.rev,first.rev);
      assert.deepEqual(settled.players[0].inventory,{wood:0,stone:0,herb:0,slimeGel:0,potion:1});
      assert.deepEqual(await action('exchangeStone',{},'trade'),first);
      assert.deepEqual(server.db.snapshot('supply'),settled);
    } finally { close(a); }
  });
});

test('WS join broadcasts snapshots and command ack/snapshot', async () => {
  await withServer(async (server) => {
    const a = await openWs(server);
    const b = await openWs(server);
    try {
      send(a, { v: 1, type: 'join', room: 'r1', joinId: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', name: 'Alpha' });
      const welcomeA = await readUntil(a, 'welcome');
      assert.equal(welcomeA.type, 'welcome');
      assert.equal(welcomeA.selfActorId, 'p1');
      assert.equal(welcomeA.snapshot.players.length, 1);
      await readUntil(a, 'snapshot');

      send(b, { v: 1, type: 'join', room: 'r1', joinId: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', name: 'Beta' });
      const welcomeB = await readUntil(b, 'welcome');
      assert.equal(welcomeB.type, 'welcome');
      assert.equal(welcomeB.selfActorId, 'p2');
      assert.equal(welcomeB.snapshot.players.length, 2);
      await readUntil(b, 'snapshot');

      const aSeesB = await readUntil(a, 'snapshot');
      assert.equal(aSeesB.type, 'snapshot');
      assert.deepEqual(aSeesB.players.map((player) => player.id), ['p1', 'p2']);

      send(a, { v: 1, type: 'cmd', id: 'a-move-1', kind: 'move', args: { dir: 'N' } });
      const ack = await readUntil(a, 'ack');
      assert.equal(ack.type, 'ack');
      assert.equal(ack.id, 'a-move-1');
      const snapA = await readUntil(a, 'snapshot');
      const snapB = await readUntil(b, 'snapshot');
      assert.equal(snapA.type, 'snapshot');
      assert.equal(snapB.type, 'snapshot');
      assert.equal(snapA.rev, snapB.rev);
      assert.equal(snapA.players.find((player) => player.id === 'p1')?.y, 8);
    } finally {
      close(a);
      close(b);
    }
  });
});

test('WS resume and command idempotency survive reconnect', async () => {
  await withServer(async (server) => {
    const first = await openWs(server);
    send(first, { v: 1, type: 'join', room: 'r2', joinId: 'cccccccccccccccccccccccccccccccc', name: 'Gamma' });
    const welcome = await readUntil(first, 'welcome');
    assert.equal(welcome.type, 'welcome');
    const token = welcome.token;
    send(first, { v: 1, type: 'cmd', id: 'same', kind: 'move', args: { dir: 'N' } });
    const firstAck = await readUntil(first, 'ack');
    assert.equal(firstAck.type, 'ack');
    close(first);

    const second = await openWs(server);
    try {
      send(second, { v: 1, type: 'resume', token });
      const resumed = await readUntil(second, 'welcome');
      assert.equal(resumed.type, 'welcome');
      assert.equal(resumed.selfActorId, 'p1');
      assert.equal(resumed.snapshot.players.find((player) => player.id === 'p1')?.y, 8);

      send(second, { v: 1, type: 'cmd', id: 'same', kind: 'move', args: { dir: 'N' } });
      const replayAck = await readUntil(second, 'ack');
      assert.equal(replayAck.type, 'ack');
      assert.equal(replayAck.rev, firstAck.rev);

      send(second, { v: 1, type: 'cmd', id: 'same', kind: 'move', args: { dir: 'S' } });
      const conflict = await readUntil(second, 'reject');
      assert.equal(conflict.type, 'reject');
      assert.equal(conflict.reason, 'ID_CONFLICT');
    } finally {
      close(second);
    }
  });
});

test('resume catches up on peer chat without adding a third seat or advancing revision', async () => {
  await withServer(async server => {
    const a = await openWs(server), b = await openWs(server);
    send(a, {v:1,type:'join',room:'away',joinId:'a'.repeat(32)});
    await readUntil(a,'welcome'); await readUntil(a,'snapshot');
    send(b, {v:1,type:'join',room:'away',joinId:'b'.repeat(32)});
    const initial = await readUntil(b,'welcome');
    assert.equal(initial.type,'welcome');
    await readUntil(a,'snapshot');
    const closed = new Promise(resolve => b.ws.once('close',resolve));
    close(b); await closed;
    send(a,{v:1,type:'cmd',kind:'say',id:'away-msg',args:{text:'still here'}});
    const latest = await readUntil(a,'snapshot');
    assert.equal(latest.type,'snapshot');
    assert.equal(latest.rev,initial.snapshot.rev+1);
    assert.equal(latest.chat.at(-1)?.text,'still here');
    const returning = await openWs(server);
    send(returning,{v:1,type:'resume',token:initial.token});
    const welcome = await readUntil(returning,'welcome');
    assert.equal(welcome.type,'welcome');
    assert.equal(welcome.selfActorId,initial.selfActorId);
    assert.deepEqual(welcome.snapshot,latest);
    assert.equal(welcome.snapshot.players.length,2);
    close(a); close(returning);
  });
});

test('resume replaces the old socket before resolving a missing delivery', async () => {
  await withServer(async server => {
    const old = await openWs(server);
    send(old,{v:1,type:'join',room:'fence',joinId:'f'.repeat(32)});
    const first=await readUntil(old,'welcome');
    assert.equal(first.type,'welcome');
    const closed=new Promise(resolve=>old.ws.once('close',resolve));
    const next=await openWs(server);
    send(next,{v:1,type:'resume',token:first.token});
    await readUntil(next,'welcome'); await closed;
    const command={v:1,type:'cmd',kind:'giveHerb',id:'original',args:{targetId:'p2'}};
    send(next,{v:1,type:'checkDelivery',command});
    assert.deepEqual(await readUntil(next,'deliveryUnknown'),{v:1,type:'deliveryUnknown',id:'original'});
    send(next,command); // Peer is not present: the explicit retry is revalidated.
    const rejected=await readUntil(next,'reject');
    assert.equal(rejected.type,'reject'); assert.equal(rejected.reason,'UNKNOWN_ACTOR');
    send(next,{v:1,type:'checkDelivery',command});
    assert.deepEqual(await readUntil(next,'reject'),rejected);
    assert.deepEqual(server.db.snapshot('fence'),first.snapshot);
    close(next);
  });
});

test('WS rejects unauthenticated commands and bad protocol version', async () => {
  await withServer(async (server) => {
    const ws = await openWs(server);
    try {
      send(ws, { v: 1, type: 'cmd', id: 'no-session', kind: 'move', args: { dir: 'N' } });
      const unauth = await readUntil(ws, 'reject');
      assert.equal(unauth.type, 'reject');
      assert.equal(unauth.reason, 'INVALID_TOKEN');

      send(ws, { v: 99, type: 'join', room: 'r3', joinId: 'dddddddddddddddddddddddddddddddd' });
      const badVersion = await readUntil(ws, 'error');
      assert.equal(badVersion.type, 'error');
      assert.equal(badVersion.reason, 'BAD_VERSION');
    } finally {
      close(ws);
    }
  });
});

test('WS rejects invalid recipe and missing target without revision or world changes', async () => {
  await withServer(async (server) => {
    const ws = await openWs(server);
    try {
      send(ws, { v: 1, type: 'join', room: 'neg', joinId: 'ffffffffffffffffffffffffffffffff', name: 'Neg' });
      const welcome = await readUntil(ws, 'welcome');
      assert.equal(welcome.type, 'welcome');
      const joinSnap = await readUntil(ws, 'snapshot');
      assert.equal(joinSnap.type, 'snapshot');
      const beforeRev = joinSnap.rev;
      const beforePlayers = joinSnap.players;
      const beforeResources = joinSnap.resources;
      const beforeMonsters = joinSnap.monsters;

      send(ws, { v: 1, type: 'cmd', id: 'bad-craft', kind: 'craft', args: { recipe: 'sword' } });
      const badCraft = await readUntil(ws, 'reject');
      assert.equal(badCraft.type, 'reject');
      assert.equal(badCraft.id, 'bad-craft');
      assert.equal(badCraft.reason, 'BAD_REQUEST');

      send(ws, { v: 1, type: 'cmd', id: 'no-target', kind: 'attack', args: {} });
      const missingTarget = await readUntil(ws, 'reject');
      assert.equal(missingTarget.type, 'reject');
      assert.equal(missingTarget.id, 'no-target');
      assert.equal(missingTarget.reason, 'BAD_REQUEST');

      assert.equal(ws.queue.length, 0);

      const snapshot = await fetch(`${server.url}/admin/snapshot?room=neg`);
      assert.equal(snapshot.status, 200);
      const body = await snapshot.json() as {
        rev: number;
        players: typeof beforePlayers;
        resources: typeof beforeResources;
        monsters: typeof beforeMonsters;
      };
      assert.equal(body.rev, beforeRev);
      assert.deepEqual(body.players, beforePlayers);
      assert.deepEqual(body.resources, beforeResources);
      assert.deepEqual(body.monsters, beforeMonsters);
    } finally {
      close(ws);
    }
  });
});

test('HTTP serves browser glyph panel assets', async () => {
  await withServer(async (server) => {
    const root = await fetch(`${server.url}/`);
    assert.equal(root.status, 200);
    const html = await root.text();
    assert.match(html, /ASCII MMO Seed 測試面板 A/);
    assert.match(html, /\/client\.js/);

    const panelB = await fetch(`${server.url}/panel-b.html`);
    assert.equal(panelB.status, 200);
    assert.match(await panelB.text(), /測試面板 B/);

    const client = await fetch(`${server.url}/client.js`);
    assert.equal(client.status, 200);
    assert.match(await client.text(), /cmd\('attack'/);

    const css = await fetch(`${server.url}/style.css`);
    assert.equal(css.status, 200);
    assert.match(await css.text(), /#grid/);
  });
});

test('HTTP admin snapshot and reset are loopback local tools', async () => {
  await withServer(async (server) => {
    const ws = await openWs(server);
    try {
      send(ws, { v: 1, type: 'join', room: 'admin', joinId: 'eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee' });
      await readUntil(ws, 'welcome');
      const snapshot = await fetch(`${server.url}/admin/snapshot?room=admin`);
      assert.equal(snapshot.status, 200);
      assert.equal((await snapshot.json() as { players: unknown[] }).players.length, 1);

      const denied = await fetch(`${server.url}/admin/reset?room=admin`, { method: 'POST', headers: { 'x-reset-key': 'wrong' } });
      assert.equal(denied.status, 403);

      const reset = await fetch(`${server.url}/admin/reset?room=admin`, { method: 'POST', headers: { 'x-reset-key': 'test-reset' } });
      assert.equal(reset.status, 200);
      assert.equal((await reset.json() as { players: unknown[] }).players.length, 0);
    } finally {
      close(ws);
    }
  });
});

test('server refuses non-loopback host', async () => {
  await assert.rejects(() => startServer({ host: '0.0.0.0', port: 0, dbPath: ':memory:' }), /refuses non-loopback HOST/);
});
