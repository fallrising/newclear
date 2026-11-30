const crossingButtons={ArrowLeft:'←',ArrowUp:'↑',ArrowDown:'↓',ArrowRight:'→',e:'互動 E',r:'重玩 R'};
const crossingDirectionLabels={ArrowLeft:'向左移動',ArrowUp:'向上移動',ArrowDown:'向下移動',ArrowRight:'向右移動'};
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
