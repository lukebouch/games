// Building the chosen island, dressing it for the day of the match and baking that: ahead of the match, while the room
// waits for it, and for the match itself.
import { lately } from '../../../engine/screen/open.ts';
import { Baking, MOWING, fetched, putUp } from '../../../engine/screen/loading.ts';
import { nextPaint } from '../../../engine/scene.ts';
import type { IslandLevel } from '../chart.ts';
import type { World } from '../../../engine/world.ts';
import { reportError } from '../../../shared/client/report.ts';
import { withDress } from '../dress/world.ts';
import { island } from '../island-file.ts';
import { levelInSteps } from '../assemble.ts';
import type { Ahead, Own, View } from '../protocol.ts';
import { ISLAND, MAPS } from '../maps.ts';
import { DAYS } from '../skies/days.ts';
import { dressInSteps } from '../skies/dress.ts';
import { painted } from '../sound/habitat.ts';
import type { Play } from './play.ts';
import { awake } from './ahead.ts';

/** How many milliseconds of it are done at a time while the room waits. */
const TINY = 6;

/** Only hold on to one full island. Each can have hundreds of thousands of boxes. */
let built: { map: number; world: World } | null = null;
const ready = (map: number) => (built?.map === map ? built.world : null);

/** An island on its way to being put up for one day: built, if it isn't yet, dressed for the day, and baked. */
class Preparing {
  readonly key: string;
  /** The island as it looks that day, with everything that can be touched where it was, and its bake. */
  got: { w: World; job: Baking } | null = null;
  private readonly steps: Generator<void, World>;
  constructor(day: Ahead, level: IslandLevel | null) {
    this.key = keyOf(day);
    this.steps = prepared(day, level);
  }
  /** Goes on for a good `ms` milliseconds with what comes before the bake. The island, once it is dressed. */
  dress(ms = Infinity) {
    for (const from = performance.now(); !this.got && performance.now() - from <= ms;) {
      const step = this.steps.next();
      if (step.done) this.got = { w: step.value, job: new Baking(step.value) };
    }
    return this.got;
  }
  /** Goes on with all of it. True once it is baked. */
  run(ms: number) {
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
function* prepared({ map, sky, dress }: Ahead, level: IslandLevel | null): Generator<void, World> {
  let plain = ready(map);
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
function preparing(day: Ahead, level: IslandLevel | null) {
  if (latest?.key !== keyOf(day)) latest = new Preparing(day, level);
  return latest;
}

/** Gets the island ready for the day of the next match in tiny slices, so that the page stays smooth. */
export async function prepare(day: Ahead, signal: AbortSignal) {
  const level = ready(day.map) ? null : await island(day.map);
  if (signal.aborted) return;
  const it = preparing(day, level);
  try {
    do {
      await awake(signal);
      await nextPaint();
    } while (!signal.aborted && !it.run(TINY));
  } catch (e) {
    latest = null;
    throw e;
  }
}
/** Nobody waits for a match here any more. */
export function forget() {
  latest = built = null;
}

/** Has the island up for the match, and keeps what the match says until it is. */
export class Loading {
  private readonly play: Play;
  private begun = false;
  private waiting: [View, Own][] = [];
  constructor(play: Play) {
    this.play = play;
  }
  /** Keeps what the match said. The first of it says which day it is, and so begins. */
  hold(v: View, o: Own) {
    if (!this.begun) {
      this.begun = true;
      this.play.ctx.place(MAPS[this.play.ctx.settings.map].name);
      void this.build(v);
    }
    this.waiting.push([v, o]);
    this.waiting = lately(this.waiting);
  }
  forget() {
    this.waiting = [];
  }

  private async build(first: View) {
    const { ctx, say } = this.play;
    const gone = () => ctx.signal.aborted;
    say(MOWING);
    let level: IslandLevel | null = null;
    const { map } = ctx.settings;
    if (!ready(map)) {
      // Usually fetched already, while the room waited.
      level = await fetched(
        () => island(map),
        { say, gone },
        'splashdown level',
        () => void this.build(first),
      );
      if (!level || gone()) return;
    }
    let up: World | null;
    try {
      up = await this.raise(first, level, gone);
    } catch (e) {
      console.error(e);
      latest = null;
      reportError('splashdown field', e);
      if (!gone()) say('The field couldn’t be drawn on this device.');
      return;
    }
    if (!up) return;
    const late = this.waiting;
    this.waiting = [];
    this.play.show(up, late);
  }
  /** Does whatever is still to be done to it, and puts it up. Null if nobody waits for it any more. */
  private async raise({ sky: [sky], dress = 0 }: View, level: IslandLevel | null, gone: () => boolean) {
    const { say, field, match, ctx } = this.play;
    const { map } = ctx.settings;
    const it = preparing({ map, sky, dress }, level);
    if (!it.got) {
      await nextPaint();
      if (gone()) return null;
      it.dress();
      await nextPaint();
      if (gone()) return null;
    }
    const { w, job } = it.got!;
    const { spectating } = match;
    const up = await putUp(field, w, job, { say, gone, night: false, spectating, signal: ctx.signal });
    if (!up) return null;
    // Unless the next match would be on the very same day, and could start straight away.
    if (map === ISLAND || ctx.settings.sky !== sky) it.release();
    return w;
  }
}
