// The land as whatever grows on it knows it: which metres would do for each haunt. Looked over once for an island.
import { finish } from '../../../kit/steps.ts';
import { rgb } from '../../../kit/three/color.ts';
import type { Box, World } from '../../../engine/world.ts';
import { onTrack } from '../railway/line.ts';
import { DESERT, GRASS, OTHER, SAND, SNOW, WOODS, cellAt, depthAt, landOf, type Land } from '../wildlife/land.ts';
import { PLANTS, type Haunt } from './plants.ts';

/**
 * The floors of caves that are nobody's way through: roads and the bed of the sea are left out by colour, as nothing
 * else tells them apart.
 */
const PAVED = new Set([
  '#666b76',
  '#f0c94a',
  '#8b8580',
  '#6d7480',
  '#7f8790',
  '#cdbb8a',
  '#b0a585',
  '#5d6872',
  '#6b7780',
]);
/** Needles under pines, still water's bed, and grass on dunes. */
const NEEDLES = '#8f6b45';
const STILL = '#a8a67c';
const DUNE = '#b9c572';

/** The four sides of a trunk. */
export const SIDES = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
] as const;

export type Survey = {
  /** Every metre each haunt would do for, every one that can be got to, and every one with something flat on it. */ at: Record<
    Haunt,
    Int32Array
  >;
  seen: Uint8Array;
  laid: Uint8Array;
  trunks: readonly (readonly [x: number, z: number, side: number])[];
};
const known = new WeakMap<Land, Survey>();
/** Nothing lies on it, nobody has planted anything there, and no train goes over it. */
const bare = (w: World, l: Land, c: number) =>
  !l.thick[c] &&
  l.head[c] >= 19 &&
  Math.abs(l.y[c] - w.terrain.h[c]) <= 0.01 &&
  !onTrack(w, (c % l.w) + 0.5 - l.w / 2, l.y[c], Math.floor(c / l.w) + 0.5 - l.d / 2);
type Suits = (w: World, l: Land, c: number) => boolean;
const isOpen = (l: Land, c: number, wide: number) => l.head[c] === 255 && l.wide[c] >= wide;
const isDry = (l: Land, c: number) => depthAt(l, c) <= 0;
const isGreen = (l: Land, c: number) => l.of[c] === GRASS || l.of[c] === WOODS;
const SUITS: Record<Haunt, Suits> = {
  seabed: (_, l, c) => isOpen(l, c, 1) && depthAt(l, c) > 1.7 && depthAt(l, c) < 4.6 && l.water[c] < 0.3,
  pond(w, l, c) {
    const deep = depthAt(l, c);
    const isStill = w.terrain.cap[c] === STILL || isGreen(l, c);
    return deep > 0.1 && deep < 1.05 && l.water[c] > 0.3 && isStill && l.head[c] >= 21;
  },
  cave({ terrain }, l, c) {
    const isUnder = terrain.lie !== undefined && terrain.lie[c] - l.y[c] > 2.2 && l.head[c] < 110;
    return isUnder && isDry(l, c) && l.y[c] > -1 && l.wide[c] <= 2 && !PAVED.has(terrain.cap[c]);
  },
  desert: (_, l, c) => l.of[c] === DESERT && isDry(l, c) && isOpen(l, c, 1),
  meadow: (_, l, c) => l.of[c] === GRASS && isDry(l, c) && isOpen(l, c, 2),
  wood: (w, l, c) => l.of[c] === WOODS && isDry(l, c) && l.wide[c] >= 1 && w.terrain.cap[c] !== NEEDLES,
  pines(w, l, c) {
    const isHigh = w.terrain.cap[c] === NEEDLES || (l.of[c] === WOODS && l.y[c] > 9);
    return isHigh && isDry(l, c) && l.wide[c] >= 1;
  },
  glade: (_, l, c) =>
    isGreen(l, c) && isDry(l, c) && l.wide[c] >= 1 && near(l, c, l.of[c] === GRASS ? WOODS : GRASS, 4),
  snow: (_, l, c) => l.of[c] === SNOW && isDry(l, c) && isOpen(l, c, 1),
  hedge: (_, l, c) => l.of[c] === GRASS && isDry(l, c) && l.wide[c] <= 1 && l.head[c] >= 21,
  dune(w, l, c) {
    const isDune = w.terrain.cap[c] === DUNE;
    if (!isDune && l.of[c] !== SAND) return false;
    return isDry(l, c) && isOpen(l, c, 1) && l.y[c] > 0.2 && l.y[c] < 9 && (isDune || near(l, c, GRASS, 4));
  },
  nowhere: (_, l, c) => l.of[c] !== OTHER && isDry(l, c) && isOpen(l, c, 2),
  trunk: () => false,
};
/** Whether a metre of ground would do for one that likes such a place. */
export const suits = (w: World, l: Land, h: Haunt, c: number) => bare(w, l, c) && SUITS[h](w, l, c);
/** Whether there is any of another sort of ground so many metres off. */
function near(l: Land, c: number, of: number, r: number): boolean {
  for (const [x, z] of [
    [r, 0],
    [-r, 0],
    [0, r],
    [0, -r],
  ]) {
    if (l.of[c + x + z * l.w] === of) return true;
  }
  return false;
}
/** Between one step and the next: metres or boxes gone through, and rows of metres. */
const MANY = 8192;
const ROWS = 32;
/** Every metre that can be walked, waded or swum to, a jump up at a time. */
function* reached(w: World, l: Land): Generator<void, Uint8Array> {
  const seen = new Uint8Array(l.y.length);
  const todo: number[] = [];
  const add = (c: number) => {
    if (c >= 0 && !seen[c]) {
      seen[c] = 1;
      todo.push(c);
    }
  };
  for (const s of w.scattered) {
    const c = cellAt(l, s.x, s.z);
    if (Math.abs(s.y - l.y[c]) < 0.7) add(c);
  }
  for (let n = 1; todo.length; n++) {
    if (n % MANY === 0) yield;
    const c = todo.pop()!;
    const x = c % l.w;
    const up = Math.max(l.y[c], l.water[c] - 0.4) + 1.05;
    if (x > 0 && l.head[c - 1] >= 18 && l.y[c - 1] <= up) add(c - 1);
    if (x < l.w - 1 && l.head[c + 1] >= 18 && l.y[c + 1] <= up) add(c + 1);
    if (c >= l.w && l.head[c - l.w] >= 18 && l.y[c - l.w] <= up) add(c - l.w);
    if (c + l.w < l.y.length && l.head[c + l.w] >= 18 && l.y[c + l.w] <= up) add(c + l.w);
  }
  return seen;
}
/**
 * Marks where something lies flat on the ground that can be walked over, as rails and their sleepers, mats and painted
 * lines do, out of the world's boxes from `from` on.
 */
function* markCovered(w: World, l: Land, laid: Uint8Array, from = 0): Generator<void> {
  for (let idx = from; idx < w.boxes.length; idx++) {
    if (idx % MANY === 0) yield;
    const b = w.boxes[idx];
    if (Math.max(b.x1 - b.x0, b.z1 - b.z0) < 1 || b.y1 - b.y0 > 0.6) continue;
    const c = cellAt(l, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2);
    if (c < 0 || b.y0 > l.y[c] + 0.15 || b.y1 < l.y[c] || b.y1 > l.y[c] + 0.35) continue;
    // One that is turned is taken to be as wide as it is long.
    const x = (b.x0 + b.x1) / 2;
    const z = (b.z0 + b.z1) / 2;
    const r = b.ry ? Math.max(b.x1 - b.x0, b.z1 - b.z0) / 2 : 0;
    const wx = Math.max(r, (b.x1 - b.x0) / 2) + 0.4;
    const wz = Math.max(r, (b.z1 - b.z0) / 2) + 0.4;
    for (let k = Math.floor(z - wz); k <= z + wz; k++) {
      for (let i = Math.floor(x - wx); i <= x + wx; i++) {
        const cell = cellAt(l, i + 0.5, k + 0.5);
        if (cell >= 0) laid[cell] = 1;
      }
    }
  }
}
function isTrunk(b: Box) {
  const wx = b.x1 - b.x0;
  const wz = b.z1 - b.z0;
  const high = b.y1 - b.y0;
  if (b.deco || b.hide || b.rx || b.ry || b.rz || high < 3 || high > 26) return false;
  if (Math.min(wx, wz) < 0.5 || Math.max(wx, wz) > 2.6 || Math.abs(wx - wz) > 0.3) return false;
  const [red, green, blue] = rgb(b.c);
  return red > green * 1.25 && green > blue * 1.1 && red < 0.45;
}
/**
 * The bark of something with room for a comb on it, out of all that is as thick and as brown as a trunk and has
 * something over it.
 */
function* trunks(w: World, l: Land, seen: Uint8Array): Generator<void, Survey['trunks']> {
  const all: [number, number, number][] = [];
  for (const [n, b] of w.boxes.entries()) {
    if (n % MANY === 0) yield;
    if (!isTrunk(b)) continue;
    const wx = b.x1 - b.x0;
    const wz = b.z1 - b.z0;
    const x = (b.x0 + b.x1) / 2;
    const z = (b.z0 + b.z1) / 2;
    SIDES.forEach(([dx, dz], side) => {
      const c = cellAt(l, x + dx * (wx / 2 + 0.7), z + dz * (wz / 2 + 0.7));
      if (
        c < 0 ||
        !seen[c] ||
        (l.of[c] !== WOODS && l.of[c] !== GRASS) ||
        l.head[c] < 24 ||
        l.head[c] === 255 ||
        depthAt(l, c) > 0 ||
        b.y0 > l.y[c] + 0.4 ||
        b.y1 < l.y[c] + 3
      )
        return;
      all.push([Math.round((x + (dx * wx) / 2) * 20) / 20, Math.round((z + (dz * wz) / 2) * 20) / 20, side]);
    });
  }
  return all;
}
/** What there is of each haunt on the island before anything was put on it, which is the longest part: once is enough. */
export function* surveyBase(w: World): Generator<void, Survey> {
  const l = landOf(w);
  let s = known.get(l);
  if (s) return s;
  const seen = yield* reached(w, l);
  const laid = new Uint8Array(l.y.length);
  yield* markCovered(w, l, laid);
  const at = {} as Record<Haunt, Int32Array>;
  const some: number[] = [];
  for (let k = 14; k < l.d - 14; k++) {
    if (k % ROWS === 0) yield;
    for (let i = 14; i < l.w - 14; i++) {
      const c = k * l.w + i;
      if (seen[c] && !laid[c] && bare(w, l, c)) some.push(c);
    }
  }
  for (const h of new Set(PLANTS.map(p => p.haunt))) {
    if (h === 'trunk') {
      at[h] = new Int32Array();
      continue;
    }
    const all: number[] = [];
    const any = h === 'nowhere' || h === 'cave' || h === 'seabed' || h === 'pond';
    for (const [n, c] of some.entries()) {
      if (n % MANY === 0) yield;
      if ((any || l.of[c] !== OTHER) && SUITS[h](w, l, c)) all.push(c);
    }
    at[h] = Int32Array.from(all);
  }
  known.set(l, (s = { at, seen, laid, trunks: yield* trunks(w, l, seen) }));
  return s;
}
/** The island as it is, or as it was with whatever has been put on it since laid over it. */
export const survey = (w: World): Survey => finish(surveyInSteps(w));
/** The same, a little at a time. */
export function* surveyInSteps(w: World): Generator<void, Survey> {
  if (!w.under || w.under === w) return yield* surveyBase(w);
  const l = landOf(w);
  let s = known.get(l);
  if (s) return s;
  const base = yield* surveyBase(w.under);
  const laid = base.laid.slice();
  yield* markCovered(w, l, laid, w.under.boxes.length);
  known.set(l, (s = { at: base.at, seen: base.seen, laid, trunks: base.trunks }));
  return s;
}
