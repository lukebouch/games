import assert from 'node:assert/strict';
import test from 'node:test';
import { Kit, yawTo } from '../../engine/kit.ts';
import { buildLevel } from './level.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { fits } from '../../engine/body.ts';
import { newBody, step } from './physics.ts';
import { IDLE, tidy } from '../../engine/control.ts';
import { HALF, STEP_UP } from '../../engine/numbers.ts';
import { groundAt, slide, type Box, type World } from '../../engine/world.ts';

const field = (name: string) => worldOf(MAPS.findIndex(m => m.name === name));
type Point = [x: number, z: number];

// The navigation graph can find another way round a blocked landing. Walk the actual
// approach without jumping and make sure the player arrives on the intended floor.
function walk(
  w: World,
  from: [number, number, number],
  turns: Point[],
  height: number,
  { dry = false, grounded = false } = {},
) {
  const b = newBody(...from);
  assert.ok(fits(w, ...from), `${w.name} blocked start at ${from}`);
  for (const [x, z] of turns) {
    const distance = () => Math.hypot(x - b.x, z - b.z);
    const where = () => `${w.name} from ${from} towards ${x}, ${z} at ${b.x}, ${b.y}, ${b.z}`;
    for (let t = 0; t < 900 && distance() > 0.15; t++) {
      step(w, b, tidy({ ...IDLE, fwd: 1, yaw: yawTo(b.x, b.z, x, z) }));
      if (dry) assert.ok(!b.wade, where());
      if (grounded) assert.ok(b.ground, where());
    }
    assert.ok(distance() <= 0.15 && b.ground, where());
  }
  assert.ok(Math.abs(b.y - height) < 0.01, `${w.name} from ${from} landed at ${b.y} instead of ${height}`);
}

// The floor can be one step above or below the end of the stairs or ladder.
function standingAt(w: World, x: number, height: number, z: number) {
  const above = height + STEP_UP;
  const y = above + slide(w, 1, -2 * STEP_UP, x - HALF, above, z - HALF, x + HALF, above + 1, z + HALF);
  assert.ok(fits(w, x, y, z) && !fits(w, x, y - 0.01, z), `${w.name} blocked landing at ${x}, ${y}, ${z}`);
  return newBody(x, y, z);
}

test('players can climb every ladder and step off onto the intended floor', () => {
  for (const i of MAPS.keys()) {
    const w = worldOf(i);
    for (const { x0, x1, z0, z1, y0, y1, nx, nz } of w.ladders) {
      for (const offset of [0, -0.18, 0.18]) {
        const x = (x0 + x1) / 2 - nz * offset;
        const z = (z0 + z1) / 2 + nx * offset;
        const b = standingAt(w, x + nx * 0.22, y0, z + nz * 0.22);
        const input = { ...IDLE, side: -nx, fwd: nz };
        const clear = () => (x - b.x) * nx + (z - b.z) * nz >= 0.65;
        for (let t = 0; t < 900 && !clear(); t++) step(w, b, input);
        // Release the controls and let the player settle after stepping over the lip.
        for (let t = 0; t < 45; t++) step(w, b, IDLE);
        assert.ok(
          clear() && b.ground && Math.abs(b.y - y1) < 0.01,
          `${w.name} ladder at ${x}, ${z} led to ${b.y} instead of ${y1}`,
        );
      }
    }
  }
});

test('players can walk both sides of every stair flight without stopping and continue a metre past either end', t => {
  // Keep references to the steps so Kit.placed moves and turns them with the building.
  const stairs = Kit.prototype.stairs;
  const flights: [Box, Box][] = [];
  t.mock.method(Kit.prototype, 'stairs', function (this: Kit, ...args: Parameters<typeof stairs>) {
    const start = this.boxes.length;
    stairs.apply(this, args);
    if (this.boxes.length > start + 1) flights.push([this.boxes[start], this.boxes.at(-1)!]);
  });
  for (const { level } of MAPS) {
    flights.length = 0;
    const w = buildLevel(level);
    for (const [foot, head] of flights) {
      const dx = Math.sign(head.x0 - foot.x0);
      const dz = Math.sign(head.z0 - foot.z0);
      const width = dx ? foot.z1 - foot.z0 : foot.x1 - foot.x0;
      const lane = Math.max(0, Math.min(0.38, width / 2 - HALF - 0.06));
      for (const offset of [0, -lane, lane]) {
        // Start on the landing, then walk the full runout. Some routes immediately
        // continue uphill on terrain steps, as on the knoll at Mill Creek.
        const approach = 0.65;
        const landing = (b: Box, end: number) => {
          const run = dx ? b.x1 - b.x0 : b.z1 - b.z0;
          const u = end * (run / 2 + approach);
          const x = (b.x0 + b.x1) / 2 + dx * u - dz * offset;
          const z = (b.z0 + b.z1) / 2 + dz * u + dx * offset;
          return standingAt(w, x, end > 0 ? b.y1 : b.y0, z);
        };
        const a = landing(foot, -1);
        const b = landing(head, 1);
        for (const [start, end] of [
          [a, b],
          [b, a],
        ]) {
          const p = { ...start, ground: true };
          const key = dx ? 'x' : 'z';
          const s = Math.sign(end[key] - start[key]);
          const input = { ...IDLE, side: dx ? s : 0, fwd: dz ? -s : 0 };
          const short = () => (p[key] - end[key]) * s + approach < 1 - 0.02;
          for (let tick = 0; tick < 300 && short(); tick++) {
            step(w, p, input);
            assert.ok((dx ? p.vx : p.vz) * s > 0, `${w.name} stalled at ${p.x}, ${p.y}, ${p.z}`);
          }
          assert.ok(!short() && Math.abs(p.y - end.y) <= STEP_UP, `${w.name} stuck at ${p.x}, ${p.y}, ${p.z}`);
        }
      }
    }
  }
});

test('Old Town has continuous routes from the street across the plaza tower and northeast roof', () => {
  const w = field('Old Town');
  for (const s of [-1, 1]) walk(w, [-11 * s, 0, 2.4 * s], [[2.5 * s, 2.4 * s]], 5.5);
  walk(
    w,
    [35.6, 1, -31],
    [
      [35.6, -39.9],
      [44.45, -39.9],
    ],
    7,
  );
});

test('Fort Paintball has clear routes through the attic house, throne stairs and lookout crossing', () => {
  const w = field('Fort Paintball');
  walk(
    w,
    [-54, 2, -31.8],
    [
      [-47.5, -31.8],
      [-47.5, -28],
    ],
    2,
  );
  for (const s of [-1, 1]) {
    walk(
      w,
      [1.95 * s, 7.3, -3 * s],
      [
        [1.95 * s, -6.5 * s],
        [8.9 * s, -6.5 * s],
      ],
      11.3,
    );
    walk(w, [-26.5 * s, 8.3, -66], [[26.5 * s, -66]], 8.3);
  }
});

test('Mill Creek has a continuous walk up the knoll and across the bridge clear of the stairwell', () => {
  const w = field('Mill Creek');
  const roof = w.zone.y;
  const bridge = MAPS.find(m => m.name === w.name)!.level.pieces.find(p => p.piece === 'rope-bridge' && p.y === roof)!;
  walk(
    w,
    [-4, 0, -21],
    [
      [-4, bridge.z],
      [w.zone.x, bridge.z],
    ],
    roof,
    { grounded: true },
  );
  walk(w, [w.zone.x, roof, bridge.z], [[-4, bridge.z]], roof, { grounded: true });
});

test('Castle Creek players can turn onto both keep staircases from either side', () => {
  const w = field('Castle Creek');
  for (const s of [-1, 1]) {
    const climb = (x: number, z: number, turns: Point[]) =>
      walk(
        w,
        [s * x, 8, s * z],
        turns.map(([u, v]) => [s * u, s * v]),
        w.zone.y,
      );
    climb(10, 0, [
      [7.8, 0],
      [7.8, 2.2],
      [2.7, 2.2],
      [2.7, 0],
    ]);
    climb(6, -4.5, [
      [10.5, -4.5],
      [10.5, -7.5],
      [7.4, -7.5],
      [7.4, 0],
    ]);
  }
});

test('Castle Creek has room to finish the climb before turning along the battlements', () => {
  const w = field('Castle Creek');
  for (const s of [-1, 1]) {
    walk(
      w,
      [5.8 * s, 8, -24.3 * s],
      [
        [12.7 * s, -24.3 * s],
        [12.7 * s, -26.3 * s],
      ],
      12.3,
    );
    walk(
      w,
      [28.3 * s, 8, -16.7 * s],
      [
        [28.3 * s, -9.8 * s],
        [30.5 * s, -9.8 * s],
      ],
      12.3,
    );
  }
});

test('Lakeside Camp stage and lodge landings are open on both sides', () => {
  const w = field('Lakeside Camp');
  for (const s of [-1, 1]) {
    walk(w, [12 * s, 0, 104], [[4 * s, 104]], 1.2);
    walk(w, [121.95 * s, 0, 3.4], [[121.95 * s, -3]], 3);
    walk(w, [121.95 * s, 3, -3], [[121.95 * s, 3.4]], 0);
  }
});

test('Alpine Pass has clear chalet entrances and connects each col without jumping', () => {
  const w = field('Alpine Pass');
  for (const s of [-1, 1]) walk(w, [-145 * s, 1, -19.65 * s], [[-141 * s, -19.65 * s]], 1);
  for (const end of [-1, 1]) {
    for (const side of [-1, 1]) {
      const x = side * 29;
      const z = end * (side === end ? 83.5 : 95.5);
      const far = end * (side === end ? 95.5 : 83.5);
      walk(
        w,
        [x, 8, z],
        [
          [0, z],
          [0, far],
          [-side * 17, far],
        ],
        37.5,
      );
    }
  }
});

test('Harbour Town has basin exits on all four sides and a way on and off every moored boat', () => {
  const w = field('Harbour Town');
  for (const s of [-1, 1]) {
    for (let x = -72; x <= 72; x += 24) walk(w, [x, -1.3, 21 * s], [[x, 25 * s]], 0);
    walk(w, [93 * s, -1.3, 0], [[97 * s, 0]], 0);
    for (const [pier, boat, z] of [
      [-84, -81, 18.5],
      [-36, -39, 16.5],
      [36, 33, 18.5],
      [84, 87, 16.5],
    ]) {
      walk(
        w,
        [pier, 0.2, s * z],
        [
          [boat, s * z],
          [pier, s * z],
        ],
        0.2,
        { grounded: true },
      );
    }
  }
});

test('Pirate Cove has a clear walk past both sides of the mast, through the skull and into the huts', () => {
  const w = field('Pirate Cove');
  for (const s of [-1, 1]) {
    walk(w, [s * 1.9, 2.5, -2], [[s * 1.9, -11]], 4, { grounded: true });
    walk(w, [s * 1.9, 4, -11], [[s * 1.9, -2]], 2.5, { grounded: true });
    walk(w, [s * 65, 0, 16], [[s * 65, 24]], 0, { grounded: true });
  }
  walk(w, [0, 0, -26], [[0, -41]], 0, { grounded: true });
});

test('Adventure Island has open passages through the gates and over the garden terraces', () => {
  const w = field('Adventure Island');
  for (const s of [-1, 1]) {
    walk(w, [68 * s, 0, 0], [[33 * s, 0]], 0);
    walk(w, [39 * s, 0, -16], [[39 * s, 16]], 0);
  }
});

test('Lantern Express bridges and island stones can be walked both ways without wading', () => {
  const w = field('Lantern Express');
  const cross = (x: number, z: number, u: number, v: number) =>
    walk(w, [x, groundAt(w, x, z), z], [[u, v]], groundAt(w, u, v), { dry: true });
  for (const s of [-1, 1]) {
    cross(s * 81, 61, s * 81, 77);
    cross(s * 81, 77, s * 81, 61);
    cross(s * 19, 105, s * 42.5, 105);
    cross(s * 42.5, 105, s * 19, 105);
  }
});

test('Gold Rush Gulch has room at the stairheads on both sides of the creek', () => {
  const w = field('Gold Rush Gulch');
  for (const s of [-1, 1]) {
    walk(w, [-4 * s, -4, 8 * s], [[-12 * s, 8 * s]], 0);
    walk(w, [-12 * s, 0, 8 * s], [[-4 * s, 8 * s]], -4);
  }
});

test('climbing out of each Gold Rush strongroom shaft leaves a straight path to the open door', () => {
  const w = field('Gold Rush Gulch');
  for (const x of [-36, 36]) {
    for (const s of [-1, 1]) {
      const z = -13 * s;
      const exit = x + 1.85 * s;
      walk(
        w,
        [x, -4, z],
        [
          [exit, z],
          [exit, z + 4 * s],
        ],
        0,
      );
    }
  }
});

test('the four staircases in Skyline Gardens lead straight to the point, and both gardens have a route underneath', () => {
  const w = field('Skyline Gardens');
  for (const s of [-1, 1]) {
    walk(w, [s * 36, 0, 0], [[0, 0]], 4);
    walk(w, [0, 0, s * 15], [[0, 0]], 4);
    walk(
      w,
      [s * 15, 0, s * 29],
      [
        [s * 15, 0],
        [s * 15, -s * 29],
      ],
      0,
    );
    walk(w, [s * 15, -3, 0], [[-s * 15, 0]], -3);
  }
});
