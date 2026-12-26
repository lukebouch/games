// The server's side of the day's visitors: puts out what there is to find at each, and tells everyone what has just
// been painted there that answers.
import { pick } from '../../../kit/math.ts';
import { IDLE, JUMP, holding, tidy } from '../fight/messages.ts';
import { fits } from '../../../engine/body.ts';
import type { World } from '../../../engine/world.ts';
import type { Step } from '../../../engine/inbox.ts';
import type { Player } from '../fight/players.ts';
import type { Host, Part } from '../parts.ts';
import { WIDE } from './grounds.ts';
import { findsOf, parties, placed, type Town } from './town.ts';

export type Told = {
  /** Who is here for the day and where, EACH numbers to a lot (town.ts). It never changes in a match. */
  town: Town;
  /** What has answered to paint, two numbers each: which, as `answerOf` counts them, and the tick it last did. */
  rung: number[];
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
/** How far it looks at a time, and in how many directions. */
const STRIDE = 0.4;
const WAYS = 16;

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
  for (let i = 0; i < WAYS; i++) {
    const yaw = (i * Math.PI) / (WAYS / 2);
    for (let d = STRIDE; d < near; d += STRIDE) {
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

type Spot = readonly [x: number, y: number, z: number];

/**
 * Gets robots off what they have come down on top of. The way about that they know has none of the visitors' things in
 * it, so one that lands up there is not to stay: it jumps off, trying one way after another.
 */
class Stranded {
  /** How long each robot has been up on something, and which way it is trying. */
  private up = new Map<number, { n: number; yaw: number }>();
  /** This robot is on the ground. */
  down(id: number) {
    this.up.delete(id);
  }
  /** The step for one that is up on something, or null while it is left to find its own way. */
  step(w: World, p: Player): Step[] | null {
    let on = this.up.get(p.id);
    if (!on) this.up.set(p.id, (on = { n: 0, yaw: 0 }));
    const n = ++on.n;
    if (n < PATIENCE) return null;
    if (n % TRY === 0) on.yaw = this.way(w, p, Math.floor(n / TRY));
    const b = holding(p.weapon.gun) | (n % 20 < 4 ? JUMP : 0);
    return [{ seq: 1, k: tidy({ ...IDLE, fwd: 1, yaw: on.yaw, b }) }];
  }
  /** The way to go on the `go`th try. One in three is in any direction, in case what looks like the way down isn't. */
  private way(w: World, p: Player, go: number) {
    const { x, y, z } = p.body;
    return (go % 3 < 2 ? wayDown(w, x, y, z) : null) ?? p.id + go * 2.4;
  }
}

export function visitors(
  h: Host,
  town: Town,
): Part & {
  /** Whether robots had better leave something lying there alone. */
  beyond(at: Spot): boolean;
} {
  const all = parties(town);
  const rung = new Map<number, number>();
  const answers = all.flatMap((p, i) =>
    (p.visitor.answers ?? []).map((a, n) => ({ id: answerOf(i, n), at: placed(p, a.at), r: a.r })),
  );
  const stranded = new Stranded();
  // Not at its very edge, where feet may be on the bank round it.
  const near = WIDE / 2 - 0.4;
  const beyond = ([x, y, z]: Spot) =>
    all.some(({ ground: g }) => Math.abs(x - g.x) < near && Math.abs(z - g.z) < near && y > g.y + LOW);
  let laid = false;
  /** Rings whatever paint that spreads that far from there has reached, unless it only just answered. */
  const ring = (at: Spot, reach: number) => {
    for (const a of answers) {
      const off = Math.hypot(a.at[0] - at[0], a.at[1] - at[1], a.at[2] - at[2]);
      if (off < a.r + reach && h.ticks - (rung.get(a.id) ?? -AGAIN) >= AGAIN) rung.set(a.id, h.ticks);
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
    steps(p) {
      const { x, y, z } = p.body;
      if (beyond([x, y, z])) return stranded.step(h.world, p);
      stranded.down(p.id);
      return null;
    },
    view: () => ({ town, rung: [...rung].flat() }),
  };
}
