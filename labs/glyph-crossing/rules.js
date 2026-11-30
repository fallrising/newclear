const directions = {ArrowUp:[0,-1], ArrowDown:[0,1], ArrowLeft:[-1,0], ArrowRight:[1,0]};
function newCrossing(){
  return {x:1,y:3,wood:0,cut:false,bridge:false,won:false,message:'前往東岸燈塔。'};
}
function canHarvestWood(s){
  return !s.cut && Math.abs(s.x-2)+Math.abs(s.y-1)===1;
}
function canRepairBridge(s){
  return s.wood > 0 && !s.bridge && s.x === 3 && s.y === 3;
}
function reduceCrossing(s,key){
  if(key==='r') return newCrossing();
  if(s.won) return s;
  if(key==='e'){
    if(canHarvestWood(s))
      return {...s,cut:true,wood:1,message:'取得枯木。'};
    if(canRepairBridge(s))
      return {...s,wood:0,bridge:true,message:'橋板已鋪好。'};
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
  return {...s,x,y,won,message:won?'第一關完成：燈火重現。':''};
}
