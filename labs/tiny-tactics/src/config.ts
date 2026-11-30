export type Kind = 'guard' | 'scout' | 'spark';
export const GAME = { rounds: 5, life: 10, gold: 6, income: 5, refreshCost: 2, loss: 2, draw: 1, bench: 6, moveInterval: 5, tickMs: 100, limit: 600 };
export const UNITS = {
  guard: { name:'岩盾衛士', role:'前排', price:3, hp:30, damage:4, interval:12, range:1, emblem:'盾', color:'#b78444', file:'character-male-a.glb' },
  scout: { name:'風羽斥候', role:'速攻', price:2, hp:13, damage:3, interval:6, range:2, emblem:'羽', color:'#5c936b', file:'character-female-b.glb' },
  spark: { name:'星火術士', role:'重擊', price:4, hp:15, damage:8, interval:13, range:3, emblem:'星', color:'#9b719f', file:'character-female-e.glb' }
} as const;
export type Rank = 1 | 2;
export const PROMOTION = { copies: 3, hpMultiplier: 3, damageMultiplier: 2 } as const;
export const CHARM = {name:'苔晶護符', hp:6, damage:1} as const;
export function statsFor(kind: Kind, rank: Rank = 1, charm=false) {
  const base = UNITS[kind];
  if (rank === 1 && !charm) return base;
  const hp=base.hp*(rank===2 ? PROMOTION.hpMultiplier : 1);
  const damage=base.damage*(rank===2 ? PROMOTION.damageMultiplier : 1);
  return {...base,hp:hp+(charm ? CHARM.hp : 0),damage:damage+(charm ? CHARM.damage : 0)};
}

type Round = { name:string; shop:Kind[]; enemies:[Kind, number][] };
export const ROUNDS: Round[] = [
  {name:'苔岸前哨',shop:['guard','scout','spark'],enemies:[['guard',11],['scout',3]]},
  {name:'白樺哨道',shop:['spark','scout','guard'],enemies:[['scout',3],['guard',9],['scout',17]]},
  {name:'霧石渡口',shop:['guard','spark','scout'],enemies:[['guard',3],['spark',11],['scout',15],['scout',17]]},
  {name:'赤陶關隘',shop:['scout','guard','spark'],enemies:[['guard',3],['guard',15],['spark',5],['spark',17],['scout',10]]},
  {name:'晨星堡壘',shop:['spark','scout','guard'],enemies:[['guard',3],['guard',9],['guard',15],['scout',4],['spark',11],['spark',17]]}
];

export const ROUTE_NAMES={shore:'苔岸防線',ridge:'霜脊隘道'} as const;
export type Route = keyof typeof ROUTE_NAMES;
type Stage = Pick<Round,'name'|'enemies'>;
const RIDGE:Stage[] = [
  {name:'雪松哨口',enemies:[['guard',15],['spark',16]]},
  {name:'冰鏡臺地',enemies:[['guard',3],['spark',4],['spark',11]]},
  {name:'白狼岔道',enemies:[['scout',3],['guard',9],['scout',15],['spark',17]]},
  {name:'風切鞍部',enemies:[['scout',3],['spark',5],['guard',15],['spark',16],['scout',10]]},
  {name:'霜冠要塞',enemies:[['guard',3],['spark',4],['spark',11],['guard',15],['scout',16],['spark',17]]}
];
export function stageFor(round:number, route:Route='shore'):Stage {
  return (route==='ridge'?RIDGE:ROUNDS)[round-1];
}
