// Keep taps and keyboard activation on the existing buttons. Commit a drop only on release.
export function installDrag(onDrop:(source:HTMLElement, destination:number|null)=>void) {
  let gesture:{id:number; source:HTMLElement; x:number; y:number; ghost?:HTMLElement}|null=null;
  let target:HTMLElement|null=null;
  let suppressClick=false, scrollFrame=0, pointerX=0, pointerY=0;
  function showTarget() {
    target?.classList.remove('drop-target','drop-invalid');
    target=document.elementFromPoint(pointerX,pointerY)?.closest<HTMLElement>('[data-cell]')??null;
    if (target && gesture) {
      const cell=Number(target.dataset.cell);
      const fromShop=gesture.source.dataset.slot!==undefined;
      const invalid=cell>=0 && cell%6>=3 || fromShop && (cell<0 || target.dataset.unitId!==undefined);
      target.classList.add(invalid?'drop-invalid':'drop-target');
    }
  }
  function scrollEdge() {
    scrollFrame=0;
    if (!gesture?.ghost) return;
    const edge=54;
    const speed=pointerY<edge?-12:pointerY>innerHeight-edge?12:0;
    if (!speed) return;
    const before=scrollY;window.scrollBy(0,speed);
    if (scrollY!==before) {showTarget();scrollFrame=requestAnimationFrame(scrollEdge);}
  }
  function finish() {
    cancelAnimationFrame(scrollFrame);scrollFrame=0;
    gesture?.ghost?.remove();
    target?.classList.remove('drop-target','drop-invalid');
    document.body.classList.remove('dragging-unit');
    target=null;
    gesture=null;
  }
  document.addEventListener('pointerdown',event=>{
    const source=(event.target as Element).closest<HTMLElement>('[data-drag-name]');
    if (!event.isPrimary || event.button!==0 || !source) return;
    suppressClick=false;
    gesture={id:event.pointerId,source,x:event.clientX,y:event.clientY};
  });
  document.addEventListener('pointermove',event=>{
    if (!gesture || gesture.id!==event.pointerId) return;
    if (!gesture.ghost) {
      if (Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)<7) return;
      const ghost=document.createElement('span');
      ghost.className='drag-ghost';ghost.textContent=gesture.source.dataset.dragName!;
      ghost.setAttribute('aria-hidden','true');
      document.body.append(ghost);gesture.ghost=ghost;
      document.body.classList.add('dragging-unit');
      document.documentElement.setPointerCapture(event.pointerId);
    }
    gesture.ghost.style.left=event.clientX+'px';gesture.ghost.style.top=event.clientY+'px';
    pointerX=event.clientX;pointerY=event.clientY;showTarget();
    if (!scrollFrame) scrollFrame=requestAnimationFrame(scrollEdge);
  });
  document.addEventListener('pointerup',event=>{
    if (!gesture || gesture.id!==event.pointerId) return;
    const {source,ghost}=gesture;
    finish();
    if (!ghost) return;
    const cell=document.elementFromPoint(event.clientX,event.clientY)?.closest<HTMLElement>('[data-cell]')?.dataset.cell;
    suppressClick=true;
    onDrop(source,cell===undefined?null:Number(cell));
  });
  document.addEventListener('click',event=>{
    if (suppressClick && event.detail) {
      suppressClick=false;event.preventDefault();event.stopImmediatePropagation();
    }
  },true);
  document.addEventListener('pointercancel',event=>{
    if (gesture?.id===event.pointerId) finish();
  });
  document.addEventListener('keydown',event=>{
    if (event.key==='Escape' && gesture?.ghost) {suppressClick=true;finish();}
  });
  window.addEventListener('blur',finish);
  document.addEventListener('pointerdown',()=>{suppressClick=false;},true);
  document.addEventListener('dragstart',event=>{
    if ((event.target as Element).closest('[data-drag-name]')) event.preventDefault();
  });
}
