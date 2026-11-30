import {createRun} from './contracts.mjs';
import * as T from 'three';
const scene=new T.Scene(), cam=new T.PerspectiveCamera(70,1,.1,100), r=new T.WebGLRenderer({antialias:true});
document.body.append(r.domElement); scene.background=new T.Color(0x97aeb3);scene.add(new T.HemisphereLight(0xffeed8,0x606677,2));
const walls=[];function box(x,z,w,d,h,color,solid=false){const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color}));m.position.set(x,h/2,z);scene.add(m);if(solid)walls.push([x,z,w/2+.3,d/2+.3]);return m;}
box(0,0,20,32,.1,0x727d80);for(const x of [-10,10])box(x,0,1,32,5,0x998877,true);for(const z of [-16,16])box(0,z,20,1,4,0xa99b88,true);box(0,0,9,14,4,0x8d8174,true);
const item=box(0,-12,1,1,1,0xffaa00);box(6,12,2,2,.2,0x22ccaa);
// Two-tone arcade threshold: decorative pieces never enter the collision list.
const darkPost=box(4.65,12,.18,.24,2.85,0x354347);
const lightPost=box(7.35,12,.18,.24,2.85,0xc2cebe);
const exitCanopy=box(6,12,3.1,.92,.16,0x7bc6b7);
exitCanopy.position.y=2.84;
// Fixed eye-height art reference only; never used for gameplay acceptance.
if(import.meta.env.DEV && location.pathname==='/reference/exit'){
 const oblique=new URLSearchParams(location.search).has('oblique');
 requestAnimationFrame(()=>{if(oblique){cam.position.set(-5.4,1.7,7.45);cam.lookAt(3,1.5,13);}else{cam.position.set(7,1.7,-3);cam.lookAt(6,1.4,12);}});
 const visible=!new URLSearchParams(location.search).has('baseline');
 for(const piece of [darkPost,lightPost,exitCanopy])piece.visible=visible;
}
const watcher=box(9,0,.8,.8,2,0x765ab4);
const scan=box(7.1,0,4.4,2,.05,0xdd7755);scan.position.y=.14;
let lost=false,alert=false;
// Opt-in contract: the public first run and its acceptance criteria stay unchanged.
const run=createRun(new URLSearchParams(location.search).get('contract'));
const relayMission=run.hasTerminal;
const terminal=relayMission?box(-6,0,1.2,1.2,1.8,0x45baff):null;
if(relayMission){const strip=box(-7.1,0,4.4,2,.05,0x45baff);strip.position.y=.14;}
function syncObjectives(){item.visible=run.next==='parcel';if(terminal)terminal.material.color.setHex(run.next==='terminal'?0x45baff:0x394354);}
const keys=new Set(),hud=document.querySelector('#hud');let done=false;
function reset(){cam.position.set(0,1.7,12);cam.rotation.set(0,0,0,'YXZ');run.reset();syncObjectives();done=false;lost=false;alert=false;watcher.material.color.setHex(0x765ab4);}reset();hud.onclick=()=>{if(done)reset();r.domElement.requestPointerLock()};onkeydown=e=>{if(!document.pointerLockElement)return;if(e.code==='Escape'){document.exitPointerLock();return;}keys.add(e.code)};onblur=()=>{keys.clear();if(document.pointerLockElement)document.exitPointerLock()};onkeyup=e=>keys.delete(e.code);document.onpointerlockchange=()=>keys.clear();onmousemove=e=>{if(document.pointerLockElement){cam.rotation.y-=e.movementX*.002;cam.rotation.x=T.MathUtils.clamp(cam.rotation.x-e.movementY*.002,-1.4,1.4)}};
// Read-only probe for deterministic browser regression tests; absent in production.
if(import.meta.env.DEV && new URLSearchParams(location.search).has('regression')) Object.defineProperty(window,'walkPosition',{get:()=>({x:cam.position.x,z:cam.position.z})});
let prev=performance.now();r.setAnimationLoop(now=>{const dt=Math.min(.04,(now-prev)/1000);prev=now;if(document.pointerLockElement&&!done){const v=new T.Vector3(+keys.has('KeyD')-keys.has('KeyA'),0,+keys.has('KeyS')-keys.has('KeyW')).normalize().applyAxisAngle(new T.Vector3(0,1,0),cam.rotation.y).multiplyScalar(dt*(keys.has('Space')?2.8:4));for(const k of ['x','z']){cam.position[k]+=v[k];if(walls.some(([x,z,w,d])=>Math.abs(cam.position.x-x)<w&&Math.abs(cam.position.z-z)<d))cam.position[k]-=v[k];}const {x,z}=cam.position;alert=x>4.5&&Math.abs(z)<6;watcher.material.color.setHex(alert?(keys.has('Space')?0x70ccff:0xff5544):0x765ab4);if(alert&&Math.abs(z)<1&&!keys.has('Space')){run.fail();lost=done=true;document.exitPointerLock();}if(x< -4.5&&Math.abs(z)<1)run.contact('terminal');if(Math.hypot(x,z+12)<1.6)run.contact('parcel');if(Math.hypot(x-6,z-12)<1.6)run.contact('exit');syncObjectives();if(run.next==='complete'){done=true;document.exitPointerLock()}}hud.textContent=lost?'失敗：進入掃描帶時未開護盾｜點擊重開':done?'完成！點擊重開':!document.pointerLockElement?'點擊開始／繼續｜WASD 移動、滑鼠轉向':alert?(keys.has('Space')?'護盾開啟｜保持按住穿過掃描帶':'守門者警戒｜按住空白鍵開護盾或退回') :run.hint;r.render(scene,cam)});function resize(){r.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}onresize=resize;resize();
