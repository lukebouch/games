// The server's side of the day's visitors: puts out what there is to find at each, and tells everyone what has just been painted there that answers.
import { pick } from '../../../kit/math.ts';
import * as K from '../../paintball/protocol.ts';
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
/** Ticks a robot that has come down on top of something there is left to find its own way off, and then goes each way it tries. */
const PATIENCE = 120, TRY = 40;

export function visitors(h: Host, town: Town): Part & { /** Whether robots had better leave something lying there alone. */ beyond(at: readonly [number, number, number]): boolean } {
  const all = parties(town), rung = new Map<number, number>(), answers = all.flatMap((p, i) => (p.visitor.answers ?? []).map((a, n) => ({ id: answerOf(i, n), at: placed(p, a.at), r: a.r })));
  /** How long each robot has been up on something. */
  const up = new Map<number, number>();
  // Not at its very edge, where feet may be on the bank round it.
  const near = WIDE / 2 - 0.4, beyond = ([x, y, z]: readonly [number, number, number]) => all.some(({ ground: g }) => Math.abs(x - g.x) < near && Math.abs(z - g.z) < near && y > g.y + LOW);
  let laid = false;
  const ring = (at: readonly [number, number, number], reach: number) => {
    for (const a of answers) if (Math.hypot(a.at[0] - at[0], a.at[1] - at[1], a.at[2] - at[2]) < a.r + reach && h.ticks - (rung.get(a.id) ?? -AGAIN) >= AGAIN) rung.set(a.id, h.ticks);
  };
  return {
    tick() {
      if (laid) return;
      laid = true;
      for (const { at, kinds } of all.flatMap(findsOf)) h.lay(pick(kinds, h.rnd), at);
    },
    painted(_by, at) { ring(at, 0); },
    boom(_by, at, reach) { ring(at, reach / 2); },
    beyond,
    // The way about that robots know has none of this in it, so one that lands up there is not to stay. It jumps off, trying one way after another.
    steps(p) {
      const { x, y, z } = p.body;
      if (!beyond([x, y, z])) { up.delete(p.id); return null; }
      const n = (up.get(p.id) ?? 0) + 1;
      up.set(p.id, n);
      return n < PATIENCE ? null : [{ seq: 1, k: K.tidy({ ...K.IDLE, fwd: 1, yaw: p.id + Math.floor(n / TRY) * 2.4, b: K.holding(p.weapon.gun) | (n % 20 < 4 ? K.JUMP : 0) }) }];
    },
    view: () => ({ town, rung: [...rung].flat() }),
  };
}
