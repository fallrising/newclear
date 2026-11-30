import assert from 'node:assert/strict';
import {test} from 'node:test';
import {synthesize} from '../src/tones.ts';
import {attackCue,resultCue} from '../src/audio.ts';

test('seven deterministic cues have distinct PCM, silent edges, bounded levels and zero DC',()=>{
  for (const rate of [44100,48000]) {
    const signatures=new Set();
    for (const cue of ['guard','scout','spark','impact','win','loss','draw']) {
      const pcm=synthesize(cue,rate);
      assert.deepEqual(pcm,synthesize(cue,rate));
      assert.equal(Math.abs(pcm[0])+Math.abs(pcm.at(-1)),0);
      const peak=pcm.reduce((max,v)=>Math.max(max,Math.abs(v)),0);
      const mean=pcm.reduce((sum,v)=>sum+v,0)/pcm.length;
      assert.ok(peak>.02 && peak<.34 && Math.abs(mean)<.00001);
      assert.ok(pcm.length/rate<.65);
      signatures.add(Buffer.from(pcm.buffer).toString('base64'));
    }
    assert.equal(signatures.size,7);
  }
});

test('simultaneous hits choose the strongest attacker then lowest ID; campaign ending takes precedence',()=>{
  const units=[{id:2,kind:'guard'},{id:1,kind:'scout'},{id:100,kind:'spark'}];
  const hit=(from,damage)=>({from,to:2,damage});
  assert.equal(attackCue([],units),undefined);
  assert.equal(attackCue([hit(1,3),hit(100,8)],units),'spark');
  assert.equal(attackCue([hit(2,4),hit(1,4)],units),'scout');
  for(const outcome of ['win','draw','loss']) assert.equal(resultCue({outcome,ending:null}),outcome);
  assert.equal(resultCue({outcome:'loss',ending:'victory'}),'win');
  assert.equal(resultCue({outcome:'draw',ending:'defeat'}),'loss');
});
