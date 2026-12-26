// The train as people meet it: which one goes round in a world, and what each of them keeps about it.
import type { Body } from '../fight/guns.ts';
import type { World } from '../../../engine/world.ts';
import { insides } from './cars.ts';
import type { Plan } from './plan.ts';

/**
 * Kept while they are near the train, which goes by the match's clock, and browsers aren't given that: the tick of
 * their last control. `on` is which car they are in and how they stand in it, as if it were the ground (hold.ts does
 * the same for the plane).
 */
export type Riding = {
  t: number;
  /** When the cowcatcher last had them, for a moment after. */ hit?: number;
  on?: { c: number; at: Body };
};
/** The train in one match: when it is where, and its cars as they are today. */
export type Rails = { plan: Plan; in: readonly World[] };
const known = new WeakMap<World, Rails>();
/** Has a train go round in a world, for whoever moves about in it. */
export function lay(w: World, plan: Plan): Rails {
  const had = known.get(w);
  if (had?.plan === plan) return had;
  const rails = { plan, in: insides(plan.seed) };
  known.set(w, rails);
  return rails;
}
export const railsOf = (w: World) => known.get(w);
