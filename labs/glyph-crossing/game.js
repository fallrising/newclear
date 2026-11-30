// World coordinates never depend on the projection or the system font.
const ctx = document.querySelector('canvas').getContext('2d');
const nextChapter = document.querySelector('#next-chapter');
const statusLine = document.querySelector('output');
let state=newCrossing();
function act(key){
  if(state.won && key==='e'){nextChapter.click();return;}
  state=reduceCrossing(state,key);
  const {x,y,wood,bridge,won,message}=state;
  nextChapter.hidden=!won;
  interactButton.textContent=crossingAction(state);
  draw();
  statusLine.textContent=`${message}　座標 ${x},${y}　木材 ${wood}　橋 ${bridge?'已修':'中斷'}`;
}
function ink(text,x,y,color,size=20){ctx.fillStyle=color;ctx.font=`bold ${size}px monospace`;ctx.textAlign='center';ctx.fillText(text,x,y);}
function draw(){
  const {x,y,cut,bridge,won,ferry}=state;
  ctx.clearRect(0,0,820,365);
  for(let j=0;j<7;j++)for(let i=0;i<9;i++){
    const u=331+(i-j)*47,v=54+(i+j)*18, river=i===4;
    ctx.beginPath();[[0,-18],[47,0],[0,18],[-47,0]].forEach(([dx,dy],n)=>n?ctx.lineTo(u+dx,v+dy):ctx.moveTo(u+dx,v+dy));ctx.closePath();
    ctx.fillStyle=river?'#22536b':(i+j)%2?'#36483e':'#3a4d40';ctx.fill();
    ink(river?'≈ ≈':(i*3+j)%4===0?'ˊ ˏ':'·',u,v+4,river?'#75bed2':'#809578',15);
    if(j===3&&i===4)ink(bridge?'≡≡≡':'›  ‹',u,v+4,'#e3b37b');
    if(i===2&&j===1){ink(cut?'_':'Y',u,v,'#dcb686',27);if(!cut)ink('╲│╱',u,v-17,'#eecc8a');}
    if(i===7&&j===3){ink('║',u,v,'#f3e1b6',24);ink('✦',u,v-22,won?'#fff89e':'#ddaa69',28);}
    const boatCell=ferry==='landed' ? i===5&&j===2 : ferry==='underBridge' ? i===4&&j===3 : i===3&&j===4;
    if(boatCell) ink('╲▰╱',u,v+12,'#72d5cb',22);
    if(i===x&&j===y)ink('@',u,v-2,'#fff8c4',25);
  }
}
const interactButton=mountCrossingControls(document.querySelector('nav'),act);
bindCrossingKeyboard(act);
act('r');
