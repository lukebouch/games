// What a craft meets: the ground as wheels feel it, walls, water, and other craft. Everything here only looks, and
// gives the same answer to the server and to browsers.
import { groundAt, overlaps, watersAt, type World } from '../../../engine/world.ts';
import { seaAt, type Surface, type Tide } from '../sea/surface.ts';
import { SPEC, type Part, type Point } from './craft.ts';
import { BULK, type Craft } from './drive.ts';

/** Which way up something is, and where. `roll` leans it over to its right and `pitch` lifts its nose. */
export type Pose = { x: number; y: number; z: number; yaw: number; pitch: number; roll: number };
type Vec = { x: number; y: number; z: number };

/** Where a point of a craft is in the world. */
export function out(p: Pose, x: number, y: number, z: number, to: Vec = { x: 0, y: 0, z: 0 }): Vec {
  const cr = Math.cos(p.roll);
  const sr = Math.sin(p.roll);
  const cp = Math.cos(p.pitch);
  const sp = Math.sin(p.pitch);
  const cy = Math.cos(p.yaw);
  const sy = Math.sin(p.yaw);
  const a = x * cr + y * sr;
  const b = y * cr - x * sr;
  const c = b * cp - z * sp;
  const d = b * sp + z * cp;
  to.x = p.x + a * cy + d * sy;
  to.y = p.y + c;
  to.z = p.z + d * cy - a * sy;
  return to;
}
/** The other way, for a direction, or for a place once the craft's own has been taken from it. */
export function into(p: Pose, x: number, y: number, z: number, to: Vec = { x: 0, y: 0, z: 0 }): Vec {
  const cr = Math.cos(p.roll);
  const sr = Math.sin(p.roll);
  const cp = Math.cos(p.pitch);
  const sp = Math.sin(p.pitch);
  const cy = Math.cos(p.yaw);
  const sy = Math.sin(p.yaw);
  const a = x * cy - z * sy;
  const d = x * sy + z * cy;
  const b = y * cp + d * sp;
  to.x = a * cr - b * sr;
  to.y = a * sr + b * cr;
  to.z = d * cp - y * sp;
  return to;
}
/** How high their chest is over their feet, which is what they are turned about as they are drawn (arena.ts). */
const CHEST = 1.25;
/**
 * Where the feet of whoever is in a seat are said to be, so that turned about their chest they sit in it, however it
 * leans.
 */
export function seatAt(p: Pose, [x, y, z]: Point, to?: Vec): Vec {
  const at = out(p, x, y + CHEST, z, to);
  at.y -= CHEST;
  return at;
}

// ---- The ground

/** The island goes up in steps of half a metre. Wheels make a slope of each: this steep, felt from this far off. */
const STEEP = 0.6;
const FEEL = 0.9;
/** How much higher than what a wheel stands on something may be and still be rolled up onto: a step, not a wall. */
export const CLIMB = 0.6;
/** How far a wheel may lag under what it is on as it is pushed up, going fast. */
const LAG = 0.3;
/**
 * How high a wheel at `x`, `z` rides, that is at about `y` now: on the highest thing it could have rolled onto, and on
 * the way up to a step before it.
 * It changes no faster than STEEP as the wheel goes along, and is never under the ground. `climb` is how high a step of
 * the ground may be, and `boxes` one of anything built.
 */
export function under(w: World, x: number, z: number, y: number, climb = CLIMB, boxes = climb): number {
  const { start, ids, b } = w.grid;
  const hw = w.w / 2;
  const hd = w.d / 2;
  const ground = w.high ?? w.terrain.h;
  const i = Math.floor(x + hw);
  const k = Math.floor(z + hd);
  let best = groundAt(w, x, z);
  if (i < 0 || k < 0 || i >= w.w || k >= w.d) return best;
  // First what it is right over, as the next step is counted from that.
  const here = k * w.w + i;
  for (let j = start[here]; j < start[here + 1]; j++) {
    const o = ids[j] * 6;
    const top = b[o + 4];
    if (top > best && top <= y + boxes + LAG && x > b[o] && x < b[o + 3] && z > b[o + 2] && z < b[o + 5]) best = top;
  }
  const from = Math.max(y, best);
  const most = from + climb;
  const built = from + boxes;
  const i0 = Math.max(0, Math.floor(x - FEEL + hw));
  const i1 = Math.min(w.w - 1, Math.floor(x + FEEL + hw));
  const k0 = Math.max(0, Math.floor(z - FEEL + hd));
  const k1 = Math.min(w.d - 1, Math.floor(z + FEEL + hd));
  // Then the steps about it, each as the slope up to it. All in one piece, as every wheel and hoof asks each tick.
  for (let k = k0; k <= k1; k++) {
    for (let i = i0; i <= i1; i++) {
      const c = k * w.w + i;
      const step = ground[c];
      if (step > best && step <= most) {
        const slope = step - STEEP * Math.max(i - hw - x, x - (i + 1 - hw), k - hd - z, z - (k + 1 - hd), 0);
        if (slope > best && slope > step - STEEP * FEEL) best = slope;
      }
      for (let j = start[c]; j < start[c + 1]; j++) {
        const o = ids[j] * 6;
        const top = b[o + 4];
        if (top <= best || top > built) continue;
        const slope = top - STEEP * Math.max(b[o] - x, x - b[o + 3], b[o + 2] - z, z - b[o + 5], 0);
        if (slope > best && slope > top - STEEP * FEEL) best = slope;
      }
    }
  }
  return best;
}
/** Colours of ground that wheels slide on. */
const LOOSE = new Set(['#f0d9a0', '#e6cb8e', '#e2a86a', '#efcb98', '#d8c08a', '#f4f8fc', '#dfe9f3']);
export function loose(w: World, x: number, z: number): boolean {
  const i = Math.floor(x + w.w / 2);
  const k = Math.floor(z + w.d / 2);
  return i >= 0 && k >= 0 && i < w.w && k < w.d && LOOSE.has(w.terrain.cap[k * w.w + i]);
}

// ---- Water

/**
 * The top of the water there and how it moves: the sea, with whatever the tide does to it, or a lake, which stands
 * still. Rivers and pools count only for `any`. Null where it is dry.
 */
export function waterAt(w: World, x: number, z: number, tide?: Tide, any = false): Surface | null {
  const sea = seaAt(w, x, z, tide);
  if (sea) return sea;
  let y = -Infinity;
  for (const pool of watersAt(w, x, z)) {
    const inside = x >= pool.x0 && x < pool.x1 && z >= pool.z0 && z < pool.z1;
    if (!pool.deep && (any || !pool.flow) && pool.y > y && inside) y = pool.y;
  }
  return y > groundAt(w, x, z) ? { y, vx: 0, vz: 0 } : null;
}

// ---- Walls and other craft

/** Other craft near by, seven numbers each: its place in BULK, x, y, z, its yaw, and how fast it goes along x and z. */
export const EACH_NEAR = 7;
export type Near = readonly number[];
/**
 * Whether anything reaches into a box, which is let start higher over the ground than over what is built, as a hull
 * slides up a beach but not onto a dock. `ground` is how high the ground counts as, and `soft` marks the boxes of the
 * world that don't count.
 * It is asked several times for everything that moves, so it takes plain numbers.
 */
export function full(
  w: World,
  ground: World['terrain']['h'],
  soft: Uint8Array | null,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  earth: number,
  built: number,
  top: number,
): boolean {
  const { start, ids, b } = w.grid;
  const hw = w.w / 2;
  const hd = w.d / 2;
  for (let k = Math.max(0, Math.floor(z0 + hd)); k <= Math.min(w.d - 1, Math.floor(z1 + hd)); k++) {
    for (let i = Math.max(0, Math.floor(x0 + hw)); i <= Math.min(w.w - 1, Math.floor(x1 + hw)); i++) {
      const c = k * w.w + i;
      if (earth < ground[c]) return true;
      for (let j = start[c]; j < start[c + 1]; j++) {
        const o = ids[j] * 6;
        if (
          x0 < b[o + 3] &&
          x1 > b[o] &&
          built < b[o + 4] &&
          top > b[o + 1] &&
          z0 < b[o + 5] &&
          z1 > b[o + 2] &&
          !soft?.[ids[j]]
        )
          return true;
      }
    }
  }
  return false;
}
/** How near the edge of the world anything may come, in metres. */
export const EDGE = 1.5;
/**
 * Whether its posts have room there: over whatever each stands on and could climb, and under `high` over its own feet.
 * `rise` is how much higher each metre ahead is.
 */
export function room(
  w: World,
  kind: Craft,
  x: number,
  y: number,
  z: number,
  yaw: number,
  rise = 0,
  climb = CLIMB,
  boxes = climb,
  high = SPEC[kind].high,
): boolean {
  const { posts, post: r } = SPEC[kind];
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const ex = w.w / 2 - EDGE;
  const ez = w.d / 2 - EDGE;
  const ground = w.high ?? w.terrain.h;
  for (const a of posts) {
    const px = x + fx * a;
    const pz = z + fz * a;
    const at = y + rise * a;
    if (Math.abs(px) > ex || Math.abs(pz) > ez) return false;
    const from = Math.max(at, under(w, px, pz, at, climb, boxes)) + 0.02;
    const top = Math.max(from + boxes + 0.5, at + high);
    if (full(w, ground, null, px - r, pz - r, px + r, pz + r, from + climb, from + boxes, top)) return false;
  }
  return true;
}
/** Whether something that floats free, in the water or the air, has room there, from its bottom to its top. */
export function clear(w: World, kind: Craft, x: number, y: number, z: number, yaw: number): boolean {
  const { posts, post: r, low, high } = SPEC[kind];
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const ex = w.w / 2 - EDGE;
  const ez = w.d / 2 - EDGE;
  for (const a of posts) {
    const px = x + fx * a;
    const pz = z + fz * a;
    if (Math.abs(px) > ex || Math.abs(pz) > ez || overlaps(w, px - r, y + low, pz - r, px + r, y + high, pz + r))
      return false;
  }
  return true;
}
/** How far a point is from the side of a box turned on the level, `wide` and `long` being half of what it is: 0 inside. */
export function asideOf(wide: number, long: number, bx: number, bz: number, yaw: number, x: number, z: number): number {
  const sn = Math.sin(yaw);
  const cs = Math.cos(yaw);
  const dx = x - bx;
  const dz = z - bz;
  return Math.hypot(Math.max(0, Math.abs(dx * cs - dz * sn) - wide), Math.max(0, Math.abs(dx * sn + dz * cs) - long));
}
type Out = { x: number; z: number };
/** Puts into `n` the way along an axis, or back along it if `off` is behind. */
function facing(n: Out, off: number, x: number, z: number) {
  n.x = off < 0 ? -x : x;
  n.z = off < 0 ? -z : z;
}
/**
 * How far two boxes turned on the level reach into each other, or 0, and into `n` the way out for the first. Each is
 * its middle, its yaw, and half its width and length.
 */
export function meet(
  ax: number,
  az: number,
  ay: number,
  aw: number,
  al: number,
  bx: number,
  bz: number,
  by: number,
  bw: number,
  bl: number,
  n?: Out,
): number {
  const sa = Math.sin(ay);
  const ca = Math.cos(ay);
  const sb = Math.sin(by);
  const cb = Math.cos(by);
  const dx = ax - bx;
  const dz = az - bz;
  const cos = Math.abs(ca * cb + sa * sb);
  const sin = Math.abs(sa * cb - ca * sb);
  // Across the first and along it, and then the second.
  const acrossA = dx * ca - dz * sa;
  const deepAcrossA = aw + bw * cos + bl * sin - Math.abs(acrossA);
  if (deepAcrossA <= 0) return 0;
  const alongA = dx * sa + dz * ca;
  const deepAlongA = al + bw * sin + bl * cos - Math.abs(alongA);
  if (deepAlongA <= 0) return 0;
  const acrossB = dx * cb - dz * sb;
  const deepAcrossB = bw + aw * cos + al * sin - Math.abs(acrossB);
  if (deepAcrossB <= 0) return 0;
  const alongB = dx * sb + dz * cb;
  const deepAlongB = bl + aw * sin + al * cos - Math.abs(alongB);
  if (deepAlongB <= 0) return 0;
  const least = Math.min(deepAcrossA, deepAlongA, deepAcrossB, deepAlongB);
  if (n) {
    if (least === deepAcrossA) facing(n, acrossA, ca, -sa);
    else if (least === deepAlongA) facing(n, alongA, sa, ca);
    else if (least === deepAcrossB) facing(n, acrossB, cb, -sb);
    else facing(n, alongB, sb, cb);
  }
  return least;
}
const met: Out = { x: 0, z: 0 };
/** How far it would be into the worst of what is near, there, and into `n` the way out of that and how fast it goes. */
export function against(
  kind: Craft,
  x: number,
  y: number,
  z: number,
  yaw: number,
  near: Near | undefined,
  n?: Out & { vx: number; vz: number },
): number {
  if (!near) return 0;
  const { wide, long, low, high } = SPEC[kind];
  let worst = 0;
  for (let i = 0; i < near.length; i += EACH_NEAR) {
    const other = BULK[near[i]];
    const bx = near[i + 1];
    const by = near[i + 2];
    const bz = near[i + 3];
    const far = long + wide + other.long + other.wide;
    if (Math.abs(bx - x) > far || Math.abs(bz - z) > far || y + low >= by + other.high || y + high <= by + other.low)
      continue;
    const deep = meet(x, z, yaw, wide, long, bx, bz, near[i + 4], other.wide, other.long, met);
    if (deep <= worst) continue;
    worst = deep;
    if (n) {
      n.x = met.x;
      n.z = met.z;
      n.vx = near[i + 5];
      n.vz = near[i + 6];
    }
  }
  return worst;
}

/** How far along a way, 0 to 1, it first meets one of a craft's boxes, or null. */
export function struck(
  p: Pose,
  body: readonly Part[],
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  fat = 0,
): number | null {
  const from = into(p, ox - p.x, oy - p.y, oz - p.z);
  const way = into(p, dx, dy, dz);
  let best: number | null = null;
  for (const box of body) {
    // From where to where along the way it is between each pair of the box's sides, so far.
    let enters = 0;
    let leaves = 1;
    for (let i = 0; i < 3 && enters <= leaves; i++) {
      const axis = AXES[i];
      const at = from[axis];
      const goes = way[axis];
      const lo = box[i] - fat;
      const hi = box[i + 3] + fat;
      if (Math.abs(goes) < 1e-9) {
        if (at < lo || at > hi) leaves = -1;
        continue;
      }
      const toLow = (lo - at) / goes;
      const toHigh = (hi - at) / goes;
      enters = Math.max(enters, Math.min(toLow, toHigh));
      leaves = Math.min(leaves, Math.max(toLow, toHigh));
    }
    if (enters <= leaves && (best === null || enters < best)) best = enters;
  }
  return best;
}
const AXES = ['x', 'y', 'z'] as const;
