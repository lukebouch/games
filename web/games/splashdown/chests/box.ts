// A chest as a browser draws it: shut, with light leaking out under its lid, or opening and all of it pouring out.
import { still } from '../../../kit/canvas/motion.ts';
import { clamp } from '../../../kit/math.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import type { Mark, World } from '../../../engine/world.ts';
import type { Stage } from '../parts.ts';
import { CHEST, isGilded, isUnder } from './hoard.ts';
import { chest, key } from './model.ts';
import { GOLD, WARM, type Shine } from './shine.ts';

/** With its small parts, in metres. */
const NEAR = 28;
/**
 * Seconds from a chest opening to its lid starting to lift, how long that takes, and to the first thing hopping out. A
 * gilded one is unlocked first. Its server lets go of what is in it after chests.ts EMPTIED.
 */
const PLAIN = { lid: 0.1, out: 0.55 };
const GILDED = { lid: 0.42, out: 0.85 };
const LIFT = 0.55;
export const LAMP = [0.8, 0.8, 0.8, 0] as const;
const BUBBLE = '#dff6ff';
const SPECKS = { plain: { n: 3, wide: 0.75, high: 1 }, gilded: { n: 9, wide: 0.95, high: 1.7 } };
const BUBBLES = { n: 14, wide: 0.45, high: 3.2 };

/** As this browser knows it: when it opened, by its own clock, and what light falls on it. */
export type Box = Mark & { gold: boolean; under: boolean; open: number; light: Float32Array; heard: number };
export function boxOf(s: Stage, w: World, m: Mark): Box {
  const light = new Float32Array(4);
  s.field.light(m.x, m.y + 1, m.z, light);
  return { ...m, gold: isGilded(m), under: isUnder(w, m), open: Infinity, light, heard: Math.random() };
}
export const timesOf = (c: Box) => (c.gold ? GILDED : PLAIN);

/** Up fast, a little too far, and back. */
function swing(u: number) {
  if (u <= 0) return 0;
  return u >= 1 ? 1 : 1 - (1 - u) ** 2 * (1 - 2.2 * u);
}
const warm = new Float32Array(4);
/** `d` metres off, `dt` seconds after it opened. */
export function drawBox(s: Stage, shine: Shine, c: Box, d: number, dt: number, now: number) {
  const { things } = s.field;
  const r = things.rig;
  const at = timesOf(c);
  const shut = c.open === Infinity;
  const k = shut || !(dt < 9) ? 0 : clamp((dt - at.lid) * 4, 0, 1) * clamp((4.2 - dt) / 1.6, 0, 1);
  things.light = lightOn(c, shut, k);
  const shakes = !still() && !shut && dt < at.lid;
  r.reset()
    .move(c.x, c.y, c.z)
    .ry(c.yaw)
    .rz(shakes ? Math.sin(dt * 70) * 0.02 : 0);
  if (shut) chest(r, c.gold, 0, 1, d < NEAR);
  else {
    const lid = still() ? 1 : swing((dt - at.lid) / LIFT);
    chest(r, c.gold, lid, clamp(1 - (dt - at.out) / 0.5, 0, 1), d < NEAR);
    if (c.gold && dt < at.lid + LIFT && dt >= 0) turnKey(r, dt);
  }
  things.light = LAMP;
  if (shut) leak(r, shine, c, d, now);
  else if (k > 0.02) {
    pour(shine, c, k, now);
    if (c.under) shine.motes(c.x, c.y + 0.5, c.z, now * 2, BUBBLE, BUBBLES);
  }
}
/** What comes out of it, `k` strong, lights it as well, and a gilded one shines a little even while it is shut. */
function lightOn(c: Box, shut: boolean, k: number) {
  if (!k && !(shut && c.gold)) return c.light;
  const own = shut ? 0.12 : 0.4 * k;
  warm.set(c.light);
  warm[0] += own;
  warm[1] += own * 0.85;
  warm[2] += own * 0.45;
  return warm;
}
function turnKey(r: Rig, dt: number) {
  r.push()
    .move(0, 0.34, CHEST.d + 0.24)
    .rx(Math.PI / 2)
    .ry((clamp(dt / 0.34, 0, 1) * Math.PI) / 2);
  key(r, 0.42);
  r.pop();
}
/** Light leaks out under the lid of a shut one, and specks of gold drift off it. */
function leak(r: Rig, shine: Shine, c: Box, d: number, now: number) {
  const beat = 0.75 + 0.25 * Math.sin(now * 2.4 + c.x);
  if (d < 60)
    r.reset()
      .move(c.x, c.y + 0.505, c.z)
      .ry(c.yaw)
      .box(CHEST.w * 2 - 0.12, c.gold ? 0.035 : 0.022, CHEST.d * 2 + 0.012, c.gold ? '#fff0a8' : '#ffd98a');
  if (d < (c.gold ? 75 : 40))
    shine.motes(c.x, c.y + 0.35, c.z, now, c.under && !c.gold ? BUBBLE : GOLD, c.gold ? SPECKS.gilded : SPECKS.plain);
  if (c.gold) gleam(shine, c, d, beat);
  else if (c.light[3] < 0.5 || c.under) shine.flare(c.x, c.y + 0.55, c.z, 2.3 * beat, WARM, 0.75);
}
/** Round a gilded one that is shut. */
function gleam(shine: Shine, c: Box, d: number, beat: number) {
  const { pools, shafts } = shine.glow;
  shine.flare(c.x, c.y + 0.6, c.z, 3.4 * beat + Math.min(2.2, d * 0.03), GOLD, 0.85);
  if (d < 60)
    pools.rig
      .reset()
      .move(c.x, c.y + 0.025, c.z)
      .ry(c.yaw)
      .box(3.4 * beat, 0.002, 3 * beat, GOLD);
  for (let i = 0; i < 2; i++)
    shafts.rig
      .reset()
      .move(c.x, c.y + 0.55, c.z)
      .ry(c.yaw + (i * Math.PI) / 2)
      .up(i ? 0.6 : 1.1, 1.9 * beat, 0.004, GOLD);
}
/** Shafts of light, a pool of it on the ground and a flare in the middle, `k` strong. */
function pour(shine: Shine, c: Box, k: number, now: number) {
  const { pools, shafts } = shine.glow;
  const y = c.y + 0.42;
  for (let i = 0; i < (c.gold ? 9 : 7); i++) {
    const a = i * 2.4 + Math.sin(now * 0.7 + i) * 0.12;
    const lean = 0.12 + 0.3 * ((i * 0.618) % 1);
    const h = (c.gold ? 3.4 : 2.3) * (0.65 + 0.35 * ((i * 0.37) % 1)) * k;
    shafts.rig
      .reset()
      .move(c.x, y, c.z)
      .ry(c.yaw)
      .move((((i * 0.29) % 1) - 0.5) * 0.7, 0, (((i * 0.53) % 1) - 0.5) * 0.3)
      .ry(a)
      .rx(lean)
      .up((0.2 + 0.28 * ((i * 0.71) % 1)) * (0.5 + 0.5 * k), h, 0.004, i % 3 ? WARM : GOLD);
  }
  pools.rig
    .reset()
    .move(c.x, c.y + 0.03, c.z)
    .ry(c.yaw)
    .box(5.5 * k, 0.002, 5 * k, GOLD);
  shine.flare(c.x, y + 0.35, c.z, (c.gold ? 3.6 : 2.6) * k, WARM, 0.4);
}
