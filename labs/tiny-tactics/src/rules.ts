import { GAME, PROMOTION, ROUNDS, UNITS, statsFor, type Kind, type Rank } from './config.ts';

export type Piece = { id:number; kind:Kind; cell:number; rank?:Rank };
export type Fighter = Piece & { side:'ally'|'enemy'; hp:number };
export type Hit = { from:number; to:number; damage:number };
export type Outcome = 'win'|'loss'|'draw';
export type Battle = { tick:number; fighters:Fighter[]; hits:Hit[] };
export type Game = {
  phase:'prep'|'battle'|'result'; seed:number; round:number; life:number; gold:number;
  nextId:number; refreshes:number; shop:(Kind|null)[]; roster:Piece[]; battle:Battle|null;
  result:{outcome:Outcome; lost:number; ending:'victory'|'defeat'|null}|null;
};
export type Command = {type:'buy'; slot:number}|{type:'place'; id:number; cell:number}|
  {type:'refresh'}|{type:'fight'}|{type:'tick'}|{type:'next'};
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
export function newGame(seed=0):Game {
  return {phase:'prep',seed,round:1,life:GAME.life,gold:GAME.gold,nextId:1,refreshes:0,
    shop:shop(1,seed),roster:[],battle:null,result:null};
}
export function enemies(round:number):Fighter[] {
  return ROUNDS[round-1].enemies.map(([kind,cell],i)=>({id:100+i,kind,cell,side:'enemy',hp:UNITS[kind].hp}));
}
export function allies(g:Game):Fighter[] {
  return g.roster.filter(p=>p.cell>=0).map(p=>({...p,side:'ally',hp:statsFor(p.kind, p.rank).hp}));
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
function distance(a:number,b:number) {
  return Math.abs(a%6-b%6)+Math.abs(Math.floor(a/6)-Math.floor(b/6));
}
function targetOf(unit: Fighter, fighters: readonly Fighter[]): Fighter | undefined {
  if (unit.hp <= 0 || unit.cell < 0) return undefined;
  const targets = fighters.filter(other => other.side !== unit.side && other.hp > 0 && other.cell >= 0);
  targets.sort((a, b) => distance(unit.cell, a.cell) - distance(unit.cell, b.cell) || a.id - b.id);
  return targets[0];
}

export function openingFocus(fighters: readonly Fighter[], id: number) {
  const unit = fighters.find(f => f.id === id);
  if (!unit || unit.side !== 'ally' || unit.cell < 0 || unit.hp <= 0) return null;
  const target = targetOf(unit, fighters);
  const threats = fighters
    .filter(f => f.side === 'enemy' && targetOf(f, fighters)?.id === unit.id)
    .sort((a, b) => a.cell - b.cell);
  return {unit, target, threats};
}
export function step(b:Battle):Battle {
  const tick=b.tick+1;
  const hits:Hit[]=[];
  const damage=new Map<number,number>();
  for (const f of b.fighters) {
    const stats=statsFor(f.kind, f.rank);
    if (f.hp<=0 || tick%stats.interval!==0) continue;
    const target=targetOf(f, b.fighters);
    if (!target) continue;
    hits.push({from:f.id,to:target.id,damage:stats.damage});
    damage.set(target.id,(damage.get(target.id)??0)+stats.damage);
  }
  return {tick,hits,fighters:b.fighters.map(f=>({...f,hp:Math.max(0,f.hp-(damage.get(f.id)??0))}))};
}
function battleState(g:Game,battle:Battle):Game {
  const result=outcome(battle);
  if (!result) return {...g,phase:'battle',battle};
  const lost=result==='loss'?GAME.loss:result==='draw'?GAME.draw:0;
  const life=Math.max(0,g.life-lost);
  const ending=life===0?'defeat':g.round===GAME.rounds?'victory':null;
  return {...g,phase:'result',battle,gold:g.gold+GAME.income,life,result:{outcome:result,lost:g.life-life,ending}};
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
  return {
    promoted,
    roster: next.filter(p => p.id !== second.id && p.id !== third.id)
      .map(p => p.id === anchor.id ? promoted : p)
  };
}
export function apply(g:Game, cmd:Command):Change {
  const reject=(error:string)=>({state:g,error});
  switch (cmd.type) {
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
      return {state:battleState(g,{tick:0,hits:[],fighters:[...allies(g),...enemies(g.round)]})};
    case 'tick':
      if (g.phase!=='battle' || !g.battle) return reject('戰鬥已停止。');
      return {state:battleState(g,step(g.battle))};
    case 'next':
      if (!g.result || g.result.ending) return reject('目前無法進入下一回合。');
      return {state:{...g,phase:'prep',round:g.round+1,refreshes:0,shop:shop(g.round+1,g.seed),battle:null,result:null}};
  }
}
