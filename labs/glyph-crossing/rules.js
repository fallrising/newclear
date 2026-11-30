const directions = {ArrowUp:[0,-1], ArrowDown:[0,1], ArrowLeft:[-1,0], ArrowRight:[1,0]};
function newCrossing(){
  return {x:1,y:3,wood:0,cut:false,bridge:false,ferry:'trapped',won:false,message:'東岸燈塔熄了。斷橋下，船夫還困在水裡。'};
}
function canHarvestWood(s){
  return !s.cut && Math.abs(s.x-2)+Math.abs(s.y-1)===1;
}
function canRepairBridge(s){
  return s.wood > 0 && !s.bridge && s.x === 3 && s.y === 3;
}
function canFreeFerry(s){
  return s.wood > 0 && s.ferry === 'trapped' && s.x === 3 && s.y === 4;
}
function ferryHint(stage){
  return stage==='aboard' ? '船頭已轉正。按 ↑ 撐進橋影。' : '老渡口的魚印露出水面。按 → 撐向東岸。';
}
function reduceCrossing(s,key){
  if(key==='r') return newCrossing();
  if(s.won) return s;
  if(s.ferry==='aboard' || s.ferry==='underBridge'){
    if(s.ferry==='aboard' && key==='ArrowUp')
      return {...s,x:4,y:3,ferry:'underBridge',message:ferryHint('underBridge')};
    if(s.ferry==='underBridge' && key==='ArrowRight')
      return {...s,x:5,y:2,ferry:'landed',message:'船夫把你送上東岸。沿岸往燈塔走。'};
    return {...s,message:ferryHint(s.ferry)};
  }
  if(key==='e'){
    if(canHarvestWood(s))
      return {...s,cut:true,wood:1,message:'取得枯木。橋頭缺板，橋南的船夫也在等一根篙。'};
    if(canRepairBridge(s))
      return {...s,wood:0,bridge:true,message:'橋板已鋪好。'};
    if(canFreeFerry(s)) return {...s,wood:0,ferry:'aboard',message:ferryHint('aboard')};
    if(s.ferry==='landed') return {...s,message:'船已繫在東岸，燈塔就在岸上。'};
    if(s.bridge) return {...s,message:'這裡無法施工。橋已修好，沿路前往東岸燈塔。'};
    if(!s.wood) return {...s,message:'這裡無法施工。橋板缺木料，靠近西岸伐木棚旁的枯樹按 E 採木。'};
    const eastWest=s.x<3?'東':s.x>3?'西':'';
    const northSouth=s.y<3?'南':s.y>3?'北':'';
    return {...s,message:'這裡無法施工。西岸橋頭在你的'+eastWest+northSouth+'方，到橋頭按 E 鋪板。'};
  }
  if(!Object.hasOwn(directions,key)) return s;
  const [dx,dy]=directions[key], x=s.x+dx, y=s.y+dy;
  if(x<0 || x>8 || y<0 || y>6 || (x===4 && !(s.bridge && y===3)))
    return {...s,message:'這裡不能通行。'};
  if(x===2 && y===1 && !s.cut) return {...s,message:'在枯樹旁按 E 採木。'};
  const won=x===7 && y===3;
  if(s.wood && x===3 && y===4) return {...s,x,y,message:'船夫伸手等篙。按 E 把木頭遞給他，一起撐渡。'};
  if(s.wood && x===3 && y===3) return {...s,x,y,message:'按 E 鋪橋。橋南一步，船夫也在等這根木頭。'};
  let message='';
  if(won) message=s.ferry==='landed' ? '第一關完成：塔火照亮船夫帶你認過的魚印。' : '第一關完成：燈火重現，橋板上也映出了光。';
  return {...s,x,y,won,message};
}
