// The server's side of the day's visitors: puts out what there is to find at each, and tells everyone what has just
// been painted there that answers.
import { pick } from '../../../kit/math.ts';
import * as K from '../fight/messages.ts';
import { fits } from '../../../engine/body.ts';
import type { World } from '../../../engine/world.ts';
import type { Host, Part } from '../parts.ts';
import { WIDE } from './grounds.ts';
import { findsOf, parties, placed, type Town } from './town.ts';

export type Told = {
  /** Who is here for the day and where, EACH numbers to a lot (town.ts). It never changes in a match. */ town: Town;
  /** What has answered to paint, two numbers each: which, as `answerOf` counts them, and the tick it last did. */ rung: number[];
};
/** The number of the `n`th thing that answers at the `i`th lot of visitors. */
export const answerOf = (i: number, n: number) => i * 10 + n;
/** Ticks before the same thing answers again. */
const AGAIN = 20;
/** How far over the ground there robots still go for what lies there: they go between visitors' things, not up them. */
export const LOW = 0.3;
/**
 * Ticks a robot that has come down on top of something there is left to find its own way off, and then goes each way it
 * tries.
 */
const PATIENCE = 120;
const TRY = 40;
/**
 * How far a robot up on something looks for a way down, and how much lower that has to be to count, in metres. It can
 * hop over what is no higher than HOP.
 */
const LOOK = 9;
const LOWER = 0.2;
const HOP = 0.6;

/**
 * Which way from there is the shortest to where the floor is lower, such as out of the door of a trailer, or null if
 * there is none that way or another.
 */
export function wayDown(w: World, x: number, from: number, z: number): number | null {
  let y = from;
  let best: number | null = null;
  let near = LOOK;
  // It may be in the middle of a jump.
  while (y > from - 1.5 && fits(w, x, y - 0.1, z)) y -= 0.1;
  for (let i = 0; i < 16; i++) {
    const yaw = (i * Math.PI) / 8;
    for (let d = 0.4; d < near; d += 0.4) {
      const px = x - Math.sin(yaw) * d;
      const pz = z - Math.cos(yaw) * d;
      if (fits(w, px, y - LOWER, pz)) {
        near = d;
        best = yaw;
        break;
      }
      if (!fits(w, px, y + 0.02, pz) && !fits(w, px, y + HOP, pz)) break;
    }
  }
  return best;
}

export function visitors(
  h: Host,
  town: Town,
): Part & {
  /** Whether robots had better leave something lying there alone. */ beyond(
    at: readonly [number, number, number],
  ): boolean;
} {
  const all = parties(town);
  const rung = new Map<number, number>();
  const answers = all.flatMap((p, i) =>
    (p.visitor.answers ?? []).map((a, n) => ({ id: answerOf(i, n), at: placed(p, a.at), r: a.r })),
  );
  /** How long each robot has been up on something, and which way it is trying. */
  const up = new Map<number, { n: number; yaw: number }>();
  // Not at its very edge, where feet may be on the bank round it.
  const near = WIDE / 2 - 0.4;
  const beyond = ([x, y, z]: readonly [number, number, number]) =>
    all.some(({ ground: g }) => Math.abs(x - g.x) < near && Math.abs(z - g.z) < near && y > g.y + LOW);
  let laid = false;
  const ring = (at: readonly [number, number, number], reach: number) => {
    for (const a of answers) {
      if (
        Math.hypot(a.at[0] - at[0], a.at[1] - at[1], a.at[2] - at[2]) < a.r + reach &&
        h.ticks - (rung.get(a.id) ?? -AGAIN) >= AGAIN
      )
        rung.set(a.id, h.ticks);
    }
  };
  return {
    tick() {
      if (laid) return;
      laid = true;
      for (const { at, kinds } of all.flatMap(findsOf)) h.lay(pick(kinds, h.rnd), at);
    },
    painted(_by, at) {
      ring(at, 0);
    },
    boom(_by, at, reach) {
      ring(at, reach / 2);
    },
    beyond,
    // The way about that robots know has none of this in it, so one that lands up there is not to stay. It jumps off,
    // trying one way after another.
    steps(p) {
      const { x, y, z } = p.body;
      if (!beyond([x, y, z])) {
        up.delete(p.id);
        return null;
      }
      let on = up.get(p.id);
      if (!on) up.set(p.id, (on = { n: 0, yaw: 0 }));
      const n = ++on.n;
      const go = Math.floor(n / TRY);
      // One try in three is in any direction, in case what looks like the way down isn't.
      if (n >= PATIENCE && n % TRY === 0) on.yaw = (go % 3 < 2 ? wayDown(h.world, x, y, z) : null) ?? p.id + go * 2.4;
      return n < PATIENCE
        ? null
        : [
            {
              seq: 1,
              k: K.tidy({ ...K.IDLE, fwd: 1, yaw: on.yaw, b: K.holding(p.weapon.gun) | (n % 20 < 4 ? K.JUMP : 0) }),
            },
          ];
    },
    view: () => ({ town, rung: [...rung].flat() }),
  };
}
