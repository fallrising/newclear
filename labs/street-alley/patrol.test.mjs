import {test} from 'node:test';import assert from 'node:assert/strict';import {patrol} from './patrol.mjs';
test('sweep moves from rear to front, harmless return, ten-second reset',()=>{for(const [t,z,active] of [[0,-5,true],[1,-3,true],[5,5,false],[6,3,false],[10,-5,true]])assert.deepEqual(patrol(t),{z,active});for(const t of [0,1.25,4.5,5,7.75,9.5])assert.deepEqual(patrol(t+10),patrol(t));});
