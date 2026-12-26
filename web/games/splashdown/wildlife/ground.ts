// What is known of the ground an animal walks on, a metre at a time, and what can be asked of it: whether it can stand
// there, how high its feet are, and how far it can walk straight. survey.ts works it out and route.ts finds ways over it.

/** What the ground is made of. */
export const OTHER = 0;
export const GRASS = 1;
export const WOODS = 2;
export const ROCK = 3;
export const SNOW = 4;
export const SAND = 5;
export const DESERT = 6;
/** The most of one step an animal's own ground may differ from the next metre's before it is an edge. */
export const EDGE = 0.6;
/** How far from anything in the way is looked, in metres. */
export const WIDEST = 6;

export type Land = {
  w: number;
  d: number;
  /** How high the floor of each metre is, row by row from the northwest corner as in the world's terrain. */
  y: Float32Array;
  /** Clear space over it, in tenths of a metre, up to 255. */
  head: Uint8Array;
  /** How many metres it is to the nearest wall, trunk or edge, or to the railway: 0 on one. */
  wide: Uint8Array;
  /** The same with the railway only as so much ground, for whatever somebody takes across it. */
  open: Uint8Array;
  /** How high water stands there, or far below everything where there is none. */
  water: Float32Array;
  /** What it is made of. */
  of: Uint8Array;
  /** 1 where something tall grows that can be walked through, such as corn. */
  thick: Uint8Array;
};

/** Which metre a place is in, or -1 off the island. */
export function cellAt(l: Land, x: number, z: number): number {
  const i = Math.floor(x + l.w / 2);
  const k = Math.floor(z + l.d / 2);
  return i < 0 || k < 0 || i >= l.w || k >= l.d ? -1 : k * l.w + i;
}
export const floorAt = (l: Land, x: number, z: number): number => {
  const c = cellAt(l, x, z);
  return c < 0 ? 0 : l.y[c];
};
/** How deep water is there, or 0 where it is dry. */
export const depthAt = (l: Land, c: number): number => (c < 0 ? 0 : Math.max(0, l.water[c] - l.y[c]));

/**
 * What an animal needs of the ground: metres to each side, tenths of a metre overhead, how high a step it takes, and
 * how deep it wades. One that swims keeps `float` metres of itself under water and may go anywhere there is some, or
 * only where it is `least` metres deep. One with `rails` goes over the railway, which nothing does by itself.
 */
export type Needs = {
  wide: number;
  tall: number;
  step: number;
  wade: number;
  float?: number;
  least?: number;
  rails?: boolean;
};
export const can = (l: Land, n: Needs, c: number): boolean =>
  c >= 0 &&
  l.head[c] >= n.tall &&
  (n.rails ? l.open : l.wide)[c] >= n.wide &&
  (n.float !== undefined ? n.least === undefined || depthAt(l, c) >= n.least : depthAt(l, c) <= n.wade);
/** Where its feet or its belly are there. */
export function restAt(l: Land, n: Needs, x: number, z: number): number {
  const c = cellAt(l, x, z);
  if (c < 0) return 0;
  const y = l.y[c];
  return n.float !== undefined && l.water[c] - n.float > y ? l.water[c] - n.float : y;
}
/**
 * How far of the way from one place straight to another it can walk, 0 to 1, looking at every metre the line so much as
 * touches.
 */
export function walks(l: Land, n: Needs, x0: number, z0: number, x1: number, z1: number): number {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const sx = dx > 0 ? 1 : -1;
  const sz = dz > 0 ? 1 : -1;
  const tx = dx ? 1 / Math.abs(dx) : Infinity;
  const tz = dz ? 1 / Math.abs(dz) : Infinity;
  const endx = Math.floor(x1);
  const endz = Math.floor(z1);
  let i = Math.floor(x0);
  let k = Math.floor(z0);
  let nx = dx ? (sx > 0 ? i + 1 - x0 : x0 - i) * tx : Infinity;
  let nz = dz ? (sz > 0 ? k + 1 - z0 : z0 - k) * tz : Infinity;
  let y = restAt(l, n, x0, z0);
  // One line of metres after another until the one it ends in, which on the very line between two is the one to the
  // south or east of it.
  while (i !== endx || k !== endz) {
    const east = k === endz || (i !== endx && nx < nz);
    const t = east ? nx : nz;
    if (east) {
      i += sx;
      nx += tx;
    } else {
      k += sz;
      nz += tz;
    }
    const next = restAt(l, n, i + 0.5, k + 0.5);
    if (!can(l, n, cellAt(l, i + 0.5, k + 0.5)) || Math.abs(next - y) > n.step)
      return Math.max(0, t - 0.02 * Math.min(tx, tz));
    y = next;
  }
  return 1;
}
/** A place in tenths of a metre, as acts have it (way.ts), rounded without ever leaving the metre it is in. */
export const tenths = (at: number): number => {
  const n = Math.round(at * 10);
  return Math.floor(n / 10) === Math.floor(at) ? n : Math.floor(at) * 10 + 9;
};
