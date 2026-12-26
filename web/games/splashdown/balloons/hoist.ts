// The cloth of a balloon over its basket: how it leans, breathes with the flame and goes down, the light in it, and air
// streaming out of its holes.
import type { Matrix4 } from 'three';
import { still } from '../../../kit/canvas/motion.ts';
import { clamp } from '../../../kit/math.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { SOAKED } from '../screen/streams.ts';
import type { Hour } from '../skies/today.ts';
import { FAR } from './cloth.ts';
import { MIDDLE } from './shape.ts';
import type { Ship } from './ship.ts';
import { BURN } from './told.ts';
import { blowAt, type Winds } from './wind.ts';

/** How much of the little flame that is always lit shows in the cloth, by the hour, and how much of the burner's. */
export const GLOWS: Record<Hour, readonly [idle: number, lit: number]> = {
  night: [0.42, 1],
  dusk: [0.3, 0.9],
  dawn: [0.08, 0.5],
  golden: [0.06, 0.45],
  day: [0, 0.32],
};
/** From how far off none of it is drawn, in metres. */
const GONE = 900;
/** How high over the basket's floor what the cloth hangs by is, about which it comes down. */
const FOOT = 2.4;
/** How far over it lies in the end, as an angle. */
const OVER = 1.42;
/** The most holes that air is seen to come out of. */
const STREAMS = 12;
const wind = { x: 0, z: 0 };
/** Which way up it is, and how it is pulled across and up, and flattened. */
const pose = { x: 0, y: 1, z: 0, wide: 1, high: 1, down: 1 };

/** By day the flame hardly shows through it, and by night the whole of it is a lantern. */
function glowOf(s: Ship, [idle, lit]: readonly [idle: number, lit: number], time: number) {
  if (s.flat) return 0;
  if (s.on & BURN) return lit * (still() ? 0.95 : 0.88 + 0.12 * Math.sin(time * 27 + s.n) * Math.sin(time * 11.3));
  return s.gas > 0 ? idle : 0;
}
/** It leans with the basket, and once there is nothing in it lies down the way the wind goes. */
function poseOf(s: Ship, winds: Winds) {
  if (!s.flat) {
    const up = 1 / Math.sqrt(1 + s.ax * s.ax + s.az * s.az);
    pose.x = s.ax * up;
    pose.y = up;
    pose.z = s.az * up;
    pose.wide = clamp(0.93 + s.heat * 0.12, 0.93, 1);
    pose.high = 1;
    pose.down = 1;
    return;
  }
  const gone = s.flat * s.flat * (3 - 2 * s.flat);
  blowAt(winds, 4, wind);
  const hard = Math.hypot(wind.x, wind.z) || 1;
  const over = Math.sin(gone * OVER);
  pose.x = (wind.x / hard) * over;
  pose.y = Math.cos(gone * OVER);
  pose.z = (wind.z / hard) * over;
  pose.wide = 1 + 0.06 * gone;
  pose.high = 1 - 0.08 * gone;
  pose.down = 1 - 0.8 * gone;
}
function place(s: Ship, { elements: e }: Matrix4) {
  const { x: ux, y: uy, z: uz, wide, high, down } = pose;
  // Its right and its back, square to the way up it is.
  const rx = Math.cos(s.yaw);
  const rz = -Math.sin(s.yaw);
  const k = (rx * ux + rz * uz) / (1 + uy);
  const x = rx - k * ux;
  const y = -(rx * ux + rz * uz);
  const z = rz - k * uz;
  e[0] = x * wide;
  e[1] = y * wide * down;
  e[2] = z * wide;
  e[4] = ux * high;
  e[5] = uy * high * down;
  e[6] = uz * high;
  e[8] = (y * uz - z * uy) * wide;
  e[9] = (z * ux - x * uz) * wide * down;
  e[10] = (x * uy - y * ux) * wide;
  const up = MIDDLE - FOOT;
  e[12] = s.x + ux * (FOOT + up * high);
  e[13] = s.y + FOOT * (1 - 0.7 * s.flat) + uy * up * high * down + s.flat * 0.4;
  e[14] = s.z + uz * (FOOT + up * high);
}
/** What its cloth goes by: how far off it is, or that there is no field yet, the light of the hour, and the time. */
type Scene = { far: number; glows: readonly [idle: number, lit: number]; time: number; winds: Winds };
export function hoist(s: Ship, torn: readonly number[], { far, glows, time, winds }: Scene) {
  const near = far < FAR ? 0 : 1;
  const bag = s.bag[near];
  s.bag[1 - near].mesh.visible = false;
  bag.mesh.visible = far <= GONE;
  if (far > GONE) return;
  if (s.torn !== torn) {
    s.torn = torn;
    for (const b of s.bag) b.paint(torn, () => SOAKED);
  }
  s.glow += (glowOf(s, glows, time) - s.glow) * (s.on & BURN ? 0.4 : 0.1);
  bag.shine(s.light, Math.round(s.glow * 40) / 40);
  poseOf(s, winds);
  place(s, bag.mesh.matrix);
  bag.mesh.matrixWorldNeedsUpdate = true;
}
/** Air streaming out of the holes in it, for all to see that it leaks. */
export function streams(r: Rig, s: Ship, time: number) {
  if (s.heat < 0.3 || s.flat) return;
  const { holes, mesh } = s.bag[0];
  const { elements: e } = mesh.matrix;
  const t = still() ? 0.4 : time;
  const n = Math.min(STREAMS, holes.length / 3);
  for (let h = 0; h < n; h++) {
    const x = holes[h * 3];
    const y = holes[h * 3 + 1];
    const z = holes[h * 3 + 2];
    const l = Math.hypot(x, y, z) || 1;
    for (let i = 0; i < 3; i++) {
      const age = (t * 0.9 + i / 3 + h * 0.29) % 1;
      const out = 1 + (0.2 + age * 1.5) / l;
      const size = 0.1 + age * 0.24;
      const a = x * out;
      const b = y * out + age * age * 0.8;
      const c = z * out;
      r.reset()
        .move(
          e[0] * a + e[4] * b + e[8] * c + e[12],
          e[1] * a + e[5] * b + e[9] * c + e[13],
          e[2] * a + e[6] * b + e[10] * c + e[14],
        )
        .ry(h + age * 3)
        .box(size, size, size, '#f4f6f4');
    }
  }
}
