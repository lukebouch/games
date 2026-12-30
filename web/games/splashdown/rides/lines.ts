// Where the island's rides go and when, worked out once from the marks in its world. The server and browsers both do it
// and must agree to the last digit, so there is nothing here but + - * / and square roots.
import type { Mark, Post, World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { ease, limit } from '../exact.ts';
import { CAR, MAST, type Cable, type Point } from './cable.ts';
import { cableOf, frontOf, linesOf } from './cable-way.ts';

export type { Cable } from './cable.ts';

const sq = Math.sqrt;

// ---- Zip lines

/**
 * How far under the cable the feet of whoever hangs from it are, and how high the cable's ends are over the floors
 * there.
 */
export const HANG = 2.15;
export const ENDS = 2.6;
/**
 * How far to the right of the cable they hang, holding on with their left hand, and how far behind that hand, which is
 * so ahead of their eyes and up to the left.
 */
const ASIDE = 0.27;
const BEHIND = 0.6;
/** How far it sags for each metre it goes, unless that would have it climb again before the end. */
const SAG = 0.032;
/**
 * From the cable's upper end to its lower. `n` is its mark, `l` how far it goes along the ground, that way, and `sag`
 * how far it hangs below a straight line in the middle.
 */
export type Zip = {
  n: number;
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
  l: number;
  dx: number;
  dz: number;
  sag: number;
};
function zipOf(m: Mark, n: number): Zip | null {
  if (!m.to) return null;
  const here = [m.x, m.y + ENDS, m.z];
  const there = [m.to[0], m.to[1] + ENDS, m.to[2]];
  const [[x0, y0, z0], [x1, y1, z1]] = here[1] >= there[1] ? [here, there] : [there, here];
  const l = sq((x1 - x0) * (x1 - x0) + (z1 - z0) * (z1 - z0));
  if (l < 4) return null;
  return {
    n,
    x0,
    y0,
    z0,
    x1,
    y1,
    z1,
    l,
    dx: (x1 - x0) / l,
    dz: (z1 - z0) / l,
    sag: Math.min(SAG * l, (y0 - y1) * 0.22),
  };
}
/** How high its cable is, `u` of the way along, and how much it climbs there for each whole way along. */
export const cableAt = (q: Zip, u: number) => q.y0 + (q.y1 - q.y0) * u - 4 * q.sag * u * (1 - u);
export const climbAt = (q: Zip, u: number) => q.y1 - q.y0 - 4 * q.sag * (1 - 2 * u);
/** Metres of cable for each whole way along. */
export const stretchAt = (q: Zip, u: number) => {
  const c = climbAt(q, u);
  return sq(q.l * q.l + c * c);
};

/**
 * Where the feet are of whoever hangs `u` of the way along it. At both ends they are right under it, where the handle
 * is taken and let go.
 */
export function hangAt(q: Zip, u: number, out: Point): Point {
  const k = Math.min(1, (u * q.l) / 3, ((1 - u) * q.l) / 3);
  const a = ASIDE * k;
  const b = BEHIND * k;
  out.x = q.x0 + (q.x1 - q.x0) * u - q.dz * a - q.dx * b;
  out.y = cableAt(q, u) - HANG;
  out.z = q.z0 + (q.z1 - q.z0) * u + q.dx * a - q.dz * b;
  return out;
}

// ---- The cannon

/**
 * How hard a shot is pulled down, and the ticks from getting in to the bang: in at the back, up the barrel as it is
 * wound to where it aims, and a drum roll.
 */
export const PULL = 14;
export const LOADED = 40;
export const AIMED = 112;
export const BANG = 192;
/**
 * How far the pivot of the barrel is ahead of and over where they get in, and how far along the barrel from there their
 * eyes are once they are up it.
 */
const PIVOT = { ahead: 1.95, up: 0.75 };
export const SNOUT = 2.75;
/** From an eye at the end of a barrel down to the feet that belong to it, standing. */
const EYE = 1.65;
/**
 * `f` is the way the cannon faces, `pivot` what its barrel turns on, `d` the way it points when it fires, `from` the
 * feet of whoever is shot, `v` how fast they go, and `ticks` how long until they are there.
 */
export type Cannon = {
  n: number;
  at: Point;
  f: { x: number; z: number };
  pivot: Point;
  d: Point;
  from: Point;
  v: Point;
  to: Point;
  ticks: number;
};
function cannonOf(m: Mark, n: number): Cannon | null {
  if (!m.to) return null;
  const f = frontOf(m);
  const pivot = { x: m.x + f.x * PIVOT.ahead, y: m.y + PIVOT.up, z: m.z + f.z * PIVOT.ahead };
  const to = { x: m.to[0], y: m.to[1], z: m.to[2] };
  let d: Point = { x: f.x * 0.6, y: 0.8, z: f.z * 0.6 };
  let from = pivot;
  let v = d;
  let ticks = 1;
  // Where the shot starts depends on which way it goes, which settles in a few goes.
  for (let i = 0; i < 8; i++) {
    from = { x: pivot.x + d.x * SNOUT, y: pivot.y + d.y * SNOUT - EYE, z: pivot.z + d.z * SNOUT };
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const l = sq(dx * dx + dz * dz);
    const top = Math.max(from.y, to.y) + 24 + 0.2 * l;
    const up = sq((2 * (top - from.y)) / PULL);
    const down = sq((2 * (top - to.y)) / PULL);
    ticks = Math.round((up + down) / TICK);
    const t = ticks * TICK;
    v = { x: dx / t, y: (to.y - from.y + (PULL * TICK * TICK * ticks * (ticks + 1)) / 2) / t, z: dz / t };
    const s = sq(v.x * v.x + v.y * v.y + v.z * v.z);
    d = { x: v.x / s, y: v.y / s, z: v.z / s };
  }
  return { n, at: m, f, pivot, d, from, v, to, ticks };
}
/**
 * The way a barrel points `s` ticks after someone got in: low, to be got into, then wound up and round to where it
 * aims.
 */
export function barrelAt(c: Cannon, s: number, out: Point): Point {
  const e = ease((s - LOADED * 0.6) / (AIMED - LOADED * 0.6));
  const x = c.f.x * 0.94 * (1 - e) + c.d.x * e;
  const y = 0.34 * (1 - e) + c.d.y * e;
  const z = c.f.z * 0.94 * (1 - e) + c.d.z * e;
  const l = sq(x * x + y * y + z * z);
  out.x = x / l;
  out.y = y / l;
  out.z = z / l;
  return out;
}

// ---- What throws people up

/** How far from its middle a mushroom or a geyser's column reaches. */
export const CAP = 2.35;
export const SPOUT = 1.9;
export type Bounce = { n: number; x: number; y: number; z: number; up: number };
/**
 * Goes off every `every` ticks, `late` of them after the match's first. The column stands `h` high and throws at `v`
 * metres a second whoever is in it.
 */
export type Geyser = {
  n: number;
  x: number;
  y: number;
  z: number;
  up: number;
  h: number;
  v: number;
  every: number;
  late: number;
};
/** Ticks that it rumbles for first, and that it spouts for. */
export const RUMBLE = 270;
export const GUSH = 290;
const geyserOf = (m: Mark, n: number): Geyser => {
  const up = m.n ?? 50;
  const v = 10 + 0.2 * up;
  const every = 60 * (25 + (n % 4) * 2);
  return { n, x: m.x, y: m.y, z: m.z, up, h: Math.max(2, up - (v * v) / 40), v, every, late: (n * 977) % every };
};
/**
 * How far into rumbling a geyser is, 0 to 1, how much of its column stands, and the ticks since it went off, or until it
 * does if below 0.
 */
export type Gush = { warn: number; up: number; since: number };
export function gushAt<T extends Gush>(g: Geyser, tick: number, out: T): T {
  let p = (tick + g.late) % g.every;
  if (p < 0) p += g.every;
  const since = p - (g.every - GUSH);
  out.since = since;
  out.warn = since < -RUMBLE || since >= 0 ? 0 : 1 + since / RUMBLE;
  out.up = standing(since);
  return out;
}
/** How much of a column stands that many ticks after it went off. */
function standing(since: number) {
  if (since < 0) return 0;
  if (since < 40) return 1 - (1 - since / 40) * (1 - since / 40);
  if (since > GUSH - 70) return ease((GUSH - since) / 70);
  return 1;
}

/** How fast a geyser throws up whatever is right there at a tick, in metres a second, or 0. */
export function spouting(w: World, x: number, y: number, z: number, tick: number): number {
  for (const g of ridesOf(w).geysers) {
    if (Math.hypot(x - g.x, z - g.z) < SPOUT && y > g.y - 1 && y < g.y + 2 && gushAt(g, tick, gush).up > 0) return g.v;
  }
  return 0;
}
const gush: Gush = { warn: 0, up: 0, since: 0 };

export type Rides = {
  zips: Zip[];
  cables: Cable[];
  cannons: Cannon[];
  bounces: Bounce[];
  geysers: Geyser[];
  none: boolean;
};
const known = new WeakMap<World, Rides>();
/** Every ride there is on it. */
export function ridesOf(w: World): Rides {
  let rides = known.get(w);
  if (!rides) known.set(w, (rides = findRides(w)));
  return rides;
}
function findRides(w: World): Rides {
  /** What `make` makes of each mark of a kind, which it is given with its place among all of them. */
  const each = <T>(kind: string, make: (m: Mark, n: number) => T | null) =>
    (w.marks ?? []).flatMap((m, n) => {
      const ride = m.kind === kind ? make(m, n) : null;
      return ride === null ? [] : [ride];
    });
  const rides = {
    zips: each('zip', zipOf),
    cables: linesOf(each('cable', m => m)).map(stops => cableOf(w, stops)),
    cannons: each('cannon', cannonOf),
    bounces: each('bounce', (m, n) => ({ n, x: m.x, y: m.y, z: m.z, up: m.n ?? 9 })),
    geysers: each('geyser', geyserOf),
  };
  return { ...rides, none: Object.values(rides).every(all => all.length === 0) };
}
/** The cable cars' pylons, for robots to go round, from a little way into the ground up. */
export const pylonsOf = (w: World): Post[] =>
  ridesOf(w).cables.flatMap(c => c.pylons.map(p => ({ x: p.x, z: p.z, r: MAST, y0: p.foot - 1, y1: p.y + CAR.rope })));
/**
 * The highest cable within `r` metres of a spot, for whatever flies to keep over, as none of them is in the world:
 * -Infinity if there is none.
 */
export function strungOver(w: World, x: number, z: number, r: number): number {
  const { zips, cables } = ridesOf(w);
  let top = -Infinity;
  for (const q of zips) {
    const d = (x - q.x0) * q.dx + (z - q.z0) * q.dz;
    const off = (x - q.x0) * q.dz - (z - q.z0) * q.dx;
    if (off > -r && off < r && d > -r && d < q.l + r) top = Math.max(top, cableAt(q, limit((d - r) / q.l, 0, 1)));
  }
  for (const c of cables) {
    if (x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) top = Math.max(top, ropeOver(c, x, z, r));
  }
  return top;
}
/** The same for one line of cable cars. */
function ropeOver(c: Cable, x: number, z: number, r: number) {
  let top = -Infinity;
  for (const t of c.tracks) {
    for (let i = 0; i < t.x.length; i += 4) {
      if ((t.x[i] - x) * (t.x[i] - x) + (t.z[i] - z) * (t.z[i] - z) < r * r) top = Math.max(top, t.y[i] + CAR.rope);
    }
  }
  return top;
}
