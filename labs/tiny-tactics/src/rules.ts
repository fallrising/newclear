import {distance, nextApproachCell} from './movement.ts';
import { GAME, PROMOTION, ROUNDS, UNITS, stageFor, statsFor, type Route, type Kind, type Rank } from './config.ts';

export type Piece = { id:number; kind:Kind; cell:number; rank?:Rank; charm?:true };
export type Fighter = Piece & { side:'ally'|'enemy'; hp:number; damageDealt?:number };
export type Hit = { from:number; to:number; damage:number };
export type BattleMode = 'classic'|'maneuver';
export type Outcome = 'win'|'loss'|'draw';
export type Move = { id:number; from:number; to:number };
export type Battle = { moves:Move[]; tick:number; fighters:Fighter[]; hits:Hit[] };
export type RoundRecord = {round:number; outcome:Outcome; deployed:number; spent:number; gold:number; life:number; tick:number; units:ReturnType<typeof reportUnits>};
export type Game = {
  history:RoundRecord[];
  phase:'prep'|'battle'|'result'; mode:BattleMode; route:Route; seed:number; round:number; life:number; gold:number;
  nextId:number; refreshes:number; shop:(Kind|null)[]; roster:Piece[]; battle:Battle|null;
  result:{outcome:Outcome; lost:number; ending:'victory'|'defeat'|null}|null;
};
export type Command = {type:'buy'; slot:number}|{type:'place'; id:number; cell:number}|
  {type:'charm'; id:number|null}|{type:'mode'; mode:BattleMode}|{type:'route'; route:Route}|{type:'refresh'}|{type:'fight'}|{type:'tick'}|{type:'next'};
export type Change = { state:Game; error?:string; promoted?: Piece };
function shop(round:number, seed:number) {
  const row = ROUNDS[round-1].shop;
  return row.map((_, i) => row[(i + (seed >>> 0) % row.length) % row.length]);
}
// A separate Mulberry32 stream for each paid shop keeps draws independent of battle ticks.
function refreshedShop(round:number, seed:number, refreshes:number):Kind[] {
  const pool = ROUNDS[round - 1].shop;
  let stream = seed ^ Math.imul(round, 0x9e3779b1) ^ Math.imul(refreshes, 0x85ebca6b);
  return pool.map(() => {
    stream = (stream + 0x6d2b79f5) | 0;
    let value = Math.imul(stream ^ (stream >>> 15), stream | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    const fraction = ((value ^ (value >>> 14)) >>> 0) / 0x100000000;
    return pool[Math.floor(fraction * pool.length)];
  });
}
export function newGame(seed=0, mode:BattleMode='classic', route:Route='shore'):Game {
  return {history:[],phase:'prep',mode,route,seed,round:1,life:GAME.life,gold:GAME.gold,nextId:1,refreshes:0,
    shop:shop(1,seed),roster:[],battle:null,result:null};
}
export function enemies(round:number,route:Route='shore'):Fighter[] {
  return stageFor(round,route).enemies.map(([kind,cell],i)=>({id:100+i,kind,cell,side:'enemy',hp:UNITS[kind].hp}));
}
export function allies(g:Game):Fighter[] {
  return g.roster.filter(p=>p.cell>=0).map(p=>({...p,side:'ally',hp:statsFor(p.kind,p.rank,p.charm).hp}));
}
function allyCell(n:number) {
  return Number.isInteger(n) && n>=-GAME.bench && n<18 && (n<0 || n%6<3);
}
export function outcome(b:Battle):Outcome|null {
  const left = b.fighters.some(f=>f.side==='ally' && f.hp>0);
  const right = b.fighters.some(f=>f.side==='enemy' && f.hp>0);
  if (!left && !right) return 'draw';
  if (!left) return 'loss';
  if (!right) return 'win';
  return b.tick>=GAME.limit ? 'draw' : null;
}
// All intentions in a tick use the same starting squares.
function engagement(unit:Fighter, fighters:readonly Fighter[], occupied:ReadonlySet<number> | null) {
  if (unit.hp <= 0 || unit.cell < 0) return undefined;
  const targets = fighters.filter(other => other.side !== unit.side && other.hp > 0 && other.cell >= 0);
  targets.sort((a,b) => distance(unit.cell,a.cell) - distance(unit.cell,b.cell) || a.id - b.id);
  for (const target of targets) {
    const range = UNITS[unit.kind].range;
    if (!occupied || distance(unit.cell,target.cell) <= range) return {target, next:unit.cell};
    const next = nextApproachCell(unit.cell,target.cell,range,occupied);
    if (next !== unit.cell) return {target,next};
  }
}
function occupiedCells(fighters:readonly Fighter[], mode:BattleMode) {
  return mode === 'maneuver' ? new Set(fighters.filter(f=>f.hp>0 && f.cell>=0).map(f=>f.cell)) : null;
}
export function openingFocus(fighters: readonly Fighter[], id: number, mode:BattleMode='classic') {
  const occupied = occupiedCells(fighters,mode);
  const unit = fighters.find(f => f.id === id);
  if (!unit || unit.cell < 0 || unit.hp <= 0) return null;
  const order=engagement(unit,fighters,occupied);
  const threats = fighters
    .filter(f => f.side !== unit.side && engagement(f,fighters,occupied)?.target.id === unit.id)
    .sort((a, b) => a.cell - b.cell);
  return {unit, target:order?.target, next:order?.next, threats};
}
// Apportion the target's remaining HP among simultaneous attackers.
function creditDamage(hits:Hit[], hp:number) {
  const total=hits.reduce((sum, hit)=>sum+hit.damage,0);
  if (total<=hp) return hits;
  let remaining=hp;
  const shares=hits.map(hit=>{
    const weighted=hp*hit.damage;
    const damage=Math.floor(weighted/total);
    remaining-=damage;
    return {from:hit.from,damage,remainder:weighted%total};
  });
  shares.sort((a,b)=>b.remainder-a.remainder || a.from-b.from);
  for (let i=0;i<remaining;i++) shares[i].damage++;
  return shares;
}

export function step(b:Battle, mode:BattleMode='classic'):Battle {
  const tick=b.tick+1;
  const hits:Hit[]=[];
  const incoming=new Map<number,Hit[]>();
  const occupied=occupiedCells(b.fighters,mode);
  const moveTick=mode==='maneuver' && tick%GAME.moveInterval===0;
  const proposals:{unit:Fighter; cell:number}[]=[];
  for (const f of b.fighters) {
    const stats=statsFor(f.kind,f.rank,f.charm);
    const attackTick=tick%stats.interval===0;
    if (f.hp<=0 || (!attackTick && !moveTick)) continue;
    const order=engagement(f,b.fighters,occupied);
    if (!order) continue;
    if (order.next!==f.cell) {
      if (moveTick) proposals.push({unit:f,cell:order.next});
    } else if (attackTick) {
      const hit={from:f.id,to:order.target.id,damage:stats.damage};
      hits.push(hit);
      const group=incoming.get(hit.to);
      if (group) group.push(hit);
      else incoming.set(hit.to,[hit]);
    }
  }
  const damage=new Map<number,number>();
  const dealt=new Map<number,number>();
  for (const target of b.fighters) {
    const group=incoming.get(target.id);
    if (!group) continue;
    let lost=0;
    for (const share of creditDamage(group,target.hp)) {
      dealt.set(share.from,share.damage);
      lost+=share.damage;
    }
    damage.set(target.id,lost);
  }
  const claimed=new Set<number>();
  const destinations=new Map<number,number>();
  const moves:Move[]=[];
  for (const {unit,cell} of proposals.sort((a,b)=>a.unit.id-b.unit.id)) {
    if (unit.hp<=(damage.get(unit.id)??0) || claimed.has(cell)) continue;
    claimed.add(cell);
    destinations.set(unit.id,cell);
    moves.push({id:unit.id,from:unit.cell,to:cell});
  }
  return {tick,hits,moves,fighters:b.fighters.map(f=>({...f,cell:destinations.get(f.id)??f.cell,
    damageDealt:(f.damageDealt??0)+(dealt.get(f.id)??0),hp:f.hp-(damage.get(f.id)??0)}))};
}
function reportUnits(g:Game,battle:Battle) {
  const final=new Map(battle.fighters.map(f=>[f.id,f]));
  return [...allies(g),...enemies(g.round,g.route)].sort((a,b)=>a.cell-b.cell).map(start=>{
    const end=final.get(start.id)!;
    return {...start, damageDealt:end.damageDealt??0, damageTaken:start.hp-end.hp, remainingHp:end.hp};
  });
}
export function roundReport(g:Game) {
  return g.result && g.battle ? reportUnits(g,g.battle) : [];
}
function battleState(g:Game,battle:Battle):Game {
  const result=outcome(battle);
  if (!result) return {...g,phase:'battle',battle};
  const lost=result==='loss'?GAME.loss:result==='draw'?GAME.draw:0;
  const life=Math.max(0,g.life-lost);
  const ending=life===0?'defeat':g.round===GAME.rounds?'victory':null;
  const gold=g.gold+GAME.income;
  const openingGold=g.history.at(-1)?.gold ?? GAME.gold;
  const record={round:g.round,outcome:result,deployed:battle.fighters.filter(f=>f.side==='ally').length,
    spent:openingGold-g.gold,gold,life,tick:battle.tick,units:reportUnits(g,battle)};
  return {...g,phase:'result',battle,gold,life,history:[...g.history,record],result:{outcome:result,lost:g.life-life,ending}};
}
// Board cells in row order, followed by bench slots from left to right.
function formationOrder(piece: Piece) {
  return piece.cell >= 0 ? piece.cell : 18 + (-piece.cell - 1);
}
export function oneStarCopies(roster: Piece[], kind: Kind) {
  return roster.filter(piece => piece.kind === kind && (piece.rank ?? 1) === 1);
}
function recruit(roster: Piece[], fresh: Piece): {roster: Piece[]; promoted?: Piece} {
  const next = [...roster, fresh];
  const copies = oneStarCopies(next, fresh.kind);
  if (copies.length < PROMOTION.copies) return {roster: next};
  const [anchor, second, third] = copies.sort((a,b) => formationOrder(a) - formationOrder(b));
  const promoted: Piece = {...anchor, rank: 2};
  if (second.charm || third.charm) promoted.charm=true;
  return {
    promoted,
    roster: next.filter(p => p.id !== second.id && p.id !== third.id)
      .map(p => p.id === anchor.id ? promoted : p)
  };
}
function assignCharm(roster: Piece[], id: number | null): Piece[] {
  return roster.map((piece) => {
    if (piece.id === id) {
      return piece.charm ? piece : { ...piece, charm: true };
    }

    if (!piece.charm) return piece;

    const { charm: _charm, ...uncharmed } = piece;
    return uncharmed;
  });
}

export function apply(g:Game, cmd:Command):Change {
  const reject=(error:string)=>({state:g,error});
  switch (cmd.type) {
    case 'charm':
      if (g.phase!=='prep') return reject('裝備已鎖定，請等下一回合。');
      if (cmd.id!==null && !g.roster.some(p=>p.id===cmd.id)) return reject('請選擇我方已招募的單位。');
      return {state:{...g,roster:assignCharm(g.roster,cmd.id)}};
    case 'route':
      if (g.phase!=='prep' || g.round!==1) return reject('首戰開始後，戰役路線已鎖定。');
      return {state:{...g,route:cmd.route}};
    case 'mode':
      if (g.phase!=='prep' || g.round!==1) return reject('首戰開始後，戰鬥規則已鎖定。');
      return {state:{...g,mode:cmd.mode}};
    case 'refresh': {
      if (g.phase !== 'prep') return reject('刷新已鎖定，請等下一回合。');
      if (g.gold < GAME.refreshCost) return reject('無法刷新，還差 '+(GAME.refreshCost-g.gold)+' 金。');
      const refreshes = g.refreshes + 1;
      return {state:{...g, refreshes, gold:g.gold-GAME.refreshCost, shop:refreshedShop(g.round,g.seed,refreshes)}};
    }
    case 'buy': {
      if (g.phase!=='prep') return reject('招募已鎖定，請等下一回合。');
      const kind=g.shop[cmd.slot];
      if (!kind) return reject('這張招募卡已售出或不存在。');
      const price=UNITS[kind].price;
      if (g.gold<price) return reject('金幣不足，還差 '+(price-g.gold)+' 金。');
      const bench=Array.from({length:GAME.bench},(_,i)=>-1-i).find(cell=>!g.roster.some(p=>p.cell===cell));
      if (bench===undefined) return reject('備戰區已滿，請先部署單位。');
      const purchase = recruit(g.roster, {id:g.nextId, kind, cell:bench});
      return {promoted: purchase.promoted, state:{...g, gold:g.gold-price, nextId:g.nextId+1,
        shop:g.shop.map((k,i)=>i===cmd.slot?null:k), roster:purchase.roster}};
    }
    case 'place': {
      if (g.phase!=='prep') return reject('部署已鎖定，請等下一回合。');
      const piece=g.roster.find(p=>p.id===cmd.id);
      if (!piece || !allyCell(cmd.cell)) return reject('請選擇我方棋格或備戰格。');
      return {state:{...g,roster:g.roster.map(p=>p.id===piece.id?{...p,cell:cmd.cell}:
        p.cell===cmd.cell?{...p,cell:piece.cell}:p)}};
    }
    case 'fight':
      if (g.phase!=='prep') return reject('本回合已開始。');
      return {state:battleState(g,{tick:0,hits:[],moves:[],fighters:[...allies(g),...enemies(g.round,g.route)]})};
    case 'tick':
      if (g.phase!=='battle' || !g.battle) return reject('戰鬥已停止。');
      return {state:battleState(g,step(g.battle,g.mode))};
    case 'next':
      if (!g.result || g.result.ending) return reject('目前無法進入下一回合。');
      return {state:{...g,phase:'prep',round:g.round+1,refreshes:0,shop:shop(g.round+1,g.seed),battle:null,result:null}};
  }
}
