// Things that are thrown, bounce and go off, and sentries set down on the field that shoot by themselves. The server
// runs these, and browsers draw what it says. How hard, how far and how fast is for each game to say.
import { angle as spin, clamp } from '../kit/math.ts';
import { TICK } from '../shared/protocol.ts';
import type { Target } from './ball.ts';
import { eyeOf, heightOf, type Body } from './body.ts';
import type { Control } from './control.ts';
import { BALL_R, EDGE } from './numbers.ts';
import { baseAt, cast, crosses, overlaps, sees, segment, type World } from './world.ts';

type Spot = { x: number; y: number; z: number };
/** Something in the air that goes off in `t` ticks. */
export type Nade = Spot & { id: number; by: number; vx: number; vy: number; vz: number; t: number };
/** How fast it leaves the hand, how hard it falls, the ticks until it goes off, and how many metres that reaches. */
export type NadeSpec = { speed: number; gravity: number; fuse: number; blast: number };

/** How much higher than where they look something thrown leaves the hand. */
export const RAISE = 0.15;
/** One leaving a player's hand, a little above where they look. */
export function toss(b: Body, k: Control, id: number, by: number, { speed, fuse }: NadeSpec): Nade {
  const pitch = Math.min(1.5, k.pitch + RAISE);
  const along = Math.cos(pitch) * speed;
  return {
    id,
    by,
    x: b.x,
    y: eyeOf(b),
    z: b.z,
    vx: b.vx - Math.sin(k.yaw) * along,
    vy: Math.sin(pitch) * speed,
    vz: b.vz - Math.cos(k.yaw) * along,
    t: fuse,
  };
}
/** Flies and bounces for a tick. True once it goes off. */
export function stepNade(w: World, n: Nade, gravity: number): boolean {
  n.vy -= gravity * TICK;
  const x = n.x + n.vx * TICK;
  const y = n.y + n.vy * TICK;
  const z = n.z + n.vz * TICK;
  const hit = segment(w, n.x, n.y, n.z, x, y, z);
  const edge = crosses(w, n.x, n.y, n.z, x - n.x, y - n.y, z - n.z);
  // Off the edge of a base it just drops.
  if (edge <= 1 && (!hit || edge * Math.hypot(x - n.x, y - n.y, z - n.z) < hit.dist)) {
    n.vx *= -0.3;
    n.vz *= -0.3;
    n.vy = Math.min(n.vy, 0);
  } else if (!hit) {
    n.x = x;
    n.y = y;
    n.z = z;
  } else {
    // Just off what it hit, so that it starts the next tick outside.
    n.x = hit.x + hit.nx * 0.02;
    n.y = hit.y + hit.ny * 0.02;
    n.z = hit.z + hit.nz * 0.02;
    const into = n.vx * hit.nx + n.vy * hit.ny + n.vz * hit.nz;
    const keep = hit.ny > 0.5 ? 0.75 : 0.9;
    n.vx = (n.vx - 1.4 * into * hit.nx) * keep;
    n.vy = (n.vy - 1.4 * into * hit.ny) * keep;
    n.vz = (n.vz - 1.4 * into * hit.nz) * keep;
  }
  return --n.t <= 0;
}
/** Whether a blast of `reach` metres reaches someone: near enough, and not behind something. */
export function blasts(w: World, n: Spot, p: Target, reach: number): boolean {
  const tall = heightOf(p);
  const y = clamp(n.y, p.y, p.y + tall);
  const d = Math.hypot(p.x - n.x, y - n.y, p.z - n.z);
  return d < reach && [0.3, 0.9].some(k => sees(w, n.x, n.y + 0.1, n.z, p.x, p.y + tall * k, p.z));
}
/** Where a blast of `reach` metres leaves marks, flung `marks` ways spread evenly all round. */
export function* sprayed(w: World, n: Spot, reach: number, marks = 14) {
  for (let i = 0; i < marks; i++) {
    const up = 1 - ((i + 0.5) * 2) / marks;
    const r = Math.sqrt(1 - up * up);
    const a = i * 2.4;
    const hit = cast(w, n.x, n.y + 0.1, n.z, Math.cos(a) * r, up, Math.sin(a) * r, reach);
    if (hit) yield hit;
  }
}

/** `yaw` is which way it was put down, and `aim` and `pitch` where it points now. */
export type Sentry = Spot & {
  id: number;
  by: number;
  yaw: number;
  aim: number;
  pitch: number;
  /** Ticks until it can fire again. */
  cool: number;
  /** Hits it can still take. */
  hp: number;
};
export type SentrySpec = {
  /** Metres it sees, and radians it turns to either side. */
  range: number;
  arc: number;
  /** Radians a second it turns, and ticks between two balls. */
  turn: number;
  fire: number;
  /** How fast its balls leave, how hard they fall, and seconds that who it shoots at is tested behind it. */
  speed: number;
  gravity: number;
  behind: number;
};
/** How high it looks from, half as wide and as tall as it is to balls, and half of what it needs on the ground. */
export const SENTRY_EYE = 0.85;
export const SENTRY_WIDE = 0.4;
export const SENTRY_TALL = 1.2;
const HALF = 0.35;
/** Where a sentry put down now would stand, or null if there is no room or floor for it. */
export function placeFor(w: World, b: Body, yaw: number): Spot | null {
  if (!b.ground) return null;
  const x = b.x - Math.sin(yaw) * 1.2;
  const z = b.z - Math.cos(yaw) * 1.2;
  const eye = eyeOf(b);
  if (Math.abs(x) > w.w / 2 - EDGE || Math.abs(z) > w.d / 2 - EDGE || !sees(w, b.x, eye, b.z, x, eye, z)) return null;
  if (baseAt(w, x, b.y, z) || baseAt(w, b.x, b.y, b.z)) return null;
  const floor = cast(w, x, eye, z, 0, -1, 0, eye - b.y + 1);
  if (!floor || Math.abs(floor.y - b.y) > 0.8) return null;
  const y = floor.y + 0.02;
  // Its feet may overhang a small step, but not be inside one.
  return overlaps(w, x - HALF, y + 0.2, z - HALF, x + HALF, y + 1.1, z + HALF) ? null : { x, y: floor.y, z };
}
/** How far along a ball's way this tick, 0 to 1, it meets a sentry, or null. Plain numbers, as every ball asks. */
export function strikes(
  s: Spot,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
): number | null {
  const r = SENTRY_WIDE + BALL_R;
  let a = 0;
  let e = 1;
  for (const [o, d, lo, hi] of [
    [ox, dx, s.x - r, s.x + r],
    [oy, dy, s.y - BALL_R, s.y + SENTRY_TALL + BALL_R],
    [oz, dz, s.z - r, s.z + r],
  ]) {
    if (Math.abs(d) < 1e-12) {
      if (o < lo || o > hi) return null;
      continue;
    }
    const p = (lo - o) / d;
    const q = (hi - o) / d;
    a = Math.max(a, Math.min(p, q));
    e = Math.min(e, Math.max(p, q));
    if (a > e) return null;
  }
  return a;
}
/** How far up or down it can see someone, in radians. */
const TILT = 0.6;
/** The nearest of these a sentry can see in its arc, and how far off. */
function nearestInArc(w: World, s: Sentry, foes: Iterable<Body>, { range, arc }: SentrySpec) {
  const y = s.y + SENTRY_EYE;
  const sin = Math.sin(s.yaw);
  const cos = Math.cos(s.yaw);
  let best: Body | null = null;
  let near = range;
  for (const f of foes) {
    const dx = f.x - s.x;
    const dz = f.z - s.z;
    const d = Math.hypot(dx, f.y + 0.9 - y, dz);
    const flat = Math.hypot(dx, dz);
    const inArc = -dx * sin - dz * cos >= Math.cos(arc) * flat;
    if (d >= near || !inArc || Math.abs(Math.atan2(f.y + 0.9 - y, flat)) > TILT) continue;
    if (sees(w, s.x, y, s.z, f.x, f.y + heightOf(f) * 0.6, f.z)) {
      near = d;
      best = f;
    }
  }
  return best && { foe: best, near };
}
/** Turns a sentry to the nearest of these it can see in its arc. True if it fires now. */
export function stepSentry(w: World, s: Sentry, foes: Iterable<Body>, spec: SentrySpec): boolean {
  if (s.cool > 0) s.cool--;
  const at = nearestInArc(w, s, foes, spec);
  let yaw = s.yaw;
  let pitch = 0;
  if (at) {
    // Leads them, and allows for the drop and for being tested against where they were.
    const { foe } = at;
    const t = at.near / spec.speed;
    const lead = t - spec.behind;
    const dx = foe.x + foe.vx * lead - s.x;
    const dz = foe.z + foe.vz * lead - s.z;
    const up = foe.y + heightOf(foe) * 0.6 - (s.y + SENTRY_EYE);
    yaw = Math.atan2(-dx, -dz);
    pitch = Math.atan2(up + (spec.gravity * t * t) / 2, Math.hypot(dx, dz));
  }
  // It never points outside its arc.
  yaw = s.yaw + clamp(spin(yaw - s.yaw), -spec.arc, spec.arc);
  const by = spin(yaw - s.aim);
  const tilt = pitch - s.pitch;
  const max = spec.turn * TICK;
  s.aim = spin(s.aim + clamp(by, -max, max));
  s.pitch += clamp(tilt, -max, max);
  if (!at || s.cool || Math.abs(by) > 0.05 || Math.abs(tilt) > 0.05) return false;
  s.cool = spec.fire;
  return true;
}
