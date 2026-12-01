import {beginDrill,DRILLS} from '../src/drills.ts';
import {test} from 'node:test';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {distance,nextApproachCell} from '../src/movement.ts';
import {GAME,UNITS,stageFor} from '../src/config.ts';
import {apply, newGame, step, outcome, enemies, roundReport, openingFocus} from '../src/rules.ts';

function act(state,command) {
  const next=apply(state,command);
  assert.equal(next.error,undefined);
  return next.state;
}
function reject(state,command,message) {
  const before=structuredClone(state);
  const next=apply(state,command);
  assert.match(next.error,message);
  assert.deepEqual(next.state,before);
  assert.deepEqual(state,before);
}
function opening(front=8, back=6, seed=0) {
  let g=newGame(seed);
  for (const [id,kind,cell] of [[1,'guard',front],[2,'scout',back]]) {
    g=act(g,{type:'buy',slot:g.shop.indexOf(kind)});
    g=act(g,{type:'place',id,cell});
  }
  return g;
}
function finish(g) {
  while(g.phase==='battle') g=act(g,{type:'tick'});
  return g;
}

test('a legal purchase spends once, consumes the card and fills the first empty bench slot',()=>{
  const g=newGame(), paid=act(g,{type:'buy',slot:0});
  assert.equal(g.gold,6);
  assert.equal(paid.gold,3);
  assert.deepEqual(paid.shop,[null,'scout','spark']);
  assert.deepEqual(paid.roster,[{id:1,cell:-1,kind:'guard'}]);
  reject(paid,{type:'buy',slot:0},/售出/);
  reject(paid,{type:'buy',slot:2},/還差 1/);
});
test('full bench rejects purchase atomically even with enough gold',()=>{
  const g=newGame();
  g.roster=Array.from({length:6},(_,i)=>({kind:'guard',id:i+1,cell:-(i+1)}));
  reject(g,{type:'buy',slot:0},/備戰區已滿/);
});
test('deployment rejects invalid cells and unknown IDs, and swaps board or bench units',()=>{
  const g=opening();
  for (const cell of [-7,1.5,3,18,NaN]) reject(g,{type:'place',cell,id:1},/棋格/);
  reject(g,{type:'place',cell:1,id:99},/棋格/);
  let next=act(g,{type:'place',cell:6,id:1});
  assert.deepEqual(next.roster.map(p=>p.cell),[6,8]);
  next=act(next,{type:'place',cell:-3,id:1});
  assert.equal(next.roster[0].cell,-3);
});
test('a running battle locks shop and positions, defeated fighters return at full health',()=>{
  const g=opening(6,8), live=act(g,{type:'fight'});
  reject(live,{type:'buy',slot:2},/鎖定/);
  reject(live,{type:'place',id:1,cell:0},/鎖定/);
  reject(live,{type:'next'},/無法/);
  const done=finish(live);
  assert.ok(done.battle.fighters.some(f=>f.side==='ally' && !f.hp));
  assert.deepEqual(done.roster,g.roster);
  const next=act(done,{type:'next'});
  assert.equal(next.battle,null);
  assert.ok(act(next,{type:'fight'}).battle.fighters.every(f=>f.hp===UNITS[f.kind].hp));
});
const fighter=(id,side,cell,hp=3)=>({id,side,cell,kind:'scout',hp});
test('both lethal attacks on a single tick resolve before deaths',()=>{
  const b=step({tick:5,hits:[],fighters:[fighter(1,'ally',2),fighter(100,'enemy',3)]});
  assert.equal(b.hits.length,2);
  assert.deepEqual(b.fighters.map(f=>f.hp),[0,0]);
  assert.equal(outcome(b),'draw');
});
test('Manhattan distance and stable IDs resolve ties independently of array order',()=>{
  const b={tick:5,hits:[],fighters:[fighter(1,'ally',8),fighter(102,'enemy',15),fighter(101,'enemy',3),fighter(100,'enemy',17)]};
  assert.equal(step(b).hits[0].to,101);
});
test('empty sides, timeout, and decisive last tick have explicit outcomes',()=>{
  const source=newGame();
  const battle={tick:0,hits:[],fighters:[]};
  assert.equal(outcome(battle),'draw');
  assert.equal(outcome({...battle,fighters:[fighter(1,'ally',2)]}),'win');
  assert.equal(act(source,{type:'fight'}).result.outcome,'loss');
  const fighters=[fighter(1,'ally',2,100),fighter(100,'enemy',3,100)];
  const started=act(opening(),{type:'fight'});
  const live={...started,battle:{...started.battle,tick:599}};
  const draw=act(live,{type:'tick'});
  assert.equal(draw.battle.tick,GAME.limit);
  assert.deepEqual([draw.result.outcome,draw.life,draw.gold],['draw',9,started.gold+GAME.income]);
  assert.equal(outcome({tick:600,hits:[],fighters:[fighters[0]]}),'win');
});
test('elimination is immediate including on round five, settlement pays once',()=>{
  for (const round of [1,5]) {
    const end=act({...newGame(),round,life:2},{type:'fight'});
    assert.deepEqual([end.life,end.gold,end.result.ending],[0,11,'defeat']);
    reject(end,{type:'next'},/無法/);
    reject(end,{type:'tick'},/停止/);
  }
  const end=act({...newGame(),round:5,life:3},{type:'fight'});
  assert.deepEqual([end.life,end.result.ending],[1,'victory']);
  assert.deepEqual(newGame(),{history:[],phase:'prep',mode:'classic',route:'shore',seed:0,round:1,life:10,gold:6,nextId:1,refreshes:0,shop:['guard','scout','spark'],roster:[],battle:null,result:null});
});
test('opening alternatives are affordable and exchanging front and back changes round outcome',()=>{
  const g=newGame();
  const magic=act(act(g,{type:'buy',slot:2}),{type:'buy',slot:1});
  assert.equal(magic.gold,0);
  const front=finish(act(opening(),{type:'fight'}));
  const back=finish(act(opening(6,8),{type:'fight'}));
  assert.deepEqual([front.result.outcome,front.life,front.gold],['win',10,6]);
  assert.equal(back.result.outcome,'draw');
});
test('replay retains the full hit and HP sequence across different frame schedules',()=>{
  function replay(frameTimes) {
    let g=act(opening(8,6,7),{type:'fight'}),elapsed=0,i=0;
    const events=[];
    while(g.phase==='battle') {
      elapsed+=frameTimes[i++%frameTimes.length];
      while(elapsed>=GAME.tickMs && g.phase==='battle') {
        elapsed-=GAME.tickMs;
        g=act(g,{type:'tick'});
        events.push(g.battle);
      }
    }
    return {events,state:g};
  }
  assert.deepEqual(replay([8,8,17]),replay([17,380,40]));
});

test('opening focus reuses live targeting for every round until the first casualty', () => {
  for (let round=1; round<=5; round++) {
    for (const [front, back] of [[8,6],[2,12],[6,8]]) {
      const game={...opening(front,back),round};
      let battle=act(game,{type:'fight'}).battle;
      const previews=battle.fighters.map(f=>openingFocus(battle.fighters,f.id));
      do {
        battle=step(battle);
        for (const hit of battle.hits) {
          for (const p of previews) {
            if (hit.from===p.unit.id) assert.equal(hit.to,p.target.id);
            if (hit.to===p.unit.id) assert.ok(p.threats.some(source=>source.id===hit.from));
            if (p.threats.some(source=>source.id===hit.from)) assert.equal(hit.to,p.unit.id);
          }
        }
      } while (battle.tick<GAME.limit && battle.fighters.every(f=>f.hp>0));
    }
  }
});
test('focus excludes bench and dead units and resolves equal distance by ID', () => {
  const units=[fighter(1,'ally',8),fighter(2,'ally',-1),fighter(99,'enemy',9,0),
    fighter(102,'enemy',15),fighter(101,'enemy',3)];
  assert.equal(openingFocus(units,1).target.id,101);
  assert.deepEqual(openingFocus(units,1).threats.map(f=>f.id),[101,102]);
  assert.equal(openingFocus(units,2),null);
  assert.equal(openingFocus(units,99),null);
  assert.equal(openingFocus(units.slice(0,2),1).target,undefined);
});

test('three copies merge by board position and preserve every other unit and the input state', () => {
  const oldRank={id:3,kind:'guard',cell:0,rank:2};
  const other={id:4,kind:'spark',cell:-3};
  const game={...newGame(),gold:3,nextId:7,roster:[
    {id:1,kind:'guard',cell:14},other,oldRank,{id:6,kind:'guard',cell:2}
  ]};
  const before=structuredClone(game);
  const result=apply(game,{type:'buy',slot:0});
  assert.deepEqual(result.promoted,{id:6,kind:'guard',cell:2,rank:2});
  assert.deepEqual(result.state.roster,[other,oldRank,result.promoted]);
  assert.deepEqual([result.state.gold,result.state.nextId,result.state.shop[0]],[0,8,null]);
  assert.deepEqual(game,before);
  reject(result.state,{type:'buy',slot:0},/售出/);
  reject({...game,gold:2},{type:'buy',slot:0},/還差 1/);
  reject({...game,phase:'battle'},{type:'buy',slot:0},/鎖定/);
});
test('bench fusion keeps the leftmost occupied slot including a newly recruited copy; two stars are capped', () => {
  const game={...newGame(),nextId:5,roster:[
    {id:1,kind:'scout',cell:-4},{id:2,kind:'scout',cell:-2},
    {id:3,kind:'scout',rank:2,cell:1},{id:4,kind:'scout',rank:2,cell:2}
  ]};
  const result=apply(game,{type:'buy',slot:1});
  assert.deepEqual(result.promoted,{id:5,kind:'scout',cell:-1,rank:2});
  assert.equal(result.state.roster.length,3);
  assert.ok(result.state.roster.every(p=>p.rank===2));
  const full={...game,roster:Array.from({length:6},(_,i)=>({id:i+1,kind:i<2?'scout':'guard',cell:-1-i}))};
  reject(full,{type:'buy',slot:1},/備戰區已滿/);
});
test('promoted ranks participate in battle with upgraded life and damage and recover next round', () => {
  for (const kind of ['guard','scout','spark']) {
    const game={...newGame(),nextId:3,roster:[{id:2,kind,cell:-1},{id:1,kind,cell:8}]};
    const merged=act(game,{type:'buy',slot:game.shop.indexOf(kind)});
    const live=act(merged,{type:'fight'});
    const stats=UNITS[kind];
    assert.equal(live.battle.fighters[0].hp,3*stats.hp);
    let battle=live.battle;
    for(let i=0;i<stats.interval;i++) battle=step(battle);
    assert.equal(battle.hits.find(h=>h.from===1).damage,2*stats.damage);
    const next=act(finish(live),{type:'next'});
    assert.equal(next.roster[0].rank,2);
    assert.equal(act(next,{type:'fight'}).battle.fighters[0].hp,3*stats.hp);
  }
});

test('paid refresh replaces all three slots, preserves formation and may offer duplicate recruits',()=>{
  const bought=act(newGame(),{type:'buy',slot:0});
  const fresh=act(bought,{type:'refresh'});
  assert.deepEqual(fresh,{...bought,shop:['spark','scout','scout'],gold:1,refreshes:1});
  assert.deepEqual(bought.shop,[null,'scout','spark']);
  reject(fresh,{type:'refresh'},/還差 1 金/);
  const full={...bought,roster:Array.from({length:6},(_,i)=>({id:i+1,kind:'guard',cell:-i-1}))};
  assert.deepEqual(act(full,{type:'refresh'}).roster,full.roster);
});

test('only preparation allows refresh, new rounds restock for free, restart replays the draw',()=>{
  const draw=state=>act(state,{type:'refresh'});
  const first=draw(newGame(0));
  const second=draw(first);
  assert.deepEqual(second.shop,['scout','spark','scout']);
  assert.deepEqual(draw(draw(newGame())),second);
  assert.notDeepEqual(draw(newGame(19)).shop,first.shop);
  const battle=act(opening(),{type:'fight'});
  reject(battle,{type:'refresh'},/鎖定/);
  const settled=act(second,{type:'fight'});
  reject(settled,{type:'refresh'},/鎖定/);
  const next=act(settled,{type:'next'});
  assert.deepEqual([next.gold,next.refreshes,next.shop],[settled.gold,0,['spark','scout','guard']]);
  assert.deepEqual(draw(next).shop,['spark','guard','spark']);
});

test('shortest approach goes around occupied cells, respects board edges and waits when boxed in',()=>{
  assert.equal(nextApproachCell(0,2,1,new Set([0,1,2])),6);
  assert.equal(nextApproachCell(5,6,1,new Set([5,6])),4);
  assert.equal(nextApproachCell(0,17,1,new Set([0,1,6,17])),0);
  assert.equal(nextApproachCell(0,2,2,new Set([0,2])),0);
});

test('mobility resolves competing first steps by surviving ID and reads one occupancy snapshot',()=>{
  const guards=[{...fighter(1,'ally',0),kind:'guard'},{...fighter(2,'ally',2),kind:'guard'}];
  const enemy=fighter(100,'enemy',7,13);
  const units=[enemy,...guards].reverse();
  const at=tick=>step({tick,hits:[],moves:[],fighters:units},'maneuver');
  assert.deepEqual(at(4).moves,[{id:1,from:0,to:1}]);
  const lethal=at(29);
  assert.deepEqual(lethal.hits,[{from:100,to:1,damage:3}]);
  assert.deepEqual(lethal.moves,[{id:2,from:2,to:1}]);
  assert.deepEqual(units.map(f=>f.cell),[2,0,7]);
});

test('all three ranges include their boundary, exclude the next cell and retain simultaneous hits',()=>{
  for (const [kind,range] of [['guard',1],['scout',2],['spark',3]]) {
    const unit={...fighter(1,'ally',0,30),kind};
    const attack=(cell)=>step({tick:UNITS[kind].interval-1,fighters:[unit,fighter(100,'enemy',cell,30)]},'maneuver');
    assert.ok(attack(range).hits.some(h=>h.from===1));
    assert.ok(!attack(range+1).hits.some(h=>h.from===1));
  }
  const both=step({tick:5,fighters:[fighter(1,'ally',2),fighter(100,'enemy',3)]},'maneuver');
  assert.equal(outcome(both),'draw');
});

test('maneuver openings replay under different frame schedules, keep combat positions separate and lock the mode',()=>{
  function play(front,back,frameTimes) {
    const prep=act(opening(front,back),{type:'mode',mode:'maneuver'});
    let g=act(prep,{type:'fight'}),elapsed=0,i=0;
    reject(g,{type:'mode',mode:'classic'},/鎖定/);
    const events=[];
    while(g.phase==='battle') {
      elapsed+=frameTimes[i++%frameTimes.length];
      while(elapsed>=GAME.tickMs && g.phase==='battle') {
        elapsed-=GAME.tickMs;
        const previous=g.battle.fighters;
        g=act(g,{type:'tick'});
        for(const move of g.battle.moves) {
          assert.equal(distance(move.from,move.to),1);
          assert.ok(!previous.some(f=>f.hp>0 && f.cell===move.to));
        }
        for(const h of g.battle.hits) {
          const attacker=previous.find(f=>f.id===h.from), target=previous.find(f=>f.id===h.to);
          assert.ok(distance(attacker.cell,target.cell)<=UNITS[attacker.kind].range);
        }
        const cells=g.battle.fighters.filter(f=>f.hp>0).map(f=>f.cell);
        assert.equal(new Set(cells).size,cells.length);
        events.push(g.battle);
      }
    }
    const next=act(g,{type:'next'});
    assert.deepEqual(next.roster,prep.roster);
    assert.equal(next.mode,'maneuver');
    reject(next,{type:'mode',mode:'classic'},/鎖定/);
    return {events,outcome:g.result.outcome};
  }
  const front=play(8,6,[17]);
  assert.equal(front.outcome,'win');
  assert.ok(front.events.some(b=>b.moves.length));
  assert.deepEqual(front,play(8,6,[8,42,307]));
  assert.equal(play(6,8,[17]).outcome,'loss');
});

test('the single charm transfers across the roster, follows swaps, and cannot be assigned outside preparation',()=>{
  const game=opening();
  const equip=(g,id)=>act(g,{type:'charm',id});
  const guard=equip(game,1);
  assert.equal(game.roster.some(p=>p.charm),false);
  const moved=act(guard,{type:'place',id:1,cell:-1});
  const scout=equip(moved,2);
  assert.deepEqual(scout.roster.filter(p=>p.charm).map(p=>[p.id,p.cell]),[[2,6]]);
  assert.equal(scout.gold,game.gold);
  reject(scout,{type:'charm',id:100},/我方/);
  assert.deepEqual(equip(scout,null).roster,moved.roster.map(({charm,...p})=>p));
  const live=act(scout,{type:'fight'});
  reject(live,{type:'charm',id:null},/鎖定/);
  const done=finish(live);
  reject(done,{type:'charm',id:1},/鎖定/);
  assert.deepEqual(done.roster,scout.roster);
});

test('promotion inherits the charm from either copy and applies its flat bonuses after multiplying rank',()=>{
  for(const mode of ['classic','maneuver']) for(const wearer of [1,2]) {
    const game={...newGame(0,mode),nextId:3,roster:[{id:1,kind:'guard',cell:2},{id:2,kind:'guard',cell:-1}]};
    const prepared=act(game,{type:'charm',id:wearer});
    const promoted=act(prepared,{type:'buy',slot:0});
    assert.deepEqual(promoted.roster,[{id:1,kind:'guard',cell:2,rank:2,charm:true}]);
    let live=act(promoted,{type:'fight'});
    assert.equal(live.battle.fighters.find(f=>f.id===1).hp,96);
    while(live.phase==='battle' && !live.battle.hits.some(h=>h.from===1)) live=act(live,{type:'tick'});
    assert.equal(live.battle.hits.find(h=>h.from===1)?.damage,9);
    const next=act(finish(live),{type:'next'});
    assert.deepEqual(next.roster,promoted.roster);
    const unequipped=act(next,{type:'charm',id:null});
    assert.equal(act(unequipped,{type:'fight'}).battle.fighters[0].hp,90);
  }
});

test('in the first maneuver round a C2 scout can turn a loss into a win with the charm',()=>{
  const g=act(opening(6,8),{type:'mode',mode:'maneuver'});
  const outcomes=[null,1,2].map(id=>{
    const equipped=act(g,{type:'charm',id});
    return finish(act(equipped,{type:'fight'})).result.outcome;
  });
  assert.deepEqual(outcomes,['loss','loss','win']);
});

test('simultaneous lethal hits apportion actual HP by remainder and then attacker ID',()=>{
  const fighters=[
    {id:3,side:'ally',kind:'guard',hp:1,cell:1},
    {id:2,side:'ally',kind:'scout',hp:1,cell:2},
    {id:1,side:'ally',kind:'guard',hp:1,cell:8},
    {id:100,side:'enemy',kind:'guard',hp:4,cell:3}
  ];
  // 4 HP split across nominal hits of 4, 3 and 4 gives 1, 1 and 2.
  for (const order of [fighters,[...fighters].reverse()]) {
    const tick=step({tick:11,hits:[],moves:[],fighters:order});
    const byId=new Map(tick.fighters.map(f=>[f.id,f]));
    assert.deepEqual([1,2,3,100].map(id=>byId.get(id).damageDealt),[2,1,1,1]);
    assert.equal(byId.get(100).hp,0);
    assert.equal(byId.get(2).hp,0);
    assert.ok(fighters.every(f=>f.damageDealt===undefined));
  }
});

test('round report balances both sides, preserves opening squares, clears between battles',()=>{
  for (const mode of ['classic','maneuver']) {
    const prep={...opening(),mode};
    prep.roster[0]={...prep.roster[0],rank:2,charm:true};
    prep.roster.push({id:3,kind:'spark',cell:-1});
    const started=act(prep,{type:'fight'});
    assert.deepEqual(roundReport(started),[]);
    const done=finish(started);
    const rows=roundReport(done);
    assert.equal(rows.length,4);
    const guard=rows.find(f=>f.id===1);
    assert.equal(guard.cell,8);
    assert.equal(guard.hp,96);
    assert.deepEqual(done.roster,prep.roster);
    for (const side of ['ally','enemy']) {
      const total=(rows,key)=>rows.reduce((sum,r)=>sum+r[key],0);
      assert.equal(total(rows.filter(r=>r.side===side),'damageDealt'),total(rows.filter(r=>r.side!==side),'damageTaken'));
    }
    assert.ok(rows.every(r=>r.damageTaken+r.remainingHp===r.hp));
    const next=act(done,{type:'next'});
    assert.deepEqual(roundReport(next),[]);
    assert.ok(act(next,{type:'fight'}).battle.fighters.every(f=>!f.damageDealt));
  }
});

test('empty deployment settles at tick zero with full enemy HP and no damage',()=>{
  const done=act(newGame(),{type:'fight'});
  assert.equal(done.battle.tick,0);
  assert.ok(roundReport(done).length>0);
  for (const row of roundReport(done)) {
    assert.equal(row.side,'enemy');
    assert.deepEqual([row.damageDealt,row.damageTaken,row.remainingHp],[0,0,row.hp]);
  }
});

test('first battle drills use paid recruits and retry the same losing deployment',()=>{
  for (const [id,lesson] of Object.entries(DRILLS)) {
    const start=beginDrill(lesson);
    const baseline=finish(act(start,{type:'fight'}));
    assert.equal(baseline.result.outcome,'loss');
    assert.equal(start.gold,id==='position'?1:0);
    assert.equal(start.shop.filter(slot=>slot===null).length,2);
    assert.equal(start.life,GAME.life);
    const retry=beginDrill(lesson);
    assert.deepEqual(retry,start);
    const change=id==='position'?{type:'place',id:1,cell:8}:{type:'charm',id:1};
    const adjusted=act(retry,change);
    assert.equal(finish(act(adjusted,{type:'fight'})).result.outcome,'win');
    assert.deepEqual(beginDrill(lesson),start);
  }
});

test('opening census includes the empty deployment, both purchase orders and each legal holder',()=>{
  const script=fileURLToPath(new URL('../scripts/openings.mjs',import.meta.url));
  const rows=JSON.parse(execFileSync(process.execPath,['--experimental-strip-types',script],{encoding:'utf8'}));
  for (const mode of ['classic','maneuver']) {
    const teams=rows.filter(row=>row.mode===mode);
    assert.deepEqual(teams.map(r=>r.order).sort(),[
      'empty','guard','guard+scout','scout','scout+guard','scout+spark','spark','spark+scout'
    ]);
    for (const team of teams) {
      const scenarios=team.win+team.draw+team.loss;
      if (team.order==='empty') assert.deepEqual([scenarios,team.loss],[1,1]);
      else assert.equal(scenarios,team.order.includes('+')?72*3:9*2);
    }
  }
});

test('the campaign ledger includes recruiting and rerolls and appends once per settled round',()=>{
  let game=act(newGame(),{type:'buy',slot:0});
  game=act(game,{type:'refresh'});
  game=act(game,{type:'fight'});
  const first={round:1,outcome:'loss',deployed:0,spent:5,gold:6,life:8};
  const ledger=state=>state.history.map(({tick,units,...economy})=>economy);
  assert.deepEqual(ledger(game),[first]);
  assert.equal(apply(game,{type:'tick'}).state,game);
  const next=finish(act(act(game,{type:'next'}),{type:'fight'}));
  assert.deepEqual(ledger(next),[first,{round:2,outcome:'loss',deployed:0,spent:0,gold:11,life:6}]);
  assert.deepEqual(ledger(game),[first]);
  assert.deepEqual(newGame().history,[]);
});

test('routes preserve the shop and roster, then lock at first combat',()=>{
  const original=act(newGame(17,'maneuver'),{type:'buy',slot:0});
  const ridge=act(original,{type:'route',route:'ridge'});
  assert.deepEqual({...ridge,route:'shore'},original);
  assert.deepEqual(act(ridge,{type:'refresh'}).shop,act(original,{type:'refresh'}).shop);
  const deployed=act(ridge,{type:'place',id:1,cell:8});
  const fight=act(deployed,{type:'fight'});
  reject(fight,{type:'route',route:'shore'},/鎖定/);
  const settled=finish(fight);
  reject(settled,{type:'route',route:'shore'},/鎖定/);
  const second=act(settled,{type:'next'});
  reject(second,{type:'route',route:'shore'},/鎖定/);
  assert.equal(second.route,'ridge');
  assert.deepEqual(second.shop,act(act(original,{type:'fight'}),{type:'next'}).shop);
});

test('all ridge stages preview, fight and report the same original squares in both modes',()=>{
  for (const mode of ['classic','maneuver']) {
    let g=newGame(0,mode,'ridge');
    g=act(g,{type:'buy',slot:0});g=act(g,{type:'place',id:1,cell:8});
    for(let round=1;round<=GAME.rounds;round++) {
      const stage=stageFor(round,'ridge');
      const expected=enemies(round,'ridge');
      assert.notDeepEqual(stage.enemies,stageFor(round,'shore').enemies);
      assert.equal(new Set(expected.map(e=>e.cell)).size,round+1);
      assert.ok(expected.every(e=>e.cell>=0 && e.cell<18 && e.cell%6>=3));
      g=act(g,{type:'fight'});
      assert.deepEqual(g.battle.fighters.filter(f=>f.side==='enemy'),expected);
      g=finish(g);
      const report=roundReport(g).filter(f=>f.side==='enemy').sort((a,b)=>a.id-b.id);
      assert.deepEqual(report.map(f=>[f.kind,f.cell]),stage.enemies);
      if(round<GAME.rounds)g=act(g,{type:'next'});
    }
    assert.equal(g.history.length,5);
  }
});

test('enemy scouting uses the opening snapshot for both aim and approach',()=>{
  const foe={...fighter(101,'enemy',16,15),kind:'spark'};
  const front={...fighter(2,'ally',14,13),kind:'scout'};
  const rear={...fighter(1,'ally',12,30),kind:'guard'};
  const screen={...fighter(100,'enemy',15,30),kind:'guard'};
  const lineup=[rear,front,screen,foe];
  const inspect=(units,id)=>openingFocus(units,id,'maneuver');
  assert.equal(inspect(lineup,foe.id).target.id,front.id);
  assert.deepEqual(inspect(lineup,foe.id).threats,[]);
  assert.deepEqual(inspect(lineup,screen.id).threats.map(f=>f.id),[1,2]);
  const switched=[{...rear,cell:14},{...front,cell:12},screen,foe];
  const view=inspect(switched,foe.id);
  assert.equal(view.target.id,rear.id);
  assert.equal(view.next,foe.cell);
  const hit=step({tick:12,fighters:switched,hits:[],moves:[]},'maneuver').hits.find(h=>h.from===foe.id);
  assert.equal(hit.to,view.target.id);

  const distant=[rear,{...screen,cell:5}];
  const approach=inspect(distant,screen.id);
  const move=step({tick:4,fighters:distant,hits:[],moves:[]},'maneuver').moves.find(m=>m.id===screen.id);
  assert.equal(move.to,approach.next);
  assert.notEqual(move.to,approach.unit.cell);
  assert.equal(inspect([foe,{...front,cell:-1}],foe.id).target,undefined);
  assert.equal(inspect([foe,{...front,hp:0}],foe.id).next,undefined);
});

test('equal distance selects the lower ally ID from the enemy perspective',()=>{
  const players=[fighter(4,'ally',2),fighter(1,'ally',14),fighter(100,'enemy',9)];
  for(const order of [players,[...players].reverse()]) {
    assert.equal(openingFocus(order,100).target.id,1);
    assert.deepEqual(openingFocus(order,100).threats.map(f=>f.id),[4,1]);
  }
});

test('later upgrades, transfers and deployments preserve the settled round report',()=>{
  for (const mode of ['classic','maneuver']) {
    let prep={...opening(),mode};
    prep=act(prep,{type:'charm',id:1});
    const first=finish(act(prep,{type:'fight'}));
    const snapshot=structuredClone(first.history[0]);
    assert.equal(snapshot.tick,first.battle.tick);
    assert.deepEqual(snapshot.units,roundReport(first));
    let next=act(first,{type:'next'});
    next=act(next,{type:'charm',id:2});
    next=act(next,{type:'place',id:1,cell:0});
    for (const round of [2,3]) {
      next=act(next,{type:'buy',slot:next.shop.indexOf('guard')});
      next=finish(act(next,{type:'fight'}));
      if (round===2) next=act(next,{type:'next'});
    }
    assert.equal(next.roster.find(p=>p.id===1).rank,2);
    assert.deepEqual(next.history[0],snapshot);
    const old=snapshot.units.find(u=>u.id===1);
    assert.deepEqual([old.cell,old.rank??1,old.charm,old.hp],[8,1,true,36]);
    const promoted=next.history[2].units.find(u=>u.id===1);
    assert.deepEqual([promoted.cell,promoted.rank,promoted.charm,promoted.hp],[0,2,undefined,90]);
    assert.deepEqual(next.history.map(r=>r.units.find(u=>u.id===100).cell),[11,3,3]);
    assert.deepEqual(next.history.map(r=>r.units.find(u=>u.id===100).kind),['guard','scout','guard']);
  }
});
