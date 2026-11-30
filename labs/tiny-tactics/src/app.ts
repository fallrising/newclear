import * as T from 'three';
import { light, loadFigure, instance, portrait } from './pieces.js';

async function start() {
  const renderer = new T.WebGLRenderer({ antialias:true, alpha:true });
  const template = await loadFigure('character-male-a.glb');
  document.querySelector('img')!.src = portrait(renderer, template);
  document.body.append(renderer.domElement);
  renderer.setSize(320, 280);
  const scene = new T.Scene();
  light(scene);
  scene.add(instance(template));
  const tile = new T.Mesh(new T.BoxGeometry(1.2,0.12,1.2), new T.MeshStandardMaterial({color:0x79aa91}));
  tile.position.y=-0.06;
  scene.add(tile);
  const camera = new T.OrthographicCamera(-1,1,0.875,-0.875,0.1,10);
  camera.position.set(1.2,1.8,2.2);
  camera.lookAt(0,0.4,0);
  renderer.render(scene,camera);
  document.querySelector('button')!.onclick = () => {
    tile.material.color.setHex(0xfbbf59);
    renderer.render(scene,camera);
    document.querySelector('output')!.textContent='已選取棋格';
  };
}
void start();
