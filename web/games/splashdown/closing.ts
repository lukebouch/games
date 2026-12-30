// How the ring comes in: it closes onto a smaller circle, holds still a while, and closes again, each circle somewhere
// inside the last.
import { clamp, lerp } from '../../kit/math.ts';
import { chartOf } from './chart.ts';
import * as G from './fight/numbers.ts';
import { groundAt, overlaps, type World } from '../../engine/world.ts';
import type { Circle, Ring, Stage } from './fight/ring.ts';

/** Radius in metres, then the shares of the clock spent closing and holding. */
const CIRCLES: readonly (readonly [r: number, closing: number, still: number])[] = [
  [210, 0.36, 0.05],
  [105, 0.15, 0.04],
  [40, 0.14, 0.1],
  [15, 0.08, 0.08],
];
/** The fastest any of its edge comes in, in metres a second: a stroll. */
export const FASTEST = 2.5;

/** Room to stand in the open, so the last of it isn't inside a wall. */
const open = (w: World, x: number, z: number) => {
  const y = groundAt(w, x, z);
  return !overlaps(w, x - G.HALF, y + 0.05, z - G.HALF, x + G.HALF, y + G.TALL, z + G.HALF);
};
/** A ring that takes in all of `w`, and closes over the last `s` seconds of the match. */
export function closingRing(w: World, s: number, rnd: () => number): Ring {
  const start: Stage = { x: 0, z: 0, r: Math.hypot(w.w, w.d) / 2, from: s, to: s };
  const steps = CIRCLES.map(([r, closing, still], i) => {
    const speed = r <= 40 ? 1.5 : FASTEST;
    const shrink = (i ? CIRCLES[i - 1][0] : start.r) - r;
    // The shortest matches need a little of the pause to finish the 105 to 40 metre step.
    const t = Math.max(closing * s, shrink / speed);
    // Keep each circle inside the last, and its edge slow enough to outrun. The final circle stays centred.
    const far = r === 15 ? 0 : Math.max(0, Math.min(shrink, speed * t - shrink));
    return { r, t, hold: Math.max(0, (closing + still) * s - t), far };
  });
  const reach = steps.reduce((sum, step) => sum + step.far, 0);
  // The crater and lagoon take up much of the middle of the new islands. Pick a reachable clearing first so
  // the last fight doesn't end up under water. Splashdown Island keeps its original draw.
  const chart = chartOf(w);
  const ends = chart.home ? [] : chart.clearings.filter(([x, , z]) => Math.hypot(x, z) <= reach);
  const end = ends.length ? ends[Math.floor(rnd() * ends.length)] : null;
  let stages = [start];
  for (let i = 0; i < 60; i++) {
    let was: Circle = start;
    let left = s;
    stages = [start];
    let remaining = reach;
    for (const { r, t, hold, far } of steps) {
      const a = rnd() * Math.PI * 2;
      const fraction = Math.sqrt(rnd());
      const d = far * fraction;
      let x = clamp(was.x + Math.cos(a) * d, -w.w / 4, w.w / 4);
      let z = clamp(was.z + Math.sin(a) * d, -w.d / 4, w.d / 4);
      if (end) {
        // Follow the line to the clearing. A detour can spend spare distance on this leg and on the way back.
        const [u, , v] = end;
        const k = remaining <= far + 1e-6 ? 1 : far / remaining;
        const spare = remaining - Math.hypot(u - was.x, v - was.z);
        const off = Math.min(k, 1 - k) * spare * fraction;
        x = k === 1 ? u : lerp(was.x, u, k) + Math.cos(a) * off;
        z = k === 1 ? v : lerp(was.z, v, k) + Math.sin(a) * off;
        remaining -= far;
      }
      was = { x, z, r };
      stages.push({ ...was, from: left, to: left - t });
      left -= t + hold;
    }
    if (end || open(w, was.x, was.z)) break;
  }
  const { x, z } = stages.at(-1)!;
  return { x, z, r: start.r, s, stages };
}
