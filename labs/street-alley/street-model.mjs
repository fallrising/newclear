import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const materials = new Map();
const paintedFinish=new T.MeshStandardMaterial({vertexColors:true,roughness:.84});
export function paint(color) {
  if (typeof color !== 'string') return color;
  if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: .84 }));
  return materials.get(color);
}
export function glow(color, strength = 1) {
  return new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: strength });
}
export function mesh(parent, geometry, material, x, y, z) {
  const part = new T.Mesh(geometry, paint(material));
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}
export function group(parent, x, y, z) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
export function block(parent, x,y,z, w,h,d, color) {
  return mesh(parent,new T.BoxGeometry(w,h,d),color,x,y,z);
}
export function ball(parent,x,y,z, rx,ry,rz,color) {
  const part = mesh(parent,new T.SphereGeometry(1,16,12),color,x,y,z);
  part.scale.set(rx,ry,rz);
  return part;
}
export function rod(parent,a,b,r,color,r2=r,sides=10) {
  const start = new T.Vector3(...a), end = new T.Vector3(...b);
  const delta = end.clone().sub(start);
  const mid = start.addScaledVector(delta,.5);
  const part = mesh(parent,new T.CylinderGeometry(r2,r,delta.length(),sides),color,mid.x,mid.y,mid.z);
  part.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
  return part;
}
export function ring(parent,x,y,z,r,t,color) {
  return mesh(parent,new T.TorusGeometry(r,t,8,36),color,x,y,z);
}
// Bake fixed scenery into one draw per finish. Moving parts have their own roots.
export function bake(root) {
  root.updateWorldMatrix(true,true);
  const inverse = root.matrixWorld.clone().invert();
  const batches = new Map();
  root.traverse(part => {
    if (!part.isMesh) return;
    const geometry = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    geometry.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,part.matrixWorld));
    let finish=part.material;
    if(finish.isMeshStandardMaterial && !finish.map && !finish.vertexColors &&
       finish.side===T.FrontSide && finish.emissive.getHex()===0){
      const values=new Float32Array(geometry.attributes.position.count*3);
      for(let i=0;i<values.length;i+=3)finish.color.toArray(values,i);
      geometry.setAttribute('color',new T.BufferAttribute(values,3));
      finish=paintedFinish;
    }
    if (!batches.has(finish)) batches.set(finish,[]);
    batches.get(finish).push(geometry);
    part.geometry.dispose();
  });
  root.clear();
  for (const [material, geometries] of batches) {
    root.add(new T.Mesh(mergeGeometries(geometries),material));
    geometries.forEach(g => g.dispose());
  }
}
export function graphic(w,h,draw) {
  const canvas = document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  draw(canvas.getContext('2d'));
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}
export function sign(parent,x,y,z,w,h,bg,ink,title,sub='') {
  const map=graphic(768,192,c=>{
    c.fillStyle=bg;c.fillRect(0,0,768,192);
    c.strokeStyle=ink;c.lineWidth=2;c.strokeRect(12,10,744,172);
    c.textAlign='center';c.fillStyle=ink;
    c.font='bold 82px serif';c.fillText(title,384,sub?106:124,706);
    if(sub){c.font='bold 23px monospace';c.fillText(sub,384,151,714);}
  });
  return mesh(parent,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z);
}
export function wheel(parent,x,y,z,r=.37) {
  const w=group(parent,x,y,z);
  ring(w,0,0,0,r,.032,'#202829');
  ring(w,0,0,0,r-.036,.014,'#bbbcb0');
  ball(w,0,0,0,.048,.048,.075,'#ada79b');
  for(let i=0;i<18;i++){
    const a=i*Math.PI/9;
    rod(w,[0,0,(i%2-.5)*.09],[Math.cos(a)*(r-.046),Math.sin(a)*(r-.046),0],.006,'#9baca6',.005,5);
  }
  block(w,r*.74,r*.29,.01,.09,.04,.025,'#edac3e');
  bake(w);
  return w;
}
export function umbrella(parent,x,y,z,r,color,tilt=0) {
  const g=group(parent,x,y,z);g.rotation.z=tilt;
  rod(g,[0,-1.32,0],[0,.12,0],.018,'#654430');
  const hook=mesh(g,new T.TorusGeometry(.074,.022,8,16,Math.PI),'#71482e',.072,-1.31,0);
  hook.rotation.z=Math.PI;
  const n=10, pos=[], uv=[];
  for(let i=0;i<n;i++){
    // The hem scallops between projecting rib tips.
    const point=(angle,radius,height)=>[Math.cos(angle)*radius,height,Math.sin(angle)*radius];
    const a=Math.PI*2*i/n, b=Math.PI*2*(i+1)/n, m=(a+b)/2;
    const A=point(a,r,-r*.44), B=point(b,r,-r*.44), M=point(m,r*.96,-r*.35);
    const U=point(a,r*.57,-r*.11), V=point(b,r*.57,-r*.11), C=[0,0,0];
    for(const tri of [[C,U,V],[U,A,M],[U,M,V],[M,B,V]]) {
      for(const v of tri){pos.push(...v);uv.push(v[0],v[2]);}
    }
    rod(g,C,U,.008,'#776f61');rod(g,U,A,.008,'#776f61');
    ball(g,...A,.018,.018,.018,'#bdab89');
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  const fabric=new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:.92});
  mesh(g,geo,fabric,0,0,0);
}
export function folded(parent,x,y,z,color,tilt=0) {
  const g=group(parent,x,y,z);g.rotation.z=tilt;
  rod(g,[0,-.8,0],[0,.2,0],.017,'#877c67');
  rod(g,[0,-.72,0],[0,-.15,0],.022,color,.105,7);
  rod(g,[0,-.15,0],[0,.015,0],.105,color,.04,7);
  rod(g,[0,-.39,0],[0,-.36,0],.071,'#594e41');
  mesh(g,new T.TorusGeometry(.062,.021,8,16,Math.PI),'#b59368',.062,.19,0);
}
export function mechanic(parent,x,z) {
  const person=group(parent,x,0,z), coat='#58685a',skin='#c89066';
  for(const s of [-1,1]){
    rod(person,[s*.14,.12,.02],[s*.12,.91,0],.096,'#3f403d',.13);
    ball(person,s*.14,.08,.08,.125,.082,.19,'#2d3230');
  }
  ball(person,0,1.18,0,.265,.4,.16,coat);
  block(person,0,1.05,.145,.34,.54,.028,'#674b39');
  block(person,0,1.17,.169,.18,.1,.015,'#9a7354');
  rod(person,[-.17,1.39,0],[-.29,.94,.13],.083,coat,.067);
  ball(person,-.29,.94,.13,.073,.085,.075,skin);
  ball(person,0,1.65,0,.145,.19,.14,skin);
  ball(person,0,1.78,-.014,.166,.094,.156,'#444a41');
  block(person,.015,1.753,.116,.27,.03,.13,'#494c40');
  ball(person,0,1.64,.13,.035,.041,.045,skin);
  for(const s of [-1,1])ball(person,s*.054,1.685,.123,.015,.014,.014,'#473c32');
  rod(person,[.19,1.39,0],[.4,1.53,.03],.089,coat,.078);
  const arm=group(parent,x+.40,1.53,z+.03);
  rod(arm,[0,0,0],[.055,.23,.012],.068,coat,.052);
  ball(arm,.06,.285,.025,.065,.093,.042,skin);
  bake(person);bake(arm);return arm;
}
