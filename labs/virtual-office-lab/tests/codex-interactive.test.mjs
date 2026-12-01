import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {createPublisher, invocation} from '../bin/office-codex-interactive.mjs';
import {inspectWebSocket, observeTurns} from '../src/codex-interactive-events.mjs';

const request = (threadId, id = 1) => ({
  method: 'turn/start', id, params: {threadId, turnTrigger: 'user',
    clientUserMessageId: `message-${id}`, input: [{type: 'text', text: 'PRIVATE-PROMPT'}]},
});
const turn = (method, threadId, id, status, error = null) => ({
  method, params: {threadId, turn: {id, status, error, items: [{text: 'PRIVATE-ANSWER'}]}},
});
const item = (threadId, turnId, type, status = 'inProgress') => ({
  method: 'item/started', params: {threadId, turnId, item: {id: type, type, status, command: 'PRIVATE-COMMAND'}},
});
const approval = (id, threadId = 'foreground', turnId = 't1') => ({
  id, method: 'item/commandExecution/requestApproval', params: {threadId, turnId, command: 'PRIVATE-SECOND-COMMAND'},
});

test('only TUI-requested native turns and their own activity change the seat', () => {
  const reported = [];
  const events = observeTurns(status => reported.push(status));
  events.server(turn('turn/started', 'different-session', 'ambient', 'inProgress'));
  events.server(turn('turn/completed', 'different-session', 'ambient', 'completed'));
  events.client(request('foreground'));
  events.server({id: 1, result: {turn: {id: 't1', status: 'inProgress'}}});
  events.server(turn('turn/started', 'foreground', 't1', 'inProgress'));
  events.server(item('foreground', 'wrong-turn', 'webSearch'));
  events.server(item('subagent', 't1', 'webSearch'));
  events.server(item('foreground', 't1', 'commandExecution'));
  events.server(item('foreground', 't1', 'commandExecution'));
  events.server(item('foreground', 't1', 'fileChange'));
  events.server(item('foreground', 't1', 'webSearch'));
  events.server(approval(5));
  events.server(turn('turn/completed', 'foreground', 't1', 'completed'));
  events.server(turn('turn/completed', 'foreground', 't1', 'completed'));

  events.client(request('foreground', 2));
  events.server(turn('turn/started', 'foreground', 't2', 'inProgress'));
  events.server(turn('turn/completed', 'foreground', 't2', 'interrupted'));
  events.client(request('foreground', 3));
  events.server(turn('turn/started', 'foreground', 't3', 'inProgress'));
  events.server(turn('turn/completed', 'foreground', 't3', 'failed', {message: 'PRIVATE-ERROR'}));

  events.end();
  assert.deepEqual(reported, ['thinking', 'terminal', 'coding', 'browsing', 'needs-you', 'done',
    'thinking', 'error', 'thinking', 'error']);
});

test('native temporary title and recap requests cannot replace a foreground turn', () => {
  const reported = [];
  const events = observeTurns(status => reported.push(status));
  events.client(request('foreground'));
  events.server(turn('turn/started', 'foreground', 't1', 'inProgress'));

  for (const [threadId, id, fields] of [
    ['title-thread', 'temporary-structured-turn-1', {}],
    ['recap-thread', 'temporary-structured-turn-2', {turnTrigger: null, clientUserMessageId: null}],
    ['automation-thread', 2, {turnTrigger: 'internal', clientUserMessageId: 'message-2'}],
    ['unknown-thread', 3, {turnTrigger: 'user', clientUserMessageId: null}],
  ]) {
    events.client({id, method: 'turn/start', params: {threadId, ...fields}});
    events.server(turn('turn/started', threadId, 'temporary-turn', 'inProgress'));
    events.server(turn('turn/completed', threadId, 'temporary-turn', 'completed'));
  }
  events.client({id: 4, method: 'turn/start', params: {threadId: 'unstarted-title'}});
  events.server({id: 4, error: {message: 'PRIVATE-TITLE-ERROR'}});

  events.server(item('foreground', 't1', 'commandExecution'));
  events.server(turn('turn/completed', 'foreground', 't1', 'completed'));
  events.end();
  assert.deepEqual(reported, ['thinking', 'terminal', 'done']);
});

test('a reply restores active work and a later approval can be visible again', () => {
  const reported = [];
  const events = observeTurns(status => reported.push(status));
  events.client(request('foreground'));
  events.server(turn('turn/started', 'foreground', 't1', 'inProgress'));
  const command = item('foreground', 't1', 'commandExecution');
  events.server(command);
  events.server(approval(42));
  events.client({id: 42, result: {decision: 'accept'}});
  events.server(approval(43));
  events.server({...command, method: 'item/completed'});
  events.client({id: 43, error: {message: 'PRIVATE-DENIAL'}});
  events.server(turn('turn/completed', 'foreground', 't1', 'completed'));
  assert.deepEqual(reported, ['thinking', 'terminal', 'needs-you', 'terminal', 'needs-you', 'thinking', 'done']);
});

test('parallel approvals clear only after matching replies or native resolutions', () => {
  const reported = [];
  const events = observeTurns(status => reported.push(status));
  events.client(request('foreground'));
  events.server(turn('turn/started', 'foreground', 't1', 'inProgress'));
  events.server(approval(40, 'foreign'));
  events.server(approval(41, 'foreground', 'foreign-turn'));
  events.server(approval(42));
  events.server(approval(43));
  events.server(item('foreground', 't1', 'fileChange'));
  events.client({id: 40, result: {}});
  events.client({id: 41, result: {}});
  events.client({id: 42, result: {}});
  events.client({id: 42, result: {}});
  events.client({id: 43, method: 'unrelated/request'});
  const resolved = {method: 'serverRequest/resolved', params: {threadId: 'foreign', requestId: 43}};
  events.server(resolved);
  assert.deepEqual(reported, ['thinking', 'needs-you']);
  events.server({...resolved, params: {...resolved.params, threadId: 'foreground'}});
  events.server(approval(44));
  events.end();
  events.client({id: 44, result: {}});
  assert.deepEqual(reported, ['thinking', 'needs-you', 'coding', 'needs-you', 'error']);
});

test('approval tracking stays bounded and an overflow invalidates success for that turn', () => {
  const reported = [];
  const events = observeTurns(status => reported.push(status));
  events.client(request('foreground'));
  events.server(turn('turn/started', 'foreground', 't1', 'inProgress'));
  for (let id = 1; id <= 33; id++) events.server(approval(id));
  for (let id = 1; id <= 33; id++) events.client({id, result: {}});
  events.server(turn('turn/completed', 'foreground', 't1', 'completed'));
  assert.deepEqual(reported, ['thinking', 'needs-you', 'error']);
});

test('a failed public update taints only its own turn and cannot be followed by done', async () => {
  const reported = [];
  let firstUpdate = true;
  const publisher = createPublisher(async status => {
    reported.push(status);
    if (firstUpdate) {
      firstUpdate = false;
      throw new Error('test report failure');
    }
  });
  const events = observeTurns(publisher.emit);
  events.client(request('foreground'));
  events.server(turn('turn/started', 'foreground', 't1', 'inProgress'));
  events.server(item('foreground', 't1', 'commandExecution'));
  events.server(turn('turn/completed', 'foreground', 't1', 'completed'));
  events.client(request('foreground', 2));
  events.server(turn('turn/started', 'foreground', 't2', 'inProgress'));
  events.server(turn('turn/completed', 'foreground', 't2', 'completed'));
  assert.equal(await publisher.finish(), true);
  assert.deepEqual(reported, ['thinking', 'terminal', 'error', 'thinking', 'done']);
});

test('a report displaced by queue pressure prevents success for its turn', async () => {
  const reported = [];
  const scope = {};
  const publisher = createPublisher(status => { reported.push(status); });
  publisher.emit('thinking', scope);
  for (let index = 0; index < 4; index++) {
    publisher.emit('needs-you', scope);
    publisher.emit('thinking', scope);
  }
  publisher.emit('done', scope);
  assert.equal(await publisher.finish(), true);
  assert.equal(reported.length, 8);
  assert.equal(reported.at(-1), 'error');
  assert.ok(!reported.includes('done'));
});

test('an unfinished observed turn closes as an error regardless of late events', () => {
  const reported = [];
  const events = observeTurns(status => reported.push(status));
  events.client(request('foreground'));
  events.server(turn('turn/started', 'foreground', 't1', 'inProgress'));
  events.end();
  events.end();
  events.server(turn('turn/completed', 'foreground', 't1', 'completed'));
  assert.deepEqual(reported, ['thinking', 'error']);
});

test('idle closure is silent and native turn admission failure is an error', () => {
  const reported = [];
  observeTurns(status => reported.push(status)).end();
  const events = observeTurns(status => reported.push(status));
  events.client(request('foreground'));
  events.server({id: 1, error: {message: 'PRIVATE-ADMISSION-FAILURE'}});
  events.end();
  assert.deepEqual(reported, ['error']);
});

function frame(body, {mask, opcode = 1, final = true} = {}) {
  const data = Buffer.from(body);
  const extended = data.length <= 125 ? 0 : data.length <= 65535 ? 2 : 8;
  const header = Buffer.alloc(2 + extended);
  header[0] = (final ? 128 : 0) | opcode;
  header[1] = (mask ? 128 : 0) | (extended === 8 ? 127 : extended === 2 ? 126 : data.length);
  if (extended === 2) header.writeUInt16BE(data.length, 2);
  if (extended === 8) header.writeBigUInt64BE(BigInt(data.length), 2);
  if (!mask) return Buffer.concat([header, data]);
  const key = Buffer.from([8, 24, 53, 89]);
  for (let i = 0; i < data.length; i++) data[i] ^= key[i % 4];
  return Buffer.concat([header, key, data]);
}

test('relay recognizes fragmented masked requests and server messages across byte chunks', () => {
  const reported = [];
  const events = observeTurns(status => reported.push(status));
  const readClient = inspectWebSocket(true, events.client, () => assert.fail('invalid client data'));
  const readServer = inspectWebSocket(false, events.server, () => assert.fail('invalid server data'));
  const body = JSON.stringify(request('foreground'));
  const sent = Buffer.concat([Buffer.from('GET /rpc HTTP/1.1\r\n\r\n'),
    frame(body.slice(0, 3), {mask: true, final: false}), frame('', {mask: true, opcode: 9}),
    frame(body.slice(3), {mask: true, opcode: 0})]);
  for (let i = 0; i < sent.length; i += 3) readClient(sent.subarray(i, i + 3));

  const started = turn('turn/started', 'foreground', 't1', 'inProgress');
  const complete = turn('turn/completed', 'foreground', 't1', 'completed');
  const received = Buffer.concat([Buffer.from('HTTP/1.1 101 Switching Protocols\r\n\r\n'),
    frame(JSON.stringify(started)), frame(JSON.stringify(approval(42)))]);
  for (let i = 0; i < received.length; i += 7) readServer(received.subarray(i, i + 7));
  readClient(frame(JSON.stringify({id: 42, result: {decision: 'accept'}}), {mask: true}));
  readServer(frame(JSON.stringify(complete)));
  assert.deepEqual(reported, ['thinking', 'needs-you', 'thinking', 'done']);
});

test('a record over the observation bound cannot be followed by verified completion', () => {
  const reported = [];
  const events = observeTurns(status => reported.push(status));
  let errors = 0;
  const readServer = inspectWebSocket(false, events.server, () => {
    errors++;
    events.end();
  });
  events.client(request('foreground'));
  readServer(Buffer.from('HTTP/1.1 101 Switching Protocols\r\n\r\n'));
  readServer(frame(JSON.stringify(turn('turn/started', 'foreground', 't1', 'inProgress'))));
  const oversized = frame(Buffer.alloc(8 * 1024 * 1024 + 1));
  for (let i = 0; i < oversized.length; i += 65536) readServer(oversized.subarray(i, i + 65536));
  readServer(frame(JSON.stringify(turn('turn/completed', 'foreground', 't1', 'completed'))));
  assert.equal(errors, 1);
  assert.deepEqual(reported, ['thinking', 'error']);
});

test('session host receives private matching invocation settings and preserves terminal arguments', () => {
  const binary = '/fixture/codex';
  const args = ['-C', 'work', '-sread-only', '--ask-for-approval=never', '-m', 'fixture',
    '--config', 'check_for_update_on_startup=false', '--no-alt-screen', '--', '--private-prompt'];
  assert.deepEqual(invocation(['--', binary, ...args]), {
    binary, args, cwd: resolve('work'), backend: ['-c', 'sandbox_mode="read-only"',
      '-c', 'approval_policy="never"', '-c', 'model="fixture"', '--config', 'check_for_update_on_startup=false'],
  });
  for (const invalid of ['--remote', '--profile', '--worktree', 'exec', 'resume', '--help']) {
    assert.throws(() => invocation(['--', binary, invalid]), /fresh local Codex TUI/);
  }
  assert.throws(() => invocation(['--', 'codex']), /fresh local Codex TUI/);
});
