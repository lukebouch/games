// How animals put their feet down: what a stride is, how the body goes up and down with it, and a leg from hip to foot.
import type { Rig } from '../../../kit/three/rig.ts';
import { mix, type Pose } from './bones.ts';

/**
 * Where in a stride each foot comes down: front left and right, hind left and right, for a walk, a trot, a gallop and a
 * bound.
 */
const BEATS = [
  [0.25, 0.75, 0, 0.5],
  [0, 0.5, 0.5, 0],
  [0.5, 0.62, 0, 0.12],
  [0.5, 0.56, 0, 0.05],
] as const;
/**
 * How much of a stride each foot is on the ground, and how long a stride is for each metre of leg, and for each metre a
 * second.
 */
const DUTY = [0.62, 0.46, 0.28, 0.24];
const LONG = [1.95, 2.5, 4.2, 5];
const FAST = [0, 0.05, 0.14, 0.18];
/** How far it goes in one stride, in metres, `hip` being how long its legs are. */
export const strideOf = (hip: number, v: number, beat: number) => hip * LONG[beat] + v * FAST[beat];
/** How far its body is up over where it stands, in metres, and how far it rocks back, in radians, `round` a stride. */
export const rocking = { y: 0, back: 0 };
/** How far a whole stride lifts it. */
function lift(hip: number, beat: number, round: number, bound: number): number {
  if (beat === 3) return bound * Math.max(0, Math.sin(round + 0.7));
  if (beat === 2) return 0.09 * hip * Math.sin(round + 0.7);
  return 0.018 * hip * Math.sin(round * 2);
}
export function rock(p: Pose, hip: number, beat: number, round: number, bound = 0) {
  rocking.y = lift(hip, beat, round, bound) * p.go;
  rocking.back = beat > 1 ? 0.13 * Math.sin(round + 2.2) * p.go : 0;
}
/** One foot of a stride: how far behind its hip it is, and how high off the ground under it, whatever that is. */
const step = { z: 0, y: 0, up: 0 };
/** `hip` is how long its legs are, `x`, `z` where its hip is, and `beat` which of BEATS it keeps. */
export function stride(p: Pose, hip: number, x: number, z: number, i: number, beat: number, lift: number) {
  const long = strideOf(hip, p.v, beat);
  const duty = DUTY[beat];
  const at = (((p.s / long + BEATS[beat][i]) % 1) + 1) % 1;
  const reach = ((duty * long) / 2) * p.go;
  if (at < duty || p.go < 0.02) {
    step.z = reach * ((at / duty) * 2 - 1) * (p.go < 0.02 ? 0 : 1);
    step.y = p.floor(x, z + step.z);
    step.up = 0;
    return step;
  }
  const u = (at - duty) / (1 - duty);
  const left = z + reach + u * (long * p.go - 2 * reach);
  const lands = z - reach - (1 - u) * (long * p.go - 2 * reach);
  const k = u * u * (3 - 2 * u);
  step.z = mix(reach, -reach, k);
  step.up = Math.sin(u * Math.PI) * lift * hip * p.go;
  step.y = mix(p.floor(x, left), p.floor(x, lands), k);
  return step;
}
/** One kind of leg: how long it is, which way its joint bends, how thick it is above and below, and what colours. */
export type Leg = {
  long: number;
  /** -1 forward, 1 back. */
  bend: number;
  thick: number;
  thin: number;
  upper: string;
  lower: string;
  /** How much of its length is above the joint. */
  half: number;
  /** The colour of its thigh, if that shows, and how much thicker that is. */
  haunch: string | null;
  big: number;
};
/** Where the last leg drawn ended, as it only reaches so far. */
export const end = { y: 0, z: 0 };
/** A leg in two parts, from a hip at `x`, `hy`, `hz` to a foot at `fy`, `fz`. */
export function leg(r: Rig, kind: Leg, x: number, hy: number, hz: number, fy: number, fz: number) {
  const { long, bend, thick, thin, upper, lower, half, haunch, big } = kind;
  const y = fy - hy;
  const z = fz - hz;
  const a = long * half;
  const b = long - a;
  const d = Math.min(Math.hypot(y, z) || 0.001, long * 0.999);
  const l = Math.hypot(y, z) || 0.001;
  const along = (a * a - b * b + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(0, a * a - along * along)) * bend;
  const uy = y / l;
  const uz = z / l;
  // Square to the way down, on the side it bends to.
  const ky = hy + uy * along + uz * out;
  const kz = hz + uz * along - uy * out;
  end.y = hy + uy * d;
  end.z = hz + uz * d;
  r.limb(x, hy, hz, x, ky, kz, thick, upper).limb(x, ky, kz, x, end.y, end.z, thin, lower);
  if (haunch) r.limb(x, hy + long * 0.12, hz, x, mix(hy, ky, 0.55), mix(hz, kz, 0.55), thick * big, haunch);
}
