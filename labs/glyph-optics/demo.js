import * as T from "three";
import { createGlyphKit } from "./glyph-kit.js";
import { glyphSample, makeAtlas } from "./atlas.js";

const canvas = document.querySelector("canvas");
const context = canvas.getContext("webgl2", { antialias: false });
if (!context)
  document.querySelector("#error").textContent = "此瀏覽器未支援 WebGL2。";
else start();

function start() {
  const renderer = new T.WebGLRenderer({ canvas, context, antialias: false });
  renderer.setPixelRatio(1);
  renderer.info.autoReset = false;
  const scene = new T.Scene();
  scene.background = new T.Color(0x223741);
  const camera = new T.OrthographicCamera();
  const kit = createGlyphKit({ THREE: T, seed: 31 });
  const light = new T.PointLight(new T.Color(1, 0.49, 0.16), 6);
  light.position.set(0.1, 0.9, 0.56);
  kit.setWarmLight(light);

  const parts = [];
  const scar = new Uint8Array(256);
  scar[7 * 16 + 8] = scar[8 * 16 + 8] = 1;
  const treeScar = new Uint8Array(256);
  treeScar[6 * 16 + 2] = 1;
  const empty = new Uint8Array(256);
  let damaged = true;
  function add(geometry, kind, x, y, z, parent = scene, cut = null) {
    const surface = kit.makeSurface(kind);
    const id = kit.makeIdMaterial(surface);
    // Black ID occluders still run the public discard shader, preserving holes.
    const occluder = kit.makeIdMaterial(surface);
    occluder.blending = T.CustomBlending;
    occluder.blendSrc = occluder.blendDst = T.ZeroFactor;
    // Ordinary geometry pass uses identical light, grain, mask and animation.
    const conventional = new T.ShaderMaterial({
      vertexShader: surface.vertexShader,
      fragmentShader: surface.fragmentShader,
      uniforms: surface.uniforms,
      side: surface.side,
      defines: { CONVENTIONAL: 1 },
    });
    const applyMask = (mask) => kit.setScar(surface, mask);
    const mesh = new T.Mesh(geometry, surface);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    parts.push({ mesh, kind, surface, id, occluder, conventional, cut, applyMask });
    applyMask(cut && damaged ? cut : empty);
    return mesh;
  }
  function horizontal(width, depth) {
    return new T.PlaneGeometry(width, depth).rotateX(-Math.PI / 2);
  }
  // One continuous UV chart wraps the tree from roots to crown.
  const profile = [
    [0.38, 0],
    [0.21, 0.24],
    [0.18, 1.08],
    [1.12, 0.86],
    [1.12, 1.46],
    [0.72, 1.58],
    [0.89, 1.48],
    [0.47, 2.11],
    [0.66, 1.99],
    [0.29, 2.62],
    [0.41, 2.55],
    [0.015, 3.34],
  ];
  const points = profile.map(([r, h]) => new T.Vector2(r, h));
  const treeGeometry = new T.LatheGeometry(points, 16);
  const lengths = [0];
  for (let i = 1; i < points.length; i++)
    lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]));
  const uv = treeGeometry.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setY(i, lengths[i % points.length] / lengths.at(-1));
  // Raise the canopy above an exposed trunk; retain the authored UV chart.
  const verts = treeGeometry.attributes.position;
  for (let i = 0; i < verts.count; i++) {
    const row = i % points.length;
    const lift = row >= 2 ? 0.72 : 0;
    const tier = row >= 3 ? 0.85 : 1;
    verts.setXYZ(
      i,
      verts.getX(i) * tier,
      verts.getY(i) + lift,
      verts.getZ(i) * tier,
    );
  }
  treeGeometry.computeVertexNormals();
  const tree = add(treeGeometry, "wood", -2.15, -0.06, -0.9, scene, treeScar);
  tree.rotation.y = -Math.PI / 16;
  for (let z = -2; z <= 2; z++)
    for (let x = -2; x <= 2; x++)
      add(horizontal(3.2, 2.4), "water", x * 3.2, -0.12, z * 2.4);
  let plank;
  for (let i = 0; i < 5; i++) {
    const board = add(
      horizontal(1.19, 1.6),
      "wood",
      (i - 2) * 1.25,
      0.16,
      1.25,
      scene,
      i === 1 ? scar : null,
    );
    if (i === 1) plank = board;
  }
  const coal = add(
    new T.SphereGeometry(0.25, 16, 12),
    "ember",
    light.position.x,
    light.position.y,
    light.position.z,
  );
  const actor = new T.Group();
  scene.add(actor);
  const lathe = (pts) =>
    new T.LatheGeometry(
      pts.map(([r, h]) => new T.Vector2(r, h)),
      12,
    );
  for (const side of [-1, 1]) {
    add(
      lathe([
        [0.085, 0],
        [0.09, 0.24],
      ]),
      "wood",
      side * 0.11,
      0.17,
      0,
      actor,
    );
    const arm = add(
      lathe([
        [0.075, 0],
        [0.087, 0.33],
      ]),
      "ember",
      side * 0.23,
      0.53,
      0,
      actor,
    );
    arm.rotation.z = side * 0.34;
  }
  add(
    lathe([
      [0.25, 0],
      [0.19, 0.36],
      [0.12, 0.41],
    ]),
    "ember",
    0,
    0.39,
    0,
    actor,
  );
  add(new T.SphereGeometry(0.19, 16, 12), "wood", 0, 0.97, 0, actor);
  const hat = add(
    new T.CircleGeometry(0.46, 24).rotateX(-Math.PI / 2),
    "wood",
    0,
    1.18,
    0,
    actor,
    scar,
  );
  function setScar(value) {
    damaged = value;
    for (const p of parts)
      if (p.cut) {
        p.applyMask(value ? p.cut : empty);
      }
  }
  const rt = new T.WebGLRenderTarget(1, 1);
  const screenTarget = new T.WebGLRenderTarget(1, 1);
  const post = new T.Scene(),
    postCam = new T.Camera();
  const postMat = new T.ShaderMaterial({
    uniforms: {
      picture: { value: screenTarget.texture },
      atlas: { value: makeAtlas(T) },
      size: { value: new T.Vector2() },
    },
    vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader:
      glyphSample +
      `
      uniform sampler2D picture, atlas;
      uniform vec2 size;
      void main(){
        vec2 pixel = gl_FragCoord.xy;
        vec2 center = floor(pixel / 9.) * 9. + 4.5;
        vec3 col = vec3(0.);
        for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++)
          col += texture2D(picture,(center + vec2(x,y)*3.) / size).rgb / 9.;
        float luma = dot(col,vec3(.2126,.7152,.0722));
        float stroke = ink(atlas, min(63.,floor(64. * sqrt(clamp(luma,0.,1.)))), fract(pixel / 9.));
        gl_FragColor = vec4(col * (.88 + stroke * .65),1.);
        #include <colorspace_fragment>
      }`,
  });
  post.add(new T.Mesh(new T.PlaneGeometry(2, 2), postMat));
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    rt.setSize(w, h);
    screenTarget.setSize(
      Math.max(1, Math.ceil(w / 2)),
      Math.max(1, Math.ceil(h / 2)),
    );
    postMat.uniforms.size.value.set(w, h);
    camera.left = (-3.55 * w) / h;
    camera.right = -camera.left;
    camera.top = 3.55;
    camera.bottom = -3.55;
    camera.near = 0.1;
    camera.far = 50;
    camera.updateProjectionMatrix();
  }
  const enabled = { wood: true, water: true, ember: true };
  let mode = "local",
    angle = 0,
    time = 0,
    playing = false;
  const focus = document.querySelector("#focus");
  const zoom = document.querySelector("#zoom");
  function pose(degrees, seconds) {
    const a = (degrees * Math.PI) / 180;
    actor.position.set(0.85 + 0.9 * Math.sin(seconds), 0, 1.25);
    camera.position.set(9 * Math.sin(a), 7.8, 9 * Math.cos(a));
    const target = {
      scene: [0, 1.12, 0],
      wood: [-2.15, 2, -0.9],
      water: [0.1, -0.12, 2.85],
      ember: [0.1, 0.9, 0.56],
    }[focus.value];
    camera.position.add(
      new T.Vector3(...target).sub(new T.Vector3(0, 1.12, 0)),
    );
    camera.lookAt(...target);
    camera.zoom = Number(zoom.value);
    camera.updateProjectionMatrix();
    kit.setTime(seconds);
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
  }
  function draw(path = mode, targetMesh = null) {
    renderer.info.reset();
    for (const p of parts)
      p.mesh.material =
        path === "id"
          ? targetMesh && p.mesh !== targetMesh && p.kind !== targetMesh
            ? p.occluder
            : p.id
          : path === "plain" || path === "screen" || !enabled[p.kind]
            ? p.conventional
            : p.surface;
    renderer.setRenderTarget(
      path === "id" ? rt : path === "screen" ? screenTarget : null,
    );
    const background = scene.background;
    if (path === "id") scene.background = new T.Color(0);
    renderer.render(scene, camera);
    scene.background = background;
    renderer.setRenderTarget(null);
    if (path === "screen") renderer.render(post, postCam);
  }
  function frame() {
    pose(angle, time);
    draw();
  }
  let last;
  function animate(now) {
    if (playing) {
      const dt = last === undefined ? 0 : (now - last) / 1000;
      time += dt;
      angle = (angle + dt * 12) % 360;
      range.value = angle;
      frame();
    }
    last = now;
    requestAnimationFrame(animate);
  }
  const range = document.querySelector("[type=range]");
  focus.onchange = frame;
  zoom.oninput = frame;
  range.oninput = () => {
    angle = +range.value;
    frame();
  };
  document.querySelector("select").onchange = (e) => {
    mode = e.target.value;
    frame();
  };
  document.querySelector("[type=checkbox]").onchange = (e) => {
    setScar(e.target.checked);
    frame();
  };
  document.querySelector("button").onclick = (e) => {
    playing = !playing;
    e.target.textContent = playing ? "Pause" : "Play";
  };
  for (const input of document.querySelectorAll("[data-kind]"))
    input.onchange = () => {
      enabled[input.dataset.kind] = input.checked;
      frame();
    };
  window.onresize = () => {
    resize();
    frame();
  };
  resize();
  frame();
  requestAnimationFrame(animate);
  // The harness uses the displayed meshes, camera, and the public kit's ID materials.
  if (location.search === "?verify")
    window.fixture = {
      T,
      renderer,
      camera,
      scene,
      rt,
      plank,
      hat,
      tree,
      coal,
      pose,
      draw,
      setScar,
    };
}
