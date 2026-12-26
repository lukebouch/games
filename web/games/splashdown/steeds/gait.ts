// How each of the animals people ride goes as it is drawn: its feet keeping time with the ground they cover, and
// everything else it does with itself eased from one mood to the next.
import { still } from '../../../kit/canvas/motion.ts';
import { angle, clamp } from '../../../kit/math.ts';
import type { World } from '../../../engine/world.ts';
import { waterAt } from '../fleet/solid.ts';
import type { Stage } from '../parts.ts';
import { nowAndThen } from '../wildlife/bones.ts';
import { strideOf } from '../wildlife/gaits.ts';
import type { Beast, Beasts } from './beasts.ts';
import { hear } from './hooves.ts';
import { SPEC } from './kinds.ts';
import type { Looks } from './looks.ts';
import { SIZE } from './models.ts';
import { AFLOAT, ALOFT, BALKS, GRAZES, TUCKED, UNDER, WILD } from './move.ts';

/** How far off they are drawn at all, in metres, and within what they are drawn in full and in part. */
export const SEEN = 230;
const FULL = 24;
export const PART = 62;
/** How much of one is drawn from `d` metres off. */
export function farOf(d: number) {
  if (d < FULL) return 0;
  return d < PART ? 1 : 2;
}
/** Whatever went further than this in a frame, in metres, was put there. */
const PUT = 5;
/** How near somebody has to come for it to keep an eye on them, and how far it turns its head for that, in radians. */
const NOTICES = 9;
const TURNS = 1.1;

/** Its new gait for how fast it goes: a walk, a trot or a gallop, 0 to 2. It is slower to leave one than to take it up. */
function gaitOf({ kind, gait }: Beast, fast: number, swims: boolean): number {
  const { trot, gallop } = SPEC[kind];
  if (swims) return 1;
  if (gait === 2) return fast < gallop * 0.85 ? 1 : 2;
  if (fast > gallop) return 2;
  if (gait === 1) return fast < trot * 0.82 ? 0 : 1;
  return fast > trot ? 1 : 0;
}
/** Which way its head turns to whoever is close by, if anyone is. */
function nearest(beasts: Beasts, b: Beast): number | null {
  let best = NOTICES;
  let to: number | null = null;
  for (const at of beasts.people.values()) {
    const d = Math.hypot(at.x - b.x, at.z - b.z);
    if (d < best && Math.abs(at.y - b.y) < 4) {
      best = d;
      to = clamp(angle(Math.atan2(b.x - at.x, b.z - at.z) - b.yaw), -TURNS, TURNS);
    }
  }
  return to;
}

/** Takes it to where it is told to be. Its feet step as far as it goes, and round as it turns. */
function step(b: Beast, dt: number, swims: boolean) {
  const { to, slip } = b;
  const { long, hip } = SPEC[b.kind];
  const out = Math.exp(-dt * 9);
  const k = 1 - Math.exp(-dt * 12);
  slip.x *= out;
  slip.y *= out;
  slip.z *= out;
  slip.yaw *= out;
  const x = to.x + slip.x;
  const y = to.y + slip.y;
  const z = to.z + slip.z;
  const yaw = to.yaw + slip.yaw;
  let went = 0;
  let round = 0;
  if (Math.hypot(x - b.x, z - b.z) <= PUT) {
    if (dt > 0) {
      b.vx += ((x - b.x) / dt - b.vx) * k;
      b.vy += ((y - b.y) / dt - b.vy) * k;
      b.vz += ((z - b.z) / dt - b.vz) * k;
      b.turn += (angle(yaw - b.yaw) / dt - b.turn) * k;
    }
    went = -((x - b.x) * Math.sin(yaw) + (z - b.z) * Math.cos(yaw));
    round = Math.abs(angle(yaw - b.yaw));
  }
  b.x = x;
  b.y = y;
  b.z = z;
  b.yaw = yaw;
  b.pitch += (to.pitch - b.pitch) * (1 - Math.exp(-dt * 30));
  b.v = -(b.vx * Math.sin(yaw) + b.vz * Math.cos(yaw));
  const fast = Math.abs(b.v);
  b.gait = gaitOf(b, fast, swims);
  if (b.on & ALOFT) return;
  const size = SIZE[b.kind];
  const stride = strideOf(hip / size, fast / size, b.gait) * size;
  b.strides += ((went + (went < 0 ? -1 : 1) * round * long * 0.45) * (swims ? 0.6 : 1)) / stride;
}
/** Where it looks: with nobody on, at whoever is near by or about it, and otherwise where it is going. */
function glances(beasts: Beasts, b: Beast, now: number, rests: boolean): number {
  if (rests && b.down < 0.4) return nearest(beasts, b) ?? Math.sin(now * 0.6 + b.id * 2.3) * 0.5;
  if (b.on & BALKS && b.rider) return Math.sin(beasts.time * 16) * 0.35;
  return clamp(b.turn * 0.4, -0.7, 0.7);
}
/** A dolphin beats its tail as it swims, and bends the way it leaps or dives. */
function bends(b: Beast, dt: number) {
  b.clock += still() ? 0 : dt * (0.35 + Math.abs(b.v) * 0.13);
  const flex = b.on & ALOFT ? clamp(b.vy * 0.2, -1.5, 1.5) : clamp(b.vy * -0.12, -0.8, 0.8);
  b.flex += (flex - b.flex) * (1 - Math.exp(-dt * 8));
}
/** What it does with its head, its back and its wings, from what it is told of its mood. */
function feels(beasts: Beasts, looks: Looks, b: Beast, dt: number, now: number, aimsOver: boolean) {
  const { time } = beasts;
  const ease = (rate: number) => 1 - Math.exp(-dt * rate);
  const fast = Math.abs(b.v);
  const aloft = !!(b.on & ALOFT);
  const wild = !!(b.on & WILD);
  const balks = !!(b.on & BALKS);
  b.go += (clamp((fast + Math.abs(b.turn) * 0.5) / 0.5, 0, 1) - b.go) * ease(12);
  b.aloft = aloft ? b.aloft + dt : 0;
  const rests = !b.rider && b.go < 0.1;
  const eats = rests && !!(b.on & GRAZES) && !balks && nowAndThen(looks.of(b, time, now), 6.7, 1.8, 1) <= 0;
  b.down += ((eats ? 1 : 0) - b.down) * ease(3);
  b.tucked += ((b.on & TUCKED ? 1 : 0) - b.tucked) * ease(b.kind === 'tortoise' ? 9 : 7);
  const wary = balks ? 0.8 : 0;
  b.alert += ((wild ? 1 : wary) - b.alert) * ease(7);
  const warns = balks || (wild && !b.rider && time - b.since < 0.5);
  b.warn += ((warns ? 1 : 0) - b.warn) * ease(6);
  const flaps = b.gait > 1 ? 0.28 * b.go : 0;
  b.spread += ((wild || aloft || balks ? 1 : flaps) - b.spread) * ease(9);
  b.looks += (glances(beasts, b, now, rests) - b.looks) * ease(4);
  b.lean += (clamp(b.turn * fast * (b.kind === 'dolphin' ? 0.02 : 0.011), -0.26, 0.26) - b.lean) * ease(7);
  if (b.kind === 'dolphin') bends(b, dt);
  b.bows += ((aimsOver ? 1 : 0) - b.bows) * ease(8);
}
/** The water about its feet, and what it throws up as it goes in or comes out. Gives how high that stands, if any. */
function wades(stage: Stage, w: World, b: Beast, d: number, swims: boolean): number | null {
  const { x, y, z } = b;
  const dolphin = b.kind === 'dolphin';
  const aloft = !!(b.on & ALOFT);
  const fast = Math.abs(b.v);
  const sea = waterAt(w, x, z, stage.me()?.tide, true);
  const wet = !!sea && !aloft && sea.y > y + (dolphin ? -0.15 : 0.12);
  if (wet !== b.wet) {
    b.wet = wet;
    if (d < 90 && sea && (fast > 2 || Math.abs(b.vy) > 2))
      stage.splash(x, sea.y, z, clamp(0.3 + Math.abs(b.vy) * 0.06 + fast * 0.025, 0.3, 1.1));
  }
  b.sea = sea && (swims || dolphin) && !aloft && !(b.on & UNDER) ? sea.y : null;
  return sea?.y ?? null;
}

/**
 * One frame of one of them. `aimsOver` is whether you look out over its head, and `relight` whether it may look up its
 * light.
 */
export function move(
  stage: Stage,
  beasts: Beasts,
  looks: Looks,
  b: Beast,
  dt: number,
  aimsOver: boolean,
  relight: boolean,
) {
  const eye = stage.field.cam.position;
  const w = stage.world();
  const swims = !!(b.on & AFLOAT) && b.kind !== 'dolphin';
  const before = b.strides;
  step(b, dt, swims);
  feels(beasts, looks, b, dt, stage.now(), aimsOver);
  const d = Math.hypot(b.x - eye.x, b.y - eye.y, b.z - eye.z);
  b.far = farOf(d);
  if (!w || d > SEEN) return;
  if (relight && beasts.time - b.lit > 0.22) {
    b.lit = beasts.time;
    stage.field.light(b.x, b.y + Math.max(0.4, SPEC[b.kind].high * 0.55), b.z, b.light);
  }
  const sea = wades(stage, w, b, d, swims);
  hear(stage, beasts, w, b, { d, dt, before, sea });
}
