// How much of a threat the great wave is to whoever is somewhere, for the music to go by: nothing far from anywhere it
// gets to, more the nearer it is, and nothing again once it has gone back.
import { TICK } from '../../../shared/protocol.ts';
import type { Scout } from './scout.ts';
import { DRY, type Still } from './tide.ts';
import { CELL } from './water.ts';
import { EVERY } from './wave.ts';

/**
 * How near ground that it gets to is felt, in metres, and how near is as good as being there. A metre up out of its way
 * counts for more than one along the ground.
 */
const FELT = 40;
const THERE = 8;
const UP = 2;
/** Seconds before it gets there that it is first felt, and how much, and how much just before it does. */
const AHEAD = 32;
const FIRST = 0.15;
const NEXT = 0.8;
/**
 * How deep it has to be on land to count as there, in metres, how deep is as bad as it gets, and how much the least of
 * it is felt.
 */
const WET = 0.25;
const DEEP = 1.5;
const LEAST = 0.45;
/**
 * How far out at sea it has to lift whoever is there, or let them down, to be felt, and to be felt as much as it can
 * be, in metres.
 */
const LIFTS = 0.8;
const HIGH = 3.2;

/**
 * From 0 to 1, for feet at `x`, `y`, `z`, `t` ticks after it set off. `now` is how the water stands then, and `scout`
 * has to be done.
 */
export function peril(scout: Scout, now: Still | null, t: number, x: number, y: number, z: number): number {
  const {
    top,
    when,
    bed: { nx, nz, x0, z0, high, still, sea },
  } = scout;
  const i = Math.floor((x - x0) / CELL);
  const k = Math.floor((z - z0) / CELL);
  const n = Math.ceil(FELT / CELL);
  const here = k * nx + i;
  const near = (d: number) => Math.min(1, Math.max(0, (FELT - d) / (FELT - THERE)));
  let most = 0;
  for (let b = Math.max(0, k - n); b <= Math.min(nz - 1, k + n); b++) {
    for (let a = Math.max(0, i - n); a <= Math.min(nx - 1, i + n); a++) {
      const c = b * nx + a;
      if (when[c] < 0) continue;
      const wait = (when[c] * EVERY - t) * TICK;
      if (wait > AHEAD) continue;
      // Once it has been and gone there is nothing more to fear from there.
      const deep = now && now.level[c] !== DRY ? now.level[c] - high[c] : 0;
      const much =
        wait > 0
          ? NEXT + ((FIRST - NEXT) * wait) / AHEAD
          : deep > WET
            ? Math.min(1, LEAST + ((1 - LEAST) * (deep - WET)) / (DEEP - WET))
            : 0;
      if (much > most)
        most = Math.max(
          most,
          much * near(Math.hypot(x0 + (a + 0.5) * CELL - x, z0 + (b + 0.5) * CELL - z, UP * Math.max(0, y - top[c]))),
        );
    }
  }
  if (now && i >= 0 && k >= 0 && i < nx && k < nz && still[here] > 0) {
    const l = now.level[here];
    const lift = Math.abs((l === DRY ? high[here] : l) - sea);
    most = Math.max(most, Math.min(1, Math.max(0, (lift - LIFTS) / (HIGH - LIFTS))) * near(UP * Math.max(0, y - sea)));
  }
  return most;
}
