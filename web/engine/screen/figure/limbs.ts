// How a fighter holds themselves above the hips, whatever they wear: their arms, wings, and what they look like hit.
import type { Rig } from '../../../kit/three/rig.ts';
import { C, tint } from '../../look.ts';
import type { Sleeve } from './clothes.ts';

const { ink, yellow } = C;

/** How big fighters are drawn, of what their outfits measure. */
export const SIZE = 0.94;
/** From the hips: how high the shoulders are, and how far out. */
export const TOP = 0.62;
export const SHOULDER = 0.4;
/** How high an arm hangs from when it isn't on a gun. */
export const SOCKET = TOP - 0.04;

/** Seconds that somebody who was hit stays, and how long at the end of that they take to go. */
export const OUT_FOR = 1.5;
const GOING = 0.3;
/** Seconds until they lie, and that they are in the air for. */
const FALL = 0.35;
const FLIGHT = 0.5;
/** Throws a fighter back onto the grass, `out` seconds since they were hit, and then they are gone. */
export function thrown(r: Rig, out: number) {
  const fall = Math.min(1, out / FALL);
  const gone = Math.max(0, Math.min(1, (out - OUT_FOR + GOING) / GOING));
  r.move(0, Math.sin(Math.min(1, out / FLIGHT) * Math.PI) * 0.35 + 0.16 * fall, 0.5 * fall)
    .scale(1 - gone)
    .rx(fall * fall * 1.42);
}

/** Half an arm. */
const ARM = 0.34;
/**
 * From the shoulder on side `s`, at height `sy`, to a hand, all from the middle of the hips. It bends at the elbow,
 * which hangs down and out.
 */
export function arm(r: Rig, s: number, sy: number, hx: number, hy: number, hz: number, a: Sleeve) {
  const sx = s * SHOULDER;
  const dx = hx - sx;
  const dy = hy - sy;
  const dz = hz;
  const d = Math.hypot(dx, dy, dz) || 1;
  const half = Math.min(d, ARM * 2 - 0.01) / 2;
  const out = Math.sqrt(ARM * ARM - half * half);
  let bx = s * 0.7;
  let by = -1;
  let bz = 0.3;
  const along = (bx * dx + by * dy + bz * dz) / (d * d);
  bx -= along * dx;
  by -= along * dy;
  bz -= along * dz;
  const l = Math.hypot(bx, by, bz) || 1;
  const ex = sx + dx / 2 + (bx / l) * out;
  const ey = sy + dy / 2 + (by / l) * out;
  const ez = dz / 2 + (bz / l) * out;
  r.limb(sx, sy, 0, ex, ey, ez, a.t, a.up).limb(ex, ey, ez, hx, hy, hz, a.t * 0.9, a.fore);
  const bands = a.bands ?? 0;
  if (bands > 0) band(r, sx, sy, 0, ex, ey, ez, a.t * 1.25);
  if (bands > 1) band(r, ex, ey, ez, hx, hy, hz, a.t * 1.12);
  if (a.pad) r.box(a.t * 1.1, a.t * 1.1, a.t * 1.1, a.pad, ex, ey, ez);
  const fx = hx - ex;
  const fy = hy - ey;
  const fz = hz - ez;
  const fl = Math.hypot(fx, fy, fz) || 1;
  r.box(a.t + 0.01, a.t, a.t + 0.01, a.glove, hx + (fx / fl) * 0.04, hy + (fy / fl) * 0.04, hz + (fz / fl) * 0.04);
}
/** Where a band starts and ends, of the way along its half of the arm. */
const FROM = 0.38;
const UNTIL = 0.6;
function band(r: Rig, ax: number, ay: number, az: number, bx: number, by: number, bz: number, t: number) {
  r.limb(
    ax + (bx - ax) * FROM,
    ay + (by - ay) * FROM,
    az + (bz - az) * FROM,
    ax + (bx - ax) * UNTIL,
    ay + (by - ay) * UNTIL,
    az + (bz - az) * UNTIL,
    t,
    yellow,
  );
}

/** Arms flung out, by someone who was hit. */
export function armsFlung(r: Rig, a: Sleeve) {
  for (const s of [-1, 1]) arm(r, s, SOCKET, s * 0.72, TOP + 0.3, -0.12, a);
}
/** Hand over hand up a ladder. */
export function armsClimbing(r: Rig, stride: number, a: Sleeve) {
  for (const s of [-1, 1])
    arm(r, s, SOCKET, s * 0.26, TOP + 0.25 + Math.sin(stride + (s > 0 ? Math.PI : 0)) * 0.2, -0.36, a);
}
/** Running empty-handed, each arm swings against its leg, by so much. */
export function armsSwinging(r: Rig, stride: number, by: number, a: Sleeve) {
  for (const s of [-1, 1]) {
    const go = Math.sin(stride + (s > 0 ? Math.PI : 0)) * by;
    arm(r, s, SOCKET, s * 0.44, TOP - 0.5 + Math.abs(go) * 0.12, -go * 0.32, a);
  }
}

/** Two swept panels with striped tips, folded down the back between jumps. */
export function elytra(r: Rig, c: string, open: boolean) {
  for (const s of [-1, 1]) {
    r.push()
      .move(s * 0.12, 0.54, 0.26)
      .rz(s * (open ? 1.45 : 0.08))
      .ry(s * (open ? 1.2 : 0));
    const span = open ? 1.12 : 0.62;
    r.box(0.24, span, 0.08, ink, 0, -span / 2, 0)
      .box(0.2, span * 0.8, 0.09, c, 0, -span * 0.42, 0)
      .box(0.22, 0.065, 0.095, yellow, 0, -span * 0.85, 0);
    if (open) r.box(0.21, 0.82, 0.065, tint(c, 0.7), -s * 0.21, -0.48, 0);
    r.pop();
  }
}

/** The dark edge and the shine of a splat, from its colour. */
const EDGE = 0.64;
const SHINE = 1.8;
/**
 * A big blocky splat, like the ones on the walls: a dark edge, fingers with balls on the end, a dot, a drip and a
 * shine. It follows the jersey even when the player was crouching. `z` is how far forward the chest reaches.
 */
export function splatOnChest(r: Rig, c: string, z: number) {
  const shine = tint(c, SHINE);
  r.box(0.34, 0.3, 0.06, tint(c, EDGE), 0, 0.42, z + 0.005).box(0.3, 0.26, 0.066, c, 0, 0.42, z);
  r.box(0.06, 0.12, 0.066, c, 0.12, 0.58, z).box(0.12, 0.12, 0.072, c, 0.15, 0.66, z);
  r.box(0.14, 0.07, 0.066, c, -0.2, 0.48, z).box(0.1, 0.1, 0.072, c, -0.28, 0.48, z);
  r.box(0.06, 0.18, 0.066, c, 0.07, 0.24, z)
    .box(0.1, 0.1, 0.072, c, 0.07, 0.15, z)
    .box(0.06, 0.06, 0.066, c, -0.2, 0.26, z);
  r.box(0.1, 0.04, 0.012, shine, -0.07, 0.5, z - 0.035).box(0.04, 0.04, 0.012, shine, 0.01, 0.52, z - 0.035);
}
/** And one over the eyes, which are `eyes` up, on a face that reaches `z` forward. */
export function splatOnFace(r: Rig, c: string, eyes: number, z: number) {
  r.box(0.22, 0.18, 0.06, tint(c, EDGE), -0.08, eyes, z + 0.005).box(0.19, 0.15, 0.066, c, -0.08, eyes, z);
  r.box(0.09, 0.09, 0.066, c, 0.1, eyes + 0.04, z).box(0.06, 0.12, 0.066, c, -0.03, eyes - 0.1, z);
  r.box(0.06, 0.03, 0.012, tint(c, SHINE), -0.12, eyes + 0.035, z - 0.035);
}
