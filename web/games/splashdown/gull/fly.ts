// How someone who is out flies about the island as a seagull. The server flies everyone's, and each browser flies its
// own ahead of it, so neither may use anything of its own.
import { clamp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { CROUCH, JUMP, type Control } from '../../../engine/control.ts';
import { cast, groundAt, slide, sunk, waterAt, type World } from '../../../engine/world.ts';

export type Gull = {
  /** Where its feet are, and how fast it moves. */
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** How fast it goes the way it faces. */
  speed: number;
  /** On its feet, or afloat. */
  down: boolean;
  /** Swimming beneath the surface. */
  under: boolean;
  /** Flapping rather than gliding. */
  flaps: boolean;
  /** Ticks more of falling head over heels, after paint hit it. */
  dizzy: number;
  /** Ticks until it can land again after taking off. */
  rising: number;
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
/** Ticks it tumbles for when hit, and that it climbs for whenever it takes off. */
export const DIZZY = 70;
const RISES = 30;

export const hatch = (x: number, y: number, z: number): Gull => ({
  x,
  y,
  z,
  vx: 0,
  vy: 7,
  vz: 0,
  speed: 8,
  down: false,
  under: false,
  flaps: true,
  dizzy: 0,
  rising: RISES,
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
    (g.rising && !g.down) ||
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
  g.flaps = false;
  if (g.rising) g.rising--;
  if (g.under) swims(g, k);
  else if (g.dizzy) tumbles(g);
  else if (g.down && !(k.b & JUMP)) hops(g, k);
  else soars(g, k);
  turnsBack(w, g);
  const dy = g.vy * TICK;
  const isStopped = moves(w, g, dy);
  if (g.under) staysIn(w, g, isStopped);
  else settles(w, g, k, isStopped, isStopped && dy < 0);
}

// ---- Where its controls send it
/** It swims the way it faces, wings and all, and bobs up like a cork when it stops. */
function swims(g: Gull, k: Control) {
  if (g.dizzy) g.dizzy--;
  const on = g.dizzy ? 0 : k.fwd;
  const side = g.dizzy ? 0 : k.side;
  const rise = g.dizzy ? 0 : (k.b & JUMP ? 1 : 0) - (k.b & CROUCH ? 1 : 0);
  const isIdle = !on && !side && !rise;
  const sy = Math.sin(k.yaw);
  const cy = Math.cos(k.yaw);
  const cp = Math.cos(k.pitch);
  const vx = -sy * cp * on + cy * side;
  const vy = Math.sin(k.pitch) * on + rise;
  const vz = -cy * cp * on - sy * side;
  const l = SWIM / Math.max(1, Math.hypot(vx, vy, vz));
  g.vx += (vx * l - g.vx) * 0.07;
  g.vy += ((isIdle ? BUOY : vy * l) - g.vy) * 0.07;
  g.vz += (vz * l - g.vz) * 0.07;
  g.flaps = !isIdle;
  g.speed = LEAST;
}
/** Head over heels, all the way down. */
function tumbles(g: Gull) {
  g.dizzy--;
  g.down = false;
  g.vx *= 0.98;
  g.vz *= 0.98;
  g.vy = Math.max(-18, g.vy - DROP * TICK);
  g.speed = LEAST;
}
/** Hopping about, wherever it faces. */
function hops(g: Gull, k: Control) {
  const sy = Math.sin(k.yaw);
  const cy = Math.cos(k.yaw);
  const vx = (cy * k.side - sy * k.fwd) * HOP;
  const vz = (-sy * k.side - cy * k.fwd) * HOP;
  g.vx += (vx - g.vx) * 0.2;
  g.vz += (vz - g.vz) * 0.2;
  g.vy = -4;
  g.speed = 0;
}
/** On the wing, trading height for speed and back, and settling at a speed of its own. */
function soars(g: Gull, k: Control) {
  if (g.down) {
    g.down = false;
    g.rising = RISES;
    g.speed = 9;
    g.vy = 6;
  }
  const isJumping = !!(k.b & JUMP);
  g.flaps = isJumping || k.fwd > 0 || g.rising > 0;
  const sy = Math.sin(k.yaw);
  const cy = Math.cos(k.yaw);
  const sp = Math.sin(k.pitch);
  const cp = Math.cos(k.pitch);
  g.speed = clamp(g.speed + (cruising(g, k) - g.speed) * 0.9 * TICK - sp * 15 * TICK, LEAST, MOST);
  const slow = Math.max(0, 9 - g.speed);
  const lift = isJumping ? 5 : 0;
  const vx = -sy * cp * g.speed + cy * k.side * 6;
  const vy = sp * g.speed + lift - slow * 0.7;
  const vz = -cy * cp * g.speed - sy * k.side * 6;
  g.vx += (vx - g.vx) * 0.09;
  g.vy += (vy - g.vy) * 0.09;
  g.vz += (vz - g.vz) * 0.09;
}
function cruising(g: Gull, k: Control): number {
  if (g.flaps) return FLAP;
  return k.fwd < 0 ? BRAKE : GLIDE;
}

// ---- Where that gets it
/** Turned back gently at the edges of all there is. */
function turnsBack(w: World, g: Gull) {
  const wide = w.w / 2 + OUT;
  const deep = w.d / 2 + OUT;
  if (g.x * g.vx > 0) g.vx *= clamp((wide + EASE - Math.abs(g.x)) / EASE, 0, 1);
  if (g.z * g.vz > 0) g.vz *= clamp((deep + EASE - Math.abs(g.z)) / EASE, 0, 1);
  if (g.vy > 0) g.vy *= clamp((CEILING + EASE - g.y) / EASE, 0, 1);
}
/** Moves it as far as it can go, `dy` of it up. True if something above or beneath it was in the way. */
function moves(w: World, g: Gull, dy: number): boolean {
  const my = slides(w, g, 1, dy);
  g.y += my;
  const dx = g.vx * TICK;
  const mx = slides(w, g, 0, dx);
  g.x += mx;
  const dz = g.vz * TICK;
  const mz = slides(w, g, 2, dz);
  g.z += mz;
  if (mx !== dx) {
    g.vx = 0;
    g.speed *= 0.9;
  }
  if (mz !== dz) {
    g.vz = 0;
    g.speed *= 0.9;
  }
  return my !== dy;
}
const slides = (w: World, { x, y, z }: Gull, axis: 0 | 1 | 2, d: number) =>
  slide(w, axis, d, x - HALF, y, z - HALF, x + HALF, y + HIGH, z + HALF);

// ---- In the water, on it, and on its feet
/** Keeps one that swims over the sea bed, until it comes up. */
function staysIn(w: World, g: Gull, isStopped: boolean) {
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
  liftsOnto(g, groundAt(w, g.x, g.z));
  if (isStopped) g.vy = 0;
  const top = roof(w, g);
  if (top === null || g.y >= top - 0.05) surfaces(g, top);
}
/** Out into the air, or only as far as the top if it is slow. */
function surfaces(g: Gull, top: number | null) {
  g.under = false;
  if (top !== null) g.y = top;
  if (g.dizzy) return;
  if (g.vy > LEAP) {
    g.vy = Math.max(g.vy, 6);
    g.speed = 9;
    g.rising = RISES;
  } else if (top !== null) {
    g.down = true;
    g.vy = 0;
  }
}
/** Sees whether one in the air or on its feet has something under them, or goes on into the water. */
function settles(w: World, g: Gull, k: Control, isStopped: boolean, isLanding: boolean) {
  const top = roof(w, g) ?? seaOver(w, g.x, g.y, g.z);
  const isAfloat = top !== undefined && g.y < top;
  if (isAfloat && dives(w, g, k, top)) {
    plunges(g, top);
    return;
  }
  if (isAfloat) {
    g.y = top;
    g.vy = 0;
  }
  // Ground that rose over it, or that it was put right into, would let it fall on through.
  const isInside = Math.abs(g.x) < w.w / 2 && Math.abs(g.z) < w.d / 2;
  const wasBuried = isInside && liftsOnto(g, groundAt(w, g.x, g.z));
  if (isStopped) g.vy = 0;
  if (isAfloat || wasBuried || isLanding) {
    if (!g.dizzy && (!g.rising || g.down)) g.down = true;
  } else if (g.down) {
    g.down = false;
    g.speed = 6;
  }
}
function plunges(g: Gull, top: number) {
  g.under = true;
  g.down = false;
  g.rising = 0;
  g.y = Math.min(g.y, top - 0.1);
  const l = Math.min(1, PLUNGE / Math.max(1, Math.hypot(g.vx, g.vy, g.vz)));
  g.vx *= l;
  g.vy = Math.min(g.vy * l, -3);
  g.vz *= l;
}
/** Puts it back on top of the ground if it is somehow inside. True if it was. */
function liftsOnto(g: Gull, land: number): boolean {
  if (g.y >= land) return false;
  g.y = land;
  g.vy = 0;
  return true;
}
