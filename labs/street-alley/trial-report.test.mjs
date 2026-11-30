import {test} from 'node:test';import assert from 'node:assert/strict';import {score} from './trial-report.mjs';
const clean={firstTime:true,prompted:false,winSeconds:250,restartSeconds:300};
test('inclusive five minute threshold and two of three',()=>assert.deepEqual(score([clean,clean,{...clean,restartSeconds:301}]),{passed:2,total:3,meetsAC4:true}));
test('assisted and unfinished do not count',()=>assert.equal(score([clean,{...clean,prompted:true},{...clean,restartSeconds:null}]).meetsAC4,false));
test('reject incomplete, inconsistent or non-first-time data',()=>{for(const rows of [[],[clean,clean,{...clean,firstTime:false}],[clean,clean,{...clean,winSeconds:null}],[clean,clean,{...clean,restartSeconds:2}]])assert.throws(()=>score(rows));});
