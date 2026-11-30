import test from 'node:test';
import assert from 'node:assert/strict';
import {compass} from '../public/compass.js';

test('home bearing stays independent of selection and marks only cardinal arrival',()=>{
  const pos=(x,y)=>({x,y,hp:10});
  assert.equal(compass(pos(18,11),null,true),'[回營] ▲ 營火 | 西 11 · 北 2 | 格距 13');
  assert.equal(compass(pos(18,11),{type:'monster',value:{x:17,y:10}},true), compass(pos(18,11),null,true));
  assert.match(compass(pos(7,10),null,true),/已抵達營火旁/);
  assert.doesNotMatch(compass(pos(8,10),null,true),/已抵達/);
  assert.equal(compass(null,null,true),'登入後可查看目標方位');
});

test('arrival offer requires a living carrier within camp range in home mode',()=>{
  const carrier={x:7,y:10,hp:1,inventory:{stone:1}};
  assert.match(compass(carrier,null,true),/以石換藥/);
  for(const patch of [{x:8},{hp:0},{inventory:{stone:0}}]) assert.doesNotMatch(compass({...carrier,...patch},null,true),/以石換藥/);
  assert.doesNotMatch(compass(carrier,null,false),/以石換藥/);
});

test('north-up compass measures grid offsets rather than promising a walkable route',()=>{
  const self={x:4,y:9,hp:9};
  const node=(x,y)=>({type:'resource',value:{id:'stone-1',x,y,state:'available'}});
  assert.equal(compass(self,node(18,10)),'[採集] stone-1 | 東 14 · 南 1 | 格距 15');
  assert.equal(compass(self,node(3,8)),'[採集] stone-1 | 西 1 · 北 1 | 格距 2');
  assert.match(compass(self,node(4,8)),/北 1.*可採集/);
  const mob={type:'monster',value:{id:'slime-1',x:4,y:9,state:'alive'}};
  assert.match(compass(self,mob),/同格.*可攻擊/);
  assert.doesNotMatch(compass({...self,hp:0},mob),/可攻擊/);
  assert.doesNotMatch(compass(self,node(4,9)),/可採集/);
  mob.value.state='dead'; assert.doesNotMatch(compass(self,mob),/可攻擊/);
  const depleted=node(5,9); depleted.value.state='depleted'; assert.doesNotMatch(compass(self,depleted),/可採集/);
  assert.equal(compass(null,mob),'登入後可查看目標方位');
  assert.equal(compass(self,null),'目前沒有可選目標');
});
