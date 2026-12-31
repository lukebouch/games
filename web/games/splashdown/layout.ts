// The island as one match finds it: dressed for its day, with all that is put about on it (opening.ts). None of it goes
// by who is playing, so it may be laid out before anybody is seated (ready.ts), a little at a time.
import { landingsOn } from '../../engine/match/marks.ts';
import type { DecoNear } from '../../engine/bake.ts';
import type { World } from '../../engine/world.ts';
import { chartOf } from './chart.ts';
import { isGilded, marksOf } from './chests/hoard.ts';
import { closingRing } from './closing.ts';
import { withDressInSteps } from './dress/world.ts';
import type { Ring } from './fight/ring.ts';
import { flightOver, type Flight } from './flight.ts';
import { KINDS, deal, hideKeys } from './gear.ts';
import { isPlayable } from './island.ts';
import { openIsland, type Opened } from './opening.ts';
import type { Host } from './parts.ts';
import * as R from './rules.ts';
import { stock } from './stock.ts';
import { DAYS, dayFor } from './twists/days.ts';
import { withTownInSteps, type Town } from './visitors/town.ts';
import { landInSteps } from './wildlife/survey.ts';

/** What was dealt of it before: which island, which of skies/days.ts DAYS, how its places are, and who is visiting. */
export type Dealt = { field: World; sky: number; states: number; town: Town };
export type Ground = Dealt & {
  world: World;
  /** The same with this match's own things standing about on it, for whatever keeps people out of them. */
  land: World;
  ring: Ring;
};
export type Layout = {
  flight: Flight;
  /** Which of twists/days.ts DAYS it is. */
  day: number;
  /** What lies at each place in LOOT, as in View.loot. */
  loot: number[];
  /** Who wears a raincoat. */
  smocks: Set<number>;
  landings: DecoNear;
  opened: Opened;
};

/** A world that is this match's alone, for what stands about in it only this time. */
const ownOf = (w: World): World => (w.under ? w : { ...w, under: w });
/** What there is to find at each of LOOT this time. `day` is one of DAYS, which may swap some of it. */
function findsFor(w: World, day: number, rnd: () => number) {
  const { swap } = DAYS[day];
  const chart = chartOf(w);
  const loot = stock(deal(chart.loot.length, rnd), rnd, chart);
  const swapped = loot.map(n => (n && swap ? 1 + KINDS.indexOf(swap(KINDS[n - 1], rnd)) : n));
  return hideKeys(swapped, marksOf(w, 'chest').filter(isGilded).length, rnd);
}

export function* groundOf(
  dealt: Dealt,
  { minutes }: Pick<R.Settings, 'minutes'>,
  rnd: () => number,
): Generator<void, Ground> {
  const { field, states, town } = dealt;
  const dressed = yield* withDressInSteps(field, states);
  yield;
  const world = ownOf(yield* withTownInSteps(dressed, town));
  yield;
  yield* landInSteps(world);
  yield;
  return { ...dealt, world, land: { ...world }, ring: closingRing(world, minutes * 60 * (1 - R.QUIET), rnd) };
}
/** All that is on that ground. `landings` is there if it has been worked out already. */
export function* layOut(
  { field, world, sky, states, town }: Ground,
  { minutes, twist }: Pick<R.Settings, 'minutes' | 'twist'>,
  host: Host,
  landings?: DecoNear,
): Generator<void, Layout> {
  const { rnd } = host;
  const flight = flightOver(field.w, field.d, rnd);
  const day = dayFor(twist, rnd);
  const loot = findsFor(world, day, rnd);
  const smocks = new Set<number>();
  yield;
  const opened = yield* openIsland(host, {
    island: isPlayable(field) ? field : null,
    world,
    flight,
    states,
    town,
    day,
    sky,
    seconds: minutes * 60,
    smocks,
  });
  yield;
  return { flight, day, loot, smocks, landings: landings ?? (yield* landingsOn(world)), opened };
}
