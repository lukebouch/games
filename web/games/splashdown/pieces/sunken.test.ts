import assert from 'node:assert/strict';
import test from 'node:test';
import { Kit } from '../../../engine/kit.ts';
import { carried, fits } from '../../../engine/body.ts';
import { newBody, step } from '../../../engine/body.ts';
import { IDLE, tidy } from '../../../engine/control.ts';
import { HALF, STEP_UP } from '../../../engine/numbers.ts';
import { airy, overlaps, wadeDepth, type World } from '../../../engine/world.ts';
import { pieceOf } from './index.ts';

type At = readonly [x: number, y: number, z: number];
/** A piece on a level bed with the sea over it. */
function sunk(id: string, set?: Record<string, unknown>): World {
  const k = new Kit({ name: id, w: 80, d: 80 });
  pieceOf(id).build(k, set);
  k.zone(38, 0, 38, 2, 2);
  return { ...k.done(), water: [{ x0: -40, z0: -40, x1: 40, z1: 40, y: 14, deep: true }] };
}
const REACH = 21;
const CELL = 0.25;
const UP = 13;
const side = Math.round((2 * REACH) / CELL);
const tall = Math.round(UP / CELL);
const id = (i: number, j: number, n: number) => (j * side + n) * side + i;
const at = (i: number, j: number, n: number): At => [
  (i + 0.5) * CELL - REACH,
  j * CELL + 0.02,
  (n + 0.5) * CELL - REACH,
];
/**
 * Everywhere somebody can get their whole body to from open water, swimming, and walking and stepping up where there is
 * air.
 */
function explored(w: World) {
  const free = new Int8Array(side * side * tall);
  const dry = new Int8Array(free.length);
  const seen = new Uint8Array(free.length);
  const queue: [number, number, number][] = [[2, tall - 2, 2]];
  const open = (i: number, j: number, n: number) => {
    const c = id(i, j, n);
    if (!free[c]) {
      const [x, y, z] = at(i, j, n);
      free[c] = fits(w, x, y, z) ? 1 : -1;
      dry[c] = airy(w, x, y, z) ? 1 : 0;
    }
    return free[c] > 0;
  };
  open(2, tall - 2, 2);
  seen[id(2, tall - 2, 2)] = 1;
  for (let q; (q = queue.pop());) {
    const [i, j, n] = q;
    const inAir = dry[id(i, j, n)];
    // In air nobody can rise but by a step, onto something.
    const rise = !inAir ? 1 : [1, 2].some(u => u * CELL <= STEP_UP && open(i, j + u, n)) ? 1 : 0;
    for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0], ...(rise ? [[0, 1, 0]] : [])]) {
      const x = i + a;
      const y = j + b;
      const z = n + c;
      if (x < 0 || y < 0 || z < 0 || x >= side || y >= tall || z >= side || seen[id(x, y, z)] || !open(x, y, z))
        continue;
      if (inAir && b > 0) {
        const [X, Y, Z] = at(i, j, n);
        if (!overlaps(w, X - HALF - CELL, Y - STEP_UP, Z - HALF - CELL, X + HALF + CELL, Y, Z + HALF + CELL)) continue;
      }
      seen[id(x, y, z)] = 1;
      queue.push([x, y, z]);
    }
  }
  return {
    near: (x: number, y: number, z: number) => {
      for (let a = -2; a <= 2; a++) {
        for (let b = -1; b <= 2; b++) {
          for (let c = -2; c <= 2; c++) {
            const i = Math.floor((x + REACH) / CELL) + a;
            const j = Math.round(y / CELL) + b;
            const n = Math.floor((z + REACH) / CELL) + c;
            if (seen[id(i, j, n)]) return true;
          }
        }
      }
      return false;
    },
  };
}
/** Every spot in the open near a piece where air meets water sideways, or lies under it: a wall that isn't there. */
function leaks(w: World): string[] {
  const out: string[] = [];
  const S = 0.2;
  for (const a of w.airs ?? []) {
    for (let x = a.x0 - S * 1.5; x < a.x1 + S * 2; x += S) {
      for (let z = a.z0 - S * 1.5; z < a.z1 + S * 2; z += S) {
        for (let y = a.y0 + S / 2; y < a.y1 + S * 2; y += S) {
          if (!airy(w, x, y, z)) continue;
          for (const [i, j, n] of [
            [S, 0, 0],
            [-S, 0, 0],
            [0, 0, S],
            [0, 0, -S],
            [0, S, 0],
          ]) {
            const X = x + i;
            const Y = y + j;
            const Z = z + n;
            if (airy(w, X, Y, Z)) continue;
            if (
              !overlaps(
                w,
                Math.min(x, X) - 0.001,
                Math.min(y, Y) - 0.001,
                Math.min(z, Z) - 0.001,
                Math.max(x, X) + 0.001,
                Math.max(y, Y) + 0.001,
                Math.max(z, Z) + 0.001,
              )
            )
              out.push([x, y, z].map(v => v.toFixed(1)).join(', '));
          }
        }
      }
    }
  }
  return out;
}
/** Takes a block 1.8 m each way from place to place, `y` being its underside. */
function passes(w: World, way: readonly At[], size = 1.8) {
  for (let i = 1; i < way.length; i++) {
    for (
      let u = 0, a = way[i - 1], b = way[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.1);
      u <= n;
      u++
    ) {
      const [x, y, z] = [0, 1, 2].map(q => a[q] + ((b[q] - a[q]) * u) / n);
      assert.ok(
        !overlaps(w, x - size / 2, y, z - size / 2, x + size / 2, y + 1.8, z + size / 2),
        `something is in the way at ${[x, y, z].map(v => v.toFixed(1)).join(', ')}`,
      );
    }
  }
}
/** Swims to a pool from under it, up and out towards a place on the dry floor. */
function climbsOut(w: World, from: At, to: At) {
  const b = newBody(...from);
  const yaw = Math.atan2(-(to[0] - from[0]), -(to[2] - from[2]));
  for (let t = 0; t < 240; t++) {
    if (wadeDepth(w, b.x, b.y, b.z) > 0) {
      b.vx = -Math.sin(yaw) * 2;
      b.vz = -Math.cos(yaw) * 2;
      b.vy = 3;
      carried(w, b);
    } else {
      step(w, b, tidy({ ...IDLE, fwd: 1, yaw }));
    }
    if (b.ground && b.y >= to[1] - 0.05 && Math.hypot(b.x - to[0], b.z - to[2]) < 1) return;
  }
  assert.fail(`stuck at ${b.x.toFixed(1)}, ${b.y.toFixed(1)}, ${b.z.toFixed(1)}`);
}
const PIECES = [
  'drowned-temple',
  'drowned-ruins',
  'fallen-colossus',
  'sunken-galleon',
  'sunken-bomber',
  'sunken-submarine',
  'sea-lab',
];
for (const id of PIECES)
  test(`${id}: rooms of air have walls, and whatever is in it can be swum to`, () => {
    const w = sunk(id);
    const all = explored(w);
    const found = leaks(w);
    assert.equal(found.length, 0, `air meets water at ${found.slice(0, 6).join(' and ')}`);
    // The upper part of a room is over their heads, so only what has a floor under it.
    for (const a of (w.airs ?? []).filter(
      a => !w.airs!.some(o => o.y0 < a.y0 && o.y1 >= a.y0 && o.x0 < a.x1 && o.x1 > a.x0 && o.z0 < a.z1 && o.z1 > a.z0),
    )) {
      let any = false;
      for (let x = a.x0 + 0.5; x < a.x1; x += 0.5) {
        for (let z = a.z0 + 0.5; z < a.z1; z += 0.5) any ||= all.near(x, a.y0 + 0.5, z);
      }
      assert.ok(any, `no way into the air at ${a.x0}, ${a.z0}`);
    }
    for (const m of w.marks!) {
      if (m.kind === 'craft') continue;
      // A chest is solid, so they stand before its lid.
      if (m.kind === 'chest') {
        const away = 0.45 + HALF;
        const yaw = m.yaw ?? 0;
        const x = m.x + Math.sin(yaw) * away;
        const z = m.z + Math.cos(yaw) * away;
        assert.ok(overlaps(w, m.x - 0.1, m.y + 0.1, m.z - 0.1, m.x + 0.1, m.y + 0.5, m.z + 0.1), 'it is solid');
        assert.ok(
          fits(w, x, m.y + 0.02, z) && all.near(x, m.y, z),
          `no way to stand before the chest at ${m.x}, ${m.y}, ${m.z}`,
        );
        continue;
      }
      assert.ok(fits(w, m.x, m.y + 0.02, m.z), `no room for ${m.kind} at ${m.x}, ${m.y}, ${m.z}`);
      assert.ok(
        overlaps(w, m.x - 0.2, m.y - 0.12, m.z - 0.2, m.x + 0.2, m.y - 0.01, m.z + 0.2),
        `no floor under ${m.kind} at ${m.x}, ${m.y}, ${m.z}`,
      );
      assert.ok(all.near(m.x, m.y, m.z), `no way to ${m.kind} at ${m.x}, ${m.y}, ${m.z}`);
    }
  });
test('the temple: every way in is wide enough, and both pools can be climbed out of', () => {
  const w = sunk('drowned-temple');
  passes(w, [
    [0, 2.7, 13],
    [0, 2.7, 7.5],
    [1.03, 2.7, 6.6],
    [1.03, 2.7, 4],
    [0, 3.2, 2.15],
    [0, 0.1, 2.15],
    [0, 0.1, -3.9],
  ]);
  passes(w, [
    [14, 0.1, 0],
    [0, 0.1, 0],
  ]);
  passes(w, [
    [0, 9, 1.8],
    [0, 3, 1.8],
  ]);
  passes(w, [
    [-14, 3.3, 3.05],
    [-8.93, 3.3, 3.05],
    [-8.93, 3.3, 2],
    [8.93, 3.3, 2],
    [8.93, 3.3, 3.05],
    [14, 3.3, 3.05],
  ]);
  passes(w, [
    [0, 0.1, -4.4],
    [-5.9, 0.1, -4.4],
    [-5.9, 0.1, -18],
  ]);
  passes(w, [
    [-8.7, 2.7, -10.1],
    [-5.9, 2.7, -10.1],
    [-5.9, 8.6, -10.35],
  ]);
  climbsOut(w, [0, 0.4, -4], [0, 2.6, -7]);
  climbsOut(w, [-5.95, 0.4, -5.5], [-5.9, 2.6, -2.6]);
});
test('the colossus: there is room to swim under its arm', () =>
  passes(sunk('fallen-colossus'), [
    [3.65, 0.1, 4],
    [3.65, 0.1, -1.7],
    [3.65, 1.2, -3],
    [3.65, 1.2, -6],
  ]));
test('the galleon: from the break to the cabin and out of it, up to the air, and through the bow', () => {
  const w = sunk('sunken-galleon');
  passes(w, [
    [0, 0.6, 0],
    [-3, 0.6, 0.3],
    [-4.1, 0.6, 1.25],
    [-7, 0.6, 1.25],
    [-7, 0.6, 0.4],
    [-11.55, 0.6, 0],
    [-11.55, 3.5, 0],
    [-18, 3.6, 0],
  ]);
  passes(w, [
    [-11.4, 3.4, 2.3],
    [-9, 3.4, 2.3],
    [-9, 9, 2.3],
  ]);
  passes(w, [
    [-8.25, 0.6, 0],
    [-8.25, 6, 0],
  ]);
  passes(w, [
    [-4.8, 0.9, 6],
    [-4.8, 0.9, 1.6],
  ]);
  passes(w, [
    [2, 0.5, 0.2],
    [3, 0.5, 0.75],
    [7.95, 1.1, 0.75],
    [7.95, 6, 0.75],
  ]);
  climbsOut(w, [-15.1, 4, 1], [-12.6, 6, 0.6]);
});
test("the bomber: up through the bay and out by the canopy, the gunners' windows or the nose", () => {
  const w = sunk('sunken-bomber');
  passes(w, [
    [0, 0.1, 9],
    [0, 0.1, 2.45],
    [0, 2.52, 2.45],
    [0, 2.52, 5.5],
    [0, 7.5, 5.5],
  ]);
  passes(w, [
    [0, 2.52, 2.45],
    [0, 2.45, 0.2],
    [0, 2.45, -1.2],
    [0, 2.15, -1.2],
    [0, 2.15, -4.3],
    [0, 1.95, -5.1],
    [5, 1.95, -5.1],
  ]);
  passes(w, [
    [0, 1.95, -5.1],
    [-5, 1.95, -5.1],
  ]);
  passes(w, [
    [0, 2.55, 8.45],
    [-4, 2.55, 8.45],
  ]);
});
test('the submarine: down the tower, through its flooded half and out of either hole, and up into the dry half', () => {
  const w = sunk('sunken-submarine');
  passes(w, [
    [4.1, 11, -0.9],
    [4.1, 8.4, -0.72],
    [4.1, 5.8, -0.42],
    [4.1, 3, -0.3],
    [4.6, 3, 0],
    [7.6, 3, 0],
    [9.2, 3, -0.6],
    [9.2, 0.7, -0.6],
    [9.2, 0.7, -8],
  ]);
  passes(w, [
    [4.1, 3, -0.3],
    [0.95, 3, -0.3],
    [0.95, 3, 1.05],
    [0.95, 0.6, 1.05],
    [0.95, 0.6, 0.2],
    [6.3, 0.6, 0],
    [9.2, 0.6, 0],
  ]);
  passes(w, [
    [0.95, 0.6, 0.2],
    [-6.45, 0.6, 0.2],
    [-6.45, 0.6, 8],
  ]);
  passes(w, [
    [-7, 3.05, 0],
    [-5, 3.05, 0],
  ]);
  climbsOut(w, [-2.5, 0.6, 1], [-4.8, 2.9, 0.9]);
});
test('the lab: all of it can be swum under, both pools climbed out of, and every room walked to', () => {
  const w = sunk('sea-lab');
  passes(w, [
    [-20, 0.2, 0],
    [20, 0.2, 0],
  ]);
  passes(w, [
    [0, 0.2, -18],
    [0, 0.2, 18],
  ]);
  passes(w, [
    [0, 0.2, 0],
    [0, 4, 0],
  ]);
  passes(w, [
    [9.7, 0.2, 0],
    [9.7, 3.6, 0],
  ]);
  passes(w, [
    [-10.2, 3.1, 0],
    [-3, 3.1, 0],
  ]);
  passes(w, [
    [0, 3.1, -9],
    [0, 3.1, -3],
  ]);
  passes(w, [
    [0, 3.1, 3],
    [0, 3.1, 9.5],
  ]);
  passes(w, [
    [3, 3.1, 0],
    [7.4, 3.1, 0],
  ]);
  climbsOut(w, [0, 0.6, 0], [-3.4, 3, 0]);
  climbsOut(w, [9.6, 0.6, 0], [7.4, 3, 0]);
});
