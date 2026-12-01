import * as T from 'three';
import {group,mesh,ball,rod,ring,glow,bake} from './street-model.mjs';

export function bellMoth(scene){
  const body=group(scene,0,0,0),core=group(body,0,0,0);
  // A hollow turned-brass bell with a visible clapper, suspended between two fans.
  const profile=[[.07,.27],[.12,.22],[.145,.13],[.15,-.015],[.22,-.13],[.27,-.17],[.275,-.20],[.23,-.19],[.16,-.11],[.08,.12]];
  mesh(core,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),24), '#b48a52',0,0,0);
  ball(core,0,-.235,0,.065,.09,.06,'#705947');
  ball(core,0,.21,.045,.18,.13,.115,'#575b50');
  for(const s of [-1,1]){
    ball(core,s*.085,.222,.154,.034,.035,.021,glow('#f5ae5b',.68));
    rod(core,[s*.07,.30,0],[s*.23,.47,.03],.012,'#8e7951');
    ball(core,s*.23,.47,.03,.021,.021,.021,'#ddbe79');
  }
  bake(core);
  const wings=[-1,1].map(side=>{
    const wing=group(body,side*.09,.10,0);
    const points=[[0,.08],[.36,.41],[.86,.52],[1.02,.37],[.79,.05],[.48,-.1],[.57,-.27],[.32,-.39],[.12,-.20],[0,-.03]];
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x*side,y)));
    const paper=new T.MeshStandardMaterial({color:'#c48f61',side:T.DoubleSide});
    mesh(wing,new T.ShapeGeometry(shape),paper,0,0,0);
    for(const [x,y] of [points[1],points[2],points[4],points[6],points[7]]){
      rod(wing,[0,0,.016],[x*side,y,.016],.018,'#5e6759',.007);
    }
    const spot=ring(wing,side*.58,.18,.022,.105,.022,'#f1cb84');spot.scale.x=1.36;
    ball(wing,side*.58,.18,.026,.067,.054,.009,'#4a554f');
    bake(wing);return wing;
  });
  return {body,update(time,x,y,z,active){
    body.position.set(x,y+Math.sin(time*4)*.075,z);
    for(const [i,w] of wings.entries())w.rotation.y=(i?1:-1)*(.18+Math.sin(time*(active?13:5))*.74);
    body.rotation.z=Math.sin(time*2.7)*.10;
  }};
}
