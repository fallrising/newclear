// World X/Z follow board x/y. All dimensions use a single board cell as one unit.
function makeCrossing(canvas, options, materialFactory) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias:false});
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x172934);
  const camera = new THREE.OrthographicCamera(-6,6,4,-4,.1,60);
  camera.position.set(6.7,9.1,16);
  camera.lookAt(4,.1,3);
  function resize(){
    const aspect = canvas.clientWidth / canvas.clientHeight;
    const h = Math.max(3.94, 6.15/aspect);
    camera.left=-h*aspect; camera.right=h*aspect; camera.top=h; camera.bottom=-h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(options.dpr*.83);
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
  }
  resize();
  window.addEventListener('resize',resize);
  scene.add(new THREE.HemisphereLight(0xc1d4ff,0x997568,1.28));
  const sun = new THREE.DirectionalLight(0xffdfc8,1.86);
  sun.position.set(-3,9,5); sun.target.position.set(4,0,3);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-8,right:8,top:7,bottom:-7});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.013;
  scene.add(sun,sun.target);
  const materials = new Map();
  // World-space speckling keeps cut rock, stonework and turf legible at miniature scale.
  function weathered(mat){
    mat.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 vStone;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvStone=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader='varying vec3 vStone;\n'+shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        vec3 p=floor(vStone*37.);
        float grain=fract(sin(dot(p,vec3(12.9898,78.233,45.164)))*4375.5453);
        float seam=sin(vStone.x*12.+vStone.y*18.+vStone.z*3.);
        diffuseColor.rgb*=.91+.2*grain+.035*seam;
      `);
    };
    return mat;
  }
  function material(color){
    if(!materials.has(color)) materials.set(color,materialFactory?.(color) ??
      weathered(new THREE.MeshStandardMaterial({color,flatShading:true,roughness:.92})));
    return materials.get(color);
  }
  function mesh(geometry,color,x,y,z,parent=scene){
    const obj=new THREE.Mesh(geometry,material(color));
    obj.position.set(x,y,z); obj.castShadow=true; obj.receiveShadow=true; parent.add(obj);
    return obj;
  }
  function box(x,y,z,w,h,d,color,parent){return mesh(new THREE.BoxGeometry(w,h,d),color,x,y,z,parent);}
  function column(x,y,z,top,base,h,n,color,parent){return mesh(new THREE.CylinderGeometry(top,base,h,n),color,x,y,z,parent);}
  function group(x,y,z,parent=scene){const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);return g;}
  let seed = options.seed >>> 0;
  function random(){ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; }
  const choose = colors => colors[Math.floor(random()*colors.length)];
  const fixed = group(0,0,0);
  function rod(parent,a,b,base,tip,color,n=6){
    const start=new THREE.Vector3(...a), end=new THREE.Vector3(...b);
    const delta=end.clone().sub(start), mid=start.add(end).multiplyScalar(.5);
    const obj=column(mid.x,mid.y,mid.z,tip,base,delta.length(),n,color,parent);
    obj.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
    return obj;
  }
  function boulder(parent,x,y,z,w,h,d,color){
    const m=mesh(new THREE.IcosahedronGeometry(1,0),color,x,y,z,parent);
    m.scale.set(w,h,d);m.rotation.y=random()*6;return m;
  }
  function facets(points,colors,parent){
    const geom=new THREE.BufferGeometry();
    geom.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));
    geom.setAttribute('color',new THREE.Float32BufferAttribute(colors.flatMap(c=>{
      const rgb=new THREE.Color(c).toArray();return [...rgb,...rgb,...rgb];
    }),3));
    geom.computeVertexNormals();
    const obj=new THREE.Mesh(geom,weathered(new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,side:THREE.DoubleSide})));
    obj.castShadow=true;obj.receiveShadow=true;parent.add(obj);
  }
  // Irregular rock shelves descend from a continuous walkable top into the water.
  function bank(x0,x1){
    const rows=[], points=[], colors=[];
    function tri(a,b,c,palette){points.push(a,b,c);colors.push(choose(palette));}
    const moss=[0x414a3b,0x46503e,0x485141,0x444e3d,0x49523e];
    const shale=[0x353e42,0x48504c,0x444445,0x55584c,0x3c4649];
    for(let j=0;j<=14;j++){
      const row=[];
      for(let i=0;i<=8;i++){
        row.push([x0+(x1-x0)*i/8+(random()-.5)*.19,-.035+random()*.035,-.61+j*.51+(random()-.5)*.16]);
      }
      rows.push(row);
    }
    for(let j=0;j<14;j++)for(let i=0;i<8;i++){
      const [a,b]=rows[j].slice(i,i+2),[c,d]=rows[j+1].slice(i,i+2);
      tri(a,c,b,moss);tri(b,c,d,moss);
    }
    const rim=[...rows[0],...rows.slice(1).map(r=>r[8]),...rows[14].slice(0,8).reverse(),...rows.slice(1,14).reverse().map(r=>r[0])];
    const lower=rim.map(([x,y,z])=>[x+(random()-.5)*.22,-.4-random()*.25,z+(random()-.5)*.24]);
    const foot=lower.map(([x,y,z])=>[x+(x-(x0+x1)/2)*.035,-1.08-random()*.17,z+(z-3)*.035]);
    for(let i=0;i<rim.length;i++){
      const k=(i+1)%rim.length;
      tri(rim[i],rim[k],lower[i],shale);tri(lower[i],rim[k],lower[k],shale);
      tri(lower[i],lower[k],foot[i],shale);tri(foot[i],lower[k],foot[k],shale);
    }
    facets(points,colors,fixed);
  }
  bank(-.67,3.42);bank(4.6,8.66);
  box(4,-.72,3,1.55,.38,7.28,0x245361,fixed);
  // A ground plane catches the miniature's cast shadow.
  box(4,-1.31,3,200,.1,200,0x1b303b,fixed);
  function glyphTexture(glyphs,color){
    const tile=document.createElement('canvas');tile.width=128;tile.height=32;
    const ctx=tile.getContext('2d');ctx.fillStyle=color;ctx.font='bold 37px monospace';
    ctx.fillText(glyphs,0,27,128);
    const texture=new THREE.CanvasTexture(tile);texture.colorSpace=THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,side:THREE.DoubleSide});
  }
  const waveInk=glyphTexture('~  ≈  ~','#74a8aa'),grain=glyphTexture('∿  ⋮  ∿','#c29161');
  const emberInk=glyphTexture('✧  ·','#ffcf71');
  function print(parent,mat,x,y,z,w,h,flat=true){
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);m.position.set(x,y,z);
    if(flat)m.rotation.x=-Math.PI/2;
    parent.add(m);return m;
  }
  const ripples=group(4,-.514,3);
  for(let i=0;i<76;i++) print(ripples,waveInk,(random()-.5)*.98,0,(random()-.5)*7,.21+random()*.38,.15);
  function stoneTrail(ax,az,bx,bz,n){
    for(let i=0;i<n;i++){
      const t=i/(n-1);
      const x=ax+(bx-ax)*t+(random()-.5)*.2,z=az+(bz-az)*t+(random()-.5)*.2;
      const m=column(x,.006,z,.21+random()*.11,.28,.035,6,choose([0x88816a,0x786f5b,0x958970]),fixed);
      m.scale.z=.6+random()*.3;m.rotation.y=random();
    }
  }
  stoneTrail(-.15,3.18,3.27,3,19);stoneTrail(1.28,2.93,2,1.26,10);stoneTrail(4.78,3,7.19,3,15);
  function pine(x,z,h){
    const g=group(x,0,z,fixed);
    column(0,h*.24,0,.043*h,.07*h,h*.49,6,0x4e4039,g);
    for(let i=0;i<4;i++){
      const radius=h*(.29-i*.052);
      const m=column(i*.013,h*(.42+i*.14),0,.008,radius,h*(.54-i*.05),7,choose([0x263e39,0x29463e,0x345246]),g);
      m.rotation.y=i*.61+random()*.4;
      // Overlapping sprays break the tier outline into individual drooping boughs.
      for(let j=0;j<7;j++){
        const a=j*.898+i*.52+random()*.24;
        const spray=column(Math.sin(a)*radius*.62,h*(.31+i*.15),Math.cos(a)*radius*.62,
          .005,radius*.48,h*(.29-i*.036),5,choose([0x254439,0x365448,0x304d43]),g);
        spray.rotation.z=-Math.sin(a)*.37;spray.rotation.x=Math.cos(a)*.37;
      }
    }
  }
  for(const [x,z,h] of [[-.48,-.48,1.8],[.49,-.48,1.5],[1.42,-.46,1.26],[2.85,-.53,1.15],[5.02,-.53,1.38],[5.52,-.49,1.85],[6.48,-.5,1.46],[7.58,-.52,1.95],[8.52,.48,1.38],[8.52,4.52,1.26],[-.54,5.52,1.45],[.49,6.46,.92],[5.47,6.47,.79]])pine(x,z,h);
  for(let i=0;i<260;i++){
    const x=random()*9.1-.55,z=random()*7-.45;
    if((x>3.3 && x<4.72) || Math.abs(z-3)<.55 || Math.hypot(x-2,z-1)<.54)continue;
    boulder(fixed,x,.01,z,.06+random()*.12,.03+random()*.08,.075,choose([0x59654b,0x4d5944,0x737465]));
    if(i%3===0)column(x,.08,z,0,.045,.18,4,0x748260,fixed);
  }
  // Exposed strata, reeds and gravel concentrate at the bank edges.
  for(let i=0;i<110;i++){
    const z=random()*6.95-.47, east=i%2, x=east?4.59:3.44;
    if(Math.abs(z-3)<.5)continue;
    const rock=boulder(fixed,x+(random()-.5)*.19,-.27-random()*.21,z,
      .09+random()*.16,.07+random()*.12,.12+random()*.17,choose([0x545c61,0x626769,0x414c53]));
    rock.rotation.z=(east?1:-1)*.27;
    if(i%4===0)for(let j=0;j<4;j++)rod(fixed,[x,-.04,z],[x+(random()-.5)*.14,.11+random()*.16,z+(random()-.5)*.17],.019,.003,0x998952,4);
  }
  for(const [x,z,r] of [[-.4,.45,.37],[2.48,-.48,.26],[5.5,.5,.22],[7.5,-.45,.28],[8.49,5.51,.22],[.49,5.52,.22]]){
    for(let i=0;i<7;i++)boulder(fixed,x+(random()-.5)*r*1.7,.08,z+(random()-.5)*r*2,
      r*(.45+random()),r*(.4+random()),r*(.45+random()),choose([0x626b6c,0x78807c,0x545f66]));
  }
  // Open-front timber shelter with overlapping split shingles and a log pile.
  const hut=group(.42,0,1.46,fixed), wood=0x77503b, dark=0x49352e;
  for(const x of [-.56,.56])for(const z of [-.41,.41])column(x,.45,z,.065,.08,.91,6,wood,hut);
  for(let i=0;i<8;i++)box(i*.155-.54,.41,-.4,.146,.79,.08,i%2?0x634b39:wood,hut);
  for(const slope of [-1,1])for(let row=0;row<3;row++)for(let col=0;col<8;col++){
    const shingle=box((col-3.5)*.18,.98+row*.099,slope*(.46-row*.18),.176,.068,.28,choose([0x664237,0x815a46,0x79503f,0x976d52]),hut);
    shingle.rotation.x=slope*.5;
  }
  rod(hut,[-.78,1.24,0],[.78,1.24,0],.057,.057,dark);
  for(let i=0;i<6;i++){
    const z=.63+(i%3)*.13,y=i<3?.085:.205;
    rod(hut,[-.68,y,z],[-.13,y,z],.078,.076,0x75513c);
    column(-.12,y,z,.064,.064,.013,8,0xc39469,hut).rotation.z=Math.PI/2;
  }
  // The pale forked snag and its cleft stump occupy the same cell.
  const stump=group(2,0,1,fixed), crown=group(2,0,1);
  column(0,.15,0,.145,.195,.3,8,0x8b6347,stump);
  column(0,.303,0,.143,.145,.012,8,0xdab277,stump);
  box(.045,.256,.12,.13,.025,.043,0x352d28,stump).rotation.z=-.24;
  rod(crown,[0,.29,0],[-.08,1.12,0],.146,.096,0xb29a73);
  rod(crown,[-.08,1.12,0],[.09,1.69,.02],.097,.037,0xbfa984);
  for(const [x,y,z,dx,dy,dz] of [[-.055,.86,0,-.42,1.21,.06],[-.42,1.21,.06,-.48,1.52,.01],[-.08,1.12,0,.32,1.39,-.06],[.32,1.39,-.06,.49,1.59,-.1],[.08,1.59,0,-.13,1.82,0]])
    rod(crown,[x,y,z],[dx,dy,dz],.055,.014,0xb19b79);
  // The forester's painted axe identifies the harvestable snag from the trail.
  // Parent the plaque to the trunk so felling and reset follow the same scene state.
  const plaque=group(.13,.86,.16,crown);
  plaque.rotation.y=.17;
  box(0,0,0,.66,.65,.055,0xa3744b,plaque);
  box(0,0,.031,.59,.58,.015,0x284d4b,plaque);
  const emblem=group(0,0,.052,plaque);
  emblem.rotation.z=.52;
  box(0,-.035,0,.054,.45,.018,0xf0bb79,emblem);
  const blade=[
    [.067,.194,0],[.067,.112,0],[-.072,.088,0],
    [.067,.194,0],[-.072,.088,0],[-.15,.042,0],
    [.067,.194,0],[-.15,.042,0],[-.19,.12,0],
    [.067,.194,0],[-.19,.12,0],[-.18,.222,0],
  ];
  facets(blade,Array(4).fill(0xece3bd),emblem);
  // Masonry abutments and two broken approaches frame the actual empty span.
  const span=group(4,0,3);
  const plankKit=options.plankKitFactory?.({THREE,seed:options.seed});
  function plank(parent,x,y,w,glyphTop=false){
    const timber=box(x,y,0,w,.09,.72,choose([0xa57b55,0xb2875d,0x936847]),parent);
    if(glyphTop && plankKit){
      // BoxGeometry group 2 is the +Y face. Its UV chart spans [0,1] once.
      const faces=Array(6).fill(timber.material);
      faces[2]=plankKit.makeSurface('wood');
      timber.material=faces;
    } else {
      print(parent,grain,x,y+.047,0,w*.88,.63);
    }
  }
  for(const x of [3.31,4.69]){
    const end=group(x,0,3,fixed);
    box(0,-.22,0,.27,.68,.86,0x606465,end);
    for(const z of [-.4,.4]){
      column(0,.14,z,.055,.074,.54,7,wood,end);
      column(0,.23,z,.062,.062,.065,7,0xc8ae81,end);
    }
    plank(end,0,.086,.33);
  }
  for(const z of [-.24,.24])box(0,.036,z,1.14,.1,.1,dark,span);
  const deckBoards=[];
  for(let i=0;i<8;i++){
    const board=group((i-3.5)*.133,0,0,span);
    plank(board,0,.092,.127,i===3);
    deckBoards.push(board);
  }

  // Chalk corners on the landing define the working space without filling the river gap.
  const workSite=group(3,.072,3);
  for(const dx of [-1,1])for(const dz of [-1,1]){
    box(dx*.34,0,dz*.42,.23,.025,.055,0xffdf9c,workSite);
    box(dx*.43,0,dz*.33,.055,.025,.23,0xffdf9c,workSite);
  }
  // Raise the carpenter's hammer on the bridge post only within interaction range.
  const hammer=group(.32,.54,.40,workSite);
  hammer.rotation.z=-.52;
  box(0,0,0,.065,.45,.07,0xe8a15d,hammer);
  box(0,.22,0,.28,.105,.10,0xc6d6cb,hammer);
  box(.12,.22,0,.067,.14,.12,0xece2bd,hammer);

  // The punt works lengthwise in a narrow cut. Its pale gunwales outline the hull
  // against the water, even when both occupants are down in the bridge shadow.
  const punt=group(0,0,0), hullInk=0x294746, gunwale=0xe0b478;
  const ribs=[[-.93,.035,.43],[-.59,.19,.28],[-.29,.245,.21],[.35,.265,.20],[.69,.195,.28],[.77,.12,.32]];
  for(let i=1;i<ribs.length;i++){
    const [za,wa,ya]=ribs[i-1], [zb,wb,yb]=ribs[i];
    for(const side of [-1,1]){
      const a=[side*wa,ya,za], b=[side*wb,yb,zb];
      const c=[side*wa*.67,.02,za], d=[side*wb*.67,.02,zb];
      facets([a,b,c,c,b,d],[hullInk,0x35615c],punt);
      rod(punt,a,b,.026,.026,gunwale);
      rod(punt,[side*wa*.89,ya*.65,za],[side*wb*.89,yb*.65,zb],.017,.017,0x829e99);
    }
  }
  for(const [z,width,y] of [ribs[0],ribs[ribs.length-1]])
    box(0,y/2,z,width*1.94,y,.05,hullInk,punt);
  for(const z of [-.53,-.35,-.17,.01,.19,.37,.55])
    box(0,.085,z,.35,.052,.18,0x8c644b,punt);
  box(0,.18,.38,.48,.045,.13,gunwale,punt);
  const boatman=group(-.11,.16,-.26,punt);
  boatman.rotation.z=.19;
  column(0,.20,0,.115,.17,.36,7,0x48625f,boatman);
  column(0,.44,0,.088,.085,.14,7,0xb07950,boatman);
  column(0,.55,0,.028,.205,.135,9,0xcfa665,boatman);
  rod(boatman,[-.10,.33,.02],[-.20,.41,.13],.05,.037,0x516f65);
  // A pale-wrapped end identifies the log once it becomes the ferryman's pole.
  const pushPole=group(-.18,.54,-.17,punt);
  rod(pushPole,[0,-.69,0],[0,.65,0],.033,.040,0x986842);
  box(0,.53,0,.094,.12,.084,0xc1aa7d,pushPole);
  const beckonArm=group(.10,.34,0,boatman);
  rod(beckonArm,[0,0,0],[.09,.125,.02],.046,.043,0x516f65);
  rod(beckonArm,[.09,.125,.02],[.13,.205,.06],.043,.032,0xbd8659);
  // The split pennant and the eye painted onto its timber name the east slip.
  // The same ochre eye on the prow ties the far landing to the ferryman.
  const slip=group(4.65,.025,1.66,fixed);
  rod(slip,[0,0,0],[0,.66,0],.035,.030,0x645046);
  facets([[0,.64,0],[.37,.60,.028],[.23,.51,.045],
    [0,.64,0],[.23,.51,.045],[.34,.42,.02],
    [0,.64,0],[.34,.42,.02],[0,.44,0]],Array(3).fill(0xc9a36a),slip);
  box(.115,.54,.035,.075,.05,.024,0x304d49,slip).rotation.z=.22;
  box(0,.35,-.89,.073,.04,.05,gunwale,punt);
  // A forked snag catches the listing bow. Two sets of wet steps trace
  // the change in height between the board cells and the waterline.
  rod(fixed,[3.49,-.53,3.54],[3.77,-.32,3.80],.062,.044,0x50433b);
  rod(fixed,[3.72,-.36,3.75],[3.73,-.17,3.84],.038,.017,0x7d6851);
  for(const [x,z,side] of [[3.40,4.2,1],[4.62,2.0,-1]]){
    for(let i=0;i<3;i++)
      box(x+side*i*.07,-.04-i*.105,z,.19,.09,.38,0x867a62,fixed);
    column(x,.16,z+.22,.04,.055,.47,6,0x635043,fixed);
    column(x,.30,z+.22,.047,.047,.08,6,0xd3b783,fixed);
  }
  // The old ferry seal is fastened below the east abutment's walking surface.
  // From the channel its copper fish, tide notches and warm lamp face the
  // approaching punt. From above the stone lip hides the top of the recess.
  const seal=group(4.37,-.23,4.12,fixed);
  seal.scale.setScalar(1.42);
  seal.rotation.y=-.32;
  rod(fixed,[4.49,-.12,3.4],[4.39,-.13,4.09],.038,.033,0x64574a);
  box(0,.01,0,.4,.32,.045,0x293d40,seal);
  box(0,.19,.015,.47,.045,.09,0x718382,seal);
  box(0,-.17,.012,.42,.032,.072,0x817c68,seal);
  const relief=group(-.045,.025,.038,seal);
  facets([[-.10,0,0],[.008,.065,0],[.114,0,0],[-.10,0,0],[.114,0,0],[.008,-.064,0],
    [-.09,0,0],[-.15,.053,0],[-.15,-.054,0]],Array(3).fill(0xdbc995),relief);
  box(.059,.017,.007,.018,.018,.012,0x263e40,relief);
  for(const [i,width] of [.076,.05,.077].entries())
    box(.126,-.08+i*.067,.035,width,.012,.012,0xc0ad81,seal);
  const riverLight=new THREE.PointLight(0xffad59,.48,1.1);
  riverLight.position.set(4.35,-.035,4.32);
  scene.add(riverLight);
  const sealLamp=group(4.56,-.01,4.23);
  column(0,0,0,.037,.043,.09,6,0xffd58f,sealLamp).material=new THREE.MeshBasicMaterial({color:0xffe6a3});
  box(0,.056,0,.112,.028,.11,0x354849,sealLamp);
  box(0,-.052,0,.096,.018,.09,0x4a4b41,sealLamp);

  // Facing upstream is negative local Z. Each stop has a distinct shoreline
  // reference. Interpolating a single route distance also handles quick inputs.
  const ferryStops={
    trapped:0, aboard:1, underBridge:2, landed:3
  };
  const course=[
    {x:3.88,z:4.19,yaw:.33,list:-.20},
    {x:4.00,z:4.26,yaw:-.09,list:0},
    {x:4.05,z:2.88,yaw:.52,list:0},
    {x:4.21,z:2.00,yaw:-.20,list:0}
  ];
  const shoreEye=camera.position.clone(), shoreAim=new THREE.Vector3(4,.1,3);
  const waterEye=new THREE.Vector3(2.36,2.50,6.92), waterAim=new THREE.Vector3(4.10,-.04,3.04);
  const cameraAim=new THREE.Vector3();
  let ferryProgress=0, ferryFrame, cameraFocus=0;
  function showFerry(now,t,reduced){
    const stop=ferryStops[previous?.ferry] ?? 0;
    const dt=ferryFrame===undefined ? 0 : Math.max(0,now-ferryFrame);
    ferryFrame=now;
    ferryProgress=reduced || stop===0 ? stop : Math.min(stop,ferryProgress+dt/690);
    const leg=Math.min(2,Math.floor(ferryProgress));
    const a=course[leg], b=course[leg+1];
    const blend=THREE.MathUtils.smoothstep(ferryProgress-leg,0,1);
    punt.position.set(THREE.MathUtils.lerp(a.x,b.x,blend),-.485,THREE.MathUtils.lerp(a.z,b.z,blend));
    punt.rotation.y=THREE.MathUtils.lerp(a.yaw,b.yaw,blend);
    punt.rotation.z=THREE.MathUtils.lerp(a.list,b.list,blend)+.018*Math.sin(t*1.7);
    const stroke=Math.sin(Math.PI*(ferryProgress-leg));
    pushPole.visible=stop>0;
    pushPole.rotation.z=-.27;
    pushPole.rotation.x=.25-stroke*.91;
    beckonArm.rotation.z=stop===0 ? .50+.17*Math.sin(t*2.7) : -.56;
    const focus=THREE.MathUtils.smoothstep(ferryProgress,.55,1.92)*
      (1-THREE.MathUtils.smoothstep(ferryProgress,2.24,3));
    if(cameraFocus!==focus){
      camera.position.lerpVectors(shoreEye,waterEye,focus);
      camera.lookAt(cameraAim.lerpVectors(shoreAim,waterAim,focus));
      camera.zoom=1+2.35*focus;
      camera.updateProjectionMatrix();
      cameraFocus=focus;
      lamp.intensity=2.7-2.42*focus;
    }
    riverLight.visible=sealLamp.visible=stop>=2;
    player.scale.setScalar(1.18-.16*focus);
    if(stop===0)return;
    const riding=stop<3 || ferryProgress<3;
    if(riding){
      // Keep the passenger on the same tilting hull as the ferryman.
      player.position.set(.05,.13,.21);
      punt.localToWorld(player.position);
      player.rotation.y=punt.rotation.y+Math.PI;
      if(ferryProgress>2.66){
        const step=THREE.MathUtils.smoothstep(ferryProgress,2.66,3);
        player.position.x=THREE.MathUtils.lerp(player.position.x,5,step);
        player.position.y=THREE.MathUtils.lerp(player.position.y,.045,step)+.09*Math.sin(step*Math.PI);
        player.position.z=THREE.MathUtils.lerp(player.position.z,2,step);
        player.rotation.y=THREE.MathUtils.lerp(player.rotation.y,Math.PI/2,step);
      }
    }else if(previous.x===5 && previous.y===2){
      player.position.set(5,.045,2);
    }
  }

  // A stone tide marker carries a timber davit. The ferry signal hangs over its west side.
  const tower=group(7.48,0,2.48,fixed);
  const stone=[0x697a78,0x84908b,0x677674,0x8a9387];
  for(let row=0;row<7;row++){
    const width=.69-row*.042;
    const seam=(row%2===0?.36:.61)*width;
    box((seam-width)/2,.10+row*.19,0,seam-.009,.18,width,choose(stone),tower);
    box(seam/2,.10+row*.19,0,width-seam-.009,.18,width,choose(stone),tower);
    // Contrasting graduations on the river-facing side of the stone.
    box(-width/2,.11+row*.19,.035,.018,.035,row%2===0?.23:.12,0xd9d0ab,tower);
  }
  box(0,1.36,0,.57,.10,.54,0xa5aa99,tower);
  const timber=0x685043, iron=0x344648, rope=0xb8a77f;
  box(.12,1.91,0,.13,1.10,.15,timber,tower);
  box(-.23,2.41,0,1.08,.11,.16,timber,tower);
  rod(tower,[.11,1.76,0],[-.48,2.38,0],.053,.052,timber,4);
  for(const y of [1.45,1.61,2.35])box(.12,y,0,.15,.045,.17,iron,tower);
  const lanternX=-.65, lanternY=1.72;
  rod(tower,[lanternX,2.39,0],[lanternX,2.15,0],.019,.019,rope);
  // Enclose the light with copper caps and four bars; the unlit cage stays visible.
  column(lanternX,2.095,0,.052,.24,.12,4,0x49847c,tower).rotation.y=Math.PI/4;
  column(lanternX,lanternY,0,.22,.14,.10,4,iron,tower).rotation.y=Math.PI/4;
  for(const dx of [-.14,.14])for(const dz of [-.14,.14])
    rod(tower,[lanternX+dx,lanternY,dz],[lanternX+dx,2.05,dz],.014,.014,iron,5);
  // Two swallowtails identify the station at a distance even when the light is out.
  for(const [y,color,length] of [[2.33,0x4a9c92,.54],[2.18,0xc2a46b,.36]]){
    const points=[[.19,y,0],[.19+length,y-.06,.04],[.19+length*.66,y-.12,.06],
      [.19,y,0],[.19+length*.66,y-.12,.06],[.19,y-.16,0]];
    facets(points,[color,color],tower);
  }
  const fire=group(tower.position.x+lanternX,lanternY+.04,tower.position.z);
  function glowMesh(parent,x,y,z,r,h,color){
    const m=new THREE.Mesh(new THREE.ConeGeometry(r,h,7),new THREE.MeshBasicMaterial({color}));
    m.position.set(x,y,z);parent.add(m);return m;
  }
  glowMesh(fire,0,.137,0,.123,.27,0xff8538);
  glowMesh(fire,.01,.09,.05,.089,.19,0xffe993);
  for(let i=0;i<8;i++) print(fire,emberInk,(random()-.5)*.56,.18+random()*.17,random()*.15,.15,.12,false);
  const reflection=group(4.09,-.505,2.03);
  const amber=glyphTexture('~ ≈ ~','#f8af59');
  for(let i=0;i<48;i++)print(reflection,amber,(random()-.5)*.64,0,(random()-.5)*1.8,.34+random()*.43,.19);
  const beacon=new THREE.PointLight(0xffaa47,22,2.5);
  beacon.position.copy(fire.position);
  beacon.position.y-=.18;
  // Bias the lantern spill toward the approach so it grazes the front masonry.
  beacon.position.z+=.85;
  scene.add(beacon);
  function halo(parent,x,y,z,size,strength){
    const tile=document.createElement('canvas');tile.width=tile.height=64;
    const ctx=tile.getContext('2d'), gradient=ctx.createRadialGradient(32,32,0,32,32,32);
    gradient.addColorStop(0,'rgba(255,228,140,1)');gradient.addColorStop(.18,'rgba(255,178,80,.62)');
    gradient.addColorStop(1,'rgba(255,125,49,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(tile),transparent:true,
      blending:THREE.AdditiveBlending,opacity:strength,depthWrite:false}));
    sprite.position.set(x,y,z);sprite.scale.set(size,size,1);parent.add(sprite);
  }
  halo(fire,0,.14,0,1.21,.89);
  const player=group(1,.045,3);
  player.scale.setScalar(1.18);
  for(const x of [-.071,.071])box(x,.062,.035,.097,.12,.164,0x312f30,player);
  column(0,.27,0,.108,.196,.37,7,0x874438,player);
  column(0,.458,0,.095,.164,.12,7,0xbe7955,player);
  boulder(player,0,.561,0,.139,.163,.139,0x8c4637);
  boulder(player,0,.55,.096,.082,.094,.052,0xcca580);
  rod(player,[.105,.39,0],[.24,.365,.08],.045,.038,0x744538);
  const lx=.26;
  rod(player,[lx,.36,.08],[lx,.277,.08],.012,.012,0x513d2e);
  column(lx,.175,.08,.054,.061,.16,4,0xffc069,player).material=new THREE.MeshBasicMaterial({color:0xffe7a4});
  for(const y of [.093,.259])box(lx,y,.08,.112,.024,.115,0x654a35,player);
  halo(player,lx,.17,.085,.51,.75);
  const carriedTimber=group(-.075,.385,-.155,player);
  carriedTimber.rotation.z=.93;
  for(const [x,length,color] of [[-.053,.68,0xa66a3d],[.053,.61,0xc38b51]]){
    box(x,0,0,.098,length,.106,color,carriedTimber);
    for(const sign of [-1,1])box(x,sign*length/2,0,.098,.018,.106,0xe3bd80,carriedTimber);
  }
  for(const y of [-.17,.17])box(0,y,0,.214,.038,.12,0x594331,carriedTimber);
  const lamp=new THREE.PointLight(0xffb452,2.7,2);lamp.position.set(lx,.25,.08);player.add(lamp);
  // Collapse static triangles by material to avoid a draw call per shingle or tuft.
  function batch(root){
    root.updateMatrixWorld(true);
    const buckets=new Map();
    root.traverse(obj=>{
      if(!obj.isMesh || obj.material.transparent) return;
      const geo=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone();
      geo.applyMatrix4(obj.matrixWorld);
      if(!buckets.has(obj.material))buckets.set(obj.material,{position:[],normal:[],color:[],uv:[]});
      const attrs=buckets.get(obj.material);
      for(const name of Object.keys(attrs)) if(geo.hasAttribute(name))attrs[name].push(...geo.getAttribute(name).array);
      geo.dispose();obj.visible=false;obj.geometry.dispose();
    });
    for(const [mat,attrs] of buckets){
      const geo=new THREE.BufferGeometry();
      for(const [name,values] of Object.entries(attrs))if(values.length)geo.setAttribute(name,new THREE.Float32BufferAttribute(values,name==='uv'?2:3));
      const obj=new THREE.Mesh(geo,mat);obj.castShadow=true;obj.receiveShadow=true;scene.add(obj);
    }
  }
  // A hauled-in ferry winch stands on the west bank, clear of the active slip.
  const gantry=group(1.95,0,5.75,fixed);
  const cedar=0x875638, fadedLine=0xe4d3ae, hardware=0x45535a;
  for(const x of [0,.90]){
    for(const z of [-.24,.24]){
      rod(gantry,[x,.02,z],[x,1.07,0],.08,.055,cedar);
    }
    box(x,.34,0,.14,.08,.42,cedar,gantry);
  }
  box(.45,1.07,0,1.24,.12,.17,cedar,gantry);
  const wheel=group(0,.52,.24,gantry);
  mesh(new THREE.TorusGeometry(.44,.062,5,8),cedar,0,0,0,wheel);
  for(let i=0;i<4;i++){
    const angle=i*Math.PI/4, x=.42*Math.cos(angle), y=.42*Math.sin(angle);
    rod(wheel,[-x,-y,0],[x,y,0],.032,.032,fadedLine);
  }
  rod(wheel,[0,0,-.31],[0,0,.11],.09,.09,hardware);
  // The line from the drum bends over a pulley and ends in a hanging eye.
  rod(gantry,[0,.64,.04],[.79,1.04,.04],.029,.029,fadedLine);
  rod(gantry,[.79,1.02,-.05],[.79,1.02,.09],.115,.115,0xc45c31,8);
  rod(gantry,[.88,.99,.05],[.88,.47,.05],.031,.031,fadedLine);
  mesh(new THREE.TorusGeometry(.082,.025,5,8),hardware,.88,.40,.05,gantry);

  batch(fixed);
  let previous, wonAt=0, builtAt=0;
  const motionPreference=window.matchMedia('(prefers-reduced-motion: reduce)');
  let wasReduced=false, lastPhase, frozenPhase, clockOffset=0;
  function update(state){
    const now=performance.now();
    if(state.won && !previous?.won)wonAt=now;
    if(state.bridge && !previous?.bridge)builtAt=now;
    if(previous && (previous.x!==state.x || previous.y!==state.y))
      player.rotation.y=Math.atan2(state.x-previous.x,state.y-previous.y);
    if(!state.cut && state.x===1 && state.y===3)player.rotation.y=.39;
    let height=.045;
    if(state.bridge && state.x===4)height=.16;
    if(state.cut && state.x===2 && state.y===1)height=.32;
    player.position.set(state.x,height,state.y);
    if(!state.ferry || state.ferry==='trapped')ferryProgress=0;
    // A fast walker can already be leaving the slip before its last frame.
    if(state.ferry==='landed' && (state.x!==5 || state.y!==2))ferryProgress=3;
    carriedTimber.visible=state.wood>0;
    workSite.visible=state.wood>0 && !state.bridge;
    hammer.visible=canRepairBridge(state);
    crown.visible=!state.cut;span.visible=state.bridge;
    fire.visible=beacon.visible=state.won;previous=state;
  }
  const plankLight=plankKit && {position:new THREE.Vector3(),color:lamp.color,intensity:lamp.intensity};
  if(plankKit) window.addEventListener('pagehide',event=>{
    if(!event.persisted) plankKit.dispose();
  });
  function render(now){
    if(renderer.getContext().isContextLost())return;
    const reduced=motionPreference.matches;
    if(reduced){
      if(!wasReduced)frozenPhase=lastPhase ?? now/1000+clockOffset;
      // A settled effect stays complete when full motion resumes.
      if(previous?.won)wonAt=-Infinity;
      if(previous?.bridge)builtAt=-Infinity;
    }else if(wasReduced){
      clockOffset=frozenPhase-now/1000;
    }
    const t=options.time ?? (reduced ? frozenPhase : now/1000+clockOffset);
    showFerry(now,t,reduced);
    if(plankKit){
      lamp.getWorldPosition(plankLight.position);
      plankKit.setWarmLight(plankLight);
      plankKit.setTime(t);
    }
    ripples.position.z=3+.023*Math.sin(t*1.7);
    fire.scale.y=1+.08*Math.sin(t*5.6);
    reflection.visible=Boolean(previous?.won && now-wonAt>=450);
    if(span.visible){
      for(const [i,board] of deckBoards.entries()){
        const progress=Math.min(1,Math.max(0,(now-builtAt-i*58)/185));
        board.visible=progress>0;
        board.position.y=.19*(1-progress)**2-.052*Math.sin(Math.PI*progress);
        board.rotation.z=-.47*(1-progress);
      }
    }
    lastPhase=t;
    wasReduced=reduced;
    renderer.render(scene,camera);
  }
  renderer.setAnimationLoop(render);
  return {update};
}
