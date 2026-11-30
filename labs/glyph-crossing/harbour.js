const get=id=>document.getElementById(id);
const statusLine=document.querySelector('output');
const story=document.querySelector('.ferryman');
const show=(id,visible)=>get(id).setAttribute('visibility',visible?'visible':'hidden');
let place,phase,timer;
function act(key){
  if(key==='r'){
    clearTimeout(timer);place=1;phase='waiting';
    story.dataset.story=phase;
    get('ferry').style.transform='';
    for(const id of ['north','south','plank','reply']) show(id,false);
    get('next').hidden=true;
    actionButton.disabled=false;actionButton.textContent='互動 E';
    statusLine.textContent='塔腳。用上下方向鍵移到泊位，按 E 點燈。';
  }else if(phase==='docked'&&key==='e'){
    phase='boarding';get('next').click();
  }else if(phase!=='waiting') return;
  else if(key==='ArrowUp'||key==='ArrowDown'){
    place=Math.max(0,Math.min(2,place+(key==='ArrowUp'?-1:1)));
    statusLine.textContent=['北泊位。','塔腳。','南泊位。'][place];
  }else if(key==='e'){
    clearTimeout(timer);show('south',false);show('reply',false);
    if(place===1) statusLine.textContent='塔火已亮。岸燈在上下兩座泊位。';
    if(place===2){
      show('south',true);show('reply',true);
      statusLine.textContent='南燈一閃。渡船仍在石堤另一側，船夫舉燈回應。';
      timer=setTimeout(()=>{show('south',false);show('reply',false);},650);
    }
    if(place===0){
      phase='docking';show('north',true);actionButton.disabled=true;
      story.dataset.story=phase;
      get('ferry').style.transform='translate(217px,-3px)';
      statusLine.textContent='北燈亮起，渡船正沿浮標靠岸。';
      timer=setTimeout(()=>{
        phase='docked';show('plank',true);get('next').hidden=false;
        story.dataset.story=phase;
        actionButton.disabled=false;actionButton.textContent='登船 E';
        statusLine.textContent='船已繫妥，跳板落下。按 E 登船。';
      },600);
    }
  }
  get('traveller').style.transform=['translate(-77px,-115px)','none','translate(-75px,115px)'][place];
}
window.addEventListener('pageshow',event=>{
  if(event.persisted&&phase==='boarding') phase='docked';
});
const actionButton=mountCrossingControls(document.querySelector('nav'),act);
bindCrossingKeyboard(act);act('r');
