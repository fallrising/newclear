import * as T from 'three';
import {makeRenderer, buildStreet, walkable, spawn} from './street-scene.mjs';
import {bellMoth} from './bell-moth.mjs';
import {streetSound} from './spoke-sound.mjs';

const {renderer,scene}=makeRenderer();
document.body.prepend(renderer.domElement);
const camera=new T.PerspectiveCamera(61,1,.045,70);
const street=buildStreet(scene),moth=bellMoth(scene),sound=streetSound();
const panel=document.querySelector('#panel'),start=document.querySelector('#start'),cue=document.querySelector('#cue');
const title=panel.querySelector('h1'), controls=panel.querySelector('p');
const keys=new Set(), up=new T.Vector3(0,1,0),direction=new T.Vector3(),wheelOffset=new T.Vector3();
const perch=new T.Vector3(.82,2.75,2.86), target=new T.Vector3(), mechanicLook=new T.Vector3();
const wheel=street.loose, knockPoint=new T.Vector3(), knockStart=new T.Vector3();
const finishPoint=new T.Vector3(...street.axle);
const clamp=T.MathUtils.clamp;
const controlsText='WASD 移動 · 滑鼠或方向鍵轉向 · E 互動 · M 聲音 · Esc 暫停';
let finishAudioTimer;
let phase,route,braced,still,danger,time,spin,travelled,escapeTime,endingTime,notice,noticeTime;
let previous=performance.now(),firstMouse=true,interact=false,audioOK=true,muted=false;
const locked=()=>document.pointerLockElement===renderer.domElement;
const underCover=p=>p.z>=2.78&&p.x>=-6.83&&p.x<=6.61;
const inWash=p=>p.x>=6.9&&p.z>=-4.9&&p.z<=4.85;
const distance=(p,x,z)=>Math.hypot(p.x-x,p.z-z);
function reset(){
  phase='leaving';route='';braced=false;still=danger=time=spin=travelled=escapeTime=endingTime=noticeTime=0;
  notice='';interact=false;keys.clear();cue.textContent='';clearTimeout(finishAudioTimer);
  camera.position.set(spawn.x,1.65,spawn.z);camera.rotation.set(-.018,spawn.yaw,0,'YXZ');
  moth.body.position.copy(perch);moth.body.visible=true;street.shutter.position.y=0;
  wheel.position.set(-2.43,.46,5.63);wheel.rotation.set(0,-.28,0);
  title.textContent='末班修車舖';controls.textContent=controlsText;
  start.textContent='走進街巷';panel.dataset.state='ready';
}
reset();
function say(text,seconds=1.6){notice=text;noticeTime=seconds;}
async function startAudio(){
  if(!muted)try{await sound.start();if(!locked())sound.pause();}catch{audioOK=false;}
}
start.onclick=()=>{
  if(phase==='done')reset();
  renderer.domElement.requestPointerLock()?.catch(lockError);
};
function lockError(){controls.textContent='請再次點擊以啟用滑鼠控制';}
document.addEventListener('pointerlockerror',lockError);
document.onpointerlockchange=()=>{
  keys.clear();interact=false;firstMouse=true;panel.hidden=locked();
  if(locked()){controls.textContent=controlsText;void startAudio();panel.dataset.state='playing';}
  else{
    if(phase==='done')finishAudioTimer=setTimeout(()=>{if(!locked())sound.pause();},400);
    else sound.pause();
    cue.textContent='';
    if(phase!=='done'){panel.dataset.state='paused';start.textContent='繼續';}
  }
};
onkeydown=e=>{
  if(!locked())return;
  if(e.code==='Escape'){document.exitPointerLock();return;}
  if(e.code==='KeyE'&&!e.repeat)interact=true;
  if(e.code==='KeyM'&&!e.repeat){
    muted=!muted;if(muted)sound.pause();else void startAudio();
    say(muted?'聲音關閉':'聲音開啟');
  }
  keys.add(e.code);if(e.code.startsWith('Arrow'))e.preventDefault();
};
onkeyup=e=>keys.delete(e.code);
onblur=()=>{keys.clear();if(locked())document.exitPointerLock();};
onmousemove=e=>{
  if(!locked()||phase==='fitting')return;
  // Chromium can deliver one cursor-recentring delta on entering pointer lock.
  if(firstMouse){firstMouse=false;return;}
  camera.rotation.y-=e.movementX*.002;
  camera.rotation.x=clamp(camera.rotation.x-e.movementY*.002,-1.30,1.30);
};
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}
onresize=resize;resize();

function move(dt){
  camera.rotation.y+=dt*1.65*(+keys.has('ArrowLeft')-keys.has('ArrowRight'));
  camera.rotation.x=clamp(camera.rotation.x+dt*1.24*(+keys.has('ArrowUp')-keys.has('ArrowDown')),-1.30,1.30);
  direction.set(+keys.has('KeyD')-keys.has('KeyA'),0,+keys.has('KeyS')-keys.has('KeyW'))
    .normalize().applyAxisAngle(up,camera.rotation.y).multiplyScalar(dt*2.85);
  const p=camera.position,x=p.x,z=p.z;
  if(walkable(x+direction.x,z))p.x+=direction.x;
  if(walkable(p.x,z+direction.z))p.z+=direction.z;
  return distance(p,x,z);
}
function depart(choice){
  phase='cleared';route=choice;escapeTime=0;braced=false;
  say(choice==='canvas'?'銅鈴聲移向簷角的落水管':'滾筒接住了銅鈴聲',2);
  sound.note(choice==='canvas'?882:157,.45,.08);
}
function escapeTarget(){
  return route==='canvas'?target.set(-6.48,2.18,2.91):target.set(8.82,1.71,1.3);
}
function updateEncounter(p,step,dt){
  let prompt='';
  if(phase==='leaving'&&p.z<=5.42){phase='listening';sound.note(465,.55,.13);say('輪聲一響，簷上的銅鈴展翅了',1.45);}
  if(phase==='listening'){
    const shelter=underCover(p), wash=inWash(p);
    if(wash){
      prompt='E　拉下洗衣機的啟動環';if(interact){phase='masking';route='drums';sound.note(157,.45,.08);say('滾筒加速，銅翅轉向機門');}
    }else if(shelter){
      const moving=step>dt*.15;
      if(moving){braced=false;still=0;}
      else still+=dt;
      if(interact){braced=true;still=0;sound.note(190,.16);}
      prompt=braced?'握緊輪圈　·　銅鈴正偏向滴水聲':'E　握住會響的輪圈';
      if(still>=(braced?1.35:3.1))depart('canvas');
    }
    if(!shelter&&!wash&&phase==='listening'){
      braced=false;still=0;
      danger=step>dt*.15?danger+dt:Math.max(0,danger-dt*2);
      if(danger>1.15){
        phase='dropped';escapeTime=0;knockStart.copy(wheel.position);
        knockPoint.set(clamp(p.x,-4.8,5.6),.46,4.52);
        sound.note(110,.35,.15);say('銅翅撥走了輪子',1.45);
      }
    }else danger=0;
  }else if(phase==='masking'){
    if(p.z<=-3.54)depart('drums');
    else if(!inWash(p)){phase='listening';route='';danger=0;say('滾筒聲遠了，銅翅又轉過來');}
  }else if(phase==='dropped'){
    escapeTime+=dt;
    const arc=Math.min(1,escapeTime/1.30);
    wheel.position.lerpVectors(knockStart,knockPoint,arc);
    wheel.position.y+=Math.sin(Math.PI*arc)*.89;
    if(distance(p,finishPoint.x,finishPoint.z)<2.35)prompt='前叉還空著　·　對街簷下傳來輪圈聲';
    wheel.rotation.z-=dt*5*Math.max(0,1-escapeTime);
    if(distance(p,knockPoint.x,knockPoint.z)<1.12&&escapeTime>1.3){
      prompt='E　扶起車輪';
      if(interact){phase='listening';danger=still=0;braced=false;sound.note(245,.14);}
    }
  }else if(phase==='cleared'){
    escapeTime+=dt;
    if(distance(p,finishPoint.x,finishPoint.z)<2.05){
      prompt='E　把輪軸掛上前叉';
      if(interact){phase='fitting';endingTime=0;knockStart.copy(wheel.position);sound.note(346,.22,.11);}
    }
  }
  return prompt;
}
function fit(dt){
  endingTime+=dt;
  wheel.position.lerpVectors(knockStart,finishPoint,Math.min(1,endingTime/.52));
  wheel.rotation.y*=Math.exp(-dt*12);wheel.rotation.z-=dt*(endingTime<.52?1:6);
  // Follow the work at the fork so the physical click and spin are visible.
  mechanicLook.copy(finishPoint);mechanicLook.x-=.46;mechanicLook.y+=.29;
  direction.copy(mechanicLook).sub(camera.position);
  const yaw=Math.atan2(-direction.x,-direction.z);
  camera.rotation.y+=Math.atan2(Math.sin(yaw-camera.rotation.y),Math.cos(yaw-camera.rotation.y))*(1-Math.exp(-dt*7));
  const pitch=Math.atan2(direction.y,Math.hypot(direction.x,direction.z));
  camera.rotation.x+=(pitch-camera.rotation.x)*(1-Math.exp(-dt*7));
  if(endingTime>=1.3){
    phase='done';panel.dataset.state='finished';title.textContent='車輪轉起來了';
    controls.textContent=route==='canvas'?'師傅收工了　·　簷下的鈴聲已遠':'師傅收工了　·　洗衣所仍在轉動';
    start.textContent='再走一回';sound.note(660,.30,.09);document.exitPointerLock();
  }
}
function tick(dt){
  const p=camera.position;time+=dt;noticeTime-=dt;
  const step=phase==='fitting'?0:move(dt);
  travelled+=step;
  if(phase!=='dropped'&&phase!=='fitting'&&travelled>.015){
    wheelOffset.set(.41,0,-1.85).applyAxisAngle(up,camera.rotation.y);
    // Fold the wheel alongside the player as it meets a counter, frame or shutter.
    target.set(p.x,.46,p.z);
    for(let i=1;i<=8;i++){
      const x=p.x+wheelOffset.x*i/8,z=p.z+wheelOffset.z*i/8;
      if(!walkable(x,z))break;
      target.set(x,.46,z);
    }
    wheel.position.lerp(target,1-Math.exp(-dt*14));
    spin-=step/.37;wheel.rotation.set(0,camera.rotation.y+1.18,spin,'YXZ');
  }
  const prompt=updateEncounter(p,step,dt);
  if(phase==='fitting')fit(dt);
  if(phase==='listening'){
    if(inWash(p))target.set(5.38,1.75,p.z-1.42);
    else target.set(p.x+.36,underCover(p)?1.96:1.55,p.z-(underCover(p)?2.54:.97));
  }else if(phase==='leaving')target.copy(perch);
  else if(phase==='dropped')target.set(wheel.position.x+.06,wheel.position.y+.70,wheel.position.z-.08);
  else escapeTarget();
  const body=moth.body;
  const size=phase==='leaving'?.53:1;
  body.scale.setScalar(body.scale.x+(size-body.scale.x)*(1-Math.exp(-dt*7)));
  target.y+=Math.sin(time*4)*.075;
  body.position.lerp(target,1-Math.exp(-dt*(phase==='listening'?2.4:1.7)));
  moth.update(time,phase==='listening');
  body.rotation.y=Math.atan2(p.x-body.position.x,p.z-body.position.z);
  street.arm.rotation.z=phase==='fitting'?-.68:.12+.48*Math.sin(time*4);
  for(const drum of street.drums)drum.rotateZ(dt*(route==='drums'?6:1.2));
  const pan=((body.position.x-p.x)*Math.cos(camera.rotation.y)-(body.position.z-p.z)*Math.sin(camera.rotation.y))*.42;
  sound.update(dt,time,underCover(p),clamp(1-distance(p,8.6,1)/7,0,1),step/Math.max(dt,.001),phase==='listening'||phase==='dropped',pan);
  const message=phase==='done'?'':noticeTime>0?notice:prompt||(!audioOK?'音訊無法啟用':'');
  if(cue.textContent!==message)cue.textContent=message;
  interact=false;
}
renderer.setAnimationLoop(now=>{
  const dt=clamp((now-previous)/1000,0,.24);previous=now;
  if(locked()&&phase!=='done'){
    // Small steps keep collisions stable on slower GPUs. Consume each key press once.
    let left=dt;
    while(left>.00001&&phase!=='done'){const slice=Math.min(.025,left);tick(slice);left-=slice;}
  }
  if(phase==='done'&&endingTime<3.6){
    endingTime+=dt;wheel.rotation.z-=dt*6*Math.max(0,1-(endingTime-1.3)/2.3);
    street.shutter.position.y=-Math.min(.52,(endingTime-1.3)*.52);
    street.arm.rotation.z=-.52+.37*Math.sin((endingTime-1.3)*6);
  }
  renderer.render(scene,camera);
});
