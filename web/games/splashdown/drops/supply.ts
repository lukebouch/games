// Supply drops: a crate comes down by parachute where everyone can see it, with better things in it than lie about. The
// server and browsers both work out how high it is from the tick alone.
import { TICK } from '../../../shared/protocol.ts';
import { pick } from '../../../kit/math.ts';
import * as G from '../fight/numbers.ts';
import type { Circle, Stage } from '../fight/ring.ts';
import * as P from '../fight/guns.ts';
import { cast, type World } from '../../../engine/world.ts';
import type { Kind } from '../gear.ts';
import { chartOf } from '../chart.ts';
import { onTrack } from '../railway/line.ts';

/** `p` is where it lands, `at` the tick it set off, and `done` is there once its golden gun is gone. */
export type Crate = { id: number; p: [x: number, y: number, z: number]; at: number; done?: 1 };
/** How many come down in a match, how high up they start, in metres, and how fast they sink. */
export const CRATES = 3;
export const HIGH = 120;
export const SINK = 5;
export const FALL = G.ticks(HIGH / SINK);
/** Seconds before the ring first closes that the first sets off. The others do as it reaches each circle. */
const EARLY = 45;
/** How far from its middle what was in it lies. */
const ROUND = 1.5;
/** How far over the ground it is. */
export const overGround = (c: Crate, tick: number) => Math.max(0, HIGH - Math.max(0, tick - c.at) * TICK * SINK);
/** Seconds of the match left when the `n`th sets off, from 0. It lands inside `stages[n + 1]`. */
export const dueAt = (stages: readonly Stage[], n: number) => (n ? stages[n].to : stages[1].from + EARLY);

/** One thing to each side of where it lands. */
export const layout = ([x, y, z]: Crate['p']) =>
  [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ].map(([i, j]) => [x + i * ROUND, y, z + j * ROUND] as [number, number, number]);
/** A golden gun, a smock, paint, and something rare. */
export const contents = (rnd: () => number): Kind[] => [
  pick(['goldRifle', 'goldSniper', 'goldMachine'], rnd),
  'smock',
  'paint',
  pick(
    [
      'rpg',
      'climbers',
      'boots',
      'radar',
      'sentry',
      'blunderbuss',
      'bouncer',
      'bubbles',
      'slingshot',
      'tent',
      'sprinkler',
      'bush',
    ],
    rnd,
  ),
];

/**
 * Whether there is room there under open sky, off the railway, level enough for what is in one to lie round it.
 * Whatever is built on the island later may be in the way of one of CLEARINGS.
 */
export const isClear = (w: World, p: Crate['p']) =>
  !onTrack(w, ...p, 1) &&
  [p, ...layout(p)].every(([x, y, z]) => {
    const down = cast(w, x, y + HIGH, z, 0, -1, 0, HIGH + 1);
    return !!down && Math.abs(down.y - y) < 0.3 && P.fits(w, x, y + 0.31, z);
  });
/**
 * Somewhere inside a circle for one to land, away from its edge and from `others`, or failing that the nearest there
 * is.
 */
export function landing(w: World, c: Circle, others: readonly Crate[], rnd: () => number): Crate['p'] | null {
  const free = chartOf(w)
    .clearings.map(([x, y, z]) => [x, y, z] as Crate['p'])
    .filter(p => isClear(w, p) && others.every(o => Math.hypot(o.p[0] - p[0], o.p[2] - p[2]) > 30));
  const off = (p: Crate['p']) => Math.hypot(p[0] - c.x, p[2] - c.z);
  const inside = free.filter(p => off(p) < c.r * 0.85);
  if (inside.length) return pick(inside, rnd);
  return free.reduce<Crate['p'] | null>((a, p) => (!a || off(p) < off(a) ? p : a), null);
}
