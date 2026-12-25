// How balls fly, bounce and land. The server and browsers both run this, a 60 Hz tick at a time.
import { heightOf } from './body.ts';
import { mm } from './control.ts';
import { BALL_R, HALF } from './numbers.ts';
import { TICK } from '../shared/protocol.ts';
import { crosses, segment, sunk, type Hit, type World } from './world.ts';

/** What a ball does besides fly straight, fall and stop where it lands. */
export type Flight = {
  /** Several at once, at most `wide` off where they were aimed, as a share of how far they have gone. */
  fan?: { n: number; wide: number };
  /** How many times it bounces, and how much of its speed it keeps each time. */
  hops?: { n: number; keep: number };
  /**
   * It loses this share of its speed each tick until it only goes as `to` says, in metres a second: carried off by the
   * wind.
   */
  drift?: { by: number; to: readonly [x: number, y: number, z: number] };
  /** How big it is, as the distance from its middle at which it touches someone. */
  size?: number;
};
/**
 * `t` is ticks left to fly, and `g` how hard it is pulled down. One that does anything but fly and stop goes `as` its
 * flight says, and has `hops` bounces left.
 */
export type Ball<F extends Flight = Flight> = {
  g: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  t: number;
  as?: F;
  hops?: number;
};
/**
 * Every ball that sets off with one that has just been fired, that one first. The rest fan out round it, each a set way
 * off in a ring of its own, turned a little by `seed`.
 */
export function fanned<B extends Ball>(b: B, seed: number): B[] {
  const fan = b.as?.fan;
  const all = [b];
  if (!fan) return all;
  // Across the way it goes and up from it, square to each other, all with arithmetic that comes out the same
  // everywhere.
  const { vx, vy, vz } = b;
  const v = Math.sqrt(vx * vx + vy * vy + vz * vz);
  const flat = Math.sqrt(vx * vx + vz * vz) || 1e-6;
  const rx = -vz / flat;
  const rz = vx / flat;
  const ux = (-rz * vy) / v;
  const uy = flat / v;
  const uz = (rx * vy) / v;
  const off = (i: number) => ((Math.imul(seed + 31, 0x9e3779b1) ^ Math.imul(i + 1, 0x85ebca6b)) >>> 16) / 65536 - 0.5;
  for (let i = 1; i < fan.n; i++) {
    const [s, c] = RING[(i - 1) % RING.length];
    const r = (i <= RING.length / 2 ? 0.5 : 0.95) * fan.wide;
    const a = (c * r + off(i) * fan.wide * 0.4) * v;
    const e = (s * r + off(i + 40) * fan.wide * 0.4) * v;
    all.push({ ...b, vx: mm(vx + rx * a + ux * e), vy: mm(vy + uy * e), vz: mm(vz + rz * a + uz * e) });
  }
  return all;
}
/** Ways round a circle, up and across: five near its middle and then the rest between them, further out. */
const RING = [
  [1, 0],
  [0.31, 0.95],
  [-0.81, 0.59],
  [-0.81, -0.59],
  [0.31, -0.95],
  [-1, 0],
  [-0.31, 0.95],
  [0.81, 0.59],
  [0.81, -0.59],
  [-0.31, -0.95],
] as const;
export type Target = { id: number; x: number; y: number; z: number; crouch: boolean };
/** Where someone can be hit. */
export const targetOf = (id: number, b: { x: number; y: number; z: number; crouch: boolean }): Target => ({
  id,
  x: b.x,
  y: b.y,
  z: b.z,
  crouch: b.crouch,
});
/**
 * `on` is who it hit, or null for the world. `box` as in world.ts Hit. For a player the normal faces back along the
 * flight.
 */
export type Impact = {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  on: number | null;
  box: number;
};
/**
 * Flies a ball one tick. 'gone' once its time is up or it meets the edge of a base. Pass only targets it may hit, so
 * never whoever fired it.
 */
export function stepBall(w: World, b: Ball, targets: Iterable<Target> = []): Impact | 'gone' | null {
  const ox = b.x;
  const oy = b.y;
  const oz = b.z;
  fly(w, b);
  const dx = b.x - ox;
  const dy = b.y - oy;
  const dz = b.z - oz;
  const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const hit = segment(w, ox, oy, oz, b.x, b.y, b.z);
  const edge = crosses(w, ox, oy, oz, dx, dy, dz);
  const wall = hit ? hit.dist / l : 1;
  const popped = edge < wall || (edge === 1 && !hit);
  const open = !hit && !popped;
  let best = popped ? edge : wall;
  let on: number | null = null;
  for (const t of targets) {
    const at = meets(b, ox, oy, oz, t);
    if (at === null || at > best) continue;
    // With nothing else in the way, they may be right at the end of it.
    if (at < best || (on === null && open)) {
      best = at;
      on = t.id;
    }
  }
  if (on !== null || popped) {
    b.x = ox + dx * best;
    b.y = oy + dy * best;
    b.z = oz + dz * best;
    return on === null ? 'gone' : { x: b.x, y: b.y, z: b.z, nx: -dx / l, ny: -dy / l, nz: -dz / l, on, box: -1 };
  }
  if (hit && b.hops && --b.t > 0) {
    bounce(b, hit);
    return null;
  }
  if (hit) {
    b.x = hit.x;
    b.y = hit.y;
    b.z = hit.z;
    return { x: hit.x, y: hit.y, z: hit.z, nx: hit.nx, ny: hit.ny, nz: hit.nz, on: null, box: hit.box };
  }
  return --b.t <= 0 ? 'gone' : null;
}

/** Moves it one tick through the air or the water, whatever is in the way. */
function fly(w: World, b: Ball) {
  if (w.deeps) soak(w, b);
  b.vy -= b.g * TICK;
  w.gale?.(b);
  const drift = b.as?.drift;
  if (drift) {
    const { by, to } = drift;
    b.vx += (to[0] - b.vx) * by;
    b.vy += (to[1] - b.vy) * by;
    b.vz += (to[2] - b.vz) * by;
  }
  b.x += b.vx * TICK;
  b.y += b.vy * TICK;
  b.z += b.vz * TICK;
}
/** Off the face it hit, and clear of it. */
function bounce(b: Ball, hit: Hit) {
  const into = 2 * (b.vx * hit.nx + b.vy * hit.ny + b.vz * hit.nz);
  const { keep } = b.as!.hops!;
  b.hops!--;
  b.vx = (b.vx - into * hit.nx) * keep;
  b.vy = (b.vy - into * hit.ny) * keep;
  b.vz = (b.vz - into * hit.nz) * keep;
  b.x = hit.x + hit.nx * 0.02;
  b.y = hit.y + hit.ny * 0.02;
  b.z = hit.z + hit.nz * 0.02;
}
/**
 * Deep water takes a ball's speed the faster it goes, so that any reaches about 15 m, and it sinks a little and is
 * spent. Only whatever falls, as a look along an aim doesn't.
 */
function soak(w: World, b: Ball) {
  if (!b.g || !sunk(w, b.x, b.y, b.z)) return;
  const v = Math.hypot(b.vx, b.vy, b.vz);
  const k = 1 / (1 + WATER_DRAG * v * TICK);
  b.vx *= k;
  b.vy = b.vy * k - WATER_SINK * TICK;
  b.vz *= k;
  if (v < SPENT) b.t = Math.min(b.t, 1);
}
const WATER_DRAG = 0.2;
const WATER_SINK = 9;
const SPENT = 4;
/** How far along its way from the last tick's place, 0 to 1, a ball meets a player's box. */
function meets(b: Ball, ox: number, oy: number, oz: number, t: Target): number | null {
  const size = b.as?.size ?? BALL_R;
  const r = HALF + size;
  let enter = 0;
  let leave = 1;
  for (const [from, d, lo, hi] of [
    [ox, b.x - ox, t.x - r, t.x + r],
    [oy, b.y - oy, t.y - size, t.y + heightOf(t) + size],
    [oz, b.z - oz, t.z - r, t.z + r],
  ]) {
    if (Math.abs(d) < 1e-12) {
      if (from < lo || from > hi) return null;
      continue;
    }
    const p = (lo - from) / d;
    const q = (hi - from) / d;
    enter = Math.max(enter, Math.min(p, q));
    leave = Math.min(leave, Math.max(p, q));
    if (enter > leave) return null;
  }
  return enter;
}
