// The server's side of the places that are different today: puts out what there is to find at each, tells everyone what
// has just been soaked there that answers, and gets robots down off what they don't climb on.
import { pick } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { IDLE, JUMP, holding, tidy } from '../fight/messages.ts';
import type { World } from '../../../engine/world.ts';
import type { Host, Part } from '../parts.ts';
import { wayDown } from '../visitors/server.ts';
import { statesOf } from './deal.ts';

export type Told = {
  /** Which places are different today and how, as deal.ts has it. It never changes in a match. */
  dress: number;
  /** What has answered to being hit, two numbers each: which, by `answerOf`, and the tick it last did. */
  stirred: number[];
};
/** The number of the `n`th thing that answers at the `i`th of the places that are different. */
export const answerOf = (i: number, n: number) => i * 10 + n;
/** Seconds before the same thing answers again, if it doesn't say. */
const AGAIN = 0.4;
/**
 * Ticks a robot that has come down on top of something is left to find its own way off, and then goes each way it
 * tries.
 */
const PATIENCE = 120;
const TRY = 40;

export function dress(
  h: Host,
  code: number,
): Part & {
  /** Whether robots had better leave something lying there alone. */ beyond(
    at: readonly [number, number, number],
  ): boolean;
} {
  const all = statesOf(code);
  const stirred = new Map<number, number>();
  const w = h.world;
  const had = w.under?.boxes.length ?? w.boxes.length;
  const holes = all.flatMap(s => s.wets ?? []);
  const answers = all.flatMap((s, i) => (s.answers ?? []).map((a, n) => ({ ...a, id: answerOf(i, n) })));
  const up = new Map<number, { n: number; yaw: number }>();
  /** Whether what they stand on there was put there for today, and isn't a floor robots know. */
  const aloft = (x: number, y: number, z: number) => {
    if (
      !all.some(s => Math.abs(x - s.at[0]) < s.r && Math.abs(z - s.at[2]) < s.r) ||
      w.floors?.some(f => x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1 && y < f.y1 + 0.3)
    )
      return false;
    return under(w, had, x, y, z);
  };
  let laid = false;
  const ring = (at: readonly [number, number, number], reach: number) => {
    for (const a of answers) {
      if (
        Math.hypot(a.at[0] - at[0], a.at[1] - at[1], a.at[2] - at[2]) < a.r + reach &&
        (h.ticks - (stirred.get(a.id) ?? -Infinity)) * TICK >= (a.lasts ?? AGAIN)
      )
        stirred.set(a.id, h.ticks);
    }
  };
  return {
    tick() {
      if (laid) return;
      laid = true;
      for (const s of all) {
        for (const [x, y, z, kinds] of s.finds) h.lay(pick(kinds, h.rnd), [x, y, z]);
      }
    },
    painted(_by, at) {
      ring(at, 0);
    },
    boom(_by, at, reach) {
      ring(at, reach / 2);
    },
    beyond: ([x, y, z]) => all.some(s => s.finds.some(f => f[4] && f[0] === x && f[2] === z)) || aloft(x, y, z),
    // The way about that robots know has none of this in it, so one that lands up there jumps off, trying one way after
    // another.
    steps(p) {
      const { x, y, z } = p.body;
      const hole = holes.find(
        q => x > q.x0 - 0.3 && x < q.x1 + 0.3 && z > q.z0 - 0.3 && z < q.z1 + 0.3 && y < q.y - 0.2,
      );
      if (!all.length || (!hole && !aloft(x, y, z))) {
        up.delete(p.id);
        return null;
      }
      let on = up.get(p.id);
      if (!on) up.set(p.id, (on = { n: 0, yaw: 0 }));
      // Out of a hole in the ice by whichever side is nearest, up the ledge round it.
      if (hole) {
        const dx = x - (hole.x0 + hole.x1) / 2;
        const dz = z - (hole.z0 + hole.z1) / 2;
        return [
          {
            seq: 1,
            k: tidy({
              ...IDLE,
              fwd: 1,
              yaw: Math.abs(dx) > Math.abs(dz) ? ((dx > 0 ? -1 : 1) * Math.PI) / 2 : dz > 0 ? Math.PI : 0,
              b: holding(p.weapon.gun) | (++on.n % 20 < 4 ? JUMP : 0),
            }),
          },
        ];
      }
      const n = ++on.n;
      const go = Math.floor(n / TRY);
      if (n >= PATIENCE && n % TRY === 0) on.yaw = (go % 3 < 2 ? wayDown(w, x, y, z) : null) ?? p.id + go * 2.4;
      return n < PATIENCE
        ? null
        : [
            {
              seq: 1,
              k: tidy({ ...IDLE, fwd: 1, yaw: on.yaw, b: holding(p.weapon.gun) | (n % 20 < 4 ? JUMP : 0) }),
            },
          ];
    },
    view: () => ({ dress: code, stirred: [...stirred].flat() }),
  };
}
/**
 * Whether the highest thing under those feet, near enough to be in the middle of a hop off it, is one of the boxes from
 * `had` on.
 */
function under(w: World, had: number, x: number, y: number, z: number): boolean {
  const { start, ids, b } = w.grid;
  const c = Math.floor(z + w.d / 2) * w.w + Math.floor(x + w.w / 2);
  let top = -Infinity;
  let mine = false;
  for (let j = start[c]; j < start[c + 1]; j++) {
    const o = ids[j] * 6;
    if (
      x > b[o] - 0.3 &&
      x < b[o + 3] + 0.3 &&
      z > b[o + 2] - 0.3 &&
      z < b[o + 5] + 0.3 &&
      b[o + 4] < y + 0.1 &&
      b[o + 4] > top
    ) {
      top = b[o + 4];
      mine = ids[j] >= had;
    }
  }
  return mine && y - top < 1.5;
}
