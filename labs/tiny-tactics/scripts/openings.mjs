// Enumerate legal purchases at the original shop with every purchased unit deployed.
import {GAME, UNITS} from '../src/config.ts';
import {apply, newGame} from '../src/rules.ts';
import {makeOpening} from '../src/drills.ts';

function* arrangements(pool,count) {
  const path=[];
  function* visit() {
    if (path.length===count) { yield path.slice(); return; }
    for (const entry of pool) {
      if (path.includes(entry)) continue;
      path.push(entry);
      yield* visit();
      path.pop();
    }
  }
  yield* visit();
}

const route=process.argv[2] ?? 'shore';
if (!['shore','ridge'].includes(route)) throw Error('Choose shore or ridge');
const shop=newGame().shop;
const cells=Array.from({length:18},(_,i)=>i).filter(cell=>cell%6<3);
const rows=[];
for (const mode of ['classic','maneuver']) {
  for (let size=0;size<=shop.length;size++) {
    for (const team of arrangements(shop,size)) {
      if (team.reduce((sum,kind)=>sum+UNITS[kind].price,0)>GAME.gold) continue;
      const counts={win:0,draw:0,loss:0};
      for (const squares of arrangements(cells,size)) {
        const formation=team.map((kind,i)=>[kind,squares[i]]);
        for (const holder of [undefined,...team]) {
          let game=apply(makeOpening(mode,formation,holder,route),{type:'fight'}).state;
          while (game.phase==='battle') game=apply(game,{type:'tick'}).state;
          counts[game.result.outcome]++;
        }
      }
      rows.push({mode,order:team.join('+') || 'empty',...counts});
    }
  }
}
console.log(JSON.stringify(rows,null,2));
