// How the ring comes in: it closes onto a smaller circle, holds still a while, and closes again, each circle somewhere inside the last.
import { clamp } from '../../kit/math.ts';
import * as G from '../paintball/rules.ts';
import { groundAt, overlaps, type World } from '../paintball/world.ts';
import type { Circle, Ring, Stage } from '../paintball/ring.ts';

/** How wide each circle is, in metres out from its middle, and the shares of the time it takes to close to it and then holds still. The last closes to nothing as the match runs out. */
const CIRCLES: readonly (readonly [r: number, closing: number, still: number])[] = [[210, 0.36, 0.09], [105, 0.15, 0.08], [45, 0.1, 0.06], [0, 0.16, 0]];
/** The fastest any of its edge comes in, in metres a second: well under a run. */
export const FASTEST = 4;

/** Room to stand in the open, so the last of it isn't inside a wall. */
const open = (w: World, x: number, z: number) => { const y = groundAt(w, x, z); return !overlaps(w, x - G.HALF, y + 0.05, z - G.HALF, x + G.HALF, y + G.TALL, z + G.HALF); };
/** A ring that takes in all of `w`, and closes over the last `s` seconds of the match. */
export function closingRing(w: World, s: number, rnd: () => number): Ring {
  const start: Stage = { x: 0, z: 0, r: Math.hypot(w.w, w.d) / 2, from: s, to: s };
  let stages = [start];
  for (let i = 0; i < 60; i++) {
    let was: Circle = start, left = s;
    stages = [start];
    for (const [r, closing, still] of CIRCLES) {
      // As far to one side as keeps it inside the last, and its edge no faster than FASTEST. The last shrinks where it is.
      const t = closing * s, far = r ? Math.min(was.r - r, FASTEST * t - (was.r - r)) : 0, a = rnd() * Math.PI * 2, d = Math.max(0, far) * Math.sqrt(rnd());
      const x = clamp(was.x + Math.cos(a) * d, -w.w / 4, w.w / 4), z = clamp(was.z + Math.sin(a) * d, -w.d / 4, w.d / 4);
      was = { x, z, r };
      stages.push({ ...was, from: left, to: r ? left - t : 0 });
      left -= t + still * s;
    }
    if (open(w, was.x, was.z)) break;
  }
  const { x, z } = stages.at(-1)!;
  return { x, z, r: start.r, s, stages };
}
