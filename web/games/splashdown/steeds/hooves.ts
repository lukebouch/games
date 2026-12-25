// What is heard and seen of the animals people ride as they go: their feet, what those throw up, water going by, and
// coming down after a jump.
import type { Boxes } from '../../../kit/three/boxes.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { clamp } from '../../../kit/math.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import type { Stage } from '../parts.ts';
import { DESERT, GRASS, SAND, SNOW, WOODS, cellAt, landOf } from '../wildlife/land.ts';
import type { Beast, Beasts } from './beasts.ts';
import { SPEC } from './kinds.ts';
import { AFLOAT, ALOFT, UNDER } from './move.ts';
import { PIECE, hoof, lands, rush, type Under } from './sounds.ts';

/** How far off their feet are heard. */
const HEARD = 48;
/**
 * At what shares of a stride its feet are heard, at a walk, a trot and a gallop, how long after each a second one comes
 * down, in seconds, and how loud they are.
 */
const BEATS: readonly (readonly number[])[] = [
  [0, 0.25, 0.5, 0.75],
  [0, 0.5],
  [0.02, 0.5],
];
const CLOSE = [0, 0.03, 0.075];
const LOUD = [0.32, 0.55, 0.85];
/** Ground that is thrown up more. */
const LOOSE: readonly Under[] = ['sand', 'earth', 'snow'];
/** What each kind of land sounds like underfoot. All others are as rock. */
const GROUND = new Map<number, Under>([
  [GRASS, 'turf'],
  [WOODS, 'earth'],
  [SNOW, 'snow'],
  [SAND, 'sand'],
  [DESERT, 'earth'],
]);

/** What is under its feet. */
function treads(w: World, b: Beast): Under {
  if (b.wet) return 'water';
  if (b.y - groundAt(w, b.x, b.z) > 0.25 && Math.abs(b.pitch) < 0.2) return 'boards';
  const land = landOf(w);
  const c = cellAt(land, b.x, b.z);
  return GROUND.get(c < 0 ? 0 : land.of[c]) ?? 'rock';
}
/** Clods of what it runs on, thrown up behind it. */
function kicks(stage: Stage, w: World, b: Beast, n: number, wide: number) {
  const { long } = SPEC[b.kind];
  const x = b.x + Math.sin(b.yaw) * long * 0.6;
  const z = b.z + Math.cos(b.yaw) * long * 0.6;
  const c = w.terrain.cap[Math.floor(z + w.d / 2) * w.w + Math.floor(x + w.w / 2)];
  if (c) stage.burst([x, b.y + 0.08, z], [Math.sin(b.yaw) * 0.5, 1, Math.cos(b.yaw) * 0.5], c, n, wide, false);
}
/** Which of its feet has come down since it had taken `before` strides, or -1. */
function footfall(b: Beast, before: number): number {
  const beats = BEATS[b.gait];
  const whole = Math.floor(before);
  const was = before - whole;
  const now = b.strides - whole;
  const ahead = b.strides > before;
  for (let i = 0; i < beats.length * 2; i++) {
    const at = beats[i % beats.length] + (i >= beats.length ? 1 : 0);
    if (ahead ? at > was && at <= now : at <= was && at > now) return i;
  }
  return -1;
}

/** `d` is how far off it is, `before` how many strides it had taken a frame ago, and `sea` how high any water stands. */
type Frame = { d: number; dt: number; before: number; sea: number | null };

export function hear(stage: Stage, beasts: Beasts, w: World, b: Beast, { d, dt, before, sea }: Frame) {
  comesDown(stage, w, b, d);
  if (b.on & AFLOAT || b.kind === 'dolphin') {
    goesBy(stage, beasts, b, d, dt, sea);
    return;
  }
  if (b.on & ALOFT || d > HEARD || b.go < 0.3) return;
  const foot = footfall(b, before);
  if (foot < 0) return;
  const fast = Math.abs(b.v);
  const on = treads(w, b);
  const loud = LOUD[b.gait] * (0.75 + 0.25 * clamp(fast / 9, 0, 1));
  if (b.id === beasts.ride) stage.tell(hoof(b.kind, on, loud * 0.8, CLOSE[b.gait]), foot & 1 ? 0.06 : -0.06, 0.62);
  else stage.sound(hoof(b.kind, on, loud, CLOSE[b.gait]), b.x, b.y, b.z, 1);
  if (on === 'water') {
    if (sea !== null && fast > 2)
      stage.splash(b.x - Math.sin(b.yaw) * 0.6, sea, b.z - Math.cos(b.yaw) * 0.6, 0.16 + fast * 0.016);
  } else if (b.gait > 1 && !still() && d < 60) kicks(stage, w, b, LOOSE.includes(on) ? 5 : 3, 0.9);
}
function comesDown(stage: Stage, w: World, b: Beast, d: number) {
  if (b.on & ALOFT) {
    b.fell = Math.min(b.fell, b.vy);
    return;
  }
  if (b.fell < -2.5 && d < HEARD && b.kind !== 'dolphin') {
    const on = treads(w, b);
    stage.sound(lands(b.kind, on, clamp(-b.fell / 12, 0.1, 1)), b.x, b.y, b.z, 0.9);
    if (!still() && on !== 'water') kicks(stage, w, b, 8, 1.4);
  }
  b.fell = 0;
}
/** Water going by one that swims. */
function goesBy(stage: Stage, beasts: Beasts, b: Beast, d: number, dt: number, sea: number | null) {
  const { time } = beasts;
  const aloft = !!(b.on & ALOFT);
  const fast = Math.abs(b.v);
  b.rush -= dt;
  if (b.rush <= 0 && d < HEARD && !aloft && fast > 1.5) {
    b.rush = PIECE / 2;
    const f = clamp(fast / 14, 0, 1);
    if (b.id === beasts.ride) stage.tell(rush(f), 0, 0.45);
    else stage.sound(rush(f), b.x, b.y, b.z, 0.7, { follow: () => b });
  }
  if (sea === null || still() || aloft || fast <= 3 || d >= 80 || b.on & UNDER || time - b.splashed <= 0.16) return;
  b.splashed = time;
  stage.splash(b.x - Math.sin(b.yaw) * 0.7, sea, b.z - Math.cos(b.yaw) * 0.7, clamp(fast * 0.022, 0.1, 0.34));
}

/** Water thrown up either side of whatever swims by, and what it leaves behind it. `n` is how many drops a side. */
export function foam(boxes: Boxes, b: Beast, n: number, time: number) {
  const f = clamp((Math.abs(b.v) - 1.5) / 11, 0, 1);
  const { wide, long } = SPEC[b.kind];
  if (b.sea === null || !f) return;
  const rig = boxes.rig.reset().move(b.x, b.sea, b.z).ry(b.yaw);
  const way = b.v < 0 ? -1 : 1;
  const t = still() ? 0.3 : time;
  boxes.light = b.light;
  for (let i = 0; i < n; i++) {
    for (const side of [-1, 1]) {
      const age = (t * 2.3 + i / n + (side > 0 ? 0.06 : 0)) % 1;
      const size = (0.17 - age * 0.1) * (0.6 + f * 0.8);
      rig.box(
        size,
        size,
        size * 1.4,
        i & 1 ? '#ffffff' : '#cdf3fb',
        side * (wide * 0.85 + age * (0.45 + f * 0.8)),
        age * (1 - age) * (0.7 + f * 1.9) * (0.7 + ((i * 7) % 5) * 0.12),
        way * (-long * 0.62 + age * (1.2 + f * 2)) + (i % 3) * 0.15,
      );
    }
  }
  // Two lines of it that spread and thin out.
  for (let i = 0; i < n; i++) {
    for (const side of [-1, 1]) {
      const age = (t * 0.9 + (i + (side > 0 ? 0.5 : 0)) / n) % 1;
      const size = (0.42 - age * 0.36) * (0.5 + f * 0.5);
      rig.box(
        size,
        0.03,
        size * 1.3,
        i & 1 ? '#e6fbff' : '#ffffff',
        side * (wide * 0.5 + age * (0.8 + f)) + Math.sin(i * 2.7) * 0.12,
        0.015,
        way * (long * 0.7 + age * (1.4 + f * 5)),
      );
    }
  }
}
