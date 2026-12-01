import * as T from 'three';
import {group,mesh,block,ball,rod,ring,sign,graphic,umbrella,folded,wheel,mechanic,glow,bake} from './street-model.mjs';

export const spawn={x:-2.8,z:7.48,yaw:-.12};
const iron='#465051', trim='#b7aea0', wood='#78573d';
let seed=43812;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
function surface(base,pattern){
  const map=graphic(512,512,c=>{
    const grain=c.createImageData(512,512),rgb=[1,3,5].map(i=>parseInt(base.slice(i,i+2),16));
    for(let i=0;i<grain.data.length;i+=4){
      const offset=(random()-.5)*24;
      grain.data[i]=rgb[0]+offset;grain.data[i+1]=rgb[1]+offset;grain.data[i+2]=rgb[2]+offset;grain.data[i+3]=255;
    }
    c.putImageData(grain,0,0);
    if(pattern==='tile'){
      c.strokeStyle='#5e6762';c.lineWidth=2;
      for(let j=0;j<4;j++)for(let i=-1;i<4;i++)c.strokeRect(i*160+(j%2)*80,j*128,160,128);
    }
    if(pattern==='wall'){
      for(let i=0;i<75;i++){c.fillStyle='rgba(55,51,43,.08)';c.fillRect(random()*512,random()*512,random()*5,random()*70);}
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;
  return new T.MeshLambertMaterial({map});
}
function panel(root,x,y,z,w,h,mat,ground=false){
  const geom=new T.PlaneGeometry(w,h);
  const uv=geom.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/2.5,uv.getY(i)*h/2.5);
  const m=mesh(root,geom,mat,x,y,z);if(ground)m.rotation.x=-Math.PI/2;
}
function windowUnit(root,x,y,z,w=1.65,h=1.5){
  block(root,x,y,z,w+.14,h+.14,.14,'#525e5d');
  block(root,x,y,z+.09,w,h,.06,'#718587');
  block(root,x-w*.25,y+.04,z+.13,w*.40,h*.84,.03,'#8a9490');
  block(root,x,y,z+.17,.055,h,.055,trim);
  block(root,x,y+h*.17,z+.17,w,.047,.055,trim);
  block(root,x,y-h/2-.06,z+.1,w+.29,.11,.34,'#9b9483');
}
function cable(root,start,end,sag){
  let prev=start;
  for(let i=1;i<=12;i++){
    const t=i/12, p=start.map((v,k)=>v+(end[k]-v)*t);
    p[1]-=Math.sin(t*Math.PI)*sag;
    rod(root,prev,p,.019,'#393e3d',.019,6);prev=p;
  }
}
function puddle(root,x,z,rx,rz,color){
  const shape=new T.Shape();
  for(let i=0;i<30;i++){
    const a=2*Math.PI*i/29, f=.83+.17*Math.sin(a*3+z)+.06*Math.cos(a*7);
    const px=Math.cos(a)*f*rx,py=Math.sin(a)*rz*f;
    if(i===0)shape.moveTo(px,py);else shape.lineTo(px,py);
  }
  const p=mesh(root,new T.ShapeGeometry(shape),color,x,.023,z);p.rotation.x=-Math.PI/2;
}
function lamp(root,x,y,z){
  cable(root,[x,y+.6,z],[x,y+.1,z],0);
  mesh(root,new T.ConeGeometry(.29,.17,24),'#46534d',x,y,z);
  ball(root,x,y-.075,z,.21,.048,.21,glow('#ffe9ad',1.45));
}
function bicycle(root,x,z){
  const y=.41,r=.37, frame='#83a79e';
  wheel(root,x-.61,y,z,r);
  const rear=[x-.61,y,z],crank=[x-.04,y+.015,z],seat=[x-.17,y+.52,z],head=[x+.45,y+.54,z];
  for(const [a,b] of [[rear,seat],[rear,crank],[crank,seat],[seat,head],[head,crank]])rod(root,a,b,.032,frame);
  rod(root,head,[x+.61,y,z],.027,trim);
  rod(root,[x+.45,y+.54,z],[x+.42,y+.72,z],.023,trim);
  rod(root,[x+.42,y+.72,z-.15],[x+.42,y+.72,z+.16],.023,iron);
  ball(root,x-.19,y+.61,z,.145,.045,.082,'#4c4438');
  ring(root,x-.04,y+.015,z,.103,.015,iron);
  rod(root,[x+.03,.07,z-.13],[x+.03,.62,z-.13],.038,iron);
  return [x+.61,y,z];
}
function bench(root,x,z){
  block(root,x,.92,z,2.1,.12,.7,wood);
  for(const dx of [-.86,.86])for(const dz of [-.24,.24])block(root,x+dx,.45,z+dz,.10,.9,.09,iron);
  block(root,x,1.66,z-.28,2.02,.99,.1,'#926d49');
  for(let i=0;i<7;i++){
    const px=x-.78+i*.25, high=1.77+(i%3)*.06;
    rod(root,[px,high-.35,z-.20],[px,high,z-.20],.021,iron);
    ring(root,px,high,z-.20,.046,.014,trim);
  }
  for(const dx of [-.73,.63,.79])rod(root,[x+dx,.99,z],[x+dx,1.16,z],.064,'#9a654b');
}
export function buildStreet(scene){
  seed=43812;
  const root=group(scene,0,0,0), wall=surface('#aaa28e','wall'), pavement=surface('#949286','tile');
  const lane=surface('#687478','road');
  panel(root,0,.005,0,64,32,lane,true);
  panel(root,0,.04,6.9,37,7.3,pavement,true);
  panel(root,0,.04,-6.8,37,7.4,pavement,true);
  for(const z of [-3.1,3.23]){
    block(root,0,.047,z,39,.09,.16,'#a5a394');
    for(let x=-17;x<18;x+=1.38)block(root,x,.096,z,.018,.006,.15,'#59615d');
  }
  for(let i=0;i<39;i++)puddle(root,random()*33-16,random()*5.9-3,random()*1.7+.3,.09+random()*.32,i%3?'#798987':'#89999a');
  for(let i=0;i<20;i++)puddle(root,3+(random()-.5)*2.9,-2.8+random()*3,.18+random()*.7,.035+random()*.08,'#b4a07b');
  for(const x of [-7,1.3,9]){
    block(root,x,.055,3.01,.71,.036,.31,iron);
    for(let i=0;i<10;i++)block(root,x-.30+i*.068,.077,3.01,.029,.008,.27,'#828b83');
  }

  // Upstairs dwellings and shopfront depth give the street a continuous edge.
  for(let i=-3;i<=3;i++){
    const x=2.7+i*6.6, shade=['#ada491','#b9ac94','#939e99','#c5b99e'][(i+4)%4];
    block(root,x,5.25,-6.32,6.55,3.8,2.75,shade);
    panel(root,x,5.3,-4.93,6.51,3.57,wall);
    block(root,x,3.55,-4.88,6.62,.14,.45,'#9a9789');
    block(root,x,7.13,-6.08,6.7,.16,3.30,'#7c8079');
    for(const dx of [-1.76,.18,2])windowUnit(root,x+dx,5.49,-4.86,1.34,1.46);
    rod(root,[x-3.1,.11,-4.65],[x-3.1,7.05,-4.65],.073,'#7e877e');
    if(i!==0){
      block(root,x,1.79,-5.12,6.49,3.42,.34,shade);
      block(root,x,1.42,-4.91,5.45,2.77,.16,'#626e69');
      for(let j=0;j<22;j++)block(root,x,.12+j*.124,-4.81,5.4,.025,.048,'#828983');
      sign(root,x,3.07,-4.85,4.35,.49,'#626c62','#d6cfb2',i%2?'東成米行':'山川製冰');
    }
    if(i%2===0){
      block(root,x+1.9,4.12,-4.60,1,.48,.46,'#b1b1a3');
      for(let j=0;j<9;j++)block(root,x+1.53+j*.088,4.13,-4.35,.023,.34,.015,'#77817a');
    }
  }
  cable(root,[-16,6.8,-3.9],[14,6,-3.1],1.2);
  cable(root,[-16,6.6,-4],[14,6.1,-3.4],1.05);
  cable(root,[-9,6.9,5.8],[9,6.6,-4.4],.82);
  // Repair bay. The shutter clears a standing visitor in its centre.
  const warm=glow('#d6a467',.36);
  block(root,2.70,1.77,-8.33,6.58,3.55,.18,warm);
  for(const x of [-.48,5.88])block(root,x,1.7,-6.51,.22,3.4,3.72,'#b79a72');
  block(root,2.7,3.31,-6.62,6.55,.14,3.65,'#aba08b');
  const shutter=group(scene,0,0,0);
  block(shutter,2.7,2.88,-4.94,6.25,1.13,.14,'#6b796e');
  for(let j=0;j<10;j++)block(shutter,2.7,2.34+j*.111,-4.85,6.25,.029,.056,'#8e998a');
  block(shutter,2.7,2.29,-4.85,6.33,.095,.17,'#48594f');
  sign(root,2.7,3.85,-4.56,5.58,.85,'#374f4b','#f2d9a8','三 合 車 行','SAN HO   •   CYCLE WORKS    /    SINCE 1972');
  for(const x of [.32,4.25])lamp(root,x,2.91,-6.05);
  bench(root,4.4,-7.69);
  for(const x of [.25,1.14])ring(root,x,1.68,-8.12,.34,.031,'#514c3f');
  const axle=bicycle(root,2.62,-6.27);
  block(root,1.10,.066,-6.20,1.02,.024,1.12,'#80705b');
  for(let j=0;j<4;j++) {
    block(root,-.17, .45+j*.54,-7.4,.48,.06,1.34,wood);
    for(let i=0;i<4;i++)rod(root,[-.10,.50+j*.54,-7.9+i*.27],[-.10,.74+j*.54,-7.9+i*.27],.085,i%2?'#9b795a':'#938a71');
  }
  block(root,2.30,.98,-8.22,2.42,.09,.43,wood);
  sign(root,1.95,2.04,-8.19,1.07,.43,'#99714a','#efd3a1','補 胎');
  const shadow=graphic(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(39,44,41,.63)');g.addColorStop(.52,'rgba(39,44,41,.31)');g.addColorStop(1,'rgba(39,44,41,0)');c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const shade=new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  for(const [x,z,w,h] of [[1.15,-6.16,1.17,.77],[2.5,-6.3,2.6,.94],[4.4,-7.6,2.8,1.22],[-4.8,5.88,3.1,1.34],[.8,3.5,.75,.49]]){
    const sh=mesh(root,new T.PlaneGeometry(w,h),shade,x,.089,z);sh.rotation.x=-Math.PI/2;
  }
  const arm=mechanic(scene,1.15,-6.18);
  const light=new T.PointLight(0xffbf72,28,8,2);light.position.set(2.5,2.18,-6.65);scene.add(light);

  // Closing umbrella shop. Real stock hangs on a rail at hand/eye height.
  block(root,-2.8,1.75,10,7.8,3.5,.28,'#71827a');
  block(root,-6.30,1.75,7.76,.25,3.5,4.45,'#687c72');
  block(root,-2.74,3.23,7.24,7.36,.18,5.0,'#616d60');
  for(const x of [-6.25,.71])block(root,x,1.58,5.46,.17,3.16,.19,wood);
  block(root,-4.85,1.97,5.85,2.57,.055,.064,iron);
  for(let i=0;i<9;i++)folded(root,-5.98+i*.274,1.77,5.85,['#af6346','#526d70','#c69b58','#637761'][i%4],(i%3-1)*.067);
  umbrella(root,-4.01,2.06,5.49,.79,'#b35d44',-.21);
  umbrella(root,-5.22,2.29,5.58,.81,'#516e70',.14);
  umbrella(root,.12,2.38,5.61,.71,'#ad935e',.19);
  for(let i=0;i<5;i++)folded(root,-4.89+i*.20,1.03,7.12,'#897a5e',i*.053);
  rod(root,[-4.5,.05,7.12],[-4.5,.49,7.12],.55,'#566860',.49,20);
  block(root,-4.94,.09,5.94,2.83,.18,.59,'#765c45');
  for(const x of [-6.13,-3.56])rod(root,[x,.14,5.85],[x,2.04,5.85],.027,iron);
  // Viewed from behind the till: an inside/outside threshold, price tags and stock.
  panel(root,-2.86,.073,7.83,6.65,4.52,surface('#8b6950','tile'),true);
  block(root,-2.81,.085,5.55,6.71,.045,.11,'#aa8c63');
  block(root,-1.03,.52,5.96,1.35,1.01,.70,'#7c5c44');
  block(root,-1.03,1.05,5.96,1.43,.09,.78,'#b69771');
  for(let i=0;i<8;i++)block(root,-1.61+i*.17,.53,6.323,.018,.92,.012,'#907357');
  // Mechanical cash register, keys and a small paper roll.
  block(root,-1.11,1.18,5.99,.53,.17,.43,'#505d58');
  block(root,-1.11,1.32,5.89,.48,.21,.21,'#7f8e7c');
  block(root,-1.11,1.34,6.005,.34,.087,.018,'#344e45');
  for(let i=0;i<5;i++)for(let j=0;j<3;j++)block(root,-1.29+i*.083,1.29,6.01+j*.058,.049,.043,.039,'#d9c6a4');
  block(root,-.67,1.11,6.05,.23,.015,.29,'#e1d4b8');
  for(let i=0;i<3;i++){
    const x=-3.96-i*.41;
    rod(root,[x,1.55,5.91],[x+.02,1.44,6.01],.006,trim);
    block(root,x+.02,1.39,6.02,.09,.13,.014,'#dfc99e');
  }
  const shopSign=sign(root,-4.04,2.51,5.28,1.66,.47,'#365850','#f1d8a8','合 記 雨 具','RAIN GOODS');
  shopSign.rotation.z=.018;
  for(const x of [-4.6,-3.48])rod(root,[x,2.75,5.28],[x,3.15,5.28],.014,iron);
  // Canvas arcade parallel to the near curb, with a dry stripe beneath.
  for(let i=0;i<17;i++){
    const strip=block(root,-6.45+i*.79,3.36,4.18,.80,.056,2.89,i%2?'#a49373':'#8d8469');
    strip.rotation.x=-.13;
    block(root,-6.45+i*.79,3.08,2.79,.80,.26,.055,i%2?'#a49373':'#8d8469');
  }
  for(const x of [-6.6,.81,6.55])rod(root,[x,.04,2.84],[x,3.23,2.84],.048,iron);
  for(let i=0;i<32;i++){
    const link=ring(root,-6.49,2.77-i*.081,2.91,.052,.009,'#8e9282');
    link.rotation.y=i%2*.94;
  }
  rod(root,[-6.49,.062,2.91],[-6.49,.24,2.91],.22,iron,.32);
  // Laundrette runs between streetside doors. Port-hole drums face the crossing.
  block(root,10.06,1.77,0,.22,3.54,10.25,'#899f97');
  block(root,8.35,3.04,0,3.64,.18,10.3,'#abb8a6');
  for(const z of [-4.94,4.94]){
    for(const x of [6.65,10])block(root,x,1.57,z,.19,3.14,.20,'#5d8076');
    block(root,8.3,2.63,z,3.58,.64,.20,'#637e74');
  }
  sign(root,8.31,2.7,5.06,3.25,.65,'#afc8b7','#364e49','洗 衣 所','SELF SERVICE');
  const drums=[];
  for(const z of [-2.4,-.78,.85,2.48]){
    const machine=group(root,9.20,0,z);machine.rotation.y=-Math.PI/2;
    block(machine,0,.64,0,1.28,1.22,1.1,'#d3d5c6');
    block(machine,0,1.08,.563,1.13,.16,.03,'#879b93');
    ring(machine,0,.59,.579,.385,.055,'#a4aaa2');
    ball(machine,0,.59,.576,.35,.35,.056,'#435953');
    const drum=group(scene,8.59,.59,z);drum.rotation.y=-Math.PI/2;
    ball(drum,.11,.07,.011,.17,.1,.036,'#96b6a9');
    ball(drum,-.14,-.095,.008,.115,.08,.029,'#bea790');
    bake(drum);drums.push(drum);
  }
  for(const z of [-3.7,0,3.7]){
    block(root,8.25,2.89,z,1.04,.05,.13,glow('#e7ffdb',1));
  }
  // Weighted shop curtain and low plinths keep the accessible entrances legible.
  for(const z of [-2.4,-.8,.8,2.4])block(root,6.69,.20,z,.18,.40,1.63,'#7b9389');
  for(const z of [-3.25,0,3.25])block(root,6.69,1.92,z,.10,1.77,.11,'#627e72');
  for(let i=0;i<5;i++){
    block(root,-11+i*.32,.24,-3.55,.24,.46,.54,'#947958');
    ball(root,-11+i*.32,.67,-3.55,.21,.3,.2,'#677b58');
  }
  // Closed frontage continues around both ends of the lane when the player turns.
  for(const [x,w] of [[-11.82,10.8],[3.77,5.50],[13.46,6.42]]){
    block(root,x,3.54,8.48,w,7.05,4.92,'#93998a');
    block(root,x,1.52,5.99,w-.32,3.01,.14,'#738078');
    for(let i=0;i<20;i++)block(root,x,.14+i*.14,5.88,w-.43,.025,.054,'#8a9385');
  }
  block(root,-2.8,5.21,8.04,7.46,3.51,5.13,'#999e90');
  // The wash-house announces its function at the door, before the turn.
  ring(root,7.10,1.78,4.98,.25,.043,'#c7cdbc');
  block(root,6.86,1.90,4.95,.11,.73,.11,'#627e72');
  for(const x of [6.9,7.32])rod(root,[x,2.4,4.97],[x,1.97,4.97],.015,trim);
  const endWall=surface('#9a9080','wall');
  for(const x of [-17,17]){
    block(root,x,2.16,0,.5,4.32,11,'#999486');
    for(let j=0;j<4;j++)block(root,x,4.43+j*.55,0,.8,.42,9-j*.6,'#989381');
  }
  panel(root,-10,2.1,9.5,7,4.2,endWall);
  bake(root);
  const loose=wheel(scene,-2.16,.45,6.27);loose.rotation.y=-.28;
  bake(shutter);
  return {arm,drums,axle,loose,shutter};
}
export function makeRenderer(){
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03;
  const scene=new T.Scene();
  scene.background=new T.Color('#b6c4bf');scene.fog=new T.FogExp2('#aebbb7',.026);
  scene.add(new T.HemisphereLight('#c0d7e8','#8e8d85',1.42));
  const sun=new T.DirectionalLight('#e4edeb',1.65);sun.position.set(-5,9,4);scene.add(sun);
  return {renderer,scene};
}
export function walkable(x,z){
  const inside=(a,b,c,d)=>x>a&&x<b&&z>c&&z<d;
  const fixture=inside(-1.85,-.22,5.43,6.54)||inside(-6.34,-3.42,5.42,6.43)
    ||inside(1.70,3.49,-6.50,-6.04)||inside(.79,1.47,-6.41,-5.95)||inside(3.21,5.55,-8.19,-7.12);
  if(fixture)return false;
  return inside(-5.96,.42,5.11,9.64) || inside(-6.19,9.81,3.30,5.35)
    || inside(-12.2,6.44,-4.59,3.65) || inside(6.32,8.34,3.5,5.26)
    || inside(6.97,8.38,-5.16,5.25) || inside(-.20,8.37,-4.76,-3.44)
    || inside(-.16,5.59,-7.54,-4.32);
}
