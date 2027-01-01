// What is in a chest and where it comes to lie, and where the world's treasure is. The server and browsers both use it.
import { GUN_OF, KINDS, type Kind } from '../gear.ts';
import { AFLOAT, cast, segment, wadeDepth, type Mark, type World } from '../../../engine/world.ts';
import { fits } from '../../../engine/body.ts';
import { type Body } from '../fight/guns.ts';
import { HALF } from '../../../engine/numbers.ts';
import type { Spot } from '../parts.ts';

const marks = new WeakMap<World, Map<string, readonly Mark[]>>();
const NONE: readonly Mark[] = [];
/** The world's marks of a kind, in order. */
export function marksOf(w: World, kind: string): readonly Mark[] {
  if (!w.marks?.length) return NONE;
  let by = marks.get(w);
  if (!by) marks.set(w, (by = new Map()));
  let l = by.get(kind);
  if (!l) by.set(kind, (l = w.marks.filter(m => m.kind === kind)));
  return l;
}
export const isGilded = (m: Mark) => m.is === 'gilded';
export const isUnder = (w: World, m: Spot) => wadeDepth(w, m.x, m.y + 0.5, m.z) > 0;

/** Half as wide and as deep as a chest, and how high it is, in metres. */
export const CHEST = { w: 0.65, d: 0.4, h: 0.8 };
/** Someone's feet are `slack` metres or less from the sides of a chest, with nothing between. */
export function isAt(w: World, c: Mark, b: Body, slack: number) {
  const dx = b.x - c.x;
  const dz = b.z - c.z;
  const up = b.y - c.y;
  if (Math.abs(dx) > 2.6 || Math.abs(dz) > 2.6 || up < -1.3 || up > (b.ground ? 0.7 : 1.5)) return false;
  // Chests stand square to the world, so one turned a quarter is only as wide as it was deep.
  const across = Math.abs(Math.sin(c.yaw)) > 0.5;
  const gap = HALF + slack;
  if (Math.abs(dx) > (across ? CHEST.d : CHEST.w) + gap || Math.abs(dz) > (across ? CHEST.w : CHEST.d) + gap)
    return false;
  return !segment(w, c.x, c.y + CHEST.h + 0.12, c.z, b.x, b.y + 0.95, b.z);
}

/** How many numbers View.hops has for each find. */
export const HOP = 5;

// ---- What is in it
type Odds = readonly (readonly [Kind, number])[];
const GUNS: Odds = [
  ['rifle', 8],
  ['machine', 6],
  ['sniper', 5],
  ['goldPistol', 1],
  ['goldRifle', 1],
  ['goldMachine', 0.7],
  ['goldSniper', 0.7],
];
const GEAR: Odds = [
  ['smock', 7],
  ['climbers', 5],
  ['boots', 5],
  ['radar', 4],
  ['hook', 4],
  ['jets', 2.5],
  ['sentry', 2.5],
  ['scuba', 2],
  ['key', 1.2],
];
/** Off the bottom of the sea, where they are of most use. */
const DIVING: Odds = [
  ['scuba', 9],
  ['fins', 7],
  ['smock', 5],
  ['jets', 3],
  ['hook', 3],
  ['climbers', 2],
  ['key', 1.5],
];
const GOLD: Odds = [
  ['goldRifle', 5],
  ['goldMachine', 5],
  ['goldSniper', 4],
  ['goldPistol', 2],
];
const BEST: Odds = [
  ['climbers', 5],
  ['jets', 6],
  ['scuba', 4],
  ['hook', 5],
  ['rpg', 4],
  ['smock', 5],
];
function pick(odds: Odds, rnd: () => number, but: readonly Kind[] = []): Kind {
  const l = odds.filter(([k]) => !but.includes(k));
  let u = rnd() * l.reduce((a, [, n]) => a + n, 0);
  return (l.find(([, n]) => (u -= n) < 0) ?? l[0])[0];
}
/**
 * A wooden one has a gun or gear, paint, and sometimes one thing more. A gilded one has a golden gun and two of the
 * best there are.
 */
export function hoard(gilded: boolean, under: boolean, rnd: () => number): Kind[] {
  if (gilded) {
    const a = pick(BEST, rnd);
    return [pick(GOLD, rnd), a, pick(BEST, rnd, [a])];
  }
  const gear = under ? DIVING : GEAR;
  const first = rnd() < 0.55 ? pick(GUNS, rnd) : pick(gear, rnd);
  return [
    first,
    'paint',
    ...(rnd() < 0.5
      ? [GUN_OF[first] === undefined ? (rnd() < 0.5 ? ('grenades' as const) : pick(GUNS, rnd)) : pick(gear, rnd)]
      : []),
  ];
}

// ---- Where it comes to lie
/** Ways out from its front, in radians, in the order they are tried, and how far, in metres. */
const WAYS = [0, 0.95, -0.95, 0.5, -0.5, 1.45, -1.45, 2, -2, 2.6, -2.6, Math.PI];
const OUT = [1.75, 2.3, 1.45, 2.9, 3.2, 4.5];
/** Finds lie at least this far from each other, and at most this far down or up from the chest. */
const APART = 1.25;
const DOWN = 2.5;
const UP = 1.1;
/**
 * `n` spots round a chest for what is in it: on a floor with room to stand, in plain view of it, and on dry land if it
 * is. Where there aren't enough, the rest lie `or` there.
 */
export function spotsFor(w: World, c: Mark, n: number, or: Spot): Spot[] {
  const out: Spot[] = [];
  const under = isUnder(w, c);
  const top = c.y + CHEST.h + 0.3;
  for (const far of OUT) {
    for (const way of WAYS) {
      if (out.length === n) return out;
      const a = c.yaw + way;
      const x = c.x + Math.sin(a) * far;
      const z = c.z + Math.cos(a) * far;
      if (Math.abs(x) > w.w / 2 - 1 || Math.abs(z) > w.d / 2 - 1 || out.some(o => Math.hypot(o.x - x, o.z - z) < APART))
        continue;
      if (segment(w, c.x, top, c.z, x, c.y + UP + 0.3, z)) continue;
      const floor = cast(w, x, c.y + UP + 0.3, z, 0, -1, 0, UP + 0.3 + DOWN);
      if (!floor) continue;
      const y = floor.y;
      if (!fits(w, x, y + 0.02, z) || (!under && wadeDepth(w, x, y, z) > AFLOAT)) continue;
      // Not hanging over an edge: there is floor under all of it.
      if (
        [
          [0.3, 0],
          [-0.3, 0],
          [0, 0.3],
          [0, -0.3],
        ].some(([i, k]) => !cast(w, x + i, y + 0.3, z + k, 0, -1, 0, 0.9))
      )
        continue;
      out.push({ x, y, z });
    }
  }
  while (out.length < n) out.push({ ...or });
  return out;
}

// ---- Where only a swimmer or a climber gets to
/**
 * How often each lies there, out of their sum: richer than what lies about on land, in the water with what helps a
 * diver, and elsewhere with what helps a climber.
 */
const WET: Odds = [
  ['rifle', 5],
  ['machine', 5],
  ['sniper', 5],
  ['rpg', 2.5],
  ['goldRifle', 1.5],
  ['goldMachine', 1.5],
  ['goldSniper', 1.5],
  ['goldPistol', 1.5],
  ['paint', 5],
  ['grenades', 4],
  ['smock', 5],
  ['sentry', 2],
  ['climbers', 3],
  ['boots', 1.5],
  ['radar', 2],
  ['scuba', 9],
  ['fins', 8],
  ['jets', 3],
  ['hook', 2.5],
  ['key', 1.5],
];
const HIGH: Odds = [
  ['rifle', 5],
  ['machine', 5],
  ['sniper', 8],
  ['rpg', 3],
  ['goldRifle', 1.5],
  ['goldMachine', 1.5],
  ['goldSniper', 2],
  ['goldPistol', 1.5],
  ['paint', 6],
  ['grenades', 5],
  ['smock', 7],
  ['sentry', 3],
  ['climbers', 8],
  ['boots', 4],
  ['radar', 4],
  ['jets', 5],
  ['hook', 6],
  ['key', 1.5],
];
/**
 * One of View.sunk's numbers for each of the world's `loot` marks. There is always something: it was a long way to go.
 */
export const sink = (w: World, rnd: () => number): number[] =>
  marksOf(w, 'loot').map(m => 1 + KINDS.indexOf(pick(isUnder(w, m) ? WET : HIGH, rnd)));
