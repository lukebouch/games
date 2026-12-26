// How whoever is on one sits: a leg down either side, up and down with it, leaning a little less than it does, turned
// from the hips toward whatever they look at.
import { angle, clamp } from '../../../kit/math.ts';
import type { Hang } from '../screen/given.ts';
import { out } from '../fleet/solid.ts';
import { rock, rocking, strideOf } from '../wildlife/bones.ts';
import { SPEC, type Name } from './kinds.ts';
import { SIZE, type Look } from './models.ts';

/** How far out each leg goes to get round it, in radians. Across a tortoise's shell nobody's would. */
export const ASTRIDE: Record<Name, number | true> = {
  horse: 0.62,
  bison: 0.95,
  ostrich: 0.72,
  tortoise: true,
  moose: 0.72,
  dolphin: 0.5,
};
/** What their left hand has hold of, from the middle of their hips: the reins, a handful of wool, a strap, or a fin. */
const HOLD: Record<Name, readonly [x: number, y: number, z: number] | null> = {
  horse: [-0.05, 0.2, -0.42],
  bison: [-0.12, 0.42, -0.5],
  ostrich: [-0.08, 0.16, -0.4],
  tortoise: null,
  moose: [-0.08, 0.3, -0.52],
  dolphin: [0, 0.2, -0.46],
};
/** How far they can turn round without letting go. */
const LOOSES = 1.05;
const TURNS = 2.5;
/** How far over their feet they are turned about as they are drawn (arena.ts), and their hips. */
const CHEST = 1.25;
const HIPS = 0.68;
/** How much of what it leans and rocks they take up with their own back. */
const GIVES = 0.62;
/** How far they lie forward along a dolphin's back as it gathers speed, in radians, their legs trailing behind them. */
const LIES = 0.6;
const lean = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 };
const by = { x: 0, y: 0, z: 0 };

/** How far its back has gone up and tipped with its stride, now, into `rocking`. */
export function rocked(kind: Name, p: Look) {
  if (kind === 'dolphin' || p.off > 0 || kind === 'tortoise') {
    rocking.y = rocking.back = 0;
    return rocking;
  }
  const { hip } = SPEC[kind];
  const round = (p.s / strideOf(kind === 'moose' ? hip / SIZE.moose : hip, p.v, p.gait)) * Math.PI * 2;
  rock(p, hip, p.gait, round);
  if (kind === 'ostrich') {
    if (p.gait > 1) rocking.y = Math.abs(Math.sin(round)) * 0.09 * p.go;
    rocking.back = 0;
  }
  return rocking;
}
/** Where they are drawn, into `at`, and how, on one drawn as `p` says at `s`. */
export function seated(
  kind: Name,
  s: { x: number; y: number; z: number; yaw: number },
  p: Look,
  look: number,
  at: { x: number; y: number; z: number },
): Hang {
  const {
    seat: [x, y, z],
    hip,
    sinks,
  } = SPEC[kind];
  const { y: up, back } = rocked(kind, p);
  const pitch = p.tilt + back;
  const twist = clamp(angle(look - s.yaw), -TURNS, TURNS);
  const held = HOLD[kind];
  lean.x = s.x;
  lean.y = s.y + hip - sinks * p.tucked + up;
  lean.z = s.z;
  lean.yaw = s.yaw;
  lean.pitch = pitch;
  lean.roll = -p.lean;
  out(lean, x, y - hip, z, at);
  lean.pitch = pitch * GIVES - (kind === 'dolphin' ? LIES * clamp(p.v / 7, 0, 1) : 0);
  lean.roll = -p.lean * GIVES;
  lean.x = lean.y = lean.z = 0;
  // Their hips in the saddle, whatever they are turned about.
  out(lean, 0, CHEST - HIPS, 0, by);
  at.x += by.x;
  at.y += by.y - CHEST;
  at.z += by.z;
  const cs = Math.cos(twist);
  const sn = Math.sin(twist);
  return {
    yaw: s.yaw,
    pitch: lean.pitch,
    roll: lean.roll,
    sit: ASTRIDE[kind],
    twist,
    aims: true,
    ...(held && Math.abs(twist) < LOOSES
      ? { grip: [held[0] * cs - held[2] * sn, held[1], held[2] * cs + held[0] * sn] as const }
      : {}),
  };
}
