// An island on its way to being put up for one day: ahead of the match, while the room waits for it, or for the match.
import { Baking } from '../../../engine/screen/baking.ts';
import type { World } from '../../../engine/world.ts';
import { levelInSteps } from '../assemble.ts';
import type { IslandLevel } from '../chart.ts';
import { withDress } from '../dress/world.ts';
import type { Ahead } from '../protocol.ts';
import { DAYS } from '../skies/days.ts';
import { dressInSteps } from '../skies/dress.ts';
import { painted } from '../sound/habitat.ts';

/** Only hold on to one full island. Each can have hundreds of thousands of boxes. */
let built: { map: number; world: World } | null = null;
export const ready = (map: number) => (built?.map === map ? built.world : null);

/** Built, if it isn't yet, dressed for the day, and baked. */
export class Preparing {
  readonly key: string;
  /** The island as it looks that day, with everything that can be touched where it was, and its bake. */
  got: { w: World; job: Baking } | null = null;
  /** Whether any of this was done while the room waited. */
  early = false;
  private readonly steps: Generator<void, World>;
  constructor(day: Ahead, level: IslandLevel | null) {
    this.key = keyOf(day);
    this.steps = prepared(day, ready(day.map), level);
  }
  /** Goes on for a good `ms` milliseconds with what comes before the bake. The island, once it is dressed. */
  dress(ms = Infinity) {
    for (const from = performance.now(); !this.got && performance.now() - from <= ms;) {
      const step = this.steps.next();
      if (step.done) this.got = { w: step.value, job: new Baking(step.value) };
    }
    return this.got;
  }
  /** Goes on with all of it, while the room waits. True once it is baked. */
  ahead(ms: number) {
    this.early = true;
    if (this.got) return this.got.job.run(ms);
    this.dress(ms);
    return false;
  }
  /** Lets the bake go, which is large. Only the same day needs it again. */
  release() {
    if (this.got) this.got.job = new Baking(this.got.w);
  }
}
const keyOf = ({ map, sky, dress }: Ahead) => [map, sky, dress].join();
function* prepared({ map, sky, dress }: Ahead, plain: World | null, level: IslandLevel | null): Generator<void, World> {
  if (!plain) {
    built = null;
    plain = yield* levelInSteps(level!);
    built = { map, world: plain };
    yield;
  }
  const w = withDress(plain, dress);
  yield;
  return painted(yield* dressInSteps(w, DAYS[sky]), plain);
}

/**
 * The last one asked for, shared between the lobby and the match, so that a match picks up where the lobby left off.
 * There are too many days to keep more than one.
 */
let latest: Preparing | null = null;
export function preparing(day: Ahead, level: IslandLevel | null) {
  if (latest?.key !== keyOf(day)) latest = new Preparing(day, level);
  return latest;
}
/** Lets go of everything, so that whoever is next begins from nothing. True if any of it was done while the room waited. */
export function forget() {
  const early = !!latest?.early;
  latest = built = null;
  return early;
}
