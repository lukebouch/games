// Everything there is to do in the park: where each thing stands, what someone is doing at it, and how long that takes.
// The server and browsers both go by this.
import type { World } from '../../../engine/world.ts';
import { finish } from '../../../kit/steps.ts';
import { ticks } from '../fight/numbers.ts';
import type { Spot } from '../parts.ts';
import { castable, floats, level, lookout, type Float } from './ground.ts';
import { chartOf } from '../chart.ts';

export type Kind = 'rod' | 'viewer' | 'fire' | 'spring' | 'stall' | 'kite';
/**
 * One of them, wherever it is: feet, and the way someone using it faces. `float` is where a rod's lies on the water.
 */
export type Stand = { kind: Kind; x: number; y: number; z: number; yaw: number; float?: Float };
/**
 * Out of how many there are of each, the share that are set out in any one match, so that they are never all where they
 * were.
 */
export const SHARE: Record<Kind, number> = { rod: 0.7, viewer: 0.72, fire: 0.75, spring: 0.7, stall: 0.6, kite: 0.6 };
/** How near they have to be to use one, in metres, and how far they can shift about at it before they have left it. */
export const REACH: Record<Kind, number> = { rod: 1.7, viewer: 1.5, fire: 2.4, spring: 2, stall: 2, kite: 1.7 };
export const STRAY = 0.9;
/** Whether someone at `p` is near enough to use one. */
export const within = (p: Spot, s: Stand) =>
  Math.abs(p.y - s.y) < 1.3 && Math.hypot(p.x - s.x, p.z - s.z) < REACH[s.kind];
/** Which way someone at `p` who is using it faces: the middle of a fire or a pool, and the way anything else stands. */
export const facing = (s: Stand, p: { x: number; z: number }) =>
  s.kind === 'fire' || s.kind === 'spring' ? Math.atan2(p.x - s.x, p.z - s.z) : s.yaw;
/** How much room each takes up, in metres round where they stand to use it. */
export const ROOM: Record<Kind, number> = { rod: 1.4, viewer: 1.5, fire: 2.4, spring: 2.5, stall: 2, kite: 1.6 };
/** How much more it leaves round the middle of a boat, cart or balloon, so that one press is never for both. */
export const HULL = 3.5;
/** Only one at a time can use these. */
export const ALONE: readonly Kind[] = ['rod', 'viewer', 'kite'];

const known = new WeakMap<World, (Stand | null)[]>();
type At = readonly [x: number, y: number, z: number, yaw: number];
/** Places looked at between one step and the next. */
const FEW = 8;
function* eachOf<T>(list: readonly T[], look: (at: T) => Stand | null): Generator<void, (Stand | null)[]> {
  const all: (Stand | null)[] = [];
  for (let i = 0; i < list.length; i += FEW) {
    all.push(...list.slice(i, i + FEW).map(at => look(at)));
    yield;
  }
  return all;
}
/**
 * Every place for one, in the same order on the server and in browsers. Null where the island has been built over since
 * stands.ts was written, or has something else there.
 */
export const standsOf = (w: World): (Stand | null)[] => known.get(w) ?? finish(standsInSteps(w));
/** The same, a few at a time. */
export function* standsInSteps(world: World): Generator<void, (Stand | null)[]> {
  const had = known.get(world);
  if (had) return had;
  // A late arrival should see the equipment placed before the snow, lava or tide moved. Keep this
  // match's buildings and visitors, and leave its current ground and water untouched.
  const w: World = { ...world, surge: undefined, high: undefined };
  const rest = world.under?.deeps?.[0]?.y;
  if (rest !== undefined && world.deeps && world.deeps[0].y !== rest) {
    w.water = world.water.map(q => (q.deep ? { ...q, y: rest } : q));
    w.deeps = w.water.filter(q => q.deep);
  }
  const { FIRES, KITES, RODS, SPRINGS, STALLS, VIEWERS } = chartOf(w).park;
  const at =
    (kind: Kind, r: number) =>
    ([x, y, z, yaw]: At): Stand | null =>
      level(w, { x, y, z }, r) ? { kind, x, y, z, yaw } : null;
  const all: (Stand | null)[] = [
    ...(yield* eachOf(RODS, ([x, y, z, yaw, , out]): Stand | null => {
      const c = { x, y, z, yaw, out };
      const float = castable(w, c) && floats(w, c);
      return float ? { kind: 'rod', x, y, z, yaw, float } : null;
    })),
    ...(yield* eachOf(VIEWERS, ([x, y, z, yaw]): Stand | null =>
      lookout(w, { x, y, z, yaw }) ? { kind: 'viewer', x, y, z, yaw } : null,
    )),
    ...(yield* eachOf(FIRES, at('fire', 1.6))),
    ...(yield* eachOf(SPRINGS, at('spring', 2))),
    ...(yield* eachOf(STALLS, at('stall', 1.2))),
    ...(yield* eachOf(KITES, at('kite', 0.6))),
  ];
  // A chest, or where a ride is got on, has the spot to itself, and a boat all its length.
  for (const [i, s] of all.entries()) {
    if (
      s &&
      w.marks?.some(
        m =>
          Math.hypot(m.x - s.x, m.z - s.z) < ROOM[s.kind] + (m.kind === 'craft' ? HULL : 0) && Math.abs(m.y - s.y) < 4,
      )
    )
      all[i] = null;
  }
  known.set(world, all);
  return all;
}

/** How many numbers each person at one takes in the view (server.ts Told). */
export const USE = 5;
/**
 * What someone is doing at one: waiting on the float, which then dips, bringing in what bit, holding it up, looking
 * through a viewfinder, lighting a fire, toasting a marshmallow at it, soaking, drinking lemonade, or flying a kite.
 */
export const WAIT = 0;
export const BITE = 1;
export const REEL = 2;
export const HOLD = 3;
export const LOOK = 4;
export const LIGHT = 5;
export const TOAST = 6;
export const SOAK = 7;
export const DRINK = 8;
export const FLY = 9;
export type Doing =
  | typeof WAIT
  | typeof BITE
  | typeof REEL
  | typeof HOLD
  | typeof LOOK
  | typeof LIGHT
  | typeof TOAST
  | typeof SOAK
  | typeof DRINK
  | typeof FLY;
/** Ticks each lasts, for those that end by themselves. A throw is the first part of the wait. */
export const THROW = ticks(0.9);
export const DIP = ticks(1.4);
export const REELING = ticks(1);
export const HOLDING = ticks(3.2);
export const LOOKING = ticks(25);
export const LIGHTING = ticks(1.6);
export const TOASTING = ticks(7);
export const SOAKING = ticks(7);
export const DRINKING = ticks(2);
/** Into HOLD, when what was in the fish drops out at their feet. */
export const GIFT = ticks(1.3);
/**
 * Seconds a fire burns, and how long each thing does its good for: a marshmallow steadies their aim, a soak lets the
 * next paint slide off, and lemonade makes them quicker on their feet.
 */
export const BURNS = 90;
export const STEADY = 75;
export const CLEAN = 35;
export const ZIP = 30;
/** How much quicker, as a share of a run. */
export const QUICKER = 0.12;
/** How many numbers there are to each fire that is lit in the view, and to each jug drunk from. */
export const FIRE = 2;
const JUG = 2;
/** Cups in a jug. */
export const CUPS = 6;

/** What a list has beside `n`, whose entries are `each` long. */
function beside(pairs: readonly number[], n: number, each: number) {
  for (let i = 0; i < pairs.length; i += each) {
    if (pairs[i] === n) return pairs[i + 1];
  }
  return undefined;
}
/** The tick a fire caught, going by all that are lit in the view, or undefined if it isn't. */
export const caughtAt = (lit: readonly number[], n: number) => beside(lit, n, FIRE);
/** How many cups are left in a stall's jug, going by all that have been drunk from in the view. */
export const cupsLeft = (jugs: readonly number[], n: number) => beside(jugs, n, JUG) ?? CUPS;

/**
 * How far to either side of the way it stands a viewfinder turns, and how far down and up, in radians, how many times
 * nearer it brings things, how far off it is any use, in metres, and how near the middle of it someone has to be to be
 * spotted.
 */
export const TURN = { wide: 1.35, low: -0.62, high: 0.4 };
export const NEARER = 5;
export const FAR = 280;
export const SPOTTED = 0.13;
/**
 * How high a kite flies, how far downwind of whoever has hold of it, and how far round them people can be seen from it,
 * in metres, with how many seconds it takes to get up there. Low enough to be in sight without looking up.
 */
export const KITE = { up: 20, back: 28, sees: 55, rise: 3.5 };
/** Seconds that someone spotted stays on the map. */
export const MARKED = 8;
