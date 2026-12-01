import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {observePresence} from '../bin/office-claude-presence.mjs';

const native = status => ({status, sessionId: 'foreground-id'});
const running = {session: createHash('sha256').update('foreground-id').digest('hex'), turn: 1, phase: 'running', interactive: true};

test('a confirmed busy to idle transition applies to only the same unfinished turn', () => {
  const observe = observePresence(10);
  assert.equal(observe(native('idle'), running, 0), undefined);
  observe(native('busy'), running, 1);
  observe(native('idle'), running, 2);
  assert.equal(observe(native('idle'), running, 11), undefined);
  assert.deepEqual(observe(native('idle'), running, 12), {session: running.session, turn: 1});
  assert.equal(observe(native('idle'), running, 22), undefined);
});

test('completed, replaced, unknown and unbound turns cannot generate an interrupt', () => {
  for (const [status,state] of [['idle',{...running,phase:'stopped'}],['idle',{...running,turn:2}],
    ['idle',{...running,session:'other'}],['unobserved',running],['idle',{...running,interactive:false}]]) {
    const observe = observePresence(1);
    observe(native('busy'),running,0);
    observe(native('idle'),running,1);
    assert.equal(observe(native(status),state,4),undefined);
    assert.equal(observe(native('idle'),running,5),undefined);
  }
});

test('a permission wait retains its bound turn until approval or interruption', () => {
  const observe = observePresence(10);
  observe(native('busy'), running, 0);
  observe(native('waiting'), running, 1);
  observe(native('idle'), running, 2);
  assert.deepEqual(observe(native('idle'), running, 12), {session: running.session, turn: 1});
});
