const get=id=>document.getElementById(id);
const statusLine=document.querySelector('output');
const story=document.querySelector('.ferryman');
const show=(id,visible)=>get(id).setAttribute('visibility',visible?'visible':'hidden');
const southApproach=new URLSearchParams(location.search).get('via')==='ferry';
const target=southApproach ? 2 : 0;
const lamps=['north',null,'south'];
const berthNames=['北',null,'南'];
const wrongLamp=southApproach ? 'north' : 'south';
if(southApproach){
  get('next').href='ballast.html?via=ferry';
  const scene=document.querySelector('svg.stage');
  scene.classList.add('south-approach');
  scene.setAttribute('aria-label','船夫在石堤南側舉燈。船身與南泊位都掛著舊渡口的魚印。');
  get('approach').setAttribute('transform','translate(0 232)');
  get('plank').setAttribute('transform','translate(0 238)');
  story.querySelector('.story-waiting').textContent='船夫招呼你：「還記得橋下的魚印嗎？替我找找老泊位！」';
}
let place,phase,timer;
function act(key){
  if(key==='r'){
    clearTimeout(timer);place=1;phase='waiting';
    story.dataset.story=phase;
    get('approach').classList.remove('entering');
    get('ferry').style.transform='';
    for(const id of ['north','south','plank','reply']) show(id,false);
    get('next').hidden=true;
    actionButton.disabled=false;actionButton.textContent='互動 E';
    statusLine.textContent='塔腳。用 ↑ ↓ 選泊位，按 E 或點「互動」點燈。';
  }else if(phase==='docked'&&key==='e'){
    phase='boarding';get('next').click();
  }else if(phase!=='waiting') return;
  else if(key==='ArrowUp'||key==='ArrowDown'){
    place=Math.max(0,Math.min(2,place+(key==='ArrowUp'?-1:1)));
    statusLine.textContent=['北泊位。','塔腳。','南泊位。'][place];
  }else if(key==='e'){
    clearTimeout(timer);show(wrongLamp,false);show('reply',false);
    if(place===1) statusLine.textContent='塔火已亮。岸燈在上下兩座泊位。';
    else if(place!==target){
      show(lamps[place],true);show('reply',true);
      statusLine.textContent=berthNames[place]+'燈一閃。渡船仍在石堤另一側，船夫舉燈回應。';
      timer=setTimeout(()=>{show(wrongLamp,false);show('reply',false);},650);
    }
    else {
      phase='docking';show(lamps[target],true);actionButton.disabled=true;
      story.dataset.story=phase;
      get('approach').classList.add('entering');
      get('ferry').style.transform=southApproach ? 'translate(217px,3px)' : 'translate(217px,-3px)';
      statusLine.textContent=berthNames[target]+'燈亮起，渡船正沿浮標靠岸。';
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
