import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export function light(scene) {
  scene.add(new T.HemisphereLight(0xfff8df, 0x879e99, 1.65));
  const sun = new T.DirectionalLight(0xffeed7, 2.0);
  sun.position.set(-3, 6, 4);
  scene.add(sun);
}

export async function loadFigure(file) {
  let missing;
  const manager = new T.LoadingManager();
  manager.onError = url => { missing = url; };
  const model = await new GLTFLoader(manager).loadAsync('./assets/' + file);
  if (missing) throw Error('素材遺失 ' + missing);
  const bounds = new T.Box3().setFromObject(model.scene);
  const size = bounds.getSize(new T.Vector3());
  const center = bounds.getCenter(new T.Vector3());
  model.scene.position.set(-center.x, -bounds.min.y, -center.z);
  const figure = new T.Group();
  figure.add(model.scene);
  figure.scale.setScalar(0.94 / size.y);
  return figure;
}

export function instance(template) {
  return clone(template);
}

export function portrait(renderer, template) {
  const scene = new T.Scene();
  light(scene);
  scene.add(instance(template));
  const camera = new T.OrthographicCamera(-0.61, 0.61, 0.65, -0.65, 0.1, 10);
  camera.position.set(.72, .85, 2.4);
  camera.lookAt(0, 0.58, 0);
  renderer.setSize(140, 140, false);
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL();
}
