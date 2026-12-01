import * as T from 'three';
import {lampColor} from './demo.mjs';
export function storefront(scene,box){
 const panel=(x,y,z,w,h,d,c)=>{const o=box(x,z,w,d,h,c);o.position.y=y;return o;};
 panel(0,2,7.03,8,4,.06,0x2b303a);
 for(let i=0;i<12;i++)panel(-1.5,.28+i*.19,7.10,3.5,.16,.08,i%2?0x434c5e:0x506072);
 panel(2,1.25,7.12,2,2.5,.08,0x25414a);const awning=panel(0,3.25,7.52,8.6,.15,1.15,0x8b2635);awning.rotation.x=.1;
 const c=document.createElement('canvas');c.width=512;c.height=96;const ctx=c.getContext('2d');ctx.fillStyle='#12161f';ctx.fillRect(0,0,512,96);ctx.fillStyle='#fff3d6';ctx.font='bold 58px sans-serif';ctx.fillText('夜市  /  MARKET',22,68);
 const sign=new T.Mesh(new T.PlaneGeometry(4.8,.9),new T.MeshBasicMaterial({map:new T.CanvasTexture(c)}));sign.position.set(0,3.95,7.14);scene.add(sign);
 const bulbs=[-3,0,3].map(x=>panel(x,3.07,7.8,.75,.09,.14,0xffffff));return lit=>{for(const o of bulbs)o.material.emissive.setHex(lampColor(lit));};
}
