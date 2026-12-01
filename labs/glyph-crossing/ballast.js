const get=id=>document.getElementById(id);
const output=document.querySelector('output');
const whistle=createDepartureWhistle(get('departure-whistle'));
const names=['碼頭','右艙','左艙'];
const xAt=[820,548,280];
const fromSouth=new URLSearchParams(location.search).get('via')==='ferry';
if(fromSouth){
  get('old-holds').setAttribute('visibility','visible');
  get('next-reef').href='reef.html?via=ferry';
  get('replay').href='harbour.html?via=ferry';
}
let stacks,place,hand,phase,timer,slide;
function reset(){
  whistle.stop();
  clearTimeout(timer);
  if(slide){slide.onfinish=null;slide.cancel();slide=null;}
  stacks=fromSouth ? [[2],[1],[1]] : [[1,1,2],[],[]];place=0;hand=0;phase='loading';
  output.textContent=fromSouth ? '南泊位。船上兩只小箱也能搬。把岸上的大箱一起送過河。' : '北岸貨棧。船夫示意：把箱子全裝上船，讓兩邊一樣重。';
  render();
}
function loadDifference(){
  const weight=stack=>stack.reduce((sum,n)=>sum+n,0);
  return weight(stacks[1])-weight(stacks[2]);
}
function boxName(weight){
  return weight===2?'大箱':'小箱';
}
function arrivalText(){
  const stack=stacks[place];
  let text=stack.length
    ?`${names[place]}有${stack.length}箱，頂層${boxName(stack.at(-1))}。`
    :`${names[place]}無貨。`;
  if(hand)text+=`手持${boxName(hand)}。`;
  return text;
}
function actionLabel(){
  if(phase==='slipping')return '退箱中';
  if(phase==='sailed')return '已出航';
  if(hand)return '放下'+boxName(hand)+' E';
  const top=stacks[place].at(-1);
  return top?'搬起'+boxName(top)+' E':'查看貨位 E';
}
function render(){
  const difference=loadDifference();
  const tilt=difference*3.75;
  get('boat').style.transform='rotate('+tilt+'deg)';
  get('voyage').ownerSVGElement.classList.toggle('departing',phase==='sailed');
  // At the old berth, stand beside the double-banded crate so its weight is visible.
  const crewX=xAt[place]+(fromSouth && place===0 ? 54 : 0);
  get('crew').setAttribute('transform','translate('+crewX+' 0)');
  get('cargo').replaceChildren();
  const returning=get('returning-cargo');
  returning.replaceChildren();
  function box(parent,x,y,n){
    const item=document.createElementNS('http://www.w3.org/2000/svg','use');
    item.setAttribute('href',n===2?'#large':'#small');
    item.setAttribute('transform','translate('+x+' '+y+')');
    parent.append(item);
  }
  for(const [i,stack] of stacks.entries()){
    const parent=i===0?get('dock-cargo'):get('cargo');
    if(i===0)parent.replaceChildren();
    let y=284, half=false;
    for(const n of stack){
      if(n===2 && half){y-=34;half=false;}
      box(parent,xAt[i]-27+(half?38:0),y,n);
      if(n===2)y-=45;
      else if(half){y-=34;half=false;}
      else half=true;
    }
  }
  if(phase==='slipping' && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    const last=get('cargo').children;
    const item=place===2?last[last.length-1]:last[stacks[1].length-1];
    // Carry the current ship pose into the stationary dock coordinate system.
    const start=returning.getScreenCTM().inverse().multiply(item.getScreenCTM());
    returning.append(item);
    slide=item.animate([{transform:start.toString()},
      {transform:'translate('+(xAt[0]-27)+'px,284px)'}],{duration:650,fill:'forwards',easing:'ease-in'});
    slide.onfinish=landBox;
  }else if(phase==='slipping'){
    timer=setTimeout(landBox,650);
  }
  get('signal').setAttribute('fill',phase==='sailed'?'#ffe0a0':'#a88361');
  const carrier=place===0?get('ashore'):get('aboard');
  carrier.append(get('crew'));
  get('held').replaceChildren();
  if(hand)box(get('held'),15,232,hand);
  get('splash-right').setAttribute('visibility',phase==='slipping' && difference>0?'visible':'hidden');
  get('splash-left').setAttribute('visibility',phase==='slipping' && difference<0?'visible':'hidden');
  get('wake').setAttribute('visibility',phase==='sailed'?'visible':'hidden');
  get('replay').hidden=phase!=='sailed';
  get('next-reef').hidden=phase!=='sailed';
  actionButton.textContent=actionLabel();
  actionButton.disabled=phase!=='loading';
  const draft=difference===0?'兩側吃水齊平':difference>0?'右艙吃水較深':'左艙吃水較深';
  get('location').textContent=names[place]+' · '+(hand?'手持'+boxName(hand):'空手')+' ｜ '+draft;
}
function landBox(){
  slide=null;
  stacks[0].push(stacks[place].pop());
  phase='loading';
  output.textContent='箱子已回到碼頭，可以重新配重。';
  render();
}
function act(key){
  if(key==='r'){reset();return;}
  if(phase!=='loading')return;
  if(key==='ArrowLeft'||key==='ArrowRight'){
    const nextPlace=Math.max(0,Math.min(2,place+(key==='ArrowLeft'?1:-1)));
    if(nextPlace===place)return;
    place=nextPlace;
    output.textContent=arrivalText();
  }else if(key==='e'){
    if(!hand){
      hand=stacks[place].pop()||0;
      output.textContent=hand?'搬起'+boxName(hand)+'。':'這裡還沒有貨箱。';
    }else{
      stacks[place].push(hand);hand=0;output.textContent='放下貨箱。觀察船舷的吃水線。';
      if(stacks[0].length===0 && stacks[1].length+stacks[2].length===3){
        const difference=loadDifference();
        if(difference===0){
          phase='sailed';whistle.ring();
          output.textContent='兩側吃水齊平。船夫拉響汽笛，渡船穿過霧口。第三關完成。';
        }else{
          phase='slipping';
          output.textContent=(difference>0?'右艙':'左艙')+'偏重！最後放下的箱子滑回碼頭。';
        }
      }
    }
  }else return;
  render();
}
const actionButton=mountCrossingControls(document.querySelector('nav'),act);
bindCrossingKeyboard(act);reset();
