import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {AsciiMmoDb} from '../src/db.js';
import type {CommandKind} from '../src/protocol.js';

test('one herb changes hands once, survives replay, and pays for the recipient potion', () => {
  const dir=mkdtempSync(join(tmpdir(),'handoff-'));
  const path=join(dir,'game.sqlite');
  let db=new AsciiMmoDb(path);
  try {
    const a=db.join('r','a'.repeat(32));
    const b=db.join('r','b'.repeat(32));
    let seq=0;
    const act=(actor:string,kind:CommandKind,args:unknown,id=String(++seq))=>db.apply('r',actor,{v:1,type:'cmd',id,kind,args});
    const walk=(actor:string,path:string)=>{for(const dir of path) assert.equal(act(actor,'move',{dir}).ok,true)};
    const give=(targetId:string,id?:string)=>act(b.actorId,'giveHerb',{targetId},id);
    const before=db.snapshot('r');
    assert.equal(give(a.actorId).reason,'NO_ITEM');
    assert.equal(give(b.actorId).reason,'BAD_REQUEST');
    assert.equal(give('p999').reason,'UNKNOWN_ACTOR');
    assert.deepEqual(db.snapshot('r'),before);
    walk(b.actorId,'NNNE');
    assert.equal(act(b.actorId,'gather',{targetId:'herb-1'}).ok,true);
    const distant=db.snapshot('r');
    assert.equal(give(a.actorId).reason,'NOT_ADJACENT');
    assert.deepEqual(db.snapshot('r'),distant);
    walk(b.actorId,'SSS');
    const transfer=give(a.actorId,'delivery');
    assert.equal(transfer.ok,true);
    db.close(); db=new AsciiMmoDb(path);
    const delivered=db.resume(b.token).snapshot;
    assert.deepEqual(delivered.players.map(p=>p.inventory.herb),[1,0]);
    const replay=give(a.actorId,'delivery');
    assert.equal(replay.duplicate,true); assert.equal(replay.rev,transfer.rev);
    assert.equal(give(b.actorId,'delivery').reason,'ID_CONFLICT');
    assert.deepEqual(db.snapshot('r'),delivered);
    // Bypass the campfire along row 8 and attack from (13,9).
    walk(a.actorId,'NEEEEEEEEES');
    for(let i=0;i<2;i++) assert.equal(act(a.actorId,'attack',{targetId:'slime-1'}).ok,true);
    walk(a.actorId,'WWWWW');
    assert.equal(act(a.actorId,'craft',{recipe:'potion'}).ok,true);
    assert.deepEqual(db.snapshot('r').players.map(p=>[p.inventory.herb,p.inventory.slimeGel,p.inventory.potion]),[[0,0,1],[0,0,0]]);
    const used=act(a.actorId,'drinkPotion',{},'drink-once');
    assert.equal(used.ok,true);
    db.close(); db=new AsciiMmoDb(path);
    const healed=db.resume(a.token).snapshot;
    assert.equal(healed.players[0].hp,10);
    assert.equal(healed.players[0].inventory.potion,0);
    const again=act(a.actorId,'drinkPotion',{},'drink-once');
    assert.equal(again.ok,true); assert.equal(again.duplicate,true); assert.equal(again.rev,used.rev);
    assert.equal(act(a.actorId,'move',{dir:'N'},'drink-once').reason,'ID_CONFLICT');
    assert.deepEqual(db.snapshot('r'),healed);
  } finally {db.close();rmSync(dir,{recursive:true,force:true})}
});
