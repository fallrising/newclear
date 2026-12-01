import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { instance, light, loadFigure, portrait } from './pieces.js';
import { UNITS } from './config.ts';

const X = x => (x - 2.5) * 1.02 + (x < 3 ? -0.09 : 0.09);
const Z = row => (row - 1) * 1.06;
const position = cell => new T.Vector3(X(cell % 6), 0, Z(Math.floor(cell / 6)));
const materials = new Map();
function solid(geometry, color) {
  if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({color,roughness:0.95,flatShading:true}));
  return new T.Mesh(geometry, materials.get(color));
}
function box(w,h,d,color) {
  return solid(new RoundedBoxGeometry(w,h,d,1,Math.min(0.06,h/3)),color);
}
function add(parent,object,x,y,z) {
  object.position.set(x,y,z);
  parent.add(object);
  return object;
}
// Layer the heraldry in front of the silhouette so it also reads on the shop portrait.
function shield(width,height,color) {
  const shape=new T.Shape();
  shape.moveTo(0,-height*.52);
  shape.quadraticCurveTo(-width*.54,-height*.2,-width*.5,height*.32);
  shape.lineTo(0,height*.52);shape.lineTo(width*.5,height*.32);
  shape.quadraticCurveTo(width*.54,-height*.2,0,-height*.52);
  return solid(new T.ExtrudeGeometry(shape,{depth:.035,bevelEnabled:false,curveSegments:3}),color);
}
function decorate(unit,kind) {
  if (kind==='guard') {
    add(unit,shield(.49,.59,0xffd390),-.26,.41,.21);
    add(unit,shield(.39,.49,0x245a6c),-.26,.42,.25);
    add(unit,solid(new T.OctahedronGeometry(.068),0xffd390),-.26,.44,.29);
    add(unit,solid(new T.SphereGeometry(.255,12,6,0,Math.PI*2,0,1.5),0x395968),0,.89,0);
    add(unit,solid(new T.ConeGeometry(.08,.23,4),0xcf7041),0,1.14,-.02).rotation.x=-.4;
  } else if (kind==='scout') {
    add(unit,solid(new T.ConeGeometry(.27,.21,7),0x326547),0,.95,0).rotation.z=-.13;
    const feather=add(unit,solid(new T.OctahedronGeometry(.13),0xf7d685),.11,1.08,-.03);
    feather.scale.set(.4,1.45,.4);feather.rotation.z=-.48;
    const bow=add(unit,solid(new T.TorusGeometry(.22,.025,5,12,Math.PI),0x70472b),.24,.47,.12);
    bow.rotation.z=-Math.PI/2;bow.scale.x=1.25;
    add(unit,solid(new T.CylinderGeometry(.008,.008,.54,5),0xefe5b4),.24,.47,.12);
  } else {
    add(unit,solid(new T.CylinderGeometry(.29,.30,.035,10),0x533c6b),0,.84,0);
    add(unit,solid(new T.ConeGeometry(.23,.43,9),0x73558f),0,1.04,0).rotation.z=-.12;
    add(unit,solid(new T.CylinderGeometry(.032,.037,.81,7),0x684630),-.27,.43,.16);
    add(unit,solid(new T.OctahedronGeometry(.145),0x68d9cf),-.27,.92,.16);
    add(unit,solid(new T.TorusGeometry(.112,.018,5,12),0xfbd392),-.27,.90,.16);
  }
}
function fallback(kind) {
  const group=new T.Group();
  add(group,solid(new T.CylinderGeometry(0.13,0.25,0.49,8),UNITS[kind].color),0,0.25,0);
  add(group,solid(new T.IcosahedronGeometry(0.19),0xe1c39a),0,0.67,0);
  return group;
}
function scenery(scene) {
  const tile=new RoundedBoxGeometry(0.98,0.14,1.01,1,0.05);
  add(scene,box(6.56,0.26,3.42,0x705c3e),0,-0.23,0);
  add(scene,box(6.55,0.14,3.41,0xbba976),0,-0.09,0);
  for (let i=0;i<18;i++) {
    const x=i%6,z=Math.floor(i/6);
    const palette=x<3?[0x85ad89,0x9bb898]:[0xc9a58b,0xdab89b];
    add(scene,solid(tile,palette[(x+z)%2]),X(x),0,Z(z));
  }
  // Terrain outside deployment squares frames the two camps.
  for(const [x,z,h] of [[-3.24,-1.56,0.72],[-3.45,-1.12,0.48],[3.22,-1.62,0.74],[3.43,-1.30,0.49],[-3.46,1.36,0.40]]) {
    add(scene,solid(new T.CylinderGeometry(.055,.075,h*.42,6),0x866749),x,h*.18,z);
    add(scene,solid(new T.ConeGeometry(h*.35,h*.70,6),0x436b50),x,h*.58,z);
    add(scene,solid(new T.ConeGeometry(h*.27,h*.58,6),0x698e66),x,h*.82,z);
  }
  for(const [x,z,r] of [[-3.5,.82,.15],[3.35,1.32,.18],[3.49,1.2,.11],[-3.30,.75,.09]]) {
    const rock=add(scene,solid(new T.DodecahedronGeometry(r),0x97a093),x,0,z);rock.scale.y=.7;
  }
}
export function createArena(host, onResize, onContextLost) {
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  host.append(renderer.domElement);
  const scene=new T.Scene(), camera=new T.OrthographicCamera();
  light(scene); scenery(scene);
  camera.position.set(0,5.7,7.5);
  camera.lookAt(0,0.18,0);
  const templates=new Map(), pieces=new Map(), portraits={}, missing=[];
  let disposed=false;
  const trails=[];
  let frame=0;
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  function removeTrail(i) {
    const [effect]=trails.splice(i,1);
    scene.remove(effect);
    effect.geometry.dispose();
  }
  function removePiece(id,piece) {
    scene.remove(piece);
    piece.traverse(node=>{if(node.isSkinnedMesh) node.skeleton.dispose();});
    pieces.delete(id);
  }
  function paint() {
    const now=performance.now(), motion=!reducedMotion.matches;
    let animating=false;
    for (const [id,piece] of pieces) {
      const model=piece.children[0], pose=piece.userData;
      if (pose.fallAt!==undefined) {
        const t=(now-pose.fallAt)/460;
        if (t>=1 || !motion) {removePiece(id,piece);continue;}
        piece.scale.setScalar(pose.size*Math.min(1,(1-t)/.38));
        animating=true;
      }
      model.position.set(0,0,0);
      model.rotation.x=model.rotation.z=0;
      model.rotation.y=pose.facing;
      if (pose.slide) {
        const step=Math.min(1,(now-pose.slide.start)/270);
        piece.position.lerpVectors(pose.slide.from,pose.slide.to,motion?step:1);
        if (motion) {
          model.position.y=.12*Math.sin(Math.PI*step);
          model.rotation.z=.065*Math.sin(2*Math.PI*step);
        }
        if (step===1 || !motion) pose.slide=null;
        else animating=true;
      }
      piece.position.y=.09;
      if (pose.bash) {
        const t=(now-pose.bash.start)/460;
        if (t>=1 || !motion) pose.bash=null;
        else {
          // Pull back behind the shield, drive forward, then regain the stance.
          const reach=t<.22 ? -.11*t/.22 : t<.37 ? -.11+.55*(t-.22)/.15
            : .44*Math.pow((1-t)/.63,2);
          const {dx,dz}=pose.bash;
          const turn=Math.atan2(dx,dz)-pose.facing;
          const weight=Math.min(1,t/.22,(1-t)/.46);
          model.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*weight;
          model.position.x+=dx*reach;
          model.position.z+=dz*reach;
          model.position.y+=Math.max(0,reach)*.18;
          model.rotation.z-=dx*reach*.65;
          model.rotation.x+=dz*reach*.65;
          animating=true;
        }
      }
      if (pose.release!==undefined) {
        const t=(now-pose.release)/390;
        if (t>=1 || !motion) delete pose.release;
        else {model.position.y+=Math.sin(t*Math.PI)*.13;animating=true;}
      }
      if (pose.recoil) {
        const t=(now-pose.recoil.start-115)/300;
        if (t>=1 || !motion) pose.recoil=null;
        else {
          const push=t>0?.16*Math.sin(Math.PI*t)*(1-t):0;
          model.position.x+=pose.recoil.dx*push;
          model.position.z+=pose.recoil.dz*push;
          model.rotation.z-=pose.recoil.dx*push;
          animating=true;
        }
      }
    }
    for(let i=trails.length-1;i>=0;i--) {
      const effect=trails[i], {from,to,start}=effect.userData;
      const progress=(now-start)/400;
      if (progress>=1) {removeTrail(i);continue;}
      effect.position.lerpVectors(from,to,motion?progress:1);
      if (motion) effect.position.y+=Math.sin(progress*Math.PI)*.32;
      animating=true;
    }
    renderer.render(scene,camera);
    frame=animating?requestAnimationFrame(paint):0;
  }
  function draw(){if(!frame) paint();}
  function resize(){
    if (disposed) return;
    const w=host.clientWidth,h=host.clientHeight;
    const span=Math.max(7.55,3.53*w/h);
    camera.left=-span/2;camera.right=span/2;camera.top=span*h/w/2;camera.bottom=-camera.top;
    camera.near=.1;camera.far=30;camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);draw();onResize();
  }
  async function load() {
    await Promise.all(Object.entries(UNITS).map(async ([kind,spec])=>{
      let unit;
      try { unit=await loadFigure(spec.file); }
      catch { unit=fallback(kind);missing.push(spec.name); }
      if (disposed) return;
      const decorated=new T.Group();
      decorated.add(unit);decorate(decorated,kind);
      templates.set(kind,decorated);
    }));
    if (disposed || renderer.getContext().isContextLost()) return;
    const images={};
    for(const [kind,unit] of templates) images[kind]=portrait(renderer,unit);
    // Loss can precede the DOM event. Publish only a complete set of valid portraits.
    if (renderer.getContext().isContextLost()) return;
    Object.assign(portraits,images);
    resize();
  }
  function sync(fighters,selected,mobile) {
    for(const [id,mesh] of pieces) {
      const f=fighters.find(v=>v.id===id);
      if (f && f.hp<=0 && (mesh.userData.recoil || mesh.userData.fallAt!==undefined) && !reducedMotion.matches) {
        mesh.userData.fallAt ??= mesh.userData.recoil.start;
        continue;
      }
      if (!f || f.hp<=0 || mesh.userData.kind!==f.kind || mesh.userData.ready!==templates.has(f.kind)) {
        removePiece(id,mesh);
      }
    }
    for(const f of fighters.filter(v=>v.hp>0)) {
      let mesh=pieces.get(f.id);
      if (!mesh) {
        mesh=new T.Group();mesh.userData={kind:f.kind,ready:templates.has(f.kind)};
        const model=templates.has(f.kind)?instance(templates.get(f.kind)):fallback(f.kind);
        mesh.userData.facing=f.side==='ally'?.56:-.56;
        model.rotation.order='XZY';
        model.rotation.y=mesh.userData.facing;
        mesh.add(model);
        // A team-coloured shoulder cape follows the facing of the character.
        const cape=add(model,shield(.41,.43,f.side==='ally'?0x22645c:0x983e38),0,.49,-.18);
        cape.rotation.x=.18;
        add(model,shield(.29,.25,f.side==='ally'?0x22645c:0x983e38),.015,.51,.16);
        add(model,solid(new T.OctahedronGeometry(.045),0xffda83),.065,.59,.20);
        add(mesh,solid(base,f.side==='ally'?0x426e55:0x9a5945),0,.028,0);
        const ring=add(mesh,solid(ringGeo,0xffd268),0,.064,0);
        ring.rotation.x=-Math.PI/2;mesh.userData.ring=ring;
        scene.add(mesh);pieces.set(f.id,mesh);
      }
      if (!mobile || mesh.userData.cell===undefined || reducedMotion.matches) {
        mesh.userData.slide=null;
        mesh.position.copy(position(f.cell));
      } else if (f.cell!==mesh.userData.cell) {
        mesh.userData.slide={from:mesh.position.clone(),to:position(f.cell),start:performance.now()};
      }
      mesh.userData.cell=f.cell;
      mesh.userData.ring.visible=f.id===selected;
      mesh.userData.size=f.rank===2 ? 1.08 : 1;
      mesh.scale.setScalar(mesh.userData.size);
    }
    draw();
  }
  const paths = new T.Group();
  const strip = new T.PlaneGeometry(1, 1);
  const ink = new T.MeshBasicMaterial({color:0x243f36});
  const brick = new T.MeshBasicMaterial({color:0x8f3524});
  scene.add(paths);
  let pathKey = '';
  function markSegment(parent, material, start, length, width, angle=0) {
    const mark = new T.Mesh(strip, material);
    mark.position.z = start + length / 2;
    mark.rotation.order = 'YXZ';
    mark.rotation.y = angle;
    mark.rotation.x = -Math.PI/2;
    mark.scale.set(width, length, 1);
    parent.add(mark);
    return mark;
  }
  function path(from, to, enemySource) {
    const a = position(from), direction = position(to).sub(a);
    const length = direction.length();
    direction.normalize();
    const group = new T.Group();
    group.position.copy(a);
    group.position.y = .085;
    group.position.x += direction.z * .07;
    group.position.z -= direction.x * .07;
    group.rotation.y = Math.atan2(direction.x, direction.z);
    const end = length - .34;
    if (enemySource) {
      for (let z=.32; z<end; z+=.22) {
        markSegment(group, brick, z, Math.min(.13, end-z), .047);
      }
    } else {
      markSegment(group, ink, .32, end-.32, .052);
    }
    for (const sign of [-1,1]) {
      const tip=markSegment(group,enemySource?brick:ink,end-.11,.15,.043,sign*.65);
      tip.position.x=-sign*.045;
    }
    paths.add(group);
  }
  function intent(focus) {
    const key = focus ? [focus.unit.side,focus.unit.cell,focus.target?.cell,...focus.threats.map(f=>f.cell)].join('/') : '';
    if (key === pathKey) return;
    pathKey = key;
    paths.clear();
    if (focus?.target) path(focus.unit.cell,focus.target.cell,focus.unit.side==='enemy');
    if (focus) for (const source of focus.threats) path(source.cell,focus.unit.cell,source.side==='enemy');
    draw();
  }
  const base=new T.CylinderGeometry(.32,.37,.065,14),ringGeo=new T.RingGeometry(.33,.42,28);
  function hits(attacks,fighters) {
    const start=performance.now();
    if (!attacks.length) {
      while (trails.length) removeTrail(trails.length-1);
      for (const [id,piece] of pieces) {
        if (piece.userData.fallAt!==undefined) {removePiece(id,piece);continue;}
        delete piece.userData.release;
        piece.userData.bash=null;
        piece.userData.recoil=null;
      }
    }
    for(const hit of attacks) {
      const from=fighters.find(f=>f.id===hit.from),to=fighters.find(f=>f.id===hit.to);
      const a=position(from.cell),b=position(to.cell);
      const direction=b.clone().sub(a).normalize();
      const pose={dx:direction.x,dz:direction.z,start};
      const target=pieces.get(to.id);
      if (target) target.userData.recoil=pose;
      if (from.kind==='guard') {
        const guard=pieces.get(from.id);
        if (guard) guard.userData.bash=pose;
      } else {
        const shooter=pieces.get(from.id);
        if (shooter) shooter.userData.release=start;
        a.y=.57;b.y=.53;
        const color=from.side==='ally'?0xffcf59:0xf47759;
        const shot=from.kind==='scout'
          ? solid(new T.ConeGeometry(.055,.38,5),color)
          : solid(new T.OctahedronGeometry(.15),from.side==='ally'?0x55d2b9:0xfa89af);
        shot.userData={from:a,to:b,start};
        shot.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction);
        scene.add(shot);trails.push(shot);
      }
    }
    draw();
  }
  function point(cell) {
    const p=position(cell);p.y=.12;p.project(camera);
    const z1=position(cell);z1.z+=1.03;z1.y=.12;z1.project(camera);
    return {left:(p.x+1)*50,top:(1-p.y)*50,width:98/(camera.right-camera.left),height:Math.abs(z1.y-p.y)*50};
  }
  const observer=new ResizeObserver(resize);
  observer.observe(host);
  renderer.domElement.addEventListener('webglcontextlost',onContextLost);
  function dispose() {
    disposed=true;
    observer.disconnect();
    cancelAnimationFrame(frame);
    renderer.domElement.removeEventListener('webglcontextlost',onContextLost);
    while (trails.length) removeTrail(trails.length-1);
    renderer.dispose();
  }
  return {load,sync,hits,intent,point,portraits,missing,dispose};
}
