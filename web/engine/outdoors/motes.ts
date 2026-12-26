// What a bell that has just been found lets go.
import type { Vector3 } from 'three';
import type { Rig } from '../../kit/three/rig.ts';

/** Where the bell is, and when it was found. */
export type Found = { x: number; y: number; z: number; at: number };

/** Seconds it sparkles for. */
const SPARKLES = 2.4;
/** How much of that it glints for first. */
const GLINTS = 0.2;
/** Its paper lanterns: how many, the seconds each flies for, and those from one to the next. */
const LANTERNS = 6;
const FLIGHT = 10;
const APART = 0.43;

/** Whether there is nothing left of it to see. */
export const faded = ({ at }: Found, t: number) => t < at || t - at >= FLIGHT + LANTERNS * APART;

/** The bell's gold glint gives way to six little lights rising by the fox, under the eaves. */
export function motes(r: Rig, found: Found, eye: Vector3, t: number) {
  const age = t - found.at;
  for (let i = 0; i < LANTERNS; i++) lantern(r, found, eye, (age - (i + 1) * APART) / FLIGHT, i);
  const u = age / SPARKLES;
  if (u >= 1) return;
  if (u < GLINTS) glint(r, found, eye, u);
  sparkles(r, found, t, u);
}
/** One of its paper lanterns, `f` of the way through its flight. */
function lantern(r: Rig, { x, y, z }: Found, eye: Vector3, f: number, i: number) {
  if (f <= 0 || f >= 1) return;
  const side = i % 2 ? 1 : -1;
  const a = f * 8 + i * 2.4;
  const px = x + 0.55 + side * (1.31 + 2 * f) + 5 * f * f + 0.22 * Math.sin(a);
  const py = y + 0.65 + f * (14 + i * 0.8) + 0.2 * Math.sin(a * 1.3);
  const pz = z - 0.65 + 0.18 * Math.sin(a * 1.6) + 5.6 * f * f;
  const size = Math.min(1, f * 19, (1 - f) * 6, (Math.hypot(px - eye.x, py - eye.y, pz - eye.z) - 0.7) / 2.5);
  if (size <= 0) return;
  r.reset()
    .move(px, py, pz)
    .ry(0.48 * a)
    .rz(0.13 * Math.sin(a))
    .scale(size);
  r.box(0.33, 0.42, 0.33, i % 3 ? '#ffb33f' : '#ff6542').box(0.346, 0.17, 0.346, i % 3 ? '#ffe895' : '#ffad5d');
  for (const s of [-1, 1]) r.box(0.25, 0.05, 0.25, '#8c3020', 0, s * 0.228);
  r.box(0.09, 0.07, 0.09, '#fff0ac', 0, -0.263)
    .move(0, -0.28, 0)
    .rz(0.35 * Math.cos(a * 2))
    .box(0.04, 0.14, 0.04, '#e74b29', 0, -0.06);
}
/** A star, just in front of the bell as seen, so it is never inside it. */
function glint(r: Rig, { x, y, z }: Found, eye: Vector3, u: number) {
  const s = 0.32 * Math.sin((Math.PI * u) / GLINTS);
  const facing = Math.atan2(eye.x - x, eye.z - z);
  r.reset()
    .move(x + 0.15 * Math.sin(facing), y + 0.04, z + 0.15 * Math.cos(facing))
    .ry(facing)
    .rz(Math.PI / 4);
  r.box(s, 0.025, 0.025, '#fff6d0').box(0.025, s, 0.025, '#fff6d0');
}
/** A ring of gold dust, spreading and rising. */
function sparkles(r: Rig, { x, y, z }: Found, t: number, u: number) {
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 + 1.8 * u;
    const out = 0.12 + 0.8 * Math.sqrt(u);
    const twinkle = 0.7 + 0.3 * Math.sin(t * 19 + i * 2.3);
    const size = (i % 2 ? 0.035 : 0.05) * twinkle * Math.min(1, u * 10, (1 - u) * 4);
    const px = x + out * Math.cos(a);
    const py = y + 1.3 * u * (1.4 - u) + 0.05 * (i % 3);
    r.reset().box(size, size, size, i % 2 ? '#fff1b0' : '#ffc94a', px, py, z + out * Math.sin(a));
  }
}
