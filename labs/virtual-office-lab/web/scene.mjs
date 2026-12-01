import * as THREE from '/vendor/three.module.js';
import {createOfficeNavigation, officeObstacles, routeBetween} from './navigation.mjs';
import {isNight, localAgentDesks} from './presentation.mjs';

const center = new THREE.Vector3(12, 0, 8);
const baseCamera = new THREE.Vector3(26, 22, 26).sub(center);
const direction = Math.atan2(baseCamera.x, baseCamera.z);
const pitch = Math.atan2(baseCamera.y, Math.hypot(baseCamera.x, baseCamera.z));
const clamp = THREE.MathUtils.clamp;
const colors = {
  director: 0xd7cadc, meeting: 0xbacfd3, work: 0xb5cabb, lounge: 0xdcb19f, coffee: 0xdfc58e,
  wood: 0xbe9470, oak: 0xdeba8f, cream: 0xf1eddd, metal: 0x4d635c, plaster: 0xf4eee2,
};
const statuses = {
  coding: [0x9bd4ac, ['01010', '10001', '10001', '01010', '00000']],
  terminal: [0xa1d8c6, ['01000', '00100', '00010', '00100', '01011']],
  browsing: [0xb6daf6, ['01110', '11011', '10101', '11011', '01110']],
  thinking: [0xddc0ec, ['00000', '00000', '10101', '00000', '00000']],
  'needs-you': [0xffc674, ['00100', '00100', '00100', '00000', '00100']],
  error: [0xff927d, ['10001', '01010', '00100', '01010', '10001']],
  idle: [0xc1cfcd, ['11111', '00010', '00100', '01000', '11111']],
  unreported: [0xbfc4c1, ['00000', '00000', '01110', '00000', '00000']],
  done: [0xffdd8f, ['00001', '00010', '10100', '01000', '00000']],
};
const agentColors = new Map([
  ['grok', 0x387d88], ['content', 0xc36d62], ['xstats', 0x54836d], ['media', 0xc28b41],
]);
const otherColors = [0x477f84, 0xb16253, 0x62789e, 0x8c6c9c, 0x698547];
const localNavigation = createOfficeNavigation(localAgentDesks);
const alertStatus = status => status === 'error' || status === 'needs-you';
const effectiveStatus = bot => {
  if (bot.unreported) return 'unreported';
  return alertStatus(bot.reportedStatus) ? bot.reportedStatus : bot.status;
};

function box(parent, color, x, y, z, width, height, depth, shadow = true) {
  const material = color?.isMaterial ? color : new THREE.MeshStandardMaterial({color, roughness: .82});
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  parent.add(mesh);
  return mesh;
}

function form(parent, geometry, color, x, y, z) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({color, roughness: .86}));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function screen(parent, x, z, color, scale = 1) {
  box(parent, colors.metal, x, .94, z, .29 * scale, .08, .27);
  box(parent, colors.metal, x, 1.08, z, .065, .27, .07);
  box(parent, 0x3c504c, x, 1.27, z, .64 * scale, .38, .08);
  const surface = new THREE.MeshBasicMaterial({color});
  box(parent, surface, x, 1.27, z + .044, .55 * scale, .29, .012, false);
  for (let i = 0; i < 3; i++) {
    box(parent, 0xf1f0d4, x - .09 * scale - i * .025, 1.34 - i * .065, z + .053, (.27 - i * .05) * scale, .017, .014, false);
  }
  box(parent, 0xe7ddd0, x, .92, z + .25, .48 * scale, .024, .17);
}

function roomWall(parent, item) {
  const {id, x, z, width, depth} = item;
  const tall = id.endsWith('-back') || id.endsWith('-left');
  let height = .28;
  if (tall) height = id.startsWith('director') ? 1.93 : 1.62;
  if (tall && id.startsWith('meeting')) {
    const glass = new THREE.MeshStandardMaterial({
      color: 0x9cc4c8, transparent: true, opacity: .31, roughness: .26, depthWrite: false,
    });
    box(parent, glass, x, height / 2, z, width, height, depth, false);
    const alongX = width > depth;
    const span = alongX ? width : depth;
    const bays = alongX ? 5 : 2;
    for (let i = 0; i <= bays; i++) {
      const offset = (span - .1) * (i / bays - .5);
      box(parent, 0x7d9692, x + (alongX ? offset : 0), height / 2, z + (alongX ? 0 : offset),
        alongX ? .10 : width, height, alongX ? depth : .10);
    }
    box(parent, 0x94aaa4, x, height / 2, z, width, .055, depth);
  } else {
    box(parent, tall ? colors.plaster : 0xe0d5c2, x, height / 2, z, width, height, depth);
  }
  box(parent, tall ? 0x9caba2 : colors.wood, x, height + .02, z, width, .045, depth);
}

function roomTable(parent, item) {
  const {id, x, z, width, depth} = item;
  const meeting = id === 'meeting-table';
  const director = id === 'director-desk';
  box(parent, meeting || director ? colors.wood : colors.oak, x, .85, z, width, .12, depth);
  for (const sign of [-1, 1]) {
    const offset = sign * (width / 2 - .18);
    box(parent, meeting ? 0x6d8780 : colors.cream, x + offset, .39, z, .14, .78, depth - .15);
  }
  if (meeting) {
    box(parent, 0x829e9d, x, .92, z, 1.9, .019, .40);
    for (const offset of [-1.4, 1.4]) {
      box(parent, colors.cream, x + offset, .928, z - .12, .32, .026, .40);
      box(parent, 0x687a80, x + offset, .946, z - .12, .24, .011, .032);
    }
  } else {
    screen(parent, x - .16, z - .15, director ? 0x668d8e : 0x527c74, 1);
    box(parent, director ? 0xb493ad : 0xe6dfcb, x + .71, .923, z + .05, .37, .026, .31);
    box(parent, 0xf2eee6, x + .7, .944, z + .07, .28, .02, .10);
  }
}

function roomChair(parent, {id, x, z, width, depth}) {
  const color = id.startsWith('meeting') ? 0x829b97 : 0x617a6e;
  box(parent, color, x, .67, z, width, .48, depth);
  box(parent, 0x9aaca0, x, .45, z, width, .095, depth);
  box(parent, colors.metal, x, .21, z, width > depth ? .09 : width, .42, depth > width ? .09 : depth);
}

function couch(parent, {x, z, width, depth}) {
  box(parent, 0x916359, x, .13, z, width - .22, .26, depth - .12);
  box(parent, 0xbf7d6a, x, .39, z, width, .35, depth);
  box(parent, 0xae6f60, x, .74, z + .38, width, .45, .34);
  for (const offset of [-1.58, 0, 1.58]) {
    box(parent, 0xce927d, x + offset, .57, z - .12, 1.51, .15, .81);
  }
  for (const offset of [-2.46, 2.46]) {
    box(parent, 0xb77564, x + offset, .63, z, .28, .37, depth);
  }
  const cushion = box(parent, 0xe3c4a0, x + 1.83, .78, z + .17, .49, .43, .22);
  cushion.rotation.z = .27;
}

function plant(parent, {x, z}) {
  form(parent, new THREE.CylinderGeometry(.31, .23, .42, 8), 0xb28770, x, .21, z);
  form(parent, new THREE.CylinderGeometry(.263, .263, .026, 8), 0x735e4e, x, .425, z);
  form(parent, new THREE.CylinderGeometry(.033, .045, .78, 6), 0x62755a, x, .77, z);
  const leaves = [[-.17, .98, -.08], [.18, .99, .02], [-.10, 1.12, .14], [.06, 1.23, -.12], [.01, 1.35, .02]];
  for (const [dx, y, dz] of leaves) {
    const leaf = form(parent, new THREE.IcosahedronGeometry(.23, 0), y > 1.1 ? 0x849f72 : 0x688d64, x + dx, y, z + dz);
    leaf.scale.set(.73, 1.25, .56);
    leaf.rotation.z = -dx * 4;
  }
}

function coffee(parent, {x, z, width, depth}) {
  box(parent, 0xc89c70, x, .44, z, width - .07, .88, depth - .07);
  box(parent, colors.cream, x, .91, z, width, .11, depth);
  for (const offset of [-.54, .52]) {
    box(parent, 0xdab28a, x + offset, .41, z + depth / 2 - .03, .96, .65, .04);
    box(parent, 0x8c755c, x + offset, .63, z + depth / 2, .28, .04, .048);
  }
  box(parent, 0x648079, x - .43, 1.18, z - .09, .66, .43, .60);
  box(parent, 0x4b615c, x - .43, 1.17, z + .22, .52, .26, .055);
  box(parent, 0xb6c4ac, x - .43, 1.36, z + .224, .52, .07, .065);
  for (const offset of [.31, .63]) {
    form(parent, new THREE.CylinderGeometry(.095, .063, .13, 8), colors.cream, x + offset, 1.03, z + .16);
  }
}

function buildOffice(scene) {
  const office = new THREE.Group();
  scene.add(office);
  box(office, 0xa58466, 12, -.34, 8, 24.44, .54, 16.44);
  box(office, 0xdacaab, 12, -.066, 8, 24.26, .16, 16.26);
  box(office, 0xe9dcc1, 12, .01, 8, 24, .054, 16);
  const plankLines = [];
  for (let z = .5; z < 16; z += .5) plankLines.push(0, .04, z, 24, .04, z);
  for (let row = 0; row < 32; row++) {
    for (let x = 1.3 + row % 3 * 1.15; x < 24; x += 3.65) {
      plankLines.push(x, .041, row * .5, x, .041, (row + 1) * .5);
    }
  }
  const seams = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(plankLines, 3));
  office.add(new THREE.LineSegments(seams, new THREE.LineBasicMaterial({color: 0xb5a991, transparent: true, opacity: .30})));

  const zones = [
    [colors.director, 4, 3, 5.94, 3.94],
    [colors.meeting, 18, 3, 9.94, 3.94],
    [colors.work, 15, 8, 14, 3.2],
    [colors.lounge, 4.65, 13, 7.3, 4],
    [colors.coffee, 20.65, 13.6, 5.4, 3.6],
  ];
  for (const [color, x, z, width, depth] of zones) {
    box(office, color, x, .047, z, width, .027, depth);
  }
  // Slim entrance thresholds and carpet trim keep the walking surface level.
  for (const x of [6, 16]) box(office, 0xb3a38b, x, .047, 5, 1.58, .027, .22);
  box(office, 0x987965, 4.65, .056, 14.81, 6.84, .017, .026);
  for (let i = 0; i < 5; i++) {
    box(office, 0xebd4ab, 19.1 + i * .82, .057, 15.18, .77, .016, .045);
  }

  const furniture = {wall: roomWall, table: roomTable, chair: roomChair, sofa: couch, plant, counter: coffee};
  for (const item of officeObstacles) furniture[item.kind](office, item);
  const extraDesks = new THREE.Group();
  extraDesks.visible = false;
  office.add(extraDesks);
  box(extraDesks, colors.work, 12.95, .047, 11.18, 9.9, .027, 3.16);
  for (const item of localNavigation.extraObstacles) furniture[item.kind](extraDesks, item);

  // The whiteboard and exit arch stay within the shared wall or floor edge.
  box(office, 0x9c8673, 4, 1.25, 1.068, 2.6, .99, .074);
  box(office, 0xf7f4e7, 4, 1.25, 1.11, 2.47, .86, .021);
  for (const [start, height, length, tint] of [
    [3.15, 1.5, .47, 0x809e93], [3.15, 1.32, .8, 0x809e93], [3.15, 1.14, .62, 0x809e93],
    [4.57, 1.36, .86, 0xc9967d], [4.57, 1.16, .64, 0xb6a3bc],
  ]) {
    box(office, tint, start, height, 1.125, length, .027, .012, false);
  }
  for (const z of [13.26, 14.74]) box(office, 0x647d71, 23.88, .69, z, .16, 1.38, .17);
  box(office, 0x647d71, 23.88, 1.38, 14, .16, .16, 1.65);
  box(office, 0xd3dcc0, 23.87, 1.53, 14, .18, .20, .58);
  box(office, 0xa59671, 23.23, .053, 14, 1.13, .036, .58);
  return extraDesks;
}

function avatarColor(id) {
  let total = 0;
  for (const char of id) total = (total + char.codePointAt(0)) % otherColors.length;
  return agentColors.get(id) ?? otherColors[total];
}

function labelPart(parent, tag, className) {
  const node = document.createElement(tag);
  node.className = className;
  parent.append(node);
  return node;
}

function makeAvatar(bot, parent, labels, selectAgent) {
  const object = new THREE.Group();
  object.rotation.y = .3;
  object.userData.agent = bot.id;
  parent.add(object);
  const tint = avatarColor(bot.id);
  const coat = new THREE.MeshStandardMaterial({color: tint, roughness: .75});
  const trim = 0xe9e9dc;
  const body = box(object, coat, 0, .59, 0, .34, .48, .29, false);
  // Keep the body and its walking pose inside navigation's .28-unit clearance.
  const arm = [-1, 1].map(side => {
    const limb = new THREE.Group();
    limb.position.set(side * .172, .73, .02);
    object.add(limb);
    box(limb, coat, 0, -.13, 0, .084, .31, .14, false);
    box(limb, trim, 0, -.29, .017, .083, .10, .11, false);
    return limb;
  });
  const foot = [-1, 1].map(side => box(object, 0x3b4e49, side * .098, .18, .033, .145, .19, .23, false));
  const head = new THREE.Group();
  head.position.y = 1.03;
  object.add(head);
  box(head, trim, 0, 0, 0, .42, .36, .35, false);
  box(head, 0x354c49, 0, 0, .179, .339, .245, .046, false);
  box(head, coat, 0, .181, -.033, .26, .038, .24, false);
  const display = new THREE.MeshBasicMaterial({color: 0x9bd4ac});
  const pixels = Array.from({length: 25}, (_, index) => box(head, display,
    (index % 5 - 2) * .041, (2 - Math.floor(index / 5)) * .037, .206, .031, .026, .013, false));
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(.27, 24), new THREE.MeshBasicMaterial({color: 0x32473e, transparent: true, opacity: .22, depthWrite: false}),
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = .076;
  object.add(disc);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(.20, .275, 24), new THREE.MeshBasicMaterial({color: 0xb75645, side: THREE.DoubleSide}),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = .079;
  object.add(ring);

  const bursts = new THREE.Group();
  const palette = [0xe3ad62, 0x81b3a5, 0xdb8d7a, 0xebdb9f];
  for (let i = 0; i < 10; i++) {
    box(bursts, new THREE.MeshBasicMaterial({color: palette[i % palette.length]}), 0, 0, 0, .072, .072, .042, false);
  }
  bursts.visible = false;
  object.add(bursts);

  const leader = labelPart(labels, 'span', 'agent-leader');
  leader.setAttribute('aria-hidden', 'true');
  const label = labelPart(labels, 'button', 'agent-label');
  label.type = 'button';
  label.dataset.agent = bot.id;
  label.setAttribute('aria-controls', 'agent-details');
  label.setAttribute('aria-expanded', 'false');
  label.addEventListener('click', () => selectAgent(bot.id, label));
  const name = labelPart(label, 'strong', 'agent-label-name');
  const state = labelPart(label, 'span', 'agent-label-state');
  const summary = labelPart(label, 'span', 'agent-label-summary');
  return {bot, object, label, leader, name, state, summary, tint, coat, body, arm, foot, head, display, pixels, ring, bursts,
    route: [], completion: null, target: undefined, labelSize: undefined};
}

function paintAvatar(avatar, bot, selected) {
  const status = effectiveStatus(bot);
  const [color, pixels] = statuses[status];
  avatar.bot = bot;
  avatar.display.color.setHex(color);
  avatar.pixels.forEach((pixel, index) => { pixel.visible = pixels[Math.floor(index / 5)][index % 5] === '1'; });
  avatar.coat.color.setHex(bot.stale || bot.unreported ? 0x96a6a0 : avatar.tint);
  highlight(avatar, selected);
  const badge = bot.stale ? `${bot.label} · 資料過期` : bot.label;
  const label = avatar.label;
  label.classList.toggle('alert', bot.alert);
  avatar.leader.classList.toggle('alert', bot.alert);
  label.dataset.zone = bot.zone;
  label.dataset.status = status;
  label.dataset.stale = String(bot.stale);
  if (avatar.name.textContent !== bot.name || avatar.state.textContent !== badge || avatar.summary.textContent !== bot.summary) {
    avatar.name.textContent = bot.name;
    avatar.state.textContent = badge;
    avatar.summary.textContent = bot.summary;
    label.setAttribute('aria-label', [bot.name, badge, bot.summary, '查看詳情'].filter(Boolean).join(' · '));
    avatar.labelSize = undefined;
  }
}

function highlight(avatar, selected) {
  const active = avatar.bot.id === selected;
  avatar.label.setAttribute('aria-expanded', String(active));
  avatar.ring.visible = active || avatar.bot.alert;
  avatar.ring.material.color.setHex(avatar.bot.alert ? 0xdb5e4d : 0x468672);
}

function setPose(avatar, clock, walking) {
  const phase = clock * (walking ? 14 : 8);
  const wave = Math.sin(phase);
  const status = effectiveStatus(avatar.bot);
  avatar.body.position.y = .59 + (walking ? Math.abs(wave) * .07 : 0);
  avatar.head.position.y = 1.03 + (walking ? Math.abs(wave) * .065 : 0);
  avatar.head.rotation.y = !walking && status === 'thinking' ? .19 + Math.sin(clock * 2.0) * .1 : 0;
  for (let i = 0; i < 2; i++) {
    const step = wave * (i === 0 ? 1 : -1);
    avatar.foot[i].position.y = .18 + (walking ? Math.max(step, 0) * .082 : 0);
    avatar.foot[i].position.z = .033 + (walking ? step * .070 : 0);
    avatar.arm[i].rotation.x = walking ? step * .25 : status === 'coding' ? -.18 + step * .07 : status === 'terminal' ? -.20 : 0;
  }
}

function neutralPose(avatar) {
  setPose(avatar, 0, false);
}

function moveAvatar(avatar, elapsed) {
  const wasMoving = avatar.route.length > 0;
  let travel = elapsed * 3.8;
  const position = avatar.object.position;
  while (avatar.route.length > 0 && travel > 0) {
    const next = avatar.route[0];
    const distance = Math.hypot(next.x - position.x, next.z - position.z);
    if (distance > 0) avatar.object.rotation.y = Math.atan2(next.x - position.x, next.z - position.z);
    if (travel >= distance) {
      position.x = next.x;
      position.z = next.z;
      avatar.route.shift();
    } else {
      position.x += (next.x - position.x) * travel / distance;
      position.z += (next.z - position.z) * travel / distance;
    }
    travel -= distance;
  }
  if (wasMoving && avatar.route.length === 0) avatar.object.rotation.y = .3;
}

function drawCompletion(avatar, elapsed) {
  const progress = (avatar.completion + elapsed) / 1.15;
  if (progress >= 1) {
    avatar.completion = null;
    avatar.bursts.visible = false;
    return;
  }
  avatar.completion += elapsed;
  avatar.bursts.visible = true;
  avatar.bursts.children.forEach((mesh, index) => {
    const angle = index * Math.PI * 2 / avatar.bursts.children.length;
    mesh.position.set(Math.sin(angle) * (.2 + progress * .72), 1.16 + Math.sin(progress * Math.PI) * (.45 + index % 4 * .12),
      Math.cos(angle) * (.2 + progress * .72));
    mesh.rotation.set(angle + progress * 5, angle, progress * 8);
    mesh.scale.setScalar(1 - progress * .7);
  });
}

function releaseMeshes(root) {
  const materials = new Set();
  root.traverse(node => {
    node.geometry?.dispose();
    if (node.material) materials.add(node.material);
  });
  for (const material of materials) material.dispose();
}

function markerRect(px, py, width, height, maxX, maxY, occupied) {
  if (width + 10 > maxX || height + 10 > maxY) return null;
  const candidates = [
    [-width / 2, -height - 10], [10, -height - 10], [-width - 10, -height - 10],
    [-width / 2, 10], [10, 10], [-width - 10, 10], [-width / 2, -2 * height - 15], [-width / 2, height + 15],
  ];
  const maxDistance = 2 * height + width / 2;
  const distanceToMarker = (x, y) => Math.hypot(x + width / 2 - px, y + height / 2 - py);
  const clear = (x, y) => occupied.every(rect => x + width + 4 <= rect.x || rect.x + rect.width + 4 <= x
    || y + height + 4 <= rect.y || rect.y + rect.height + 4 <= y);
  for (const [offsetX, offsetY] of candidates) {
    const x = clamp(Math.round(px + offsetX), 5, maxX - width - 5);
    const y = clamp(Math.round(py + offsetY), 5, maxY - height - 5);
    if (distanceToMarker(x, y) <= maxDistance && clear(x, y)) return {x, y, width, height};
  }

  // In a crowded viewport, find the nearest free position beside existing labels.
  const xs = [px - width / 2, ...occupied.flatMap(rect => [rect.x - width - 4, rect.x + rect.width + 4])];
  const ys = [py - height / 2, ...occupied.flatMap(rect => [rect.y - height - 4, rect.y + rect.height + 4])];
  let closest = null;
  let bestDistance = maxDistance;
  for (const left of xs) {
    const x = clamp(Math.round(left), 5, maxX - width - 5);
    for (const top of ys) {
      const y = clamp(Math.round(top), 5, maxY - height - 5);
      const distance = distanceToMarker(x, y);
      if (distance < bestDistance && clear(x, y)) {
        closest = {x, y, width, height};
        bestDistance = distance;
      }
    }
  }
  return closest;
}

export function createOfficeScene(stage, selectAgent) {
  const viewport = stage.querySelector('#scene-viewport');
  const message = stage.querySelector('#scene-message');
  const status = stage.querySelector('#scene-status');
  const labelNotice = stage.querySelector('#scene-label-notice');
  const controls = stage.querySelector('.camera-controls');
  const labels = stage.querySelector('#scene-labels');
  const renderer = new THREE.WebGLRenderer({antialias: true, alpha: true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  viewport.prepend(canvas);
  const scene = new THREE.Scene();
  const extraDesks = buildOffice(scene);
  const ambient = new THREE.HemisphereLight(0xfffcf4, 0x9d8b72, 2.03);
  const daylight = new THREE.DirectionalLight(0xfff0d3, 2.12);
  daylight.position.set(-5, 24, 16);
  daylight.target.position.copy(center);
  daylight.castShadow = true;
  daylight.shadow.mapSize.set(1536, 1536);
  daylight.shadow.camera.left = -18;
  daylight.shadow.camera.right = 18;
  daylight.shadow.camera.bottom = -16;
  daylight.shadow.camera.top = 16;
  daylight.shadow.camera.far = 60;
  daylight.shadow.normalBias = .018;
  daylight.shadow.bias = -.00012;
  daylight.shadow.radius = 3;
  scene.add(ambient, daylight, daylight.target);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 120);
  const target = center.clone();
  const pointerRay = new THREE.Raycaster();
  const marker = new THREE.Vector3();
  const avatars = new Map();
  const pointers = new Map();
  const listeners = new AbortController();
  const signal = listeners.signal;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let stopped = false;
  let usable = true;
  let latest;
  let selected;
  let connected = false;
  let frame;
  let clock = 0;
  let previousTime;
  let lastWidth = 0;
  let lastHeight = 0;
  let verticalSpan = 22;
  let azimuth = direction;
  let elevation = pitch;
  let zoom = 1;

  function stageState(ready, description) {
    stage.dataset.scene = ready ? 'ready' : 'unavailable';
    message.hidden = ready;
    controls.hidden = !ready;
    if (!ready) {
      labelNotice.hidden = true;
      status.textContent = description;
    }
  }

  function cancelFrame() {
    cancelAnimationFrame(frame);
    frame = undefined;
    previousTime = undefined;
  }

  function requestFrame() {
    if (usable && !stopped && !document.hidden && frame === undefined) frame = requestAnimationFrame(draw);
  }

  function arrangeCamera(width, height) {
    const aspect = width / height;
    verticalSpan = Math.max(22, 32.5 / aspect) / zoom;
    camera.top = verticalSpan / 2;
    camera.bottom = -camera.top;
    camera.right = camera.top * aspect;
    camera.left = -camera.right;
    const orbit = Math.cos(elevation) * baseCamera.length();
    camera.position.set(target.x + Math.sin(azimuth) * orbit, target.y + Math.sin(elevation) * baseCamera.length(),
      target.z + Math.cos(azimuth) * orbit);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  function placeLabels(width, height) {
    const focused = document.activeElement;
    const ordered = [...avatars.values()].sort((a, b) => Number(b.bot.alert) - Number(a.bot.alert)
      || Number(b.label === focused) - Number(a.label === focused)
      || Number(b.bot.id === selected) - Number(a.bot.id === selected));
    const occupied = [];
    let labelsHidden = false;
    for (const avatar of ordered) {
      const {object, label, leader} = avatar;
      marker.set(object.position.x, 1.48, object.position.z).project(camera);
      if (Math.abs(marker.x) > 1 || Math.abs(marker.y) > 1) {
        label.hidden = true;
        leader.hidden = true;
        labelsHidden = true;
        continue;
      }
      label.hidden = false;
      avatar.labelSize ??= {width: label.offsetWidth, height: label.offsetHeight};
      const {width: labelWidth, height: labelHeight} = avatar.labelSize;
      const px = (marker.x + 1) * width / 2;
      const py = (1 - marker.y) * height / 2;
      const rect = markerRect(px, py, labelWidth, labelHeight, width, height - 57, occupied);
      if (rect) {
        occupied.push(rect);
        label.style.transform = `translate(${rect.x}px, ${rect.y}px)`;
        marker.set(object.position.x, 1.24, object.position.z).project(camera);
        const headY = (1 - marker.y) * height / 2;
        const dx = clamp(px, rect.x + 3, rect.x + rect.width - 3) - px;
        const dy = clamp(headY, rect.y + 3, rect.y + rect.height - 3) - headY;
        leader.hidden = false;
        leader.style.width = `${Math.hypot(dx, dy)}px`;
        leader.style.transform = `translate(${px}px, ${headY}px) rotate(${Math.atan2(dy, dx)}rad)`;
      } else {
        label.hidden = true;
        leader.hidden = true;
        labelsHidden = true;
      }
    }
    if (labelNotice.hidden === labelsHidden) labelNotice.hidden = !labelsHidden;
  }

  function draw(time) {
    frame = undefined;
    if (!usable || stopped || document.hidden) return;
    const width = viewport.clientWidth;
    const height = viewport.clientHeight;
    if (!width || !height) return;
    if (lastWidth !== width || lastHeight !== height) {
      renderer.setSize(width, height, false);
      for (const avatar of avatars.values()) avatar.labelSize = undefined;
      lastWidth = width;
      lastHeight = height;
    }
    const elapsed = previousTime === undefined ? 0 : Math.min(.055, (time - previousTime) / 1000);
    previousTime = time;
    let animating = false;
    if (connected && !motion.matches) clock += elapsed;
    for (const avatar of avatars.values()) {
      if (connected && !motion.matches && avatar.bot.movable) {
        moveAvatar(avatar, elapsed);
        setPose(avatar, clock, avatar.route.length > 0);
        if (avatar.completion !== null) drawCompletion(avatar, elapsed);
        animating ||= avatar.route.length > 0 || avatar.completion !== null || ['coding', 'thinking'].includes(avatar.bot.status);
      }
      avatar.label.dataset.moving = String(connected && !motion.matches && avatar.route.length > 0);
      avatar.label.dataset.completed = String(avatar.completion !== null);
    }
    arrangeCamera(width, height);
    try {
      renderer.render(scene, camera);
    } catch (error) {
      console.error('Virtual Office scene rendering failed', error);
      usable = false;
      stageState(false, '3D 場景無法使用。');
      cancelFrame();
      return;
    }
    placeLabels(width, height);
    if (animating) requestFrame();
    else previousTime = undefined;
  }

  function setLighting(night) {
    stage.dataset.night = String(night);
    ambient.color.setHex(night ? 0xcadff1 : 0xfffcf4);
    ambient.intensity = night ? 1.22 : 2.03;
    daylight.color.setHex(night ? 0xe1ecf5 : 0xfff0d3);
    daylight.intensity = night ? .92 : 2.12;
  }

  function removeAvatar(id, avatar) {
    avatar.label.remove();
    avatar.leader.remove();
    scene.remove(avatar.object);
    releaseMeshes(avatar.object);
    avatars.delete(id);
  }

  function applySnapshot(view, {completed, reset, nightEnabled, time}) {
    if (view.connected) setLighting(nightEnabled && isNight(time));
    connected = view.connected;
    if (reset || extraDesks.visible !== view.expandedLayout) {
      for (const [id, avatar] of avatars) removeAvatar(id, avatar);
      extraDesks.visible = view.expandedLayout;
    }
    const route = extraDesks.visible ? localNavigation.routeBetween : routeBetween;
    const visible = new Set();
    for (const bot of view.bots) {
      if (!bot.position) continue;
      visible.add(bot.id);
      const [x, z] = bot.position;
      let avatar = avatars.get(bot.id);
      if (!avatar) {
        avatar = makeAvatar(bot, scene, labels, selectAgent);
        avatar.object.position.set(x, 0, z);
        avatars.set(bot.id, avatar);
      }
      const previousZone = avatar.bot.zone;
      paintAvatar(avatar, bot, selected);
      const moved = avatar.target?.x !== x || avatar.target?.z !== z;
      if (!bot.movable) {
        avatar.route = [];
        avatar.target = undefined;
        avatar.completion = null;
        avatar.bursts.visible = false;
        // Night changes only the placement of unalerted stale agents.
        // A disconnected scene retains the last rendered position.
        if (connected && bot.stale && !bot.alert && (bot.zone === 'exit' || previousZone === 'exit')) {
          avatar.object.position.set(x, 0, z);
        }
        if (connected && !bot.stale) neutralPose(avatar);
      } else {
        if (moved) {
          avatar.target = {x, z};
          avatar.route = route(avatar.object.position, avatar.target);
          if (motion.matches && avatar.route.length) {
            avatar.object.position.set(x, 0, z);
            avatar.route = [];
          }
        }
        if (completed.includes(bot.id) && !motion.matches) avatar.completion = 0;
        if (bot.status !== 'done') {
          avatar.completion = null;
          avatar.bursts.visible = false;
        }
        if (motion.matches) neutralPose(avatar);
      }
    }
    for (const [id, avatar] of avatars) {
      if (!visible.has(id)) removeAvatar(id, avatar);
    }
    requestFrame();
  }

  function resetView() {
    target.copy(center);
    azimuth = direction;
    elevation = pitch;
    zoom = 1;
  }

  function adjustZoom(factor) {
    zoom = clamp(zoom * factor, .76, 2.35);
  }

  function pan(dx, dy) {
    const step = verticalSpan / Math.max(1, lastHeight);
    target.x = clamp(target.x - (Math.cos(azimuth) * dx + Math.sin(azimuth) * dy) * step, -3, 27);
    target.z = clamp(target.z + (Math.sin(azimuth) * dx - Math.cos(azimuth) * dy) * step, -3, 19);
  }

  function pick(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointerRay.setFromCamera(new THREE.Vector2((clientX - rect.left) / rect.width * 2 - 1,
      1 - (clientY - rect.top) / rect.height * 2), camera);
    const hit = pointerRay.intersectObjects([...avatars.values()].map(avatar => avatar.object), true)[0];
    let object = hit?.object;
    while (object && !Object.hasOwn(object.userData, 'agent')) object = object.parent;
    if (object) selectAgent(object.userData.agent);
  }

  controls.addEventListener('click', event => {
    const action = event.target.closest('button')?.dataset.camera;
    if (!action) return;
    if (action === 'left') azimuth -= Math.PI / 12;
    if (action === 'right') azimuth += Math.PI / 12;
    if (action === 'closer') adjustZoom(1.2);
    if (action === 'farther') adjustZoom(1 / 1.2);
    if (action === 'reset') resetView();
    requestFrame();
  }, {signal});

  canvas.addEventListener('pointerdown', event => {
    if (pointers.size >= 2 || ![0, 2].includes(event.button)) return;
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, {x: event.clientX, y: event.clientY, travel: 0,
      pan: event.shiftKey || event.button === 2, pick: event.button === 0});
    if (pointers.size > 1) for (const pointer of pointers.values()) pointer.pick = false;
  }, {signal});
  canvas.addEventListener('pointermove', event => {
    const current = pointers.get(event.pointerId);
    if (!current) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    current.travel += Math.hypot(dx, dy);
    if (pointers.size === 2) {
      const other = [...pointers.values()].find(pointer => pointer !== current);
      const previous = Math.hypot(current.x - other.x, current.y - other.y);
      const next = Math.hypot(event.clientX - other.x, event.clientY - other.y);
      if (next > 3 && previous > 3) adjustZoom(next / previous);
      pan(dx / 2, dy / 2);
    } else if (current.pan) pan(dx, dy);
    else {
      azimuth -= dx * .009;
      elevation = clamp(elevation + dy * .006, .40, 1.31);
    }
    current.x = event.clientX;
    current.y = event.clientY;
    requestFrame();
  }, {signal});
  canvas.addEventListener('pointerup', event => {
    const pointer = pointers.get(event.pointerId);
    pointers.delete(event.pointerId);
    if (pointer?.pick && pointer.travel < 5) pick(event.clientX, event.clientY);
  }, {signal});
  canvas.addEventListener('lostpointercapture', event => pointers.delete(event.pointerId), {signal});
  canvas.addEventListener('contextmenu', event => event.preventDefault(), {signal});
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    usable = false;
    cancelFrame();
    stageState(false, '3D 場景已中斷。');
  }, {signal});
  canvas.addEventListener('webglcontextrestored', () => {
    usable = true;
    renderer.shadowMap.needsUpdate = true;
    stageState(true);
    lastWidth = 0;
    for (const avatar of avatars.values()) {
      avatar.completion = null;
      avatar.bursts.visible = false;
    }
    if (latest) applySnapshot(latest.view, {...latest.options, completed: [], reset: false});
    requestFrame();
  }, {signal});

  motion.addEventListener('change', () => {
    stage.dataset.reducedMotion = String(motion.matches);
    if (motion.matches) {
      for (const avatar of avatars.values()) {
        avatar.completion = null;
        avatar.bursts.visible = false;
        if (!connected || !avatar.bot.movable) continue;
        const to = avatar.route.at(-1);
        if (to) avatar.object.position.set(to.x, 0, to.z);
        avatar.route = [];
        neutralPose(avatar);
      }
    }
    requestFrame();
  }, {signal});
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelFrame();
    else requestFrame();
  }, {signal});

  const resizeObserver = new ResizeObserver(requestFrame);
  resizeObserver.observe(viewport);
  stage.dataset.reducedMotion = String(motion.matches);
  setLighting(false);
  stageState(true);
  requestFrame();

  return {
    update(view, options) {
      latest = {view, options};
      if (usable) applySnapshot(view, options);
    },
    select(id) {
      selected = id;
      for (const avatar of avatars.values()) highlight(avatar, selected);
      requestFrame();
    },
    dispose() {
      stopped = true;
      cancelFrame();
      listeners.abort();
      resizeObserver.disconnect();
      releaseMeshes(scene);
      renderer.dispose();
      labels.replaceChildren();
      canvas.remove();
    },
  };
}
