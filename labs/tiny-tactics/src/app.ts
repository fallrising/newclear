import {installDrag} from './drag.ts';
import {DRILLS,beginDrill} from './drills.ts';
import {BattleAudio} from './audio.ts';
import {distance} from './movement.ts';
import {createArena} from './arena.js';
import {CHARM,GAME,PROMOTION,ROUNDS,ROUTE_NAMES,stageFor,type Route,UNITS,statsFor,type Kind} from './config.ts';
import {allies,apply,enemies,newGame,roundReport,openingFocus,oneStarCopies,type RoundRecord,type Piece,type Command,type Fighter,type Game,type Hit} from './rules.ts';

function el<T extends HTMLElement=HTMLElement>(id:string):T { return document.getElementById(id) as T; }
const soundButton=el<HTMLButtonElement>('sound');
const audio=new BattleAudio(state=>{
  const labels={off:'音效：關',starting:'音效：啟動中',on:'音效：開',unavailable:'音效不可用'};
  soundButton.textContent=labels[state];
  soundButton.setAttribute('aria-pressed',String(state==='on'));
  soundButton.disabled=state==='unavailable';
});
soundButton.onclick=()=>void audio.toggle();
const action=el<HTMLButtonElement>('action');
const pauseButton=el<HTMLButtonElement>('battle-pause');
const stepButton=el<HTMLButtonElement>('battle-step');
const routeSelect=el<HTMLSelectElement>('campaign-route');
for (const [value,name] of Object.entries(ROUTE_NAMES)) routeSelect.add(new Option(name,value));
const modeSelect=el<HTMLSelectElement>('battle-mode');
const gearHolder=el<HTMLSelectElement>('gear-holder');
el('gear-title').textContent=CHARM.name;
el('gear-stats').textContent='生命 +'+CHARM.hp+' · 傷害 +'+CHARM.damage;
const refresh=el<HTMLButtonElement>('refresh');
refresh.textContent='刷新商店 · '+GAME.refreshCost+' 金';
el('refresh-cost').textContent=String(GAME.refreshCost);
const kinds=Object.keys(UNITS) as Kind[];
const names={win:'回合勝利',loss:'回合敗北',draw:'回合平手'};
let game:Game=newGame(0,'maneuver'), started=false, selection:number|null=null, inspected:Pick<Piece,'kind'|'rank'|'charm'>|null=null;
type DrillId = keyof typeof DRILLS;
let drill:DrillId|null=null, previousResult='', lobbyMode:Game['mode']=game.mode, lobbyRoute:Route='shore';
type Focus = ReturnType<typeof openingFocus>;
let focusId: number | null = null;
let timer:number|undefined, message='', log:string[]=[], lastDamage=new Map<number,number>(), lastStrike=0;
let eventTick=0;
const roundEvents=new Map<number,string[]>();
function guide() {
  const panel=el('guide');
  panel.hidden=drill!==null || (started && (game.round!==1 || game.phase!=='prep'));
  if (panel.hidden) return;
  const reserves=game.roster.filter(p=>p.cell<0);
  const deployed=game.roster.length-reserves.length;
  let title='招募小隊，排陣守過五回合';
  let copy=game.mode==='maneuver'
    ? '單人自走棋。衛士會走到敵人身邊盾擊，斥候和術士進入射程就停下攻擊。排好前後排，守過五回合。'
    : '單人自走棋。經典陣地戰中，棋子從部署格攻擊最近的敵人。讓前排承傷，守過五回合。';
  if (started) {
    if (!game.roster.length) {
      title='先招募你的第一名棋子';
      copy='你有 6 金。點商店的岩盾衛士（3 金）讓他加入備戰區，也可以把招募卡直接拖到我方綠色棋格。';
    } else if (reserves.length && !deployed) {
      title='讓'+unitName(reserves[0])+'上場';
      copy='把備戰棋子拖到綠色棋格。也可以先點棋子，再點 C2；這個前排格能替後方同伴承傷。';
    } else {
      title='已有 '+deployed+' 名棋子出戰';
      copy=game.roster.some(p=>p.charm)?'點敵棋查看開場目標，或拖曳交換前後排。準備好後按「開始戰鬥」。':'點敵棋查看它會先打誰。也可以在「持有者」配戴免費護符，再按「開始戰鬥」。';
    }
  }
  const jump=el<HTMLButtonElement>('guide-jump');
  jump.hidden=!started;
  if (started) {
    const recruiting=!game.roster.length, placing=!deployed;
    jump.textContent=recruiting?'前往招募商店':placing?'前往備戰區':'查看陣形';
    jump.onclick=()=>{
      const target=recruiting?document.querySelector<HTMLElement>('#shop .card:not(:disabled)'):
        placing?document.querySelector<HTMLElement>('#bench [data-unit-id]'):cells[game.roster.find(p=>p.cell>=0)!.cell];
      target?.focus();target?.scrollIntoView({block:'center'});
    };
  }
  el('guide-title').textContent=title;el('guide-copy').textContent=copy;
}
let deadline=0, remainingMs=GAME.tickMs;
const secondsAt=(tick:number)=>(tick*GAME.tickMs/1000).toFixed(1)+' 秒';
let arena:ReturnType<typeof createArena>|null=null;
const cells:HTMLButtonElement[]=[];
let portraits:Partial<Record<Kind,string>>={};
const cellName=(cell:number)=>cell<0?'備戰格 '+(-cell):String.fromCharCode(65+cell%6)+(Math.floor(cell/6)+1);
function unitName(piece: Pick<Piece,'kind'|'rank'>) {
  return (piece.rank === 2 ? '二星' : '') + UNITS[piece.kind].name;
}
function units() {
  return game.battle?.fighters??[...allies(game),...enemies(game.round,game.route)];
}
function icon(kind:Kind, cls='') {
  const url=portraits[kind];
  return url?'<img class="'+cls+'" alt="" src="'+url+'">':'<span class="'+cls+'">'+UNITS[kind].emblem+'</span>';
}
function pickCell(cell:number) {
  if (!started) {message='先按「新遊戲」，或點一張招募卡開始。';render();return;}
  if (game.phase!=='prep') {
    const fighter=units().find(f=>f.hp>0 && f.cell===cell);
    if (fighter) {
      const side=fighter.side==='ally'?'我方':'敵軍';
      message=side+unitName(fighter)+'，位於 '+cellName(cell)+'，剩餘 '+fighter.hp+' 生命。';
      render();
    }
    return;
  }
  if (cell>=0 && cell%6>=3) {
    const enemy=units().find(p=>p.cell===cell);
    if (enemy) {
      selection=null;
      focusId=focusId===enemy.id ? null : enemy.id;
      inspected=focusId===null ? null : enemy;
      message=inspected?'正在偵察敵軍 '+cellName(cell)+' '+unitName(enemy)+'。':'已結束敵軍偵察。';
    } else {
      if (selection===null) {focusId=null;inspected=null;}
      message='這是敵軍陣地，無法部署。';
    }
  } else if (game.phase==='prep') {
    const occupant=game.roster.find(p=>p.cell===cell);
    if (selection!==null) {
      if (occupant?.id===selection) {selection=null;focusId=null;message='已取消選取。';}
      else {
        const next=apply(game,{type:'place',id:selection,cell});
        if (next.error) message=next.error;
        else {game=next.state;focusId=cell>=0?selection:null;selection=null;message='已調整陣容。';}
      }
    } else if (occupant) {
      selection=occupant.id;focusId=cell>=0?occupant.id:null;inspected=occupant;message='已選取'+UNITS[occupant.kind].name+'，點目的格部署或交換。';
    } else {focusId=null;inspected=null;message=cell<0?'這是備戰空位。點商店的招募卡新增棋子。':'先點選備戰區或棋盤上的我方單位。';}
  }
  render();
}
function currentFocus() {
  return game.phase==='prep' && focusId!==null ? openingFocus(units(),focusId,game.mode) : null;
}
function layoutCells() {
  for(let cell=0;cell<cells.length;cell++) {
    const p=arena?.point(cell)??{left:9+cell%6*16.4,top:18+Math.floor(cell/6)*31,width:15.5,height:29};
    Object.assign(cells[cell].style,{left:p.left+'%',top:p.top+'%',width:p.width+'%',height:p.height+'%'});
  }
}
for(let cell=0;cell<18;cell++) {
  const btn=document.createElement('button');btn.className='cell';btn.dataset.cell=String(cell);
  btn.onclick=()=>pickCell(cell);cells.push(btn);el('cells').append(btn);
}
function board(focus: Focus = null) {
  const fighters=units();
  const scouting=focus?.unit.side==='enemy';
  arena?.intent(focus);
  arena?.sync(fighters,selection,game.battle!==null && game.mode==='maneuver' && timer!==undefined);
  for(const [i,btn] of cells.entries()) {
    const f=fighters.find(v=>v.cell===i && v.hp>0);
    const damaged=lastDamage.has(i) && (game.phase==='battle' && timer===undefined || performance.now()-lastStrike<480);
    btn.className='cell'+(f?.id===selection?' selected':'')+(damaged?' hit':'');
    btn.dataset.damage=damaged?'−'+lastDamage.get(i):'';
    const target = !!f && focus?.target?.id === f.id;
    const threat = !!f && !!focus?.threats.some(source => source.id === f.id);
    btn.classList.toggle('opening-target', target);
    const observed=scouting && f?.id===focus.unit.id;
    btn.classList.toggle('scouted-enemy',observed);
    btn.classList.toggle('enemy-target',scouting && target);
    const marks = (observed?' 偵察中':'') + (f?.charm?' '+CHARM.name:'') + (target ? ' 開場目標' : '') + (threat ? ' 來襲來源' : '');
    btn.setAttribute('aria-label',cellName(i)+' '+((f ? f.side==='ally' : i%6<3)?'我方':'敵軍')+(f?' '+unitName(f)+' '+f.hp+' 生命':' 空格')+marks);
    btn.disabled=(drill!==null && game.phase==='prep' && i%6<3 && (drill==='charm' || !f)) || (game.phase!=='prep' && !f);
    btn.classList.toggle('can-deploy',selection!==null && i%6<3 && game.phase==='prep' && !drill);
    if (started && game.phase==='prep' && !drill && f?.side==='ally') {
      btn.dataset.dragName=unitName(f);btn.dataset.unitId=String(f.id);
    } else {delete btn.dataset.dragName;delete btn.dataset.unitId;}
    btn.innerHTML='<small>'+cellName(i)+'</small>'+(f?
      (!arena?'<b class="token">'+UNITS[f.kind].emblem+'</b>':'')+
      '<span class="hp '+(f.side==='enemy'?'enemy-hp':'')+'"><i style="width:'+100*f.hp/statsFor(f.kind,f.rank,f.charm).hp+'%"></i></span>':'');
    if (f && arena) btn.insertAdjacentHTML('beforeend','<span class="piece-grip" aria-hidden="true"></span>');
    if (f) {
      const side=document.createElement('span');
      side.className='side-mark '+f.side;
      side.textContent=f.side==='ally'?'我':'敵';
      btn.append(side);
    }
    if (observed) {
      const marker=document.createElement('span');
      marker.className='scout-mark';marker.setAttribute('aria-hidden','true');
      marker.textContent='偵察';btn.append(marker);
    }
    if (f?.charm) markCharm(btn);
    if (f?.rank === 2) btn.insertAdjacentHTML('beforeend', '<span class="rank-mark" aria-hidden="true">★★</span>');
    if (target || threat) {
      const badge=document.createElement('span');
      badge.className='intent-mark';
      badge.setAttribute('aria-hidden','true');
      badge.textContent=[target?'◎':'',threat?'◇':''].join('');
      btn.append(badge);
    }
  }
}
function markCharm(button:HTMLButtonElement) {
  const mark=document.createElement('span');
  mark.className='charm-mark';
  mark.textContent='晶';
  mark.setAttribute('aria-hidden','true');
  button.append(mark);
}
function gear() {
  const holder=game.roster.find(p=>p.charm);
  const options=game.roster.map(p=>new Option(cellName(p.cell)+' · '+unitName(p),String(p.id)));
  gearHolder.replaceChildren(new Option('未配戴（收回）',''),...options);
  gearHolder.value=holder ? String(holder.id) : '';
  gearHolder.disabled=drill==='position' || !started || game.phase!=='prep' || !options.length;
}
gearHolder.onchange=()=>{
  const old=game.roster.find(p=>p.charm);
  const id=gearHolder.value==='' ? null : Number(gearHolder.value);
  const next=apply(game,{type:'charm',id});
  if (next.error) message=next.error;
  else {
    game=next.state;
    const owner=game.roster.find(p=>p.charm);
    inspected=owner ?? game.roster.find(p=>p.id===old?.id) ?? null;
    selection=null;
    focusId=owner && owner.cell>=0 ? owner.id : null;
    message=owner ? cellName(owner.cell)+' 的'+unitName(owner)+'已配戴'+CHARM.name+'。' : '已收回'+CHARM.name+'。';
  }
  render();
};
function shopAndBench() {
  const prep=started && game.phase==='prep';
  refresh.disabled=!prep;
  const shortfall=el('refresh-shortfall');
  shortfall.hidden=!prep || game.gold>=GAME.refreshCost;
  shortfall.textContent=shortfall.hidden ? '' : '刷新尚差 '+(GAME.refreshCost-game.gold)+' 金';
  const shop=el('shop');shop.replaceChildren();
  game.shop.forEach((kind,slot)=>{
    const b=document.createElement('button');b.className='card';b.disabled=game.phase!=='prep' || !kind;
    if (kind) {
      const u=UNITS[kind];b.dataset.kind=kind;
      if (!b.disabled && !drill) {b.dataset.slot=String(slot);b.dataset.dragName=u.name;}
      b.setAttribute('aria-label','招募'+u.name+'，'+u.price+' 金');
      b.innerHTML='<span class="pic">'+icon(kind)+'</span><span><small class="role">'+u.role+'</small><b class="cardname">'+u.name+'</b><small class="stats">'+u.hp+' 生命 · '+u.damage+' 傷害</small></span><b class="cost">'+'招募 · '+u.price+' 金</b>';
      if (game.mode==='maneuver') b.querySelector('.stats')!.append(' · 射程 '+u.range);
      const copies=oneStarCopies(game.roster,kind);
      const count=copies.length;
      if (prep && count > 0) {
        const note=document.createElement('span');
        note.className='rank-offer';
        const canMerge=count+1>=PROMOTION.copies;
        const benchFull=game.roster.filter(p=>p.cell<0).length===GAME.bench;
        const upgraded=statsFor(kind,2,copies.some(p=>p.charm));
        if (!canMerge) note.textContent='已集 '+count+' / '+PROMOTION.copies;
        else if (benchFull) note.textContent='備戰區已滿';
        else if (game.gold<u.price) note.textContent='升星尚差 '+(u.price-game.gold)+' 金';
        else note.textContent='買入升二星 · '+upgraded.hp+' 生命 / '+upgraded.damage+' 傷害';
        b.querySelector('.cardname')!.parentElement!.append(note);
        b.setAttribute('aria-label', b.getAttribute('aria-label')+'，'+note.textContent);
      }
      b.onclick=()=>{
        if (!started) restartGame();
        const next=apply(game,{type:'buy',slot});
        if (next.error) {
          message=next.error;
          if (focusId===null) inspected={kind};
        } else {
          inspected={kind};
          game=next.state;selection=null;focusId=null;
          message='已招募'+u.name+'。點備戰格，再點我方棋格。';
          if (next.promoted) {
            inspected=next.promoted;
            focusId=next.promoted.cell>=0 ? next.promoted.id : null;
            message='三合一！'+cellName(next.promoted.cell)+' 的'+u.name+'已升為二星。';
          }
        }
        render();
      };
    } else {b.classList.add('sold');b.textContent='已招募';}
    shop.append(b);
  });
  const bench=el('bench');bench.replaceChildren();
  el('bench-count').textContent=game.roster.filter(p=>p.cell<0).length+' / '+GAME.bench+' 格';
  for(let i=1;i<=GAME.bench;i++) {
    const p=game.roster.find(u=>u.cell===-i);
    const b=document.createElement('button');b.className='benchslot '+(p?'':'empty')+(p?.id===selection?' selected':'');
    b.setAttribute('aria-label','備戰格 '+i+' '+(p?unitName(p):'空格')+(p?.charm?' '+CHARM.name:''));b.disabled=game.phase!=='prep';
    b.innerHTML=p?icon(p.kind)+'<span>'+unitName(p)+'</span>':'<span class="bench-placeholder">招募入隊</span>';
    b.dataset.cell=String(-i);
    if (p && prep && !drill) {b.dataset.unitId=String(p.id);b.dataset.dragName=unitName(p);}
    if (p?.charm) markCharm(b);
    b.onclick=()=>{
      if (!p && selection===null) {
        message='點一張招募卡新增棋子，再從備戰區部署。';render();
        document.querySelector<HTMLElement>('#shop .card:not(:disabled)')?.focus();
      } else pickCell(-i);
    };bench.append(b);
  }
}
installDrag((source,cell)=>{
  if (drill || game.phase!=='prep') return;
  const fromShop=source.dataset.slot!==undefined;
  if (cell===null || (cell>=0 && cell%6>=3) || (fromShop && (cell<0 || game.roster.some(p=>p.cell===cell)))) {
    message=fromShop?'招募卡請拖到空的我方綠格，尚未扣款。':'請拖到我方棋格或備戰格。';
  } else {
    if (!source.isConnected) {message='陣形已更新，請重新拖曳。';render();return;}
    let next=game, promoted=false;
    let id=Number(source.dataset.unitId);
    if (fromShop) {
      const purchase=apply(game,{type:'buy',slot:Number(source.dataset.slot)});
      if (purchase.error) {message=purchase.error;render();return;}
      promoted=Boolean(purchase.promoted);
      id=purchase.promoted?.id??game.nextId;
      next=purchase.state;
    }
    const placed=apply(next,{type:'place',id,cell});
    if (placed.error) message=placed.error;
    else {
      started=true;game=placed.state;selection=null;focusId=cell>=0?id:null;
      inspected=game.roster.find(p=>p.id===id)??null;
      message=(promoted?'三合一！已升二星並部署':fromShop?'已招募並部署':'已調位')+'：'+cellName(cell)+' '+(inspected?unitName(inspected):'')+'。';
    }
  }
  render();
});
const recap=el<HTMLDialogElement>('recap');
function openRecap(record:RoundRecord) {
  el('recap-title').textContent='第 '+record.round+' 回合戰報';
  el('recap-stage').textContent=stageFor(record.round,game.route).name;
  el('recap-summary').textContent=names[record.outcome]+' · '+secondsAt(record.tick);
  const rows=record.units;
  const tables=['ally','enemy'].map(side=>{
    const units=rows.filter(unit=>unit.side===side);
    const table=document.createElement('table');
    table.dataset.side=side;
    table.createCaption().textContent=(side==='ally'?'我方':'敵軍')+' · 有效輸出 '+units.reduce((sum,unit)=>sum+unit.damageDealt,0);
    const head=table.createTHead().insertRow();
    for (const title of ['開場格 · 棋子','有效輸出','承傷','剩餘生命']) {
      const th=document.createElement('th');
      th.scope='col';th.textContent=title;head.append(th);
    }
    const body=table.createTBody();
    for (const unit of units) {
      const row=body.insertRow();
      const name=document.createElement('th');
      name.scope='row';
      name.textContent=cellName(unit.cell)+' '+unitName(unit)+(unit.charm?' · 晶':'');
      row.append(name);
      for (const value of [unit.damageDealt,unit.damageTaken]) row.insertCell().textContent=String(value);
      const health=row.insertCell();
      health.textContent=(unit.remainingHp===0?'陣亡 ':'')+unit.remainingHp+'/'+unit.hp;
    }
    if (!units.length) {
      const cell=body.insertRow().insertCell();
      cell.colSpan=4;cell.textContent='未部署單位';
    }
    return table;
  });
  el('recap-sides').replaceChildren(...tables);
  const lines=roundEvents.get(record.round)??[];
  el<HTMLDetailsElement>('recap-events').open=false;
  el('recap-lines').replaceChildren(...(lines.length?lines:['沒有發生交手。']).map(text=>{
    const li=document.createElement('li');li.textContent=text;return li;
  }));
  recap.showModal();
}
el('recap-open').onclick=()=>{
  const current=game.history.at(-1);
  if (game.result && current) openRecap(current);
};
el('recap-close').onclick=()=>recap.close();
function report(focus: Focus = null) {
  el('recap-open').hidden=!game.result;
  const panel=el('result');panel.hidden=!game.result;
  if (game.result) {
    const {outcome,lost,ending}=game.result;
    const title=ending==='victory'?'戰役勝利':ending==='defeat'?'戰役失敗':names[outcome];
    if (drill && game.battle) {
      panel.innerHTML='<small>演練結果</small><strong>'+names[outcome]+'</strong><p>交戰 '+(game.battle.tick*GAME.tickMs/1000).toFixed(1)+' 秒</p>';
    } else {
      panel.innerHTML='<small>第 '+game.round+' 回合 · '+(ending?names[outcome]:'戰鬥結算')+'</small><strong>'+title+'</strong><p>生命 '+(lost?'−'+lost:'±0')+' → '+game.life+'　金幣 +5 → '+game.gold+'</p>';
    }
  }
  const story=el('round-story');
  story.hidden=!game.result && game.phase!=='battle';
  if (game.phase==='battle') {
    const recent=roundEvents.get(game.round)?.at(-1);
    el('story-copy').textContent=recent??'雙方準備交手。注意受擊棋子的血條與傷害數字。';
  }
  if (game.result && game.battle) {
    const rows=roundReport(game), ours=rows.filter(f=>f.side==='ally');
    const alive=ours.filter(f=>f.remainingHp>0).length;
    const lead=ours.reduce<typeof ours[number]|undefined>((top,f)=>!top || f.damageDealt>top.damageDealt?f:top,undefined);
    el('story-copy').textContent=lead?'交戰 '+secondsAt(game.battle.tick)+'，我方 '+alive+'／'+ours.length+' 名存活。'+cellName(lead.cell)+' '+unitName(lead)+' 造成 '+lead.damageDealt+' 點有效傷害。可開啟戰報查看每次交手。':'本回合無人上場。棋子必須從備戰區部署到我方棋格才能出戰。';
  }
  const clock=el('battle-time');
  clock.hidden=game.phase!=='battle';
  clock.textContent=game.phase==='battle' ? secondsAt(game.battle!.tick) : '';
  el('event-time').hidden=!log.length;
  el('event-time').textContent=log.length?'最近行動 · '+secondsAt(eventTick):'';
  const detail=el('info');
  if (log.length) {
    el('info-title').textContent='交戰紀錄';
    detail.innerHTML=log.map(line=>'<p>'+line+'</p>').join('');
  } else if(inspected) {
    const u=statsFor(inspected.kind,inspected.rank,inspected.charm);el('info-title').textContent=unitName(inspected)+' · '+u.role;
    detail.textContent=u.hp+' 生命，單次 '+u.damage+' 傷害，每 '+(u.interval*GAME.tickMs/1000).toFixed(1)+' 秒出手。'+(game.mode==='maneuver'?'射程 '+u.range+' 格。':'');
  } else {
    el('info-title').textContent='戰術情報';
    detail.textContent=game.mode==='maneuver'?'衛士射程 1 格、斥候 2 格、術士 3 格。超出射程時會逐格接近，回合結束後回到原陣形。':'雙方會集火最近的敵人。將衛士部署在靠近敵陣的一側，可以保護生命較低的斥候與術士。';
  }
  const summary=el('opening-summary');
  summary.hidden=!focus;
  if (focus) {
    const threats=focus.threats.map(enemy=>cellName(enemy.cell)).join('、') || '無';
    const target=focus.target ? cellName(focus.target.cell) : '無';
    const scouting=focus.unit.side==='enemy';
    summary.textContent=(scouting?'敵軍 ':'')+cellName(focus.unit.cell)+' '+unitName(focus.unit)+
      ' 開場瞄準：◎ '+target+(scouting && focus.target?' '+unitName(focus.target):'')+
      (scouting?'　我方瞄準此敵：◇ ':'　來襲來源：◇ ')+threats;
    if (game.mode==='maneuver' && focus.target) {
      const gap=distance(focus.target.cell,focus.unit.cell);
      let action='已在射程內';
      if (gap>UNITS[focus.unit.kind].range) {
        if (!scouting) action='將移動接敵';
        else if (focus.next!==undefined && focus.next!==focus.unit.cell) action='開場擬移至 '+cellName(focus.next);
        else action='目前無法接近';
      }
      summary.textContent+='　距離 '+gap+' 格，'+action+'。';
    }
    if (scouting && !focus.target) summary.textContent+='　目前無可接戰的我方目標。';
  } else summary.textContent='';
}
function campaignHistory() {
  const panel=el<HTMLDetailsElement>('campaign-history');
  panel.hidden=drill!==null || game.history.length===0;
  if (panel.hidden) panel.open=false;
  const rows=el('history-rows');
  rows.replaceChildren();
  if (panel.hidden) return;
  for (const record of game.history) {
    const row=document.createElement('tr');
    const round=document.createElement('th');
    round.scope='row';
    const button=document.createElement('button');
    button.type='button';
    button.textContent=String(record.round);
    button.setAttribute('aria-label','查看第 '+record.round+' 回合戰報');
    button.setAttribute('aria-haspopup','dialog');
    button.disabled=game.phase==='battle';
    button.onclick=()=>openRecap(record);
    round.append(button);row.append(round);
    for (const value of [names[record.outcome],record.deployed,record.spent,record.gold,record.life]) {
      row.insertCell().textContent=String(value);
    }
    rows.append(row);
  }
}
function render() {
  routeSelect.value=game.route;
  document.body.classList.toggle('ridge',game.route==='ridge');
  modeSelect.value=game.mode;
  document.body.classList.toggle('practicing',drill!==null);
  el('drills-open').hidden=started;
  el('drills-leave').hidden=drill===null || game.phase==='battle';
  el('drill-goal').hidden=drill===null;
  modeSelect.disabled=drill!==null || game.round!==1 || game.phase!=='prep';
  routeSelect.disabled=modeSelect.disabled;
  el('life').textContent=String(game.life);el('gold').textContent=String(game.gold);
  el('round-label').textContent='戰役　/　回合 '+String(game.round).padStart(2,'0')+' — 05';
  el('stage').textContent=stageFor(game.round,game.route).name;
  el('rounds').innerHTML=ROUNDS.map((_,i)=>'<li class="'+(i+1===game.round?'now':i+1<game.round?'past':'')+'">'+(i+1)+'</li>').join('');
  el('phase').textContent=!started?'戰役待命':game.phase==='prep'?'準備部署':game.phase==='battle'?'交戰中':'戰鬥結束';
  el('hint').textContent=message||(!started?'守住五回合，保住最後一點生命。':game.phase==='prep'?'招募夥伴，選取單位後點我方棋格。':game.phase==='battle'?'部署已鎖定，雙方自動攻擊。':'本回合已結算。');
  el('hint').classList.toggle('mobile-note',Boolean(message) && game.phase==='prep');
  el('restart').hidden=!(game.result && !game.result.ending);
  const inBattle=game.phase==='battle';
  const paused=inBattle && timer===undefined;
  pauseButton.hidden=!inBattle;
  pauseButton.textContent=paused?'繼續戰鬥':'暫停戰鬥';
  stepButton.hidden=!paused;
  action.hidden=inBattle;
  action.disabled=inBattle;
  action.textContent=!started?'新遊戲':game.phase==='prep'?'開始戰鬥':game.phase==='battle'?'戰鬥中…':game.result?.ending?'再玩一局':'下一回合';
  if (drill) {
    const lesson=DRILLS[drill];
    el('round-label').textContent='首戰排陣練習 · 機動戰';
    el('stage').textContent=lesson.title;
    el('goal-copy').textContent=lesson.goal;
    el('previous-result').hidden=!previousResult;
    el('previous-result').textContent=previousResult;
    el('restart').hidden=true;
    action.textContent=game.phase==='result'?'再練一次':game.phase==='prep'?'開始演練':'演練中…';
    if (!message) el('hint').textContent=game.phase==='prep'?'準備好就開始演練。':game.phase==='result'?'打開戰報比較兩軍表現，或重試原陣。':'雙方正在交戰。';
  }
  if (paused) {
    el('phase').textContent='已暫停';
    if (!message) el('hint').textContent='點棋子查看生命，或前進到下一個行動。';
  }
  const actionHost=el(started?'commands':'guide-action');
  if (action.parentElement!==actionHost) actionHost.append(action);
  guide();
  const focus=currentFocus();
  board(focus);shopAndBench();gear();report(focus);campaignHistory();
}
// Anchor contact to the facing edge of the target, above the life bar.
function shieldImpact(source:HTMLElement,target:HTMLElement,side:Fighter['side']) {
  const dx=target.offsetLeft-source.offsetLeft, dy=target.offsetTop-source.offsetTop;
  const distance=Math.max(1,Math.hypot(dx,dy));
  const mark=document.createElement('span');
  mark.className='shield-impact';
  mark.dataset.side=side;
  mark.setAttribute('aria-hidden','true');
  const width=target.offsetWidth;
  mark.style.left=(target.offsetLeft-dx/distance*width*.19-dy/distance*width*.14)+'px';
  mark.style.top=(target.offsetTop-target.offsetHeight*.45-dy/distance*width*.12+dx/distance*width*.14)+'px';
  mark.style.width=width*.85+'px';
  mark.style.transform='translate(-50%,-50%) rotate('+Math.atan2(dy,dx)+'rad)';
  el('field').append(mark);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const frames=reduced ? [{opacity:1},{opacity:1}] : [
    {opacity:0,scale:'.58',offset:0}, {opacity:0,scale:'.58',offset:.20},
    {opacity:1,scale:'1.06',offset:.36}, {opacity:1,scale:'1',offset:.60},
    {opacity:0,scale:'1.15',offset:1}
  ];
  mark.animate(frames,{duration:460,fill:'both'}).onfinish=()=>mark.remove();
}
function hits(attacks:Hit[],fighters:Fighter[]) {
  if (!attacks.length) return;
  lastStrike=performance.now();arena?.hits(attacks,fighters);
  for(const h of attacks) {
    const src=fighters.find(f=>f.id===h.from)!, dst=fighters.find(f=>f.id===h.to)!;
    if (src.kind==='guard') shieldImpact(cells[src.cell],cells[dst.cell],src.side);
    const distant=game.mode==='classic' && distance(src.cell,dst.cell)>1;
    if (!arena && (src.kind!=='guard' || distant) && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const source=cells[src.cell], target=cells[dst.cell];
      const shot=document.createElement('span');shot.className='flat-shot '+src.side;shot.dataset.kind=src.kind;
      el('field').append(shot);
      const from='translate('+source.offsetLeft+'px,'+source.offsetTop+'px)';
      const to='translate('+target.offsetLeft+'px,'+target.offsetTop+'px)';
      shot.animate([{transform:from},{transform:to}],{duration:360}).onfinish=()=>shot.remove();
    }
    lastDamage.set(dst.cell,(lastDamage.get(dst.cell)??0)+h.damage);
    log.push((src.side==='ally'?'我':'敵')+' '+cellName(src.cell)+' '+unitName(src)+' → '+cellName(dst.cell)+' '+unitName(dst)+' <b class="strike">−'+h.damage+'</b>');
  }
}
function stop() {window.clearTimeout(timer);timer=undefined;}
// Both playback modes consume the same integer ticks, including the settling tick.
function advanceTick() {
  const before=game.battle!.fighters;
  dispatch({type:'tick'});
  const battle=game.battle!;
  if (!battle.hits.length && !battle.moves.length) return false;
  eventTick=battle.tick;
  log=[];
  lastDamage.clear();
  hits(battle.hits,before);
  for (const move of battle.moves) {
    const unit=before.find(f=>f.id===move.id)!;
    log.push((unit.side==='ally'?'我方':'敵軍')+unitName(unit)+' 移動 '+cellName(move.from)+' → '+cellName(move.to));
  }
  const history=roundEvents.get(game.round)??[];
  for (const line of log) history.push(secondsAt(eventTick)+'　'+line.replace(/<[^>]+>/g,''));
  for (const f of battle.fighters) {
    if (f.hp===0 && before.some(old=>old.id===f.id && old.hp>0))
      history.push(secondsAt(eventTick)+'　'+(f.side==='ally'?'我方 ':'敵軍 ')+cellName(f.cell)+' '+unitName(f)+' 陣亡');
  }
  roundEvents.set(game.round,history);
  return true;
}
function paintBattle(lastHits:Hit[]) {
  if (game.result) {
    const controlsFocused=document.activeElement===pauseButton || document.activeElement===stepButton;
    stop();
    audio.settle(game.result);
    render();
    if (controlsFocused) action.focus();
  } else {
    audio.clash(lastHits,game.battle!.fighters);
    board();report();
  }
}
function startClock() {
  deadline=performance.now()+remainingMs;
  function pump() {
    const now=performance.now();
    let lastHits:Hit[]=[];
    while (now>=deadline && game.phase==='battle') {
      deadline+=GAME.tickMs;
      advanceTick();
      if (game.battle!.hits.length) lastHits=game.battle!.hits;
    }
    paintBattle(lastHits);
    if (game.phase==='battle') timer=window.setTimeout(pump,Math.max(0,deadline-performance.now()));
  }
  timer=window.setTimeout(pump,remainingMs);
}
pauseButton.onclick=()=>{
  if (game.phase!=='battle') return;
  message='';
  if (timer===undefined) startClock();
  else {
    remainingMs=Math.max(0,deadline-performance.now());
    if (performance.now()-lastStrike>=480) lastDamage.clear();
    stop();audio.stop();
  }
  render();
};
stepButton.onclick=()=>{
  if (game.phase!=='battle' || timer!==undefined) return;
  message='';
  remainingMs=GAME.tickMs;
  while (!advanceTick() && game.phase==='battle') { /* Skip idle simulation ticks. */ }
  paintBattle(game.battle!.hits);
  if (game.phase==='battle') el('hint').textContent='點棋子查看生命，或前進到下一個行動。';
};
function clearRoundUI() {
  el('recap-sides').replaceChildren();el('recap-lines').replaceChildren();
  for (const shot of document.querySelectorAll('.flat-shot,.shield-impact')) shot.remove();
  el('recap-summary').textContent='';
  el('recap-stage').textContent='';
  el('recap-title').textContent='回合戰報';
  audio.stop();stop();eventTick=0;remainingMs=GAME.tickMs;selection=null;focusId=null;inspected=null;message='';log=[];lastDamage.clear();lastStrike=0;arena?.hits([],[]);
}
function dispatch(cmd:Command) {
  const next=apply(game,cmd);
  if(next.error){message=next.error;return;}
  game=next.state;
}
function restartGame() {
  roundEvents.clear();
  clearRoundUI();
  game=newGame(0,game.mode,game.route);
  started=true;
  render();
}
const drillDialog=el<HTMLDialogElement>('drills');
el('drills-open').onclick=()=>drillDialog.showModal();
el('drills-close').onclick=()=>drillDialog.close();
function startDrill(id:DrillId) {
  roundEvents.clear();
  clearRoundUI();
  drill=id;
  started=true;
  game=beginDrill(DRILLS[id]);
  render();
  action.focus();
}
for (const id of Object.keys(DRILLS) as DrillId[]) {
  const choice=document.createElement('button');
  choice.className='quiet';
  choice.textContent=DRILLS[id].title;
  choice.onclick=()=>{
    lobbyMode=game.mode;
    lobbyRoute=game.route;
    previousResult='';
    drillDialog.close();
    startDrill(id);
  };
  el('drill-choices').append(choice);
}
el('drills-leave').onclick=()=>{
  clearRoundUI();roundEvents.clear();
  drill=null;
  previousResult='';
  game=newGame(0,lobbyMode,lobbyRoute);
  started=false;
  render();
  el('drills-open').focus();
};
routeSelect.onchange=()=>{
  dispatch({type:'route',route:routeSelect.value==='ridge'?'ridge':'shore'});
  selection=null;focusId=null;inspected=null;message='';
  render();
};
modeSelect.onchange=()=>{
  dispatch({type:'mode',mode:modeSelect.value==='maneuver'?'maneuver':'classic'});
  message='';
  render();
};
el('restart').onclick=restartGame;
refresh.onkeydown=event=>{
  if (event.repeat && (event.key==='Enter' || event.key===' ')) event.preventDefault();
};
refresh.onclick=event=>{
  if (event.detail>1) return;
  const next=apply(game,{type:'refresh'});
  game=next.state;
  message=next.error ?? '已花 '+GAME.refreshCost+' 金刷新三張招募卡，剩餘 '+game.gold+' 金。';
  render();
};
action.onclick=()=>{
  if (drill && game.result) {
    const lastTeam=roundReport(game).filter(f=>f.side==='ally');
    const lines=lastTeam.map(f=>unitName(f)+'：承傷 '+f.damageTaken+'，剩 '+f.remainingHp+' 生命');
    previousResult=['上次演練：'+names[game.result.outcome],...lines].join('\n');
    startDrill(drill);
    return;
  }
  if(!started || game.result?.ending) {
    restartGame();
    return;
  } else if(game.phase==='result') {
    clearRoundUI();dispatch({type:'next'});
  } else if(game.phase==='prep') {
    if (!allies(game).length) {el<HTMLDialogElement>('empty-army').showModal();return;}
    beginFight();return;
  }
  render();
};
function beginFight() {
  clearRoundUI();dispatch({type:'fight'});
  if (game.result) audio.settle(game.result);
  if (game.battle && !game.result) startClock();
  render();
  if (game.phase==='battle') pauseButton.focus();
}
el('keep-preparing').onclick=()=>el<HTMLDialogElement>('empty-army').close();
el('fight-empty').onclick=()=>{el<HTMLDialogElement>('empty-army').close();beginFight();};
el('rules-open').onclick=()=>el<HTMLDialogElement>('rules').showModal();
el('rules-close').onclick=()=>el<HTMLDialogElement>('rules').close();
function useFlatBoard(warning:string) {
  arena?.dispose();
  arena=null;
  el('terrain').replaceChildren();
  el('field').classList.add('flat');
  el('asset-warning').textContent=warning;
  layoutCells();
  board(currentFocus());
}
async function init() {
  try {
    const scene=createArena(el('terrain'),layoutCells,()=>{
      useFlatBoard('3D 顯示中斷，已切換至平面棋盤。');
    });
    arena=scene;
    await scene.load();
    if (arena!==scene) return;
    portraits=scene.portraits;
    if(scene.missing.length) el('asset-warning').textContent='角色素材載入失敗，已用替代棋子顯示：'+scene.missing.join('、')+'。';
  } catch {
    if (!el('field').classList.contains('flat')) useFlatBoard('目前無法顯示 3D 場景，已改用平面棋盤與替代棋子。');
    return;
  }
  layoutCells();render();
}
render();void init();
