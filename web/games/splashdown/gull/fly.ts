// How someone who is out flies about the island as a seagull. The server flies everyone's, and each browser flies its
// own ahead of it, so neither may use anything of its own.
import { clamp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { CROUCH, JUMP, type Control } from '../../../engine/control.ts';
import { cast, groundAt, slide, sunk, waterAt, type World } from '../../../engine/world.ts';

/** `s` is how fast it goes the way it faces, and `x`, `y`, `z` its feet. */
export type Gull = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  s: number;
  /** On its feet, or afloat. */
  down: boolean;
  /** Swimming beneath the surface. */
  under: boolean;
  /** Flapping rather than gliding. */
  flap: boolean;
  /** Ticks more of falling head over heels, after paint hit it, and ticks until it can land again after taking off. */
  dizzy: number;
  up: number;
};
/** Half as wide, and as high, as it is for bumping into things. */
const HALF = 0.22;
const HIGH = 0.42;
/** Metres a second it settles at gliding, flapping and braking, and the least and most there is. */
const GLIDE = 13;
const FLAP = 19;
const BRAKE = 7;
const LEAST = 4;
const MOST = 34;
/** Metres a second it hops about at, and how hard it falls once hit. */
const HOP = 3;
const DROP = 16;
/** How far out past the island's edges it can go, and how high. */
export const OUT = 70;
export const CEILING = 110;
/** Over how many metres past those it is brought to a stop. */
const EASE = 20;
/**
 * How far down it has to look to go under, as a swimmer does, and the least water there has to be beneath it, in
 * metres.
 */
const DUCK = 0.4;
const DEEP = 0.8;
/**
 * Metres a second it swims at, how fast it floats up when left alone, and the most that a dive from high up takes in
 * with it.
 */
const SWIM = 7;
const BUOY = 1.6;
const PLUNGE = 16;
/** Going up faster than this it bursts out into the air rather than stop at the top. */
const LEAP = 3;
/** Ticks it tumbles for when hit. */
export const DIZZY = 70;

export const hatch = (x: number, y: number, z: number): Gull => ({
  x,
  y,
  z,
  vx: 0,
  vy: 7,
  vz: 0,
  s: 8,
  down: false,
  under: false,
  flap: true,
  dizzy: 0,
  up: 30,
});

/**
 * The top of the water it is under, if any. The map's own stops at its edges, and past those there is open sea to look
 * at, which has to hold it up as well.
 */
function seaOver(w: World, x: number, y: number, z: number): number | undefined {
  const top = waterAt(w, x, y, z);
  const open = w.backdrop.land?.water ?? 0;
  return top === undefined && (Math.abs(x) >= w.w / 2 || Math.abs(z) >= w.d / 2) && y < open ? open : top;
}

const within = (w: World, x: number, z: number) => Math.abs(x) < w.w / 2 - HALF && Math.abs(z) < w.d / 2 - HALF;
/**
 * The surface over it while it swims, or null once it is out of the water. In the way into a room of air that is level
 * with the floor there.
 */
function roof(w: World, { x, y, z }: Gull): number | null {
  const deep = sunk(w, x, y, z);
  if (!deep) return null;
  for (const a of w.airs ?? []) {
    if (x > a.x0 && x < a.x1 && z > a.z0 && z < a.z1 && y <= a.y0) {
      const up = a.y0 - y;
      if (up < 4 && (up < 0.1 || !cast(w, x, y + 0.05, z, 0, 1, 0, up))) return a.y0;
    }
  }
  return y + deep;
}
/**
 * Whether its controls take it down into the water it is on, or has just come down to. There is no sea bed past the
 * island's edges, so nobody goes under there.
 */
function dives(w: World, g: Gull, k: Control, top: number) {
  if (
    g.dizzy ||
    (g.up && !g.down) ||
    k.b & JUMP ||
    !within(w, g.x, g.z) ||
    !sunk(w, g.x, top - DEEP, g.z) ||
    groundAt(w, g.x, g.z) > top - DEEP
  )
    return false;
  // Coming down it goes on in unless it brakes. Once afloat it has to mean it.
  return !!(k.b & CROUCH) || (k.pitch < -DUCK && (g.down ? k.fwd > 0 : k.fwd >= 0));
}

/** One tick of its controls, which must be tidy. */
export function fly(w: World, g: Gull, k: Control) {
  const sy = Math.sin(k.yaw);
  const cy = Math.cos(k.yaw);
  const sp = Math.sin(k.pitch);
  const cp = Math.cos(k.pitch);
  const jump = !!(k.b & JUMP);
  g.flap = false;
  if (g.up) g.up--;
  if (g.under) {
    // It swims the way it faces, wings and all, and bobs up like a cork when it stops.
    if (g.dizzy) g.dizzy--;
    const on = g.dizzy ? 0 : k.fwd;
    const side = g.dizzy ? 0 : k.side;
    const rise = g.dizzy ? 0 : (jump ? 1 : 0) - (k.b & CROUCH ? 1 : 0);
    const idle = !on && !side && !rise;
    const vx = -sy * cp * on + cy * side;
    const vy = sp * on + rise;
    const vz = -cy * cp * on - sy * side;
    const l = SWIM / Math.max(1, Math.hypot(vx, vy, vz));
    g.vx += (vx * l - g.vx) * 0.07;
    g.vy += ((idle ? BUOY : vy * l) - g.vy) * 0.07;
    g.vz += (vz * l - g.vz) * 0.07;
    g.flap = !idle;
    g.s = LEAST;
  } else if (g.dizzy) {
    g.dizzy--;
    g.down = false;
    g.vx *= 0.98;
    g.vz *= 0.98;
    g.vy = Math.max(-18, g.vy - DROP * TICK);
    g.s = LEAST;
  } else if (g.down && !jump) {
    // Hopping about, wherever it faces.
    const vx = (cy * k.side - sy * k.fwd) * HOP;
    const vz = (-sy * k.side - cy * k.fwd) * HOP;
    g.vx += (vx - g.vx) * 0.2;
    g.vz += (vz - g.vz) * 0.2;
    g.vy = -4;
    g.s = 0;
  } else {
    if (g.down) {
      g.down = false;
      g.up = 30;
      g.s = 9;
      g.vy = 6;
    }
    g.flap = jump || k.fwd > 0 || g.up > 0;
    // It trades height for speed and back, and settles at a speed of its own.
    g.s = clamp(g.s + ((g.flap ? FLAP : k.fwd < 0 ? BRAKE : GLIDE) - g.s) * 0.9 * TICK - sp * 15 * TICK, LEAST, MOST);
    const slow = Math.max(0, 9 - g.s);
    const lift = jump ? 5 : 0;
    const vx = -sy * cp * g.s + cy * k.side * 6;
    const vy = sp * g.s + lift - slow * 0.7;
    const vz = -cy * cp * g.s - sy * k.side * 6;
    g.vx += (vx - g.vx) * 0.09;
    g.vy += (vy - g.vy) * 0.09;
    g.vz += (vz - g.vz) * 0.09;
  }
  // Turned back gently at the edges of all there is.
  const wide = w.w / 2 + OUT;
  const deep = w.d / 2 + OUT;
  if (g.x * g.vx > 0) g.vx *= clamp((wide + EASE - Math.abs(g.x)) / EASE, 0, 1);
  if (g.z * g.vz > 0) g.vz *= clamp((deep + EASE - Math.abs(g.z)) / EASE, 0, 1);
  if (g.vy > 0) g.vy *= clamp((CEILING + EASE - g.y) / EASE, 0, 1);
  const box = [g.x - HALF, g.y, g.z - HALF, g.x + HALF, g.y + HIGH, g.z + HALF] as const;
  const dy = g.vy * TICK;
  const my = slide(w, 1, dy, ...box);
  g.y += my;
  const dx = g.vx * TICK;
  const mx = slide(w, 0, dx, g.x - HALF, g.y, g.z - HALF, g.x + HALF, g.y + HIGH, g.z + HALF);
  g.x += mx;
  const dz = g.vz * TICK;
  const mz = slide(w, 2, dz, g.x - HALF, g.y, g.z - HALF, g.x + HALF, g.y + HIGH, g.z + HALF);
  g.z += mz;
  if (mx !== dx) {
    g.vx = 0;
    g.s *= 0.9;
  }
  if (mz !== dz) {
    g.vz = 0;
    g.s *= 0.9;
  }
  if (g.under) {
    // The sea bed ends where the island's map does.
    const wide = w.w / 2 - HALF * 2;
    const deep = w.d / 2 - HALF * 2;
    if (Math.abs(g.x) > wide) {
      g.x = clamp(g.x, -wide, wide);
      g.vx = 0;
    }
    if (Math.abs(g.z) > deep) {
      g.z = clamp(g.z, -deep, deep);
      g.vz = 0;
    }
    const land = groundAt(w, g.x, g.z);
    if (g.y < land) {
      g.y = land;
      g.vy = 0;
    }
    if (my !== dy) g.vy = 0;
    const top = roof(w, g);
    if (top !== null && g.y < top - 0.05) return;
    // Out into the air, or only as far as the top.
    g.under = false;
    if (top !== null) g.y = top;
    if (g.vy > LEAP && !g.dizzy) {
      g.vy = Math.max(g.vy, 6);
      g.s = 9;
      g.up = 30;
    } else if (top !== null && !g.dizzy) {
      g.down = true;
      g.vy = 0;
    }
    return;
  }
  const pool = roof(w, g);
  const top = pool ?? seaOver(w, g.x, g.y, g.z);
  const afloat = top !== undefined && g.y < top;
  if (afloat && dives(w, g, k, top)) {
    g.under = true;
    g.down = false;
    g.up = 0;
    g.y = Math.min(g.y, top - 0.1);
    const v = Math.hypot(g.vx, g.vy, g.vz);
    const l = Math.min(1, PLUNGE / Math.max(1, v));
    g.vx *= l;
    g.vy = Math.min(g.vy * l, -3);
    g.vz *= l;
    return;
  }
  if (afloat) {
    g.y = top;
    g.vy = 0;
  }
  // Ground that rose over it, or that it was put right into, would let it fall on through.
  const inside = Math.abs(g.x) < w.w / 2 && Math.abs(g.z) < w.d / 2;
  const land = inside ? groundAt(w, g.x, g.z) : -Infinity;
  const buried = g.y < land;
  if (buried) {
    g.y = land;
    g.vy = 0;
  }
  const floor = afloat || buried || (my !== dy && dy < 0);
  if (my !== dy) g.vy = 0;
  if (floor && !g.dizzy && (!g.up || g.down)) g.down = true;
  else if (g.down && !floor) {
    g.down = false;
    g.s = 6;
  }
}
