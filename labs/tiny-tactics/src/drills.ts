import {type Kind, type Route} from './config.ts';
import {apply, newGame, type BattleMode, type Command, type Game} from './rules.ts';

export type Deployment = readonly [Kind, number];
type Drill = {
  title:string; goal:string; mode:BattleMode; formation:readonly Deployment[]; holder?:Kind;
};
export const DRILLS = {
  position: {
    title:'誰來守前排？', goal:'先試原陣，再讓衛士和斥候交換位置。從戰報比較誰承受了敵軍的攻擊。',
    mode:'maneuver', formation:[['guard',6],['scout',8]]
  },
  charm: {
    title:'護符該給誰？', goal:'維持站位，試著把術士的護符交給斥候。比較交接前後的首戰結果。',
    mode:'maneuver', formation:[['scout',8],['spark',6]], holder:'spark'
  }
} as const satisfies Record<string,Drill>;

export function makeOpening(mode:BattleMode, formation:readonly Deployment[], holder?:Kind, route:Route='shore'):Game {
  let game=newGame(0,mode,route);
  function command(cmd:Command) {
    const change=apply(game,cmd);
    if (change.error) throw new Error(change.error);
    game=change.state;
  }
  for (const [kind,cell] of formation) {
    const id=game.nextId;
    command({type:'buy',slot:game.shop.indexOf(kind)});
    command({type:'place',id,cell});
    if (holder===kind) command({type:'charm',id});
  }
  return game;
}

export function beginDrill(drill:Drill) {
  return makeOpening(drill.mode,drill.formation,drill.holder);
}
