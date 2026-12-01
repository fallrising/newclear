import test from 'node:test';
import assert from 'node:assert/strict';
import {localAgentDesks, present} from '../src/presentation.mjs';
import {createOfficeNavigation, officeObstacles, routeBetween} from '../web/navigation.mjs';

const point = (x, z) => ({x, z});
const at = ([x, z]) => point(x, z);
const interpolate = (from, to, t) => point(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t);

const bots = ['director', 'desk-1', 'desk-2', 'desk-3'].map((seat, i) => ({
  id: `agent-${i}`, name: `Agent ${i}`, role: 'public', summary: '固定摘要', seat,
  status: 'coding', reportedStatus: 'coding', stale: false, alert: false,
  collaborators: [`agent-${[1, 0, 3, 2][i]}`],
}));
const state = bots => ({schemaVersion: 1, mode: 'live', simulated: false, serverTime: '2026-10-31T15:00:00Z', bots});

function verifyRoute(from, to, path, obstacles = officeObstacles) {
  assert.deepEqual(path.at(-1), to, `route from ${JSON.stringify(from)} to ${JSON.stringify(to)}`);
  let start = from;
  for (const end of path) {
    // Check clearances at <=1 cm intervals independently of the segment-box algorithm.
    const steps = Math.ceil(Math.hypot(end.x - start.x, end.z - start.z) / 0.01);
    assert.ok(steps > 0, 'route repeats a waypoint');
    for (let i = 0; i <= steps; i++) {
      const {x, z} = interpolate(start, end, i / steps);
      assert.ok(x >= 0.27 && x <= 23.73 && z >= 0.27 && z <= 15.73, 'route stays on the floor');
      for (const obstacle of obstacles) {
        const clearX = Math.abs(x - obstacle.x) >= obstacle.width / 2 + 0.27;
        const clearZ = Math.abs(z - obstacle.z) >= obstacle.depth / 2 + 0.27;
        assert.ok(clearX || clearZ, `route approaches ${obstacle.id} at ${x},${z}`);
      }
    }
    start = end;
  }
}

function verifyDestinations(deskBots, nav, expectedSeats, obstacles) {
  const desks = present(state(deskBots.map(bot => ({...bot, collaborators: []}))));
  const meeting = present(state(bots));
  const idle = state(bots.map(bot => ({...bot, status: 'idle', reportedStatus: 'idle'})));
  const lounge = present(idle);
  const exit = present(idle, {nightEnabled: true});
  const seats = [...new Set([desks, meeting, lounge, exit].flatMap(model => model.bots.map(bot => JSON.stringify(bot.position))))]
    .map(position => at(JSON.parse(position)));
  assert.equal(seats.length, expectedSeats);
  for (const from of seats) {
    for (const to of seats) {
      if (from !== to) verifyRoute(from, to, nav(from, to), obstacles);
    }
  }
}

test('every projected desk, meeting seat, lounge position and exit is reachable from every other one', () => {
  verifyDestinations(bots, routeBetween, 12);
});

test('expanded office routes clear the furniture for every host desk and destination', () => {
  const nav = createOfficeNavigation(localAgentDesks);
  const extraDesks = Object.keys(localAgentDesks).map((seat, i) => ({...bots[0], id: `extra-${i}`, seat}));
  verifyDestinations([...bots, ...extraDesks], nav.routeBetween, 15, [...officeObstacles, ...nav.extraObstacles]);
});

test('paths between rooms cross the two door openings', () => {
  const from = point(4, 3);
  const to = point(21, 3);
  const path = routeBetween(from, to);
  verifyRoute(from, to, path);
  const doorCrossings = [];
  let start = from;
  for (const end of path) {
    if ((start.z < 5) !== (end.z < 5)) {
      doorCrossings.push(interpolate(start, end, (5 - start.z) / (end.z - start.z)).x);
    }
    start = end;
  }
  assert.equal(doorCrossings.length, 2);
  assert.ok(doorCrossings[0] > 5.2 && doorCrossings[0] < 6.8);
  assert.ok(doorCrossings[1] > 15.2 && doorCrossings[1] < 16.8);
});

test('route takes a clear direct segment and diverts around a chair', () => {
  const target = point(10, 10);
  assert.deepEqual(routeBetween(point(12, 10), target), [target]);
  const from = point(10, 8);
  const path = routeBetween(from, target);
  assert.ok(path.length > 1, 'direct line is obstructed by a chair');
  verifyRoute(from, target, path);
});

test('rerouting while walking starts at the current interpolated position', () => {
  const from = point(4, 3);
  const to = point(23, 14);
  const initial = routeBetween(from, point(19, 2));
  verifyRoute(from, point(19, 2), initial);
  let start = from;
  for (const end of initial) {
    const current = interpolate(start, end, 0.65);
    verifyRoute(current, to, routeBetween(current, to));
    verifyRoute(end, to, routeBetween(end, to));
    verifyRoute(to, end, routeBetween(to, end));
    start = end;
  }
});

test('blocked, off-floor and invalid endpoints yield no movement', () => {
  const seat = point(4, 3);
  for (const blocked of [point(4, 2), point(1, 3), point(10, 8.68), point(0, 0), point(Infinity, 3), null]) {
    assert.deepEqual(routeBetween(seat, blocked), []);
    assert.deepEqual(routeBetween(blocked, seat), []);
  }
  assert.deepEqual(routeBetween(seat, {...seat}), []);
});
