import test from 'node:test';
import assert from 'node:assert/strict';
import { decodePlan } from '../scripts/forage-plan.mjs';

test('accepts plain actions and the isolated Go replay response', () => {
  const plan = ['north','north','north','east','herb-1'];
  const json = JSON.stringify(plan);
  for (const text of [json, '```json\n'+json+'\n```\n']) assert.deepEqual(decodePlan(text), {plan});
});

test('separates syntax from shape and rejects rather than executing partial plans', () => {
  for (const [text, expected] of [
    [' ', {error:'empty-output'}], ['prefix ["north"]', {error:'invalid-json'}],
    ['{"plan":[]}', {error:'not-array'}], ['[]', {error:'invalid-length',count:0}],
    [JSON.stringify(Array(9).fill('east')), {error:'invalid-length',count:9}],
    ['["north","unexpected free text"]', {error:'invalid-action',index:1}],
  ]) assert.deepEqual(decodePlan(text), expected);
});
