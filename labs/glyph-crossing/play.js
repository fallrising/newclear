(async () => {
  const query = new URLSearchParams(location.search);
  const num = (name,fallback) => query.has(name) && Number.isFinite(Number(query.get(name))) ? Number(query.get(name)) : fallback;
  const hideHud=query.get('hud')==='0';
  if(hideHud) for(const el of document.querySelectorAll('header,footer')) el.hidden=true;
  const canvas=document.querySelector('canvas'), fallback=document.querySelector('#fallback');
  let available=true;
  canvas.addEventListener('webglcontextlost',()=>{
    available=false;fallback.hidden=false;document.querySelector('footer').hidden=true;
  });
  let view;
  try {
    let plankKitFactory;
    if(query.get('plank')==='glyph'){
      await new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src='vendor/glyph-kit.js';
        script.onload=resolve;
        script.onerror=()=>reject(new Error('Cannot load bridge plank material'));
        document.head.append(script);
      });
      plankKitFactory=CrossingGlyphOptics.createGlyphKit;
    }
    view=makeCrossing(canvas,{seed:num('seed',7),time:num('t',null),plankKitFactory,dpr:Math.max(.5,Math.min(2,num('dpr',devicePixelRatio)))});
  } catch(error) {
    console.error(error);fallback.hidden=false;return;
  }
  canvas.addEventListener('webglcontextrestored',()=>{
    available=true;fallback.hidden=true;document.querySelector('footer').hidden=hideHud;
  });
  const gl=canvas.getContext('webgl2');
  const info=gl.getExtension('WEBGL_debug_renderer_info');
  if(info && /swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))
    document.querySelector('#software').hidden=false;
  let state=newCrossing();
  function act(key){
    if(!available)return;
    state=reduceCrossing(state,key);
    view.update(state);
    if(canHarvestWood(state)) interactButton.textContent='採木 E';
    else if(canRepairBridge(state)) interactButton.textContent='鋪板 E';
    else interactButton.textContent=crossingButtons.e;
    document.querySelector('output').textContent=state.message+'　座標 '+state.x+','+state.y+'　木材 '+state.wood+'　橋 '+(state.bridge?'已修':'中斷');
  }
  const interactButton=mountCrossingControls(document.querySelector('nav'),act);
  window.addEventListener('keydown',event=>{
    if(event.ctrlKey || event.metaKey || event.altKey)return;
    const key=event.key.length===1?event.key.toLowerCase():event.key;
    if(!Object.hasOwn(crossingButtons,key))return;
    event.preventDefault();
    if(event.repeat && (key==='e' || key==='r'))return;
    act(key);
  });
  act('r');
})();
