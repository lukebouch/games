// What only Paintball's maps have, besides what engine/pieces/farmland.ts has for any.
import { C, type Kit, hash } from '../../../engine/kit.ts';
import { BOARD, MOSS, MOSS2, beam, steps } from '../../../engine/pieces/farmland.ts';
import { TIMBER, both } from '../../../engine/pieces/parts.ts';
import { choice, num, yes } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

const GRIT = '#7a7874';
const FOOT = '#65625d';
const ROCKS = ['#aeaca6', '#73706c', '#998f83', '#879096'];
const COPES = ['#5d5b58', '#87847e'];
const TUFT = '#69a743';
const SHADE = '#2d4a2a';
const VINES = ['#3f8a3e', '#3a7d3a', '#4f9e46'];
const LEAF = '#6db552';
const VINE = '#6b4a33';
const GRAPE = '#5a2a78';
const GRAPE2 = '#7c4a9e';
const TILTH = '#a38461';

/** The width of the gateway either side of its middle. */
const GATEWAY = 0.8;
/** How far a wall's end stones stand out past it. */
const END = 0.08;

type Wall = { k: Kit; h: number; seed: number };
/** A level stretch of a wall, and how far its stones stand out past either end. */
type Run = { a: number; b: number; y: number; past: [a: number, b: number] };

/** Where a wall `l` long steps with the ground, less its gateway. */
function wallRuns(k: Kit, l: number, gap: boolean): Run[] {
  const runs = steps(k, -l / 2, l / 2, 0).flatMap(([a, b, y]) => {
    if (!gap) return [[a, b, y]];
    return [
      [a, Math.min(b, -GATEWAY), y],
      [Math.max(a, GATEWAY), b, y],
    ];
  });
  return runs
    .filter(([a, b]) => b - a > 0.05)
    .map(([a, b, y]) => ({ a, b, y, past: [a === -l / 2 ? END : 0, b === l / 2 ? END : 0] }));
}

/**
 * Courses of face stones between the footing and the cope. Each stone goes right through, so it shows on both faces, and
 * they lie in a checker so the core shows between them. At the wall's ends they wrap round. `n` counts the wall's stones
 * so far, and comes back with these added.
 */
function faceStones({ k, h, seed }: Wall, { a, b, y, past: [ea, eb] }: Run, n: number) {
  // Two courses on a wall of usual height.
  const courses = Math.max(2, Math.round((h - 0.42) / 0.32));
  const ch = (h - 0.3) / courses;
  /** The bed of each stone, and the top, wander a little from the course line. */
  const wander = (salt: number) => (hash(n, salt, seed) - 0.5) * ch * 0.4;
  for (let u = a, i = 0; u < b - 0.05; i++) {
    const v = Math.min(b, u + 0.45 + hash(n, 1, seed) * 0.75);
    const e = b - v < 0.3 ? b : v;
    for (let c = i % 2; c < courses; c += 2, n++) {
      const r = hash(n, 2, seed);
      const mossy = r < 0.05;
      const x0 = Math.max(a - ea, u - (u === a ? ea * 0.5 : 0.04));
      const x1 = Math.min(b + eb, e + (e === b ? eb * 0.5 : 0.04 - r * 0.1));
      const y0 = c ? wander(3) : 0;
      const y1 = c < courses - 1 ? wander(4) : -r * 0.05;
      const rock = Math.floor(hash(n, 5, seed) * ROCKS.length);
      // Vary the stone depth with the colour so tilted neighbours never share a face.
      const d = 0.82 - (c * 0.08) / (courses - 1) + (mossy ? 0.02 : (rock - 2) * 0.01);
      k.deco(x1 - x0, ch + y1 - y0, d, mossy ? MOSS2 : ROCKS[rock], (x0 + x1) / 2, y + 0.3 + c * ch + y0, 0, {
        rz: (hash(n, 6, seed) - 0.5) * 0.1,
      });
    }
    u = e;
  }
  return n;
}

/** A cope of stones on edge, leaning this way and that, some green with moss. Counts them as the face stones are. */
function cope({ k, h, seed }: Wall, { a, b, y }: Run, n: number) {
  for (let u = a + 0.03; u < b - 0.12; n++) {
    const r = hash(n, 7, seed);
    const w = Math.min(0.34 + r * 0.34, b - 0.03 - u);
    const t = hash(n, 8, seed);
    k.deco(w, 0.24 + t * 0.2, 0.6 + r * 0.08, t > 0.9 ? MOSS : COPES[n % 2], u + w / 2, y + h - 0.1, 0, {
      rz: (hash(n, 9, seed) - 0.5) * 0.5,
    });
    u += w + 0.12 + hash(n, 10, seed) * 0.22;
  }
  return n;
}

/** Now and then a tuft of grass at the foot. */
function tufts({ k, seed }: Wall, { a, b, y }: Run, n: number) {
  for (let u = a + 1 + hash(n, 11, seed) * 2; u < b - 0.3; u += 3 + hash(n, 11, seed) * 3, n++)
    k.deco(0.32, 0.22 + hash(n, 12, seed) * 0.14, 0.08, TUFT, u, y, (hash(n, 13, seed) < 0.5 ? -1 : 1) * 0.47, {
      ry: 0.6,
      breeze: 0.5,
    });
  return n;
}

/** Gateposts, a tall stone each side, and a five-bar gate swung back against the wall. */
function gateway({ k, h, seed }: Wall) {
  const y = k.surface(0, 0);
  const s = hash(0, 5, seed) < 0.5 ? -1 : 1;
  for (const i of both) k.deco(0.5, h + 0.4, 0.86, ROCKS[3], i * 1.04, y - 0.05, 0, { rz: i * 0.03 });
  for (const z of [0.5, 1.9]) k.deco(0.1, 1.1, 0.1, TIMBER, 0.72, y, s * z);
  for (const j of [0.25, 0.5, 0.75, 1]) k.deco(0.06, j === 1 ? 0.12 : 0.08, 1.5, BOARD, 0.72, y + j, s * 1.2);
  beam(k, [0.72, y + 0.3, s * 0.55], [0.72, y + 1.02, s * 1.85], 0.08, BOARD, {}, 0.06);
}

/**
 * A field wall that steps with the ground. Its top is not meant to be walked along. `gap` leaves a gateway in the
 * middle, its gate swung open.
 */
piece(
  'Walls and forts',
  'ground',
  'Drystone wall',
  { l: num(10, 2, 30), h: num(1.1, 0.8, 1.6), gap: yes(false), seed: num(1, 0, 99, 1) },
  (k, { l, h, gap, seed }) => {
    const wall = { k, h, seed };
    let n = 0;
    for (const run of wallRuns(k, l, gap)) {
      const { a, b, y, past } = run;
      const m = (a + b) / 2;
      // A fractional wall end can span a step along and another across the wall. Carry the footing down both, keeping
      // the cope at its original height.
      k.off(b - a, h + 1, 0.7, GRIT, m, y - 1, 0);
      // A footing of big stones, wider than the wall, which narrows course by course to its cope.
      k.deco(b - a + past[0] + past[1], 1.3, 0.88, FOOT, m + (past[1] - past[0]) / 2, y - 1, 0);
      n = faceStones(wall, run, n);
      n = cope(wall, run, n);
      n = tufts(wall, run, n);
    }
    if (gap && l >= 3) gateway(wall);
  },
);

/**
 * Grapevines trained along a wire on posts, as crouch cover the length of the row, like a low hedge. It steps with the
 * ground as a drystone wall does.
 */
piece('Nature and rock', 'ground', 'Vine row', { l: num(5, 3, 12), seed: num(1, 0, 99, 1) }, (k, { l, seed }) => {
  // Bare earth along the row, grass between rows.
  k.tint(-Math.ceil(l / 2), -1, Math.ceil(l / 2), 1, TILTH);
  let n = 0;
  for (const [a, b, y] of steps(k, -l / 2, l / 2, 0)) {
    // The shade under the leaves is the one solid part, sunk a little so no light shows under it where the ground
    // steps.
    k.off(b - a, 1.6, 0.56, SHADE, (a + b) / 2, y - 0.5, 0);
    // The old arm the vines are trained along, on the low wire.
    k.deco(b - a, 0.09, 0.62, VINE, (a + b) / 2, y + 0.3, 0);
    // Leaves in masses along the top wire, each leaning a little, a little proud of the last or tucked behind it,
    // swaying.
    for (let u = a; u < b - 0.05; n++) {
      const v = Math.min(b, u + 1.2 + hash(n, 1, seed) * 0.8);
      const e = b - v < 0.6 ? b : v;
      const lo = 0.34 + hash(n, 2, seed) * 0.1;
      const hi = 1.16 + hash(n, 3, seed) * 0.2;
      k.deco(e - u + 0.1, hi - lo, 0.72 + (n % 3) * 0.05, VINES[n % 3], (u + e) / 2, y + lo, 0, {
        rz: (n % 2 ? 1 : -1) * (0.04 + hash(n, 6, seed) * 0.08),
        breeze: 0.2,
      });
      // On most, a big leaf turned to the sun on each side, standing out from the rest.
      if (n % 3 < 2)
        k.deco(
          0.3,
          0.3,
          0.9,
          LEAF,
          u + (e - u) * (0.3 + hash(n, 7, seed) * 0.4),
          y + hi - 0.5 - hash(n, 8, seed) * 0.2,
          0,
          { rz: Math.PI / 4, breeze: 0.35 },
        );
      u = e;
    }
    // Bunches hanging off the arm under the leaves, each right through the row so it shows on both sides.
    for (let u = a + 0.3 + hash(n, 4, seed) * 0.6; u < b - 0.2; u += 1.4 + hash(n, 5, seed) * 1, n++)
      k.deco(0.24, 0.24, 0.88, n % 2 ? GRAPE : GRAPE2, u, y + 0.2, 0, { rz: Math.PI / 4, breeze: 0.25 });
  }
  // A post at each end and none more than 2.5 apart, a wire along their tops.
  const spans = Math.ceil((l - 0.12) / 2.5);
  const top = (x: number) => [x, k.surface(x, 0) + 1.42, 0];
  for (let i = 0; i <= spans; i++) {
    const x = -l / 2 + 0.06 + (i * (l - 0.12)) / spans;
    const end = i === 0 || i === spans;
    k.deco(end ? 0.12 : 0.09, 2.47, end ? 0.12 : 0.09, TIMBER, x, k.surface(x, 0) - 1, 0);
  }
  for (let i = 0, j = 0; i < spans; i = j) {
    const at = (s: number) => top(-l / 2 + 0.06 + (s * (l - 0.12)) / spans);
    const rise = (s: number) => at(s + 1)[1] - at(s)[1];
    for (j = i + 1; j < spans && rise(j) === rise(i); j++);
    beam(k, at(i), at(j), 0.025, C.steel);
  }
});

/**
 * Creek-bank reeds and bulrushes that sway, or lily pads with a flower or two to lie on the water. Give lilies the `y`
 * of the water above the ground under them.
 */
piece('Nature and rock', 'ground', 'Reeds', { look: choice('reeds', 'reeds', 'lilies') }, (k, { look }) => {
  if (look === 'lilies') {
    for (const [x, z, w, c] of [
      [0, 0, 0.6, '#4f9a45'],
      [0.6, 0.35, 0.45, '#5aa84c'],
      [-0.65, 0.3, 0.5, '#5aa84c'],
      [0.15, -0.6, 0.42, '#4f9a45'],
      [-0.4, -0.45, 0.32, '#66b356'],
      [0.7, -0.35, 0.3, '#66b356'],
    ] as const)
      k.deco(w, 0.03, w, c, x, -0.01, z, { ry: x * 1.3 + z });
    for (const [x, z, c] of [
      [0.05, 0.05, '#fff6f2'],
      [0.6, 0.35, '#f4a9c4'],
    ] as const) {
      for (const r of [0, Math.PI / 4]) k.deco(0.24, 0.08, 0.24, c, x, 0.02, z, { ry: r });
      k.deco(0.12, 0.12, 0.12, '#ffd23a', x, 0.05, z);
    }
    k.deco(0.08, 0.14, 0.08, '#f4a9c4', -0.4, 0.02, -0.45);
    return;
  }
  for (const [x, z, w] of [
    [-0.15, 0.05, 0.6],
    [0.25, -0.2, 0.4],
  ])
    k.deco(w, 0.66, w * 0.8, '#3f7a3a', x, -0.5, z);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const r = 0.15 + (i % 3) * 0.22;
    const x = r * Math.cos(a);
    const z = r * Math.sin(a);
    const h = 1 + ((i * 7) % 5) * 0.18;
    k.deco(0.06, h + 0.5, 0.06, i % 2 ? '#5f8f3a' : '#7aa648', x, -0.5, z, { breeze: 0.2 });
    if (i % 3 === 0) k.deco(0.11, 0.3, 0.11, '#6b4226', x, h - 0.45, z, { breeze: 0.3 });
  }
  for (const [x, z, a] of [
    [-0.4, 0.2, 0.35],
    [0.45, -0.1, -0.3],
    [0.1, 0.5, 0.25],
  ])
    k.deco(0.05, 1.75, 0.14, '#6f9a3c', x, -0.65, z, { rz: a, breeze: 0.25 });
});
