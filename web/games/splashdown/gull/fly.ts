// How someone who is out flies about the island as a seagull. The server flies everyone's, and each browser flies its own ahead of it, so neither may use anything of its own.
import { clamp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { JUMP, type Control } from '../../paintball/protocol.ts';
import { groundAt, slide, waterAt, type World } from '../../paintball/world.ts';

/** `s` is how fast it goes the way it faces, and `x`, `y`, `z` its feet. */
export type Gull = {
  x: number; y: number; z: number; vx: number; vy: number; vz: number; s: number;
  /** On its feet, or afloat. */ down: boolean;
  /** Flapping rather than gliding. */ flap: boolean;
  /** Ticks more of falling head over heels, after paint hit it, and ticks until it can land again after taking off. */ dizzy: number; up: number;
};
/** Half as wide, and as high, as it is for bumping into things. */
const HALF = 0.22, HIGH = 0.42;
/** Metres a second it settles at gliding, flapping and braking, and the least and most there is. */
const GLIDE = 13, FLAP = 19, BRAKE = 7, LEAST = 4, MOST = 34;
/** Metres a second it hops about at, and how hard it falls once hit. */
const HOP = 3, DROP = 16;
/** How far out past the island's edges it can go, and how high. */
export const OUT = 70, CEILING = 110;
/** Over how many metres past those it is brought to a stop. */
const EASE = 20;
/** Ticks it tumbles for when hit. */
export const DIZZY = 70;

export const hatch = (x: number, y: number, z: number): Gull => ({ x, y, z, vx: 0, vy: 7, vz: 0, s: 8, down: false, flap: true, dizzy: 0, up: 30 });

/** The top of the water it is under, if any. The map's own stops at its edges, and past those there is open sea to look at, which has to hold it up as well. */
function seaOver(w: World, x: number, y: number, z: number): number | undefined {
  const top = waterAt(w, x, y, z), open = w.backdrop.land?.water ?? 0;
  return top === undefined && (Math.abs(x) >= w.w / 2 || Math.abs(z) >= w.d / 2) && y < open ? open : top;
}

/** One tick of its controls, which must be tidy. */
export function fly(w: World, g: Gull, k: Control) {
  const sy = Math.sin(k.yaw), cy = Math.cos(k.yaw), sp = Math.sin(k.pitch), cp = Math.cos(k.pitch), jump = !!(k.b & JUMP);
  g.flap = false;
  if (g.up) g.up--;
  if (g.dizzy) {
    g.dizzy--; g.down = false;
    g.vx *= 0.98; g.vz *= 0.98; g.vy = Math.max(-18, g.vy - DROP * TICK); g.s = LEAST;
  } else if (g.down && !jump) {
    // Hopping about, wherever it faces.
    const vx = (cy * k.side - sy * k.fwd) * HOP, vz = (-sy * k.side - cy * k.fwd) * HOP;
    g.vx += (vx - g.vx) * 0.2; g.vz += (vz - g.vz) * 0.2; g.vy = -4; g.s = 0;
  } else {
    if (g.down) { g.down = false; g.up = 30; g.s = 9; g.vy = 6; }
    g.flap = jump || k.fwd > 0 || g.up > 0;
    // It trades height for speed and back, and settles at a speed of its own.
    g.s = clamp(g.s + ((g.flap ? FLAP : k.fwd < 0 ? BRAKE : GLIDE) - g.s) * 0.9 * TICK - sp * 15 * TICK, LEAST, MOST);
    const slow = Math.max(0, 9 - g.s), lift = jump ? 5 : 0;
    const vx = -sy * cp * g.s + cy * k.side * 6, vy = sp * g.s + lift - slow * 0.7, vz = -cy * cp * g.s - sy * k.side * 6;
    g.vx += (vx - g.vx) * 0.09; g.vy += (vy - g.vy) * 0.09; g.vz += (vz - g.vz) * 0.09;
  }
  // Turned back gently at the edges of all there is.
  const wide = w.w / 2 + OUT, deep = w.d / 2 + OUT;
  if (g.x * g.vx > 0) g.vx *= clamp((wide + EASE - Math.abs(g.x)) / EASE, 0, 1);
  if (g.z * g.vz > 0) g.vz *= clamp((deep + EASE - Math.abs(g.z)) / EASE, 0, 1);
  if (g.vy > 0) g.vy *= clamp((CEILING + EASE - g.y) / EASE, 0, 1);
  const box = [g.x - HALF, g.y, g.z - HALF, g.x + HALF, g.y + HIGH, g.z + HALF] as const;
  const dy = g.vy * TICK, my = slide(w, 1, dy, ...box); g.y += my;
  const dx = g.vx * TICK, mx = slide(w, 0, dx, g.x - HALF, g.y, g.z - HALF, g.x + HALF, g.y + HIGH, g.z + HALF); g.x += mx;
  const dz = g.vz * TICK, mz = slide(w, 2, dz, g.x - HALF, g.y, g.z - HALF, g.x + HALF, g.y + HIGH, g.z + HALF); g.z += mz;
  if (mx !== dx) { g.vx = 0; g.s *= 0.9; }
  if (mz !== dz) { g.vz = 0; g.s *= 0.9; }
  const top = seaOver(w, g.x, g.y, g.z), afloat = top !== undefined && g.y < top;
  if (afloat) { g.y = top; g.vy = 0; }
  // Ground that rose over it, or that it was put right into, would let it fall on through.
  const inside = Math.abs(g.x) < w.w / 2 && Math.abs(g.z) < w.d / 2, land = inside ? groundAt(w, g.x, g.z) : -Infinity, buried = g.y < land;
  if (buried) { g.y = land; g.vy = 0; }
  const floor = afloat || buried || my !== dy && dy < 0;
  if (my !== dy) g.vy = 0;
  if (floor && !g.dizzy && (!g.up || g.down)) g.down = true;
  else if (g.down && !floor) { g.down = false; g.s = 6; }
}
