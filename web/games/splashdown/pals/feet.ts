// Where each of a small animal's four feet is. One that is down stays where it was put until it is picked up again, so
// nothing slides, on the flat, on a slope or up a flight of steps.
import { angle } from '../../../kit/math.ts';
import { clamp01, mix } from '../wildlife/bones.ts';
import type { About, Moves } from './moves.ts';
import { GROUND, lies, type Pal } from './pal.ts';

/**
 * One foot, from where the animal is drawn from, in metres: where it is, and where it was picked up while it is off the
 * ground, `up` that high. `u` is how much of a step it has done, or -1 while it is down, and `long` how many seconds
 * that takes, or 0 while it is the stride that says.
 */
export type Foot = {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  ty: number;
  up: number;
  u: number;
  long: number;
  /** Where its hip was last, over the ground, and how fast that goes. */
  hipX: number;
  hipZ: number;
  vx: number;
  vz: number;
};
export const newFoot = (): Foot => ({
  x: 0,
  y: 0,
  z: 0,
  sx: 0,
  sy: 0,
  sz: 0,
  ty: 0,
  up: 0,
  u: -1,
  long: 0,
  hipX: 0,
  hipZ: 0,
  vx: 0,
  vz: 0,
});

/**
 * For a walk, a trot and a gallop: where in a stride each foot comes down, front left and right, then hind; how much of
 * one each is down for; how long one is for each metre of leg, and for each metre a second; and how high a foot is
 * lifted, for each metre of leg.
 */
const GAITS = [
  { beats: [0.25, 0.75, 0, 0.5], duty: 0.62, long: 1.95, fast: 0, lifts: 0.24 },
  { beats: [0, 0.5, 0.5, 0], duty: 0.46, long: 2.6, fast: 0.05, lifts: 0.32 },
  { beats: [0.5, 0.62, 0, 0.12], duty: 0.3, long: 4.2, fast: 0.14, lifts: 0.42 },
] as const;
/** Seconds a step takes that is only to stand better, and one to catch up with the rest of it. */
const SHUFFLE = 0.2;
const CATCH_UP = 0.12;
/** Metres a second that its feet count as going by at the most. */
const FASTEST = 14;

/**
 * Where its hips are from where it is drawn from, and the way to its right and ahead, for its hind legs and its front
 * ones.
 */
export const frame = { hx: 0, hz: 0, sin: 0, cos: 1, foreSin: 0, foreCos: 1 };
/** Works that out, and gives the way it lies. */
export function framed(p: Pal): number {
  const lie = lies(p);
  const fore = lie + angle(p.yaw - lie) * 0.55;
  frame.hx = p.hx - p.x;
  frame.hz = p.hz - p.z;
  frame.sin = Math.sin(lie);
  frame.cos = Math.cos(lie);
  frame.foreSin = Math.sin(fore);
  frame.foreCos = Math.cos(fore);
  return lie;
}
/** The stride being taken: how, how fast it goes and how long it is, and how long the legs are that take it. */
const pace = {
  gait: GAITS[0] as (typeof GAITS)[number],
  fast: 0,
  long: 0,
  hip: 0,
  about: null as unknown as About,
};
/** Whether its feet have nothing to do with the ground just now. */
export const offGround = (p: Pal): boolean => !!p.leap || p.swims || p.place !== GROUND;

/**
 * Everything about its feet, `dt` seconds on. `hip` is how long its legs are and `out` how far to the side they stand.
 */
export function steps(m: Moves, p: Pal, about: About, dt: number, hip: number, out: number) {
  m.gait = gaitOf(m.gait, p);
  const off = offGround(p);
  let fast = 0;
  let down = 0;
  for (let i = 0; i < 4; i++) {
    const f = m.feet[i];
    hangs(f, i, m, p, dt, hip, out);
    fast = Math.max(fast, Math.hypot(f.vx, f.vz));
    if (m.fresh || off || (about.far && p.speed < 0.1)) sets(f, i, m, p, about, off);
    if (f.u < 0) down++;
  }
  if (off) return;
  fast = Math.min(fast, FASTEST);
  const gait = GAITS[m.gait];
  const long = hip * gait.long + fast * gait.fast;
  pace.gait = gait;
  pace.fast = fast;
  pace.long = long;
  pace.hip = hip;
  pace.about = about;
  const moving = p.speed > 0.12 || fast > 0.5;
  m.go += ((moving ? clamp01(p.speed / (p.kind.walk * 0.6)) : 0) - m.go) * Math.min(1, dt * 12);
  if (moving) m.round = (m.round + (fast * dt) / long) % 1;
  for (let i = 0; i < 4; i++) {
    const f = m.feet[i];
    const y = i > 1 ? p.hy : p.y;
    if (moving && !f.long) {
      strides(f, (m.round + gait.beats[i]) % 1, y);
      continue;
    }
    // Standing, or nearly: a foot that has been left behind comes up level with the rest, no more than two at a time.
    if (f.u < 0) {
      if (down <= 2 || Math.hypot(f.x - f.hipX, f.z - f.hipZ) <= hip * 0.17 + 0.012) continue;
      lifts(f, f.hipX, f.hipZ, y);
      f.long = SHUFFLE;
      down--;
    }
    if (!f.long) f.long = SHUFFLE;
    const u = Math.min(1, f.u + dt / f.long);
    swings(f, f.hipX + f.vx * 0.05, f.hipZ + f.vz * 0.05, u, hip * 0.16, y);
  }
}
/** How it goes, which it keeps to until it has slowed down a good deal. */
function gaitOf(gait: number, { speed, kind }: Pal): number {
  const walks = kind.walk * 1.3;
  const trots = kind.trot * 1.45;
  if (speed < (gait ? walks * 0.85 : walks)) return 0;
  return speed < (gait > 1 ? trots * 0.85 : trots) ? 1 : 2;
}
/** Where the hip over foot `i` is now, a little ahead of that sitting or lying down, and how fast that goes. */
function hangs(f: Foot, i: number, m: Moves, p: Pal, dt: number, hip: number, out: number) {
  const hind = i > 1;
  const side = i & 1 ? out : -out;
  const ahead = hind
    ? hip * 0.5 * m.sit + hip * 0.35 * m.lie - hip * 0.05
    : hip * (0.62 * m.lie + 0.85 * m.bow - 0.06 * m.sit);
  const wide = side * (1 + 0.3 * m.sit * (hind ? 1 : 0) + (hind ? 0.5 : 0) * m.lie);
  const sin = hind ? frame.sin : frame.foreSin;
  const cos = hind ? frame.cos : frame.foreCos;
  const x = p.x + (hind ? frame.hx : 0) + cos * wide - sin * ahead;
  const z = p.z + (hind ? frame.hz : 0) - sin * wide - cos * ahead;
  if (m.fresh || dt <= 0) {
    f.vx = f.vz = 0;
  } else {
    const ease = 1 - Math.exp(-dt * 25);
    f.vx += ((x - f.hipX) / dt - f.vx) * ease;
    f.vz += ((z - f.hipZ) / dt - f.vz) * ease;
  }
  f.hipX = x;
  f.hipZ = z;
}
/** Puts foot `i` right under its hip, without a step. */
function sets(f: Foot, i: number, m: Moves, p: Pal, about: About, off: boolean) {
  const y = i > 1 ? p.hy : p.y;
  f.x = f.hipX;
  f.z = f.hipZ;
  f.y = m.fresh && !off ? about.floor(f.hipX, f.hipZ, y) : y;
  f.up = 0;
  f.u = -1;
}
/** Has a foot do its part of a stride, `at` from 0 to 1 of it. `y` is how high the end of it that that is under is. */
function strides(f: Foot, at: number, y: number) {
  const { fast, long, hip } = pace;
  const { duty, lifts: high } = pace.gait;
  const by = Math.max(fast, 0.1);
  if (at < duty) {
    if (f.u >= 0) {
      const ahead = (duty * long) / 2 / by;
      swings(f, f.hipX + f.vx * ahead, f.hipZ + f.vz * ahead, 1, 0, y);
    } else if (Math.hypot(f.x - f.hipX, f.z - f.hipZ) > long * duty * 0.5 + hip * 0.55) {
      lifts(f, f.hipX, f.hipZ, y);
      f.long = CATCH_UP;
    }
    return;
  }
  const u = (at - duty) / (1 - duty);
  const ahead = (((1 - u) * (1 - duty) + duty / 2) * long) / by;
  const x = f.hipX + f.vx * ahead;
  const z = f.hipZ + f.vz * ahead;
  if (f.u < 0) lifts(f, x, z, y);
  swings(f, x, z, Math.max(f.u, Math.min(0.999, u)), high * hip * Math.min(1, 0.4 + fast * 0.4), y);
}
/** Picks a foot up, to come down at `x`, `z`. */
function lifts(f: Foot, x: number, z: number, y: number) {
  f.sx = f.x;
  f.sy = f.y;
  f.sz = f.z;
  f.u = 0;
  const { about } = pace;
  f.ty = about.far ? y : about.floor(x, z, Math.max(y, f.y));
}
/** Has it `u` of the way there, `high` off the ground halfway, and puts it down once that is 1. */
function swings(f: Foot, x: number, z: number, u: number, high: number, y: number) {
  if (u >= 1) {
    const { about } = pace;
    f.x = x;
    f.z = z;
    f.y = about.far ? y : about.floor(x, z, Math.max(y, f.ty));
    f.up = 0;
    f.u = -1;
    f.long = 0;
    return;
  }
  const k = u * u * (3 - 2 * u);
  f.u = u;
  f.x = mix(f.sx, x, k);
  f.z = mix(f.sz, z, k);
  f.y = mix(f.sy, f.ty, k);
  f.up = Math.sin(u * Math.PI) * high + Math.max(0, f.ty - f.sy) * Math.sin(u * Math.PI) * 0.7;
}
