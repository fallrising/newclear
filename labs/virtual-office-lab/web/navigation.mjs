const obstacle = (id, kind, x, z, width, depth) => Object.freeze({id, kind, x, z, width, depth});
const deskObstacles = (id, x, z) => [
  obstacle(id, 'table', x, z - 1, 2.3, 0.9),
  obstacle(`${id}-chair`, 'chair', x, z + 0.68, 0.6, 0.18),
];

// These ground footprints also position the scene meshes. Chair backs leave the
// standing position in front of each seat clear for the avatar.
export const officeObstacles = Object.freeze([
  obstacle('director-back', 'wall', 4, 1, 6, 0.18),
  obstacle('director-left', 'wall', 1, 3, 0.18, 4),
  obstacle('director-right', 'wall', 7, 3, 0.18, 4),
  obstacle('director-front-left', 'wall', 3.1, 5, 4.2, 0.18),
  obstacle('director-front-right', 'wall', 6.9, 5, 0.2, 0.18),
  obstacle('meeting-back', 'wall', 18, 1, 10, 0.18),
  obstacle('meeting-left', 'wall', 13, 3, 0.18, 4),
  obstacle('meeting-right', 'wall', 23, 3, 0.18, 4),
  obstacle('meeting-front-left', 'wall', 14.1, 5, 2.2, 0.18),
  obstacle('meeting-front-right', 'wall', 19.9, 5, 6.2, 0.18),
  obstacle('director-desk', 'table', 4, 2, 2.4, 1),
  obstacle('director-chair', 'chair', 4, 3.68, 0.6, 0.18),
  obstacle('meeting-table', 'table', 18, 3, 4.4, 1.15),
  obstacle('meeting-chair-west', 'chair', 14.35, 3, 0.18, 0.6),
  obstacle('meeting-chair-northwest', 'chair', 17, 1.48, 0.6, 0.18),
  obstacle('meeting-chair-northeast', 'chair', 19, 1.48, 0.6, 0.18),
  obstacle('meeting-chair-east', 'chair', 21.65, 3, 0.18, 0.6),
  ...[10, 14, 18].flatMap((x, i) => deskObstacles(`desk-${i + 1}`, x, 8)),
  obstacle('lounge-sofa', 'sofa', 5, 13.35, 5.2, 1.1),
  obstacle('lounge-plant', 'plant', 1.8, 14.3, 0.7, 0.7),
  obstacle('coffee-counter', 'counter', 20, 13, 2.2, 1),
]);

const clearance = 0.28;
const cornerOffset = 0.02;

function intersects(from, to, box) {
  let enter = 0;
  let leave = 1;
  for (const axis of ['x', 'z']) {
    const [min, max] = box[axis];
    const start = from[axis];
    const step = to[axis] - start;
    if (step === 0) {
      if (start < min || start > max) return false;
      continue;
    }
    const a = (min - start) / step;
    const b = (max - start) / step;
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
    if (enter > leave) return false;
  }
  return true;
}

const distance = (from, to) => Math.hypot(to.x - from.x, to.z - from.z);

export function createOfficeNavigation(extraDesks = {}) {
  const extraObstacles = Object.entries(extraDesks).flatMap(([id, [x, z]]) => deskObstacles(id, x, z));
  const bounds = [...officeObstacles, ...extraObstacles].map(({x, z, width, depth}) => ({
    x: [x - width / 2 - clearance, x + width / 2 + clearance],
    z: [z - depth / 2 - clearance, z + depth / 2 + clearance],
  }));
  const visible = (from, to) => !bounds.some(box => intersects(from, to, box));
  const walkable = point => point && Number.isFinite(point.x) && Number.isFinite(point.z)
    && point.x >= clearance && point.x <= 24 - clearance
    && point.z >= clearance && point.z <= 16 - clearance
    && visible(point, point);
  const edgeLength = (from, to) => visible(from, to) ? distance(from, to) : Infinity;

  // Reuse the static visibility graph when a destination changes mid-walk.
  const corners = bounds.flatMap(({x: [left, right], z: [back, front]}) => [
    {x: left - cornerOffset, z: back - cornerOffset},
    {x: left - cornerOffset, z: front + cornerOffset},
    {x: right + cornerOffset, z: back - cornerOffset},
    {x: right + cornerOffset, z: front + cornerOffset},
  ]).filter(walkable);
  const links = corners.map(from => corners.map(to => edgeLength(from, to)));
  const graph = {visible, walkable, edgeLength, corners, links};
  return {extraObstacles, routeBetween: (from, to) => findRoute(from, to, graph)};
}

/** Return waypoints after the current position. Return [] when stationary or unreachable. */
function findRoute(from, to, {visible, walkable, edgeLength, corners, links}) {
  if (!walkable(from) || !walkable(to) || distance(from, to) === 0) return [];
  const destination = {x: to.x, z: to.z};
  if (visible(from, to)) return [destination];

  const goal = corners.length;
  const costs = [...corners.map(corner => edgeLength(from, corner)), Infinity];
  const goalLinks = corners.map(corner => edgeLength(corner, to));
  const previous = costs.map(() => -1);
  const closed = new Set();

  while (true) {
    let current = -1;
    let shortest = Infinity;
    for (let i = 0; i < costs.length; i++) {
      if (!closed.has(i) && costs[i] < shortest) {
        current = i;
        shortest = costs[i];
      }
    }
    if (current === -1) return [];
    if (current === goal) {
      const path = [destination];
      for (let i = previous[goal]; i !== -1; i = previous[i]) {
        const corner = corners[i];
        if (distance(corner, from) > 0 && distance(corner, path.at(-1)) > 0) path.push({...corner});
      }
      return path.reverse();
    }

    closed.add(current);
    for (let next = 0; next < costs.length; next++) {
      const step = next === goal ? goalLinks[current] : links[current][next];
      const cost = costs[current] + step;
      if (cost < costs[next]) {
        costs[next] = cost;
        previous[next] = current;
      }
    }
  }
}

export const {routeBetween} = createOfficeNavigation();
