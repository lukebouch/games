// Where the railway goes, and how a train gets along it from one station to the next. All of it is + - * / and square
// roots, so that the server and every browser agree to the last digit.
import type { World } from '../../../engine/world.ts';
import { CROSSINGS, LINE, STATIONS, TUNNELS } from './route.ts';

// No other island has this line. During the survey we check this for every square metre.
const carries = new WeakMap<World['terrain']['h'], boolean>();
export function hasRailway(w: World): boolean {
  const { h } = w.terrain;
  let yes = carries.get(h);
  if (yes === undefined) {
    yes = !!w.marks?.some(m => m.kind === 'railway');
    carries.set(h, yes);
  }
  return yes;
}
export const onTrack = (w: World, x: number, y: number, z: number, room = 0) =>
  hasRailway(w) && inTheWay(x, y, z, room);

const N = LINE.length / 3;
/** Metres round. */
export const LENGTH = N * 2;
/**
 * A place on the line, level with the bed, and the way to go on from it: `dx` and `dz` a metre along on the level, and
 * `dy` how much that rises.
 */
export type On = { x: number; y: number; z: number; dx: number; dy: number; dz: number };
export const newOn = (): On => ({ x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 1 });
const sq = Math.sqrt;
export const wrap = (s: number) => {
  const r = s % LENGTH;
  return r < 0 ? r + LENGTH : r;
};
/** How far on from `a` it is to `b`, less than none if it is nearer backwards. */
export const between = (a: number, b: number) => {
  const d = wrap(b - a);
  return d > LENGTH / 2 ? d - LENGTH : d;
};
/** So many metres along it, in a curve through every point that it goes by. */
export function on(s: number, to: On): On {
  const u = wrap(s) / 2;
  const f = Math.floor(u);
  const t = u - f;
  const b = (f % N) * 3;
  const a = ((f + N - 1) % N) * 3;
  const c = ((f + 1) % N) * 3;
  const d = ((f + 2) % N) * 3;
  let l = 0;
  for (let i = 0; i < 3; i++) {
    const A = LINE[a + i];
    const B = LINE[b + i];
    const C = LINE[c + i];
    const D = LINE[d + i];
    const q = 2 * A - 5 * B + 4 * C - D;
    const e = 3 * B - A - 3 * C + D;
    const at = 0.5 * (2 * B + (C - A + (q + e * t) * t) * t);
    const way = 0.5 * (C - A + (2 * q + 3 * e * t) * t);
    if (i === 0) {
      to.x = at;
      to.dx = way;
    } else if (i === 1) {
      to.y = at;
      to.dy = way;
    } else {
      to.z = at;
      to.dz = way;
    }
  }
  l = sq(to.dx * to.dx + to.dz * to.dz);
  to.dx /= l;
  to.dy /= l;
  to.dz /= l;
  return to;
}
/**
 * The nearest place on it to somewhere, how far off that is on the level, to the right if above 0, and how high its bed
 * is there. Looks at every point, so it is not for doing every tick to everyone.
 */
export function nearest(x: number, z: number): { s: number; off: number; y: number } {
  let best = 0;
  let m = Infinity;
  for (let i = 0; i < N; i++) {
    const e = (LINE[i * 3] - x) ** 2 + (LINE[i * 3 + 2] - z) ** 2;
    if (e < m) {
      m = e;
      best = i * 2;
    }
  }
  const p = newOn();
  let s = best;
  for (let i = 0; i < 3; i++) {
    on(s, p);
    s += (x - p.x) * p.dx + (z - p.z) * p.dz;
  }
  on(s, p);
  return { s: wrap(s), off: (z - p.z) * p.dx - (x - p.x) * p.dz, y: p.y };
}
/** For each CELL metres of the island, one past the nearest of the line's points if that is anywhere near, else 0. */
const CELL = 4;
const WIDE = 132;
const BESIDE = 9;
let cells: Uint16Array | null = null;
function grid(): Uint16Array {
  const g = new Uint16Array(WIDE * WIDE);
  const near = new Float32Array(WIDE * WIDE).fill(Infinity);
  const far = BESIDE + CELL;
  for (let i = 0; i < N; i++) {
    const x = LINE[i * 3];
    const z = LINE[i * 3 + 2];
    const a = Math.floor(x / CELL) + WIDE / 2;
    const b = Math.floor(z / CELL) + WIDE / 2;
    for (let k = b - 4; k <= b + 4; k++) {
      for (let j = a - 4; j <= a + 4; j++) {
        const e = ((j + 0.5 - WIDE / 2) * CELL - x) ** 2 + ((k + 0.5 - WIDE / 2) * CELL - z) ** 2;
        const c = k * WIDE + j;
        if (e < far * far && e < near[c]) {
          near[c] = e;
          g[c] = i + 1;
        }
      }
    }
  }
  return g;
}
export type Beside = { s: number; off: number; y: number };
/** The same for wherever is within BESIDE metres of it, and null for anywhere else, at next to no cost. */
export function beside(x: number, z: number, to: Beside = { s: 0, off: 0, y: 0 }): Beside | null {
  const a = Math.floor(x / CELL) + WIDE / 2;
  const b = Math.floor(z / CELL) + WIDE / 2;
  const i = a < 0 || b < 0 || a >= WIDE || b >= WIDE ? 0 : (cells ??= grid())[b * WIDE + a];
  if (!i) return null;
  let s = (i - 1) * 2;
  for (let n = 0; n < 4; n++) {
    on(s, here);
    s += (x - here.x) * here.dx + (z - here.z) * here.dz;
  }
  on(s, here);
  to.s = wrap(s);
  to.off = (z - here.z) * here.dx - (x - here.x) * here.dz;
  to.y = here.y;
  return to.off < BESIDE && to.off > -BESIDE ? to : null;
}
const here = newOn();
const found: Beside = { s: 0, off: 0, y: 0 };
/**
 * Whether something `room` metres across the middle would stand in the train's way there, at about the height of its
 * bed.
 */
export function inTheWay(x: number, y: number, z: number, room = 0): boolean {
  const q = beside(x, z, found);
  return !!q && q.off < room + 2 && q.off > -room - 2 && y > q.y - 2.2 && y < q.y + 4.4;
}
export const inTunnel = (s: number, margin = 0) => TUNNELS.some(([a, l]) => wrap(s - a + margin) < l + 2 * margin);

/**
 * The fastest it goes, and the slowest it is on the way up anything, in metres a second. Nobody on foot keeps up with
 * it on the flat, and anyone can catch it uphill or on a tight bend.
 */
export const TOP = 8.6;
const CRAWL = 4.6;
/** How it gathers speed and brakes, and how hard it leans on a bend, in metres a second, each second. */
const PULL = 0.62;
const BRAKE = 0.8;
const LEAN = 1.75;
/** How far from its middle the bends and hills it feels are. */
const FEEL = [-14, -7, 0, 7, 14];
/** How fast it may go there, going `d`: 1 onward, -1 back. */
export function limit(s: number, d: 1 | -1): number {
  let v = TOP;
  let rise = 0;
  const a = newOn();
  const b = newOn();
  for (const f of FEEL) {
    on(s + f - 3, a);
    on(s + f + 3, b);
    const x = b.dx - a.dx;
    const z = b.dz - a.dz;
    const bend = sq(x * x + z * z) / 6;
    if (bend > 1e-4) v = Math.min(v, sq(LEAN / bend));
    rise += (b.y - a.y) / 6 / FEEL.length;
  }
  return Math.max(CRAWL, Math.min(v, TOP - Math.max(0, rise * d) * 52));
}
/**
 * From one station to the next that way: how far it is, and, `ds` metres apart, how fast it goes there and the second
 * it gets there.
 */
export type Leg = {
  from: number;
  to: number;
  d: 1 | -1;
  s: number;
  long: number;
  ds: number;
  v: Float64Array;
  t: Float64Array;
};
/**
 * Where the middle of the train stands at each station: beside the platform, and clear of a level crossing if a few
 * metres either way will do it.
 */
const NUDGE = [-6, 0, 0, 7.6, 4.6];
export const STANDS = STATIONS.map((q, i) => q.at + NUDGE[i]);
const legs = new Map<number, Leg>();
export function legFrom(i: number, d: 1 | -1): Leg {
  const key = i * 2 + (d > 0 ? 1 : 0);
  const had = legs.get(key);
  if (had) return had;
  const n = STANDS.length;
  const to = (i + d + n) % n;
  const long = wrap((STANDS[to] - STANDS[i]) * d);
  const m = Math.ceil(long);
  const ds = long / m;
  const v = new Float64Array(m + 1);
  const t = new Float64Array(m + 1);
  for (let k = 1; k < m; k++) {
    const most = limit(STANDS[i] + d * k * ds, d);
    v[k] = Math.min(most, sq(v[k - 1] * v[k - 1] + 2 * PULL * ds));
  }
  for (let k = m - 1; k > 0; k--) v[k] = Math.min(v[k], sq(v[k + 1] * v[k + 1] + 2 * BRAKE * ds));
  for (let k = 1; k <= m; k++) t[k] = t[k - 1] + (2 * ds) / (v[k] + v[k - 1]);
  const leg: Leg = { from: i, to, d, s: STANDS[i], long, ds, v, t };
  legs.set(key, leg);
  return leg;
}
/** How far along a leg it is so many seconds after it left, and how fast it goes. */
export function along(q: Leg, sec: number, to: { s: number; v: number }): void {
  const m = q.t.length - 1;
  if (sec <= 0) {
    to.s = 0;
    to.v = 0;
    return;
  }
  if (sec >= q.t[m]) {
    to.s = q.long;
    to.v = 0;
    return;
  }
  let lo = 0;
  let hi = m;
  while (hi - lo > 1) {
    const k = (lo + hi) >> 1;
    if (q.t[k] <= sec) lo = k;
    else hi = k;
  }
  const a = q.v[lo];
  const e = (q.v[hi] * q.v[hi] - a * a) / (2 * q.ds);
  const t = sec - q.t[lo];
  to.s = lo * q.ds + a * t + 0.5 * e * t * t;
  to.v = a + e * t;
}
/** The level crossings, with where each is. */
export const CROSSES = CROSSINGS.map(([at, w, gates]) => ({ at, w, gates, on: on(at, newOn()) }));
