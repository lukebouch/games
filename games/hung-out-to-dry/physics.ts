// How a plane flies. Browsers run their own ahead of the server, so it must come out the same on both: no luck, no clock, and nothing
// that isn't in a Body, a Control or the land.
import { blocked, ground, surface } from './land.ts';
import { clamp, toward, turn } from '../../kit/math.ts';

/** `x` is right, and `y` up. */
export type Control = { x: number; y: number; boost: boolean; fire: boolean; roll: boolean };
export const IDLE: Control = { x: 0, y: 0, boost: false, fire: false, roll: false };
/**
 * `yaw`, `pitch` and `bank` are which way it points, turned in that order (as three.js's 'YXZ'): it can face any way at all, upside down and round a loop.
 * `w` is how fast it rolls and `u` how fast its nose comes up, both its own way, `fuel` how much boost is left, `roll` counts down a barrel roll and the rest after it,
 * `side` is which way that goes, and `n` is how much laundry it drags.
 */
export type Body = { x: number; y: number; z: number; yaw: number; pitch: number; bank: number; w: number; u: number; v: number; fuel: number; dry: boolean; roll: number; side: number; n: number };

// ---- flight feel ----
export const CRUISE = 46, BOOST = 1.62, PICKUP = 34, EASE = 22;
/** Radians a second it rolls and pulls its nose up, and how quickly the stick gets there and lets go. Pulled all the way, it loops in about four seconds. */
export const ROLL_RATE = 2.9, PITCH_RATE = 1.6, RATE_IN = 7, RATE_OUT = 6;
/** How fast a plane on its side turns without pulling, and the most a turn reaches: banked and pulling hard. */
export const LIFT = 1.35, TURN = LIFT + PITCH_RATE;
/** Rolling yaws it a little the same way too, for small corrections. */
export const RUDDER = 0.4;
/** Let go, and it rights itself: wings level at this rate, its nose back to the horizon at this. */
export const LEVEL = 2, LEVEL_PITCH = 0.8;
/** What diving gains and climbing costs. */
export const DIVE = 0.26;
/** What each piece of laundry costs in speed and in turning. */
export const HEAVY = 0.011, WIDE = 0.017;
/** Seconds of boost, and to fill it again. Run dry, it waits until DRY of it is back. */
export const FUEL = 2.8, REFUEL = 6, DRY = 0.25;
export const ROLL = 0.62, ROLL_REST = 1.5, SLIP = 17;
/** Pins pass a plane by for this much of a roll. */
export const DODGE = 0.55;
/** How near the ground the plane's middle may come, and how steep a bump it slides along instead of crashing. */
export const CLEAR = 1.5, SCRAPE = 0.5, SKIM = 2.4;
/** The world's edge starts turning planes round here, and has its way by EDGE + SOFT. */
export const EDGE = 640, SOFT = 110, CEILING = 330;
export const SPAN = 9;

export const newBody = (x: number, y: number, z: number, yaw: number): Body => ({ x, y, z, yaw, pitch: 0, bank: 0, w: 0, u: 0, v: CRUISE, fuel: 1, dry: false, roll: 0, side: 1, n: 0 });
export const rolling = (b: Pick<Body, 'roll'>) => b.roll > ROLL_REST - ROLL;
export const dodging = (b: Pick<Body, 'roll'>) => b.roll > ROLL_REST - DODGE;
/** How far over it is drawn: its bank, and a barrel roll on top. Positive is the left wing down. */
export const lean = (b: Pick<Body, 'bank' | 'roll' | 'side'>) => {
  const f = rolling(b) ? 1 - (b.roll - (ROLL_REST - ROLL)) / ROLL : 0;
  return b.bank - b.side * f * f * (3 - 2 * f) * Math.PI * 2;
};
export const boosting = (b: Pick<Body, 'dry' | 'fuel'>, k: Control) => k.boost && !b.dry && b.fuel > 0;

// ---- which way it faces, as a quaternion [x, y, z, w] ----
export type Quat = [number, number, number, number];
export function quat(yaw: number, pitch: number, bank: number): Quat {
  const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cp = Math.cos(pitch / 2), sp = Math.sin(pitch / 2), cb = Math.cos(bank / 2), sb = Math.sin(bank / 2);
  return [sp * cy * cb + cp * sy * sb, cp * sy * cb - sp * cy * sb, cp * cy * sb - sp * sy * cb, cp * cy * cb + sp * sy * sb];
}
/** Back to yaw, pitch and bank. Pitch stays within a right angle of level, so over the top of a loop the yaw and bank swing round instead. */
export function euler(q: Quat) {
  const [x, y, z, w] = q, m23 = 2 * (y * z - w * x), p = Math.asin(clamp(-m23, -1, 1));
  if (Math.abs(m23) < 0.9999999) return { yaw: Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y)), pitch: p, bank: Math.atan2(2 * (x * y + w * z), 1 - 2 * (x * x + z * z)) };
  return { yaw: Math.atan2(-2 * (x * z - w * y), 1 - 2 * (y * y + z * z)), pitch: p, bank: 0 };
}
const mul = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
const about = (x: number, y: number, z: number, a: number): Quat => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; };
/** Between two ways of facing, the short way round. */
export function slerp(a: Quat, b: Quat, f: number): Quat {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1;
  if (d < 0) { d = -d; s = -1; }
  let ka = 1 - f, kb = f * s;
  if (d < 0.9995) { const t = Math.acos(d), st = Math.sin(t); ka = Math.sin((1 - f) * t) / st; kb = Math.sin(f * t) / st * s; }
  const q: Quat = [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb, a[3] * ka + b[3] * kb], n = Math.hypot(...q);
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
}
/** Turns `b` by the turn that takes `from` to `to`. */
export const shifted = (b: Quat, from: Quat, to: Quat): Quat => mul(mul(to, [-from[0], -from[1], -from[2], from[3]]), b);
/** Where the right wingtip points, for a plane facing this way. */
export function right(yaw: number, pitch: number, bank: number): [number, number, number] {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cb = Math.cos(bank), sb = Math.sin(bank);
  return [cb * cy + sb * sp * sy, sb * cp, -cb * sy + sb * sp * cy];
}
/** Which way is up for the pilot. */
export function up(yaw: number, pitch: number, bank: number): [number, number, number] {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cb = Math.cos(bank), sb = Math.sin(bank);
  return [-sb * cy + cb * sp * sy, cb * cp, sb * sy + cb * sp * cy];
}
const ease = (v: number, to: number, rate: number, dt: number) => v + (to - v) * (1 - Math.exp(-dt * rate));

/** One tick, in place. True if it crashed. */
export function step(b: Body, k: Control, dt: number): boolean {
  // Over the edge and over the top, the controls are eased out of the player's hands.
  const far = Math.hypot(b.x, b.z), edge = clamp((far - EDGE) / SOFT, 0, 1), high = clamp((b.y - CEILING) / 40, 0, 1), free = (1 - edge) * (1 - high);
  const x = k.x * free, y = k.y * free;
  if (b.roll > 0) b.roll = Math.max(0, b.roll - dt);
  else if (k.roll) { b.roll = ROLL_REST; b.side = k.x < -0.1 ? -1 : k.x > 0.1 ? 1 : b.side; }
  const on = boosting(b, k);
  if (on) { b.fuel = Math.max(0, b.fuel - dt / FUEL); if (!b.fuel) b.dry = true; }
  else { b.fuel = Math.min(1, b.fuel + dt / REFUEL); if (b.fuel >= DRY) b.dry = false; }
  // The stick rolls it and pulls its nose up, its own way round, whichever way up it is. A plane on its side turns as well.
  const slow = 1 + b.n * WIDE;
  b.w = ease(b.w, -x * ROLL_RATE / slow, Math.abs(x) > 0.05 ? RATE_IN : RATE_OUT, dt);
  b.u = ease(b.u, y * PITCH_RATE / slow, Math.abs(y) > 0.05 ? RATE_IN : RATE_OUT, dt);
  let q = quat(b.yaw, b.pitch, b.bank);
  q = mul(q, about(1, 0, 0, b.u * dt));
  q = mul(q, about(0, 0, 1, b.w * dt));
  q = mul(q, about(0, 1, 0, b.w / ROLL_RATE * RUDDER * dt));
  q = mul(about(0, 1, 0, LIFT / slow * Math.sin(b.bank) * Math.cos(b.pitch) ** 2 * dt), q);
  const e = euler(q);
  b.yaw = turn(e.yaw); b.pitch = e.pitch; b.bank = e.bank;
  // Let go, and it rights itself. Not while it is pulled, or it would roll out of a loop.
  const nose = clamp(1 - Math.abs(y) / 0.05, 0, 1), settle = Math.min(clamp(1 - Math.abs(x) / 0.05, 0, 1), nose);
  if (settle > 0 || edge || high) b.bank = toward(b.bank, 0, Math.min(Math.abs(b.bank) * LEVEL + 0.2, 2.4) * Math.max(settle, edge, high) * dt);
  if (nose > 0) b.pitch -= b.pitch * (1 - Math.exp(-dt * LEVEL_PITCH * nose));
  if (edge) b.yaw = turn(b.yaw + clamp(turn(Math.atan2(b.x, b.z) - b.yaw) * 2, -1, 1) * 1.3 * edge * dt);
  if (high) b.pitch += (-0.45 - b.pitch) * (1 - Math.exp(-dt * 2 * high));
  const top = CRUISE / (1 + b.n * HEAVY) * (on ? BOOST : 1) * (1 - DIVE * Math.sin(b.pitch));
  b.v = toward(b.v, top, (top > b.v ? PICKUP : EASE) * dt);
  const c = Math.cos(b.pitch), sx = -Math.sin(b.yaw), sz = -Math.cos(b.yaw), slip = rolling(b) ? b.side * SLIP : 0, r = right(b.yaw, b.pitch, b.bank);
  b.x += (sx * c * b.v + r[0] * slip) * dt; b.z += (sz * c * b.v + r[2] * slip) * dt; b.y += (Math.sin(b.pitch) * b.v + r[1] * slip) * dt;
  if (b.y > 45 + 60 && b.y > ground(b.x, b.z) + 20) return false;
  if (blocked(b.x, b.y, b.z, 1.6)) return true;
  // The sea is kind: it only pushes up.
  const g = ground(b.x, b.z);
  if (g < 0.2 && b.y < SKIM) { b.y = SKIM; b.pitch = Math.max(b.pitch, 0.06); return false; }
  if (b.y >= g + CLEAR) return false;
  const rise = (ground(b.x + sx * 5, b.z + sz * 5) - g) / 5;
  if (Math.atan(rise) - b.pitch > SCRAPE || g + CLEAR - b.y > 4) return true;
  b.y = Math.max(g, 0) + CLEAR; b.pitch = Math.max(b.pitch, Math.atan(rise) + 0.04); b.v = Math.max(CRUISE * 0.6, b.v - 30 * dt);
  return false;
}
/** How far above what is under it. */
export const height = (b: { x: number; y: number; z: number }) => b.y - surface(b.x, b.z);
