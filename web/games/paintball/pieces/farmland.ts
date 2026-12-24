// Castle Creek's countryside: fields and walls, the flock, the windmill farm, and what grows and fishes along the creek.
import { C, door, hash, win, type Kit } from '../kit.ts';
import { DARK, TIMBER, both } from './parts.ts';
import { choice, colour, num, piece, yes } from './piece.ts';

type Flags = Parameters<Kit['deco']>[7];
const STONE = '#9d9384', STONE2 = '#867c6f', STONE3 = '#b4aa99', MOSS = '#6f9a3c', MOSS2 = '#7f9154';
const GRIT = '#7a7874', FOOT = '#65625d', ROCKS = ['#aeaca6', '#73706c', '#998f83', '#879096'], COPES = ['#5d5b58', '#87847e'], TUFT = '#69a743';
const SHADE = '#2d4a2a', VINES = ['#3f8a3e', '#3a7d3a', '#4f9e46'], LEAF = '#6db552', VINE = '#6b4a33', GRAPE = '#5a2a78', GRAPE2 = '#7c4a9e', TILTH = '#a38461';
const WOOL = '#f3ecdb', WOOL2 = '#e4d9c2', FACE = '#3a302c', HAY = '#e3b94a', HAY2 = '#f0cd63', HAY3 = '#c99a3a', STRAW = '#ead27a';
const STALK = '#c5993e', EAR = '#f0c34c', TIPS = '#ffe58f', STUBBLE = '#cdab62', EARTH = '#b9955b', SOIL = '#7b5634', SOIL2 = '#8f6640';
const POPPY = '#e0402e', SACK = '#d2bb8e', TIN = '#8d97a8', BOARD = '#b98352', GOLD = '#ffca29', GREEN = '#2f6b46';
const glow = { glow: true }, TAU = Math.PI * 2;
// Chance here is `hash`, never `k.rnd()`: these pieces have twins.

/** Stretches of a line along x, at z, over which the ground stays level: from, to and the height there. Ground comes in half metre steps. */
function steps(k: Kit, a: number, b: number, z: number): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let u = Math.floor(a); u < b; u++) {
    const x0 = Math.max(a, u), x1 = Math.min(b, u + 1), y = k.surface(u + 0.5, z), last = out[out.length - 1];
    if (last && last[2] === y) last[1] = x1; else out.push([x0, x1, y]);
  }
  return out;
}
/** The lowest ground under a w by d footprint round the middle, down to 1.5 below it, for a piece to reach down to on a slope. Upstairs it stays on its floor. */
function low(k: Kit, w: number, d: number) {
  // On a terrace the local origin and the placement can sample opposite sides of a step.
  if (k.surface(0, 0) < -1) return -0.1;
  let y = 0;
  for (let x = -w / 2; x < w / 2 + 0.99; x++) for (let z = -d / 2; z < d / 2 + 0.99; z++) y = Math.min(y, k.surface(Math.min(x, w / 2 - 0.01), Math.min(z, d / 2 - 0.01)));
  return Math.max(-1.5, y) - 0.1;
}
/** A timber from one point to another in an upright plane across x or z, so that it still fits when its piece is turned. */
function beam(k: Kit, [x0, y0, z0]: number[], [x1, y1, z1]: number[], t: number, c: string, f: Flags = {}, w = t) {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, l = Math.hypot(dx, dy, dz), x = (x0 + x1) / 2, y = (y0 + y1 - t) / 2, z = (z0 + z1) / 2;
  if (Math.abs(dx) < 1e-6) k.deco(w, t, l, c, x, y, z, { rx: Math.atan2(-dy, dz), ...f });
  else k.deco(l, t, w, c, x, y, z, { rz: Math.atan2(dy, dx), ...f });
}

/** A field wall that steps with the ground. Its top is not meant to be walked along. `gap` leaves a gateway in the middle, its gate swung open. */
piece('Walls and forts', 'ground', 'Drystone wall', { l: num(10, 2, 30), h: num(1.1, 0.8, 1.6), gap: yes(false), seed: num(1, 0, 99, 1) }, (k, { l, h, gap, seed }) => {
  const runs = steps(k, -l / 2, l / 2, 0).flatMap(([a, b, y]) => gap ? [[a, Math.min(b, -0.8), y], [Math.max(a, 0.8), b, y]] : [[a, b, y]]).filter(([a, b]) => b - a > 0.05);
  // Courses of face stones between the footing and the cope, two on a wall of usual height.
  const courses = Math.max(2, Math.round((h - 0.42) / 0.32)), ch = (h - 0.3) / courses;
  let n = 0;
  for (const [a, b, y] of runs) {
    const m = (a + b) / 2, ea = a === -l / 2 ? 0.08 : 0, eb = b === l / 2 ? 0.08 : 0;
    // A fractional wall end can span a step along and another across the wall.
    // Carry the footing down both, keeping the cope at its original height.
    k.off(b - a, h + 1, 0.7, GRIT, m, y - 1, 0);
    // A footing of big stones, wider than the wall, which narrows course by course to its cope.
    k.deco(b - a + ea + eb, 1.3, 0.88, FOOT, m + (eb - ea) / 2, y - 1, 0);
    // Each stone goes right through, so it shows on both faces, and they lie in a checker so the core shows between them. At the wall's ends they wrap round.
    for (let u = a, i = 0; u < b - 0.05; i++) {
      const v = Math.min(b, u + 0.45 + hash(n, 1, seed) * 0.75), e = b - v < 0.3 ? b : v;
      for (let c = i % 2; c < courses; c += 2, n++) {
        // The bed of each stone, and the top, wander a little from the course line.
        const r = hash(n, 2, seed), d = 0.82 - c * 0.08 / (courses - 1), x0 = Math.max(a - ea, u - (u === a ? ea * 0.5 : 0.04)), x1 = Math.min(b + eb, e + (e === b ? eb * 0.5 : 0.04 - r * 0.1));
        const y0 = c ? (hash(n, 3, seed) - 0.5) * ch * 0.4 : 0, y1 = c < courses - 1 ? (hash(n, 4, seed) - 0.5) * ch * 0.4 : -r * 0.05;
        // Vary the stone depth with the colour so tilted neighbours never share a face.
        const rock = Math.floor(hash(n, 5, seed) * ROCKS.length);
        k.deco(x1 - x0, ch + y1 - y0, d + (r < 0.05 ? 0.02 : (rock - 2) * 0.01), r < 0.05 ? MOSS2 : ROCKS[rock], (x0 + x1) / 2, y + 0.3 + c * ch + y0, 0, { rz: (hash(n, 6, seed) - 0.5) * 0.1 });
      }
      u = e;
    }
    // A cope of stones on edge, leaning this way and that, some green with moss; and now and then a tuft of grass at the foot.
    for (let u = a + 0.03; u < b - 0.12; n++) {
      const r = hash(n, 7, seed), w = Math.min(0.34 + r * 0.34, b - 0.03 - u), t = hash(n, 8, seed);
      k.deco(w, 0.24 + t * 0.2, 0.6 + r * 0.08, t > 0.9 ? MOSS : COPES[n % 2], u + w / 2, y + h - 0.1, 0, { rz: (hash(n, 9, seed) - 0.5) * 0.5 });
      u += w + 0.12 + hash(n, 10, seed) * 0.22;
    }
    for (let u = a + 1 + hash(n, 11, seed) * 2; u < b - 0.3; u += 3 + hash(n, 11, seed) * 3, n++) k.deco(0.32, 0.22 + hash(n, 12, seed) * 0.14, 0.08, TUFT, u, y, (hash(n, 13, seed) < 0.5 ? -1 : 1) * 0.47, { ry: 0.6, breeze: 0.5 });
  }
  if (!gap || l < 3) return;
  const y = k.surface(0, 0), s = hash(0, 5, seed) < 0.5 ? -1 : 1;
  // Gateposts: a tall stone each side.
  for (const i of both) k.deco(0.5, h + 0.4, 0.86, ROCKS[3], i * 1.04, y - 0.05, 0, { rz: i * 0.03 });
  // A five-bar gate swung back against the wall.
  for (const z of [0.5, 1.9]) k.deco(0.1, 1.1, 0.1, TIMBER, 0.72, y, s * z);
  for (const j of [0.25, 0.5, 0.75, 1]) k.deco(0.06, j === 1 ? 0.12 : 0.08, 1.5, BOARD, 0.72, y + j, s * 1.2);
  beam(k, [0.72, y + 0.3, s * 0.55], [0.72, y + 1.02, s * 1.85], 0.08, BOARD, {}, 0.06);
});

/** Deco, so paint and players go straight through. A head that grazes, a sheep lying down chewing, or a lamb that skips. It bleats now and then. */
piece('Nature and rock', 'ground', 'Sheep', { look: choice('grazing', 'grazing', 'lying', 'lamb') }, (k, { look }) => {
  // Built head to the south. Wherever it comes in a level sets its own timing, so a flock never moves as one.
  const phase = k.boxes.length * 0.618 % TAU, lamb = look === 'lamb', lying = look === 'lying', s = lamb ? 0.62 : 1, leg = lying ? 0 : lamb ? 0.5 : 0.3;
  const p = (w: number, h: number, d: number, c: string, x: number, y: number, z: number, f: Flags = {}) => k.deco(w * s, h * s, d * s, c, x * s, y * s, z * s, f);
  const body = () => {
    p(0.62, 0.5, 0.95, WOOL, 0, leg, 0, { voice: 'baa' });
    p(0.5, 0.12, 0.78, WOOL2, 0, leg + 0.5, -0.02); p(0.7, 0.34, 0.6, WOOL2, 0, leg + 0.08, 0.06); p(0.12, 0.14, 0.1, WOOL2, 0, leg + 0.32, -0.5);
    if (lying) for (const i of both) p(0.14, 0.08, 0.2, FACE, i * 0.24, 0, 0.42);
    else for (const i of both) for (const j of both) p(0.1, leg + 0.04, 0.1, FACE, i * 0.2, 0, j * 0.32);
  };
  // The head on its neck, pivoting where the neck meets the shoulders: dy lifts it, and dz brings it forward.
  const head = (dy: number, dz: number) => {
    p(0.26, 0.28, 0.3, FACE, 0, leg + dy, 0.6 + dz); p(0.2, 0.12, 0.14, FACE, 0, leg + dy + 0.02, 0.8 + dz);
    p(0.28, 0.1, 0.2, WOOL, 0, leg + dy + 0.26, 0.56 + dz);
    for (const i of both) { p(0.16, 0.07, 0.08, FACE, i * 0.18, leg + dy + 0.18, 0.56 + dz); p(0.04, 0.04, 0.02, C.ink, i * 0.09, leg + dy + 0.16, 0.755 + dz); }
  };
  if (lamb) return k.moving({ kind: 'rock', x: 0, y: 0, z: 0, yaw: 0, axis: 'lift', swing: 0.22, rate: 4.4, phase }, () => { body(); head(0.42, 0); });
  body();
  if (lying) k.moving({ kind: 'rock', x: 0, y: 0.5, z: 0.45, yaw: 0, axis: 'up', swing: 0.35, rate: 0.5, phase }, () => head(0.36, -0.04));
  // Nose in the grass, lifted every so often to look round.
  else k.moving({ kind: 'rock', x: 0, y: leg + 0.4, z: 0.42, yaw: 0, axis: 'along', swing: 0.28, rate: 0.7, phase }, () => head(-0.18, 0.02));
});

/** Standing cover: a stack with a pitchfork in it, or crouch cover: sheaves leaning together. On a slope either reaches down to the lowest ground under it. */
piece('Cover and props', 'ground', 'Haystack', { look: choice('stack', 'stack', 'stooks') }, (k, { look }) => {
  if (look === 'stooks') {
    const lo = low(k, 1, 1);
    k.box(1, 1.15 - lo, 1, '#fff', 0, lo, 0, { off: true, hide: true });
    // Four sheaves leaning in on a fifth, each tied round its middle, ears up.
    for (const [x, z, h] of [[-0.3, 0, 1], [0.3, 0, 1], [0, -0.3, 1], [0, 0.3, 1], [0, 0, 1.3]]) {
      const lean = 0.2, f: Flags = x ? { rz: Math.sign(x) * lean } : z ? { rx: -Math.sign(z) * lean } : {};
      const part = (w: number, y0: number, y1: number, c: string, g: Flags = {}) => { const m = (y0 + y1) / 2; k.deco(w, y1 - y0, w, c, x - Math.sign(x) * m * lean, y0 - 0.05, z - Math.sign(z) * m * lean, { ...f, ...g }); };
      part(x ? 0.34 : 0.36, lo, h * 0.72, x ? HAY : HAY2); part(0.4, h * 0.42, h * 0.5, HAY3); part(x ? 0.44 : 0.46, h * 0.68, h, x ? TIPS : EAR, { breeze: 0.3 });
    }
    for (const [x, z] of [[-0.68, 0.68], [0.6, 0.31]]) k.deco(0.5, 0.05, 0.25, STRAW, x, k.surface(x, z), z, { ry: x });
    return;
  }
  // Square courses with the same turned through an eighth over them, so it reads round. Only the squares stop anything.
  const lo = low(k, 2, 2);
  for (const [w, y0, y1, c] of [[1.7, lo, 0.3, HAY3], [1.9, 0.3, 1.3, HAY], [1.6, 1.3, 1.8, HAY2], [1.1, 1.8, 2.1, HAY], [0.5, 2.1, 2.25, HAY3]] as const) {
    k.box(w, y1 - y0, w, c, 0, y0, 0, y1 <= 1.8 ? { off: true } : { deco: true });
    k.deco(w, y1 - y0 - 0.02, w, c, 0, y0 + 0.01, 0, { ry: Math.PI / 4 });
  }
  for (const [x, z, w] of [[1.45, 0.6, 0.6], [-0.9, 1.4, 0.5]]) k.deco(w, 0.03, 0.3, HAY2, x, k.surface(x, z), z, { ry: z });
  for (const i of both) k.deco(0.5, 0.16, 0.3, STRAW, i * 0.85, 1.25, i * 0.5, { breeze: 0.3 });
  // The pitchfork, stuck in at a slant.
  beam(k, [0.9, 1.0, 0.3], [1.65, 2.5, 0.3], 0.07, '#9a6b3e');
  for (const z of [0.22, 0.3, 0.38]) k.deco(0.05, 0.3, 0.03, C.steel, 0.92, 0.78, z, { rz: -0.46 });
  k.deco(0.05, 0.05, 0.22, C.steel, 1.0, 1.06, 0.3);
});

/** Standing wheat to walk through, rows a crouched player hides in from sight, though not from paint. `cut` reaps its southeast corner to stubble. */
piece('Nature and rock', 'ground', 'Wheat field', { w: num(16, 4, 30), d: num(10, 4, 30), cut: yes(false) }, (k, { w, d, cut }) => {
  const rows = Math.max(3, Math.round(d / 0.9)), p = d / rows, cx = w / 2 - Math.max(2, w * 0.35), cz = d / 2 - Math.max(2, d * 0.4);
  k.tint(-Math.floor(w / 2), -Math.floor(d / 2), Math.floor(w / 2), Math.floor(d / 2), EARTH);
  for (let i = 0; i < rows; i++) {
    const z = -d / 2 + (i + 0.5) * p, reaped = cut && z > cz, edge = i === 0 || i === rows - 1 ? 0.12 : 0;
    // Each row stops short of the ends by a different stride.
    const a0 = -w / 2 + hash(i, 1) * 0.5, b0 = (reaped ? cx : w / 2) - hash(i, 2) * 0.5;
    for (const [a, b, y] of steps(k, a0, b0, z)) {
      // Each row a rounded ridge: stalks, then ears, then their tips, and now and then a poppy.
      const h = 0.56 - edge + hash(i, 3) * 0.08, m = (a + b) / 2;
      k.deco(b - a, h, p * 0.5, STALK, m, y, z);
      k.deco(b - a, 0.22, p * 0.72, EAR, m, y + h, z, { breeze: 0.45 });
      k.deco(b - a - 0.3, 0.1, p * 0.36, TIPS, m, y + h + 0.2, z, { breeze: 0.6 });
      if (b - a > 3 && hash(i, 4) < 0.5) k.deco(0.14, 0.1, 0.14, POPPY, a + 1 + hash(i, 5) * (b - a - 2), y + h + 0.18, z + p * 0.36, { breeze: 0.6 });
    }
    if (reaped) for (const [a, b, y] of steps(k, cx, w / 2, z)) k.deco(b - a, 0.07, p * 0.3, STUBBLE, (a + b) / 2, y, z);
  }
  if (!cut) return;
  // The reapers' leavings at the edge of the standing crop: a sheaf, and a scythe stuck in the ground.
  const x = cx + 0.8, z = d / 2 - 1, y = k.surface(x, z);
  k.deco(0.9, 0.3, 0.3, HAY, x, y, z, { ry: 0.4 }); k.deco(0.32, 0.32, 0.34, HAY3, x, y, z, { ry: 0.4 });
  k.deco(0.06, 1.5, 0.06, '#9a6b3e', x + 0.9, y, z - 0.3, { rz: 0.15 }); k.deco(0.7, 0.05, 0.1, C.steel, x + 0.68, y + 1.44, z - 0.3, { rz: -0.25 });
});

/** A turnip-headed scarecrow on a cross of poles, a crow on one arm. Only the post stops anything. */
piece('Cover and props', 'ground', 'Scarecrow', {}, k => {
  const COAT = '#5a6b8c', HAT = '#d8b95e';
  k.off(0.16, 2.2, 0.16, TIMBER, 0, -0.3, 0);
  k.deco(0.56, 0.72, 0.3, COAT, 0, 1.0, 0); k.deco(0.6, 0.08, 0.34, '#3a2e26', 0, 1.06, 0);
  k.deco(0.16, 0.16, 0.02, '#c44a3a', -0.12, 1.42, 0.16); k.deco(0.14, 0.12, 0.02, '#e3a84a', 0.15, 1.16, 0.16);
  for (const i of both) k.deco(0.18, 0.26, 0.24, STRAW, i * 0.12, 0.8, 0);
  // Its arms, and the crow on them, swing a little on the wind.
  k.moving({ kind: 'rock', x: 0, y: 1.6, z: 0, yaw: 0, axis: 'across', swing: 0.09, rate: 1.1 }, () => {
    k.deco(1.9, 0.1, 0.1, TIMBER, 0, 1.58, 0);
    k.deco(1.4, 0.24, 0.26, COAT, 0, 1.5, 0);
    for (const i of both) { k.deco(0.12, 0.3, 0.3, STRAW, i * 0.76, 1.44, 0, { breeze: 0.4 }); k.deco(0.1, 0.18, 0.02, '#c44a3a', i * 0.42, 1.52, 0.14); }
    k.deco(0.16, 0.18, 0.34, C.ink, 0.62, 1.74, 0); k.deco(0.14, 0.14, 0.14, C.ink, 0.62, 1.86, 0.18); k.deco(0.05, 0.04, 0.1, '#e0a53f', 0.62, 1.9, 0.29);
    k.deco(0.12, 0.04, 0.2, C.ink, 0.62, 1.8, -0.24, { rx: -0.4 });
  });
  // A turnip for a head, under a straw hat with a red band.
  k.deco(0.18, 0.12, 0.18, STRAW, 0, 1.72, 0);
  k.deco(0.36, 0.3, 0.34, '#f2ead8', 0, 1.82, 0); k.deco(0.38, 0.12, 0.36, '#9a4f8a', 0, 1.98, 0);
  for (const i of both) k.deco(0.05, 0.05, 0.02, C.ink, i * 0.08, 1.92, 0.175);
  k.deco(0.1, 0.03, 0.02, C.ink, 0, 1.86, 0.175);
  k.deco(0.72, 0.05, 0.7, HAT, 0, 2.08, 0, { rz: 0.08 }); k.deco(0.36, 0.22, 0.35, HAT, 0.02, 2.1, 0, { rz: 0.08 }); k.deco(0.38, 0.06, 0.38, '#c44a3a', 0.02, 2.12, 0, { rz: 0.08 });
});

/** An orchard tree, shorter and rounder than the wild ones, its fruit showing in the leaves and a few windfalls under it. Gold fruit makes it a pear. */
piece('Nature and rock', 'ground', 'Apple tree', { k: num(1, 0.6, 1.6), fruit: colour('#d8322b') }, (k, { k: s, fruit }) => {
  k.off(0.5 * s, 2 * s + 0.5, 0.5 * s, '#7a5232', 0, -0.5, 0);
  k.deco(0.54 * s, 0.5 * s + 0.5, 0.54 * s, '#ece6d6', 0, -0.5, 0);
  for (const i of both) beam(k, [0, 1.2 * s, 0], [i * 0.9 * s, 2 * s, 0], 0.24 * s, '#7a5232');
  // Low, but not so low as to stop anyone walking under it.
  k.off(3.4 * s, 0.95 * s, 3.4 * s, '#459a4e', 0, 1.95 * s, 0, { breeze: 0.16 });
  k.deco(4 * s, 0.8 * s, 2.4 * s, '#4c9a48', 0, 1.85 * s, 0, { breeze: 0.16 }); k.deco(2.4 * s, 0.8 * s, 4 * s, '#4c9a48', 0, 1.85 * s, 0, { breeze: 0.16 });
  k.off(2.7 * s, 0.9 * s, 2.7 * s, '#4fa352', 0, 2.9 * s, 0, { breeze: 0.48 });
  k.deco(1.7 * s, 0.35 * s, 1.7 * s, '#66bd5c', 0, 3.8 * s, 0, { breeze: 0.48 });
  // Small at the top, where the falling leaves come from, so they land on the ground under it.
  k.off(0.85 * s, 0.35 * s, 0.85 * s, '#66bd5c', 0, 4.05 * s, 0, { breeze: 1, emit: 'leaves' });
  for (const [x, y, z, b] of [[2.02, 2.15, 0.3, 0.16], [-2.02, 1.95, -0.6, 0.16], [0.5, 2.0, 2.02, 0.16], [-0.7, 2.3, -2.02, 0.16], [1.73, 2.0, -0.8, 0.16], [-1.3, 3.2, 1.37, 0.48], [1.37, 3.35, 0.5, 0.48], [0.2, 3.1, -1.37, 0.48], [-1.73, 2.05, 1.05, 0.16]])
    k.deco(0.22 * s, 0.22 * s, 0.22 * s, fruit, x * s, y * s, z * s, { breeze: b });
  // Windfalls settle on level patches. A half-cell offset can put a step under a fruit.
  for (const [x, z] of [[1.6, 1.1], [-0.9, 1.9], [-1.8, -0.7], [0.6, -1.6]]) {
    const u = x * s, v = z * s, y = k.surface(u, v);
    if (both.every(i => both.every(j => k.surface(u + i * 0.6, v + j * 0.6) === y))) k.deco(0.2, 0.2, 0.2, fruit, u, y, v);
  }
});

/** Crouch cover: three straw skeps on a bench, their bees zipping about. */
piece('Cover and props', 'ground', 'Beehives', {}, k => {
  const lo = low(k, 2.6, 0.8);
  for (const x of [-1.15, 1.15]) k.off(0.14, 0.45 - lo, 0.8, TIMBER, x, lo, 0);
  k.off(2.6, 0.1, 0.84, BOARD, 0, 0.45, 0);
  [-0.85, 0, 0.85].forEach((x, i) => {
    // Coiled straw, domed, with the way in at the front. The bees dart to and fro round it.
    k.off(0.72, 0.24, 0.72, HAY, x, 0.55, 0); k.deco(0.62, 0.2, 0.62, HAY, x, 0.57, 0, { ry: Math.PI / 4 });
    k.off(0.66, 0.2, 0.66, HAY3, x, 0.79, 0); k.deco(0.52, 0.16, 0.52, HAY, x, 0.99, 0); k.deco(0.3, 0.1, 0.3, HAY3, x, 1.15, 0);
    k.deco(0.16, 0.08, 0.04, '#3a2a1a', x, 0.56, 0.36);
    k.moving({ kind: 'rock', x, y: 0, z: 0, yaw: 0, axis: 'up', swing: 1.8, rate: 2.2 + i * 0.7, phase: i * 2 }, () => {
      for (const [r, y, a] of [[0.6, 0.75, 0], [0.5, 1.25, 2.6]]) k.deco(0.07, 0.06, 0.07, '#ffd23a', x + r * Math.cos(a + i), y, r * Math.sin(a + i), glow);
    });
  });
  k.deco(0.5, 0.8, 0.4, '#4c9a48', -1.6, -0.5, 0.3); k.deco(0.4, 0.14, 0.3, '#9a7ed6', -1.6, 0.3, 0.3, { breeze: 0.4 });
});

/** A tilled bed edged with boards a player steps over: cabbages, carrots and beans, or pumpkins on the vine. */
piece('Nature and rock', 'ground', 'Vegetable patch', { look: choice('greens', 'greens', 'pumpkins') }, (k, { look }) => {
  for (const s of both) { k.box(4, 0.2, 0.1, BOARD, 0, 0, s * 1.45); k.box(0.1, 0.2, 2.8, BOARD, s * 1.95, 0, 0); }
  const lo = low(k, 4, 3);
  k.deco(3.8, 0.12 - lo, 2.8, SOIL, 0, lo, 0);
  for (const z of [-0.85, 0, 0.85]) k.deco(3.7, 0.06, 0.4, SOIL2, 0, 0.12, z);
  // A watering can left at the corner.
  k.deco(0.3, 0.3, 0.2, TIN, 2.3, 0, 1.1); k.deco(0.06, 0.06, 0.4, TIN, 2.3, 0.22, 1.35, { rx: -0.6 }); k.deco(0.04, 0.14, 0.24, '#6d7280', 2.3, 0.3, 1.1);
  if (look === 'pumpkins') {
    for (const [x, z] of [[-1.5, 0.3], [-0.3, -0.7], [1, 0.6], [1.6, -0.5]]) k.deco(0.7, 0.06, 0.6, '#4c9a48', x, 0.16, z, { breeze: 0.1 });
    k.deco(3.4, 0.06, 0.08, '#5a8a3a', 0, 0.18, 0.05);
    for (const [x, z, w] of [[-0.9, 0.5, 0.62], [0.4, -0.45, 0.5], [1.5, 0.15, 0.7]]) {
      k.deco(w, w * 0.62, w * 0.9, '#e8862e', x, 0.12, z); k.deco(w * 0.2, w * 0.66, w * 0.94, '#d0701f', x, 0.12, z);
      k.deco(0.06, 0.12, 0.06, '#5a6b2a', x, 0.12 + w * 0.62, z);
    }
    return;
  }
  for (let i = 0; i < 4; i++) { const x = -1.35 + i * 0.9; k.deco(0.6, 0.3, 0.56, '#7fb45a', x, 0.12, -0.85); k.deco(0.36, 0.22, 0.34, '#b5d77c', x, 0.24, -0.85); }
  k.deco(3.2, 0.22, 0.3, '#5fa84a', 0, 0.18, 0, { breeze: 0.3 });
  for (const x of [-1.2, -0.2, 0.9]) k.deco(0.12, 0.06, 0.12, '#f08a2a', x, 0.13, 0.1);
  for (const x of [-1.35, -0.45]) k.deco(0.44, 0.2, 0.44, '#a6d26a', x, 0.12, 0.85);
  // Runner beans up a wigwam of canes, in leaf and flowering red.
  for (const s of both) beam(k, [0.9 + s * 0.45, 0.1, 0.85], [0.9, 1.7, 0.85], 0.05, '#c9a468');
  for (const [x, y, c] of [[0.62, 0.35, '#4c9a48'], [1.16, 0.6, '#5fa84a'], [0.78, 0.95, '#4c9a48'], [1.0, 1.3, '#5fa84a']] as const) k.deco(0.26, 0.22, 0.26, c, x, y, 0.85, { breeze: 0.3 });
  for (const [x, y] of [[0.7, 0.53], [0.86, 1.08]]) k.deco(0.08, 0.08, 0.08, '#e0402e', x, y, 0.99);
});

/** A tower mill you can go into: sacks on the ground floor and a ladder up to a lookout over its front. Its sails turn at the back, well over everyone's head. */
piece('Landmarks', 'ground', 'Windmill', { walls: colour(C.cream), cap: colour('#3d3430') }, (k, { walls, cap }) => {
  const H = 10.4, R = 7.2, Z = -4.15, FRAME = '#7a5232';
  // A stone footing, deep enough to hide a slope of up to a metre and a half under it.
  k.box(6.8, 1.8, 6.8, STONE2, 0, -1.5, 0);
  k.deco(5.2, 0.03, 5.2, '#c9a477', 0, 0.3, 0);
  k.wall('x', 0, 2.8, 6, 3.6, [door(-0.8, 1.4)], walls, 0.3, 0.4, FRAME);
  k.wall('x', 0, -2.8, 6, 3.6, [door(1, 1.4)], walls, 0.3, 0.4, FRAME);
  k.wall('z', -2.8, 0, 5.2, 3.6, [win(0, 0.9)], walls, 0.3, 0.4, FRAME);
  k.wall('z', 2.8, 0, 5.2, 3.6, [win(-1.6, 0.9)], walls, 0.3, 0.4, FRAME);
  // Doors folded back flat against the wall.
  for (const [x, z] of [[-2.25, 3.03], [2.35, -3.03]]) { k.deco(1.2, 2.2, 0.06, GREEN, x, 0.35, z); k.deco(1.2, 0.12, 0.08, DARK, x, 1.3, z); }
  // A stone skirt round the foot of the tower, broken by the doors.
  for (const [x0, x1] of [[-3.05, -1.55], [-0.05, 3.05]]) k.deco(x1 - x0, 0.6, 0.1, STONE, (x0 + x1) / 2, 0.3, 3.02);
  for (const [x0, x1] of [[-3.05, 0.25], [1.75, 3.05]]) k.deco(x1 - x0, 0.6, 0.1, STONE, (x0 + x1) / 2, 0.3, -3.02);
  for (const s of both) k.deco(0.1, 0.6, 6.1, STONE, s * 3.02, 0.3, 0);
  k.bracket(0.5, 2.6, 3, 's');
  // Ground floor: sacks of grain and flour, a hoist chain, and a barrel.
  for (const [x, z, y] of [[-2.1, -2.1, 0.3], [-1.45, -2.1, 0.3], [-2.1, -1.45, 0.3], [-1.8, -2.1, 1]]) { k.off(0.6, 0.7, 0.55, SACK, x, y, z); k.deco(0.22, 0.12, 0.22, '#a88f62', x, y + 0.7, z); }
  k.off(0.7, 0.9, 0.7, '#9a6b3e', 2.1, 0.3, 2.1); for (const y of [0.45, 0.95]) k.deco(0.74, 0.08, 0.74, C.ink, 2.1, y, 2.1);
  k.deco(0.05, 2.4, 0.05, '#4a4a52', -0.4, 1.3, -0.6); k.deco(0.14, 0.18, 0.06, '#4a4a52', -0.4, 1.15, -0.6);
  k.deco(1.4, 0.02, 1, '#f1ece0', -0.9, 0.31, -1.1);
  k.lamp(-0.9, 3.5, 0.9, 6);
  // The floor above, with a hole for its ladder by the east wall.
  k.slab([-2.6, -2.6, 2.6, 2.6], 3.9, C.wood, [[1.2, -0.8, 2.3, 0.8]]);
  k.ladder(1.2, 0, 0.3, 3.9, 'e');
  for (const s of both) { k.deco(6.1, 0.18, 0.2, FRAME, 0, 3.8, s * 2.95); k.deco(0.2, 0.18, 5.7, FRAME, s * 2.95, 3.8, 0); }
  // Upstairs: a wide window over the front, small ones each side and towards the sails, and the millstones.
  k.wall('x', 0, 2.5, 5.4, 3.6, [[0, 1.8, 0.9, 2.1]], walls, 3.9, 0.4, FRAME);
  k.wall('x', 0, -2.5, 5.4, 3.6, [[-1, 0.8, 1.1, 1.9]], walls, 3.9, 0.4, FRAME);
  for (const s of both) k.wall('z', s * 2.5, 0, 4.6, 3.6, [win(-0.4 * s, 0.9)], walls, 3.9, 0.4, FRAME);
  k.off(1.5, 0.5, 1.5, BOARD, -1.4, 3.9, -1.4); k.deco(1.2, 0.1, 1.2, STONE3, -1.4, 4.4, -1.4, { ry: Math.PI / 4 });
  k.deco(0.9, 0.35, 0.9, BOARD, -1.4, 5.05, -1.4); k.deco(0.5, 0.3, 0.5, BOARD, -1.4, 4.75, -1.4); for (const s of both) k.deco(0.08, 0.65, 0.08, DARK, -1.4 + s * 0.4, 4.4, -1.4);
  k.off(0.6, 0.7, 0.55, SACK, 1.7, 3.9, -1.8);
  // Geraniums in a box under the lookout, and a hoist beam out over the east side with a sack on its rope.
  k.deco(1.9, 0.24, 0.3, GREEN, 0, 4.54, 2.85); for (let i = 0; i < 5; i++) k.deco(0.26, 0.18, 0.22, i % 2 ? '#4c9a48' : '#e0402e', -0.72 + i * 0.36, 4.78, 2.85);
  k.deco(1.4, 0.24, 0.24, FRAME, 3.2, 6.8, 0.9); k.deco(0.2, 0.26, 0.12, DARK, 3.7, 6.56, 0.9); k.deco(0.03, 2.9, 0.03, '#c9a468', 3.7, 3.7, 0.9);
  k.deco(0.44, 0.6, 0.36, SACK, 3.7, 3.1, 0.9); k.deco(0.16, 0.1, 0.16, '#a88f62', 3.7, 3.7, 0.9);
  k.deco(4.6, 0.12, 4.6, C.wood, 0, 7.38, 0);
  k.lamp(0.6, 7.18, -0.6, 6);
  // The top of the tower, the curb the cap turns on, and the cap.
  k.deco(5.5, 0.16, 5.5, FRAME, 0, 7.45, 0);
  k.off(4.8, 1.6, 4.8, walls, 0, 7.5, 0);
  k.deco(5.2, 0.26, 5.2, FRAME, 0, 9.1, 0);
  [[5, 5.6], [4.2, 5], [3, 4.2], [1.6, 3]].forEach(([w, d], i) => k.off(w, i === 3 ? 0.41 : 0.48, d, cap, 0, 9.36 + i * 0.48, -0.3));
  k.deco(0.3, 0.3, 0.3, GOLD, 0, 11.2, -0.3);
  k.deco(0.5, 0.5, 1.6, C.trunk, 0, H - 0.25, Z + 1);
  // A fantail behind the cap, to turn it into the wind.
  for (const s of both) beam(k, [s * 0.3, 9.5, 2.2], [s * 0.3, 10.5, 3.6], 0.1, FRAME);
  k.moving({ kind: 'wheel', x: 0, y: 10.6, z: 3.65, yaw: 0, r: 0.9 }, () => {
    for (let i = 0; i < 6; i++) { const b = i * TAU / 6; k.deco(i % 2 ? 0.08 : 0.05, 0.75, 0.26, i % 2 ? WOOL : GREEN, 0, 10.6 + 0.5 * Math.cos(b) - 0.375, 3.65 + 0.5 * Math.sin(b), { rx: b }); }
    k.deco(0.76, 0.32, 0.32, DARK, 0, 10.44, 3.65);
  });
  // Four lattice sails, two spread with canvas and two furled.
  k.moving({ kind: 'wheel', x: 0, y: H, z: Z, yaw: -Math.PI / 2, r: R }, () => {
    k.deco(0.8, 0.8, 0.5, DARK, 0, H - 0.4, Z + 0.1);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), at = (u: number, v: number, z = Z): number[] => [u * c - v * s, H + u * s + v * c, z];
      beam(k, at(-0.3, 0), at(R, 0), 0.24, '#6b4a2f', {}, 0.24);
      beam(k, at(1.3, 1.55, Z - 0.08), at(R, 1.55, Z - 0.08), 0.1, FRAME);
      beam(k, at(1.3, -0.3, Z - 0.08), at(R, -0.3, Z - 0.08), 0.1, FRAME);
      for (let j = 0; j < 8; j++) { const u = 1.35 + j * (R - 1.45) / 7; beam(k, at(u, -0.3, Z - 0.1), at(u, 1.6, Z - 0.1), 0.08, FRAME); }
      if (i % 2) beam(k, at(1.4, 0.3, Z - 0.1), at(R - 0.2, 0.3, Z - 0.1), 0.2, WOOL, {}, 0.2);
      else beam(k, at(1.35, 0.8, Z + 0.02), at(R - 0.08, 0.8, Z + 0.02), 1.5, WOOL, {}, 0.04);
    }
  });
});

/** Grapevines trained along a wire on posts, as crouch cover the length of the row, like a low hedge. It steps with the ground as a drystone wall does. */
piece('Nature and rock', 'ground', 'Vine row', { l: num(5, 3, 12), seed: num(1, 0, 99, 1) }, (k, { l, seed }) => {
  // Bare earth along the row, grass between rows.
  k.tint(-Math.ceil(l / 2), -1, Math.ceil(l / 2), 1, TILTH);
  let n = 0;
  for (const [a, b, y] of steps(k, -l / 2, l / 2, 0)) {
    // The shade under the leaves is the one solid part, sunk a little so no light shows under it where the ground steps.
    k.off(b - a, 1.6, 0.56, SHADE, (a + b) / 2, y - 0.5, 0);
    // The old arm the vines are trained along, on the low wire.
    k.deco(b - a, 0.09, 0.62, VINE, (a + b) / 2, y + 0.3, 0);
    // Leaves in masses along the top wire, each leaning a little, a little proud of the last or tucked behind it, swaying.
    for (let u = a; u < b - 0.05; n++) {
      const v = Math.min(b, u + 1.2 + hash(n, 1, seed) * 0.8), e = b - v < 0.6 ? b : v, lo = 0.34 + hash(n, 2, seed) * 0.1, hi = 1.16 + hash(n, 3, seed) * 0.2;
      k.deco(e - u + 0.1, hi - lo, 0.72 + n % 3 * 0.05, VINES[n % 3], (u + e) / 2, y + lo, 0, { rz: (n % 2 ? 1 : -1) * (0.04 + hash(n, 6, seed) * 0.08), breeze: 0.2 });
      // On most, a big leaf turned to the sun on each side, standing out from the rest.
      if (n % 3 < 2) k.deco(0.3, 0.3, 0.9, LEAF, u + (e - u) * (0.3 + hash(n, 7, seed) * 0.4), y + hi - 0.5 - hash(n, 8, seed) * 0.2, 0, { rz: Math.PI / 4, breeze: 0.35 });
      u = e;
    }
    // Bunches hanging off the arm under the leaves, each right through the row so it shows on both sides.
    for (let u = a + 0.3 + hash(n, 4, seed) * 0.6; u < b - 0.2; u += 1.4 + hash(n, 5, seed) * 1, n++) k.deco(0.24, 0.24, 0.88, n % 2 ? GRAPE : GRAPE2, u, y + 0.2, 0, { rz: Math.PI / 4, breeze: 0.25 });
  }
  // A post at each end and none more than 2.5 apart, a wire along their tops.
  const spans = Math.ceil((l - 0.12) / 2.5), top = (x: number) => [x, k.surface(x, 0) + 1.42, 0];
  for (let i = 0; i <= spans; i++) {
    const x = -l / 2 + 0.06 + i * (l - 0.12) / spans, end = i === 0 || i === spans;
    k.deco(end ? 0.12 : 0.09, 2.47, end ? 0.12 : 0.09, TIMBER, x, k.surface(x, 0) - 1, 0);
  }
  for (let i = 0, j = 0; i < spans; i = j) {
    const at = (s: number) => top(-l / 2 + 0.06 + s * (l - 0.12) / spans), rise = (s: number) => at(s + 1)[1] - at(s)[1];
    for (j = i + 1; j < spans && rise(j) === rise(i); j++);
    beam(k, at(i), at(j), 0.025, C.steel);
  }
});

/** Creek-bank reeds and bulrushes that sway, or lily pads with a flower or two to lie on the water. Give lilies the `y` of the water above the ground under them. */
piece('Nature and rock', 'ground', 'Reeds', { look: choice('reeds', 'reeds', 'lilies') }, (k, { look }) => {
  if (look === 'lilies') {
    for (const [x, z, w, c] of [[0, 0, 0.6, '#4f9a45'], [0.6, 0.35, 0.45, '#5aa84c'], [-0.65, 0.3, 0.5, '#5aa84c'], [0.15, -0.6, 0.42, '#4f9a45'], [-0.4, -0.45, 0.32, '#66b356'], [0.7, -0.35, 0.3, '#66b356']] as const)
      k.deco(w, 0.03, w, c, x, -0.01, z, { ry: x * 1.3 + z });
    for (const [x, z, c] of [[0.05, 0.05, '#fff6f2'], [0.6, 0.35, '#f4a9c4']] as const) {
      for (const r of [0, Math.PI / 4]) k.deco(0.24, 0.08, 0.24, c, x, 0.02, z, { ry: r });
      k.deco(0.12, 0.12, 0.12, '#ffd23a', x, 0.05, z);
    }
    k.deco(0.08, 0.14, 0.08, '#f4a9c4', -0.4, 0.02, -0.45);
    return;
  }
  for (const [x, z, w] of [[-0.15, 0.05, 0.6], [0.25, -0.2, 0.4]]) k.deco(w, 0.66, w * 0.8, '#3f7a3a', x, -0.5, z);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = 0.15 + (i % 3) * 0.22, x = r * Math.cos(a), z = r * Math.sin(a), h = 1 + ((i * 7) % 5) * 0.18;
    k.deco(0.06, h + 0.5, 0.06, i % 2 ? '#5f8f3a' : '#7aa648', x, -0.5, z, { breeze: 0.2 });
    if (i % 3 === 0) k.deco(0.11, 0.3, 0.11, '#6b4226', x, h - 0.45, z, { breeze: 0.3 });
  }
  for (const [x, z, a] of [[-0.4, 0.2, 0.35], [0.45, -0.1, -0.3], [0.1, 0.5, 0.25]]) k.deco(0.05, 1.75, 0.14, '#6f9a3c', x, -0.65, z, { rz: a, breeze: 0.25 });
});

/** A plank stage at the creek's edge, its front over the water: a rod in a forked stick with its float bobbing, a bucket with a fish in it, and a stool. Only the deck is solid. */
piece('Cover and props', 'ground', 'Fishing spot', {}, k => {
  k.box(2, 0.3, 2.4, BOARD, 0, 0, 0);
  for (const z of [-0.6, 0, 0.6]) k.deco(2.02, 0.02, 0.05, DARK, 0, 0.29, z);
  for (const x of [-0.85, 0.85]) for (const z of [-1, 1]) k.deco(0.16, 1.5, 0.16, TIMBER, x, -1.2, z);
  // The stool, and the bucket with a tail sticking out.
  k.deco(0.4, 0.06, 0.4, BOARD, -0.4, 0.68, -0.3); for (const i of both) k.deco(0.06, 0.38, 0.32, DARK, -0.4 + i * 0.14, 0.3, -0.3);
  k.deco(0.34, 0.36, 0.34, '#8a7a68', 0.45, 0.3, -0.2); k.deco(0.36, 0.05, 0.36, C.ink, 0.45, 0.56, -0.2);
  k.deco(0.04, 0.18, 0.14, '#9fb6c8', 0.45, 0.66, -0.2, { rx: 0.3 });
  // The rod, resting in a fork at the front edge, its line out to a float.
  k.deco(0.05, 0.7, 0.05, TIMBER, -0.2, 0.3, 1.05);
  for (const s of both) k.deco(0.04, 0.22, 0.04, TIMBER, -0.2 + s * 0.05, 0.98, 1.05, { rz: -s * 0.4 });
  beam(k, [-0.2, 0.34, -0.4], [-0.2, 1.1, 1.05], 0.06, '#9a6b3e');
  beam(k, [-0.2, 1.1, 1.05], [-0.2, 2, 4.1], 0.04, '#9a6b3e');
  k.deco(0.12, 0.08, 0.1, C.ink, -0.2, 0.38, -0.25);
  k.deco(0.015, 2.5, 0.015, '#e8e8e8', -0.2, -0.5, 4.1);
  k.moving({ kind: 'rock', x: -0.2, y: -0.6, z: 4.1, yaw: 0, axis: 'lift', swing: 0.07, rate: 2.3 }, () => { k.deco(0.1, 0.1, 0.1, '#e0402e', -0.2, -0.56, 4.1); k.deco(0.07, 0.07, 0.07, '#fff6e0', -0.2, -0.46, 4.1); });
});

/** A two-wheeled market cart down on its shafts. Every load is as solid as the rest: crouch cover at the wheels, standing cover with the load. */
piece('Cover and props', 'ground', 'Hand cart', { load: choice('apples', 'apples', 'sacks', 'barrels', 'flowers') }, (k, { load }) => {
  const RED = '#c74132';
  // Paint stops under the bed as well as on it, though nobody sees anything there.
  k.box(1.5, 0.5, 1.3, '#fff', -0.3, 0, 0, { off: true, hide: true }); k.off(1.5, 0.5, 1.3, RED, -0.3, 0.5, 0);
  k.box(1.4, 0.3, 1.1, '#fff', -0.3, 1, 0, { off: true, hide: true });
  k.deco(1.56, 0.08, 1.36, DARK, -0.3, 0.98, 0); k.deco(1.56, 0.1, 1.36, DARK, -0.3, 0.5, 0);
  for (const x of [-0.9, -0.3, 0.3]) k.deco(0.06, 0.5, 1.34, DARK, x, 0.5, 0);
  // Spoked wheels on an axle under the bed.
  for (const s of both) {
    const z = s * 0.72, at = (a: number, r = 0.52) => [-0.3 + r * Math.cos(a), 0.56 + r * Math.sin(a), z];
    for (let j = 0; j < 8; j++) beam(k, at(j * TAU / 8 + TAU / 16), at((j + 1) * TAU / 8 + TAU / 16), 0.1, '#6b4a2f', {}, 0.1);
    for (const a of [0, Math.PI / 2]) beam(k, at(a), at(a + Math.PI), 0.06, BOARD, {}, 0.06);
    k.deco(0.22, 0.22, 0.14, DARK, -0.3, 0.45, s * 0.74);
    beam(k, [0.4, 0.55, s * 0.45], [1.25, 0.04, s * 0.45], 0.1, TIMBER);
  }
  k.deco(0.08, 0.08, 0.98, TIMBER, 1.1, 0.06, 0);
  if (load === 'apples') {
    k.deco(1.3, 0.14, 1.1, '#c8302a', -0.3, 1, 0);
    for (const [x, z, c] of [[-0.75, -0.2, '#d8322b'], [-0.45, 0.25, '#8cbf3f'], [-0.1, -0.1, '#d8322b'], [0.15, 0.3, '#e0402e'], [-0.3, 0.05, '#b82a26']] as const) k.deco(0.22, 0.2, 0.22, c, x, 1.12, z);
    k.deco(0.5, 0.3, 0.4, BOARD, 0.1, 1, -0.3); k.deco(0.46, 0.04, 0.36, '#d8322b', 0.1, 1.28, -0.3);
  } else if (load === 'sacks') {
    for (const [x, z, r] of [[-0.65, -0.2, 0.1], [0.05, -0.2, -0.1], [-0.3, 0.3, 0]]) { k.deco(0.6, 0.34, 0.44, SACK, x, 1, z, { ry: r }); k.deco(0.12, 0.12, 0.16, '#a88f62', x + 0.32, 1.08, z, { ry: r }); }
  } else if (load === 'barrels') {
    for (const x of [-0.65, 0.05]) { k.deco(0.52, 0.66, 0.52, '#b07a44', x, 0.62, -0.2); for (const y of [0.74, 1.14]) k.deco(0.56, 0.06, 0.56, C.ink, x, y, -0.2); }
    k.deco(0.9, 0.44, 0.44, '#b07a44', -0.3, 0.98, 0.3); for (const x of [-0.6, 0]) k.deco(0.06, 0.48, 0.48, C.ink, x, 0.96, 0.3);
  } else {
    for (const [x, z, c] of [[-0.75, -0.25, '#f4a9c4'], [-0.2, -0.25, '#ffd23a'], [0.25, -0.2, '#9a7ed6'], [-0.5, 0.3, '#fff6f2'], [0.05, 0.3, '#e0402e']] as const) {
      k.deco(0.34, 0.3, 0.34, TIN, x, 0.98, z); k.deco(0.3, 0.12, 0.3, '#4c9a48', x, 1.26, z); k.deco(0.38, 0.14, 0.38, c, x, 1.34, z, { breeze: 0.3 });
    }
  }
});
