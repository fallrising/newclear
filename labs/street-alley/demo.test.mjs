import {test} from 'node:test';import assert from 'node:assert/strict';import {completed,mark,nextContract,lampColor} from './demo.mjs';
test('order and final stop',()=>{assert.equal(nextContract('delivery'),'relay');assert.equal(nextContract('dispatch'),'blackout');assert.equal(nextContract('blackout'),null);assert.equal(nextContract('bad'),null)});
test('blocked storage does not prevent play',()=>{assert.equal(mark('relay'),false);assert.equal(completed('relay'),false)});
test('lights have distinct states',()=>assert.notEqual(lampColor(true),lampColor(false)));
