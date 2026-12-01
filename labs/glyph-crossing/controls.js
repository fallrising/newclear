const crossingButtons={ArrowLeft:'←',ArrowUp:'↑',ArrowDown:'↓',ArrowRight:'→',e:'互動 E',r:'重玩 R'};
const crossingDirectionLabels={ArrowLeft:'向左移動',ArrowUp:'向上移動',ArrowDown:'向下移動',ArrowRight:'向右移動'};
function crossingAction(s){
  if(s.won) return '前往碼頭 E';
  if(s.ferry==='aboard' || s.ferry==='underBridge') return '問船夫 E';
  if(canHarvestWood(s)) return '採木 E';
  if(canRepairBridge(s)) return '鋪板 E';
  if(canFreeFerry(s)) return '遞篙上船 E';
  return crossingButtons.e;
}
function updateHarbourExit(link,state){
  link.hidden=!state.won;
  link.setAttribute('href',state.ferry==='landed' ? 'harbour.html?via=ferry' : 'harbour.html');
}
function mountCrossingControls(nav,act){
  let eButton;
  for(const [key,label] of Object.entries(crossingButtons)){
    const button=document.createElement('button');
    button.type='button';
    button.textContent=label;
    if(crossingDirectionLabels[key]) button.setAttribute('aria-label',crossingDirectionLabels[key]);
    button.addEventListener('click',()=>act(key));
    if(key==='e') eButton=button;
    nav.append(button);
  }
  return eButton;
}

function bindCrossingKeyboard(act){
  window.addEventListener('keydown',event=>{
    if(event.ctrlKey||event.metaKey||event.altKey)return;
    const key=event.key.length===1?event.key.toLowerCase():event.key;
    if(!Object.hasOwn(crossingButtons,key))return;
    event.preventDefault();
    if(event.repeat&&(key==='e'||key==='r'))return;
    act(key);
  });
}
