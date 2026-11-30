// World coordinates never depend on the projection or the system font.
const ctx = document.querySelector('canvas').getContext('2d');
const statusLine = document.querySelector('output');
const directions = {ArrowUp:[0,-1], ArrowDown:[0,1], ArrowLeft:[-1,0], ArrowRight:[1,0]};
let x,y,wood,cut,bridge,won,message;
function reset(){x=1;y=3;wood=0;cut=bridge=won=false;message='往北岸的枯樹走。';}
function act(key){
  if(key==='r') reset();
  else if(!won && key==='e'){
    if(!cut && Math.abs(x-2)+Math.abs(y-1)===1){cut=true;wood=1;message='取得枯木。前往河中央的西橋頭。';}
    else if(x===3 && y===3 && wood){bridge=true;wood=0;message='橋板已鋪好。往東走到燈塔。';}
    else message='無法施工：需要在枯樹旁或帶木材到西橋頭。';
  }else if(!won && directions[key]){
    const [dx,dy]=directions[key], a=x+dx,b=y+dy;
    if(a<0||a>8||b<0||b>6||(a===4&&!(bridge&&b===3))) message='這裡不能通行。';
    else if(a===2 && b===1 && !cut) message='在枯樹旁按 E 採木。';
    else{x=a;y=b;won=x===7&&y===3;if(won)message='第一關完成：燈火重現。';}
  }
  draw();statusLine.textContent=`${message}　座標 ${x},${y}　木材 ${wood}　橋 ${bridge?'已修':'中斷'}`;
}
function ink(text,x,y,color,size=20){ctx.fillStyle=color;ctx.font=`bold ${size}px monospace`;ctx.textAlign='center';ctx.fillText(text,x,y);}
function draw(){
  ctx.clearRect(0,0,820,365);
  for(let j=0;j<7;j++)for(let i=0;i<9;i++){
    const u=331+(i-j)*47,v=54+(i+j)*18, river=i===4;
    ctx.beginPath();[[0,-18],[47,0],[0,18],[-47,0]].forEach(([dx,dy],n)=>n?ctx.lineTo(u+dx,v+dy):ctx.moveTo(u+dx,v+dy));ctx.closePath();
    ctx.fillStyle=river?'#22536b':(i+j)%2?'#36483e':'#3a4d40';ctx.fill();
    ink(river?'≈ ≈':(i*3+j)%4===0?'ˊ ˏ':'·',u,v+4,river?'#75bed2':'#809578',15);
    if(j===3&&i===4)ink(bridge?'≡≡≡':'›  ‹',u,v+4,'#e3b37b');
    if(i===2&&j===1){ink(cut?'_':'Y',u,v,'#dcb686',27);if(!cut)ink('╲│╱',u,v-17,'#eecc8a');}
    if(i===7&&j===3){ink('║',u,v,'#f3e1b6',24);ink('✦',u,v-22,won?'#fff89e':'#ddaa69',28);}
    if(i===x&&j===y)ink('@',u,v-2,'#fff8c4',25);
  }
}
const buttons={ArrowLeft:'←',ArrowUp:'↑',ArrowDown:'↓',ArrowRight:'→',e:'施工 E',r:'重玩 R'};
for(const [key,label] of Object.entries(buttons)){const btn=document.createElement('button');btn.textContent=label;btn.onclick=()=>act(key);document.querySelector('nav').append(btn);}
window.addEventListener('keydown',e=>{const key=e.key.length===1?e.key.toLowerCase():e.key;if(Object.hasOwn(buttons,key)){e.preventDefault();act(key);}});
act('r');
