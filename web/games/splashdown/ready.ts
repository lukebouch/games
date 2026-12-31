// The next match's island, laid out while the room waits, so that starting it doesn't hold up every other room on the
// server's thread. It is for the match that `Ahead` was dealt for, and for the settings the island goes by. A match that
// starts before it is done does the rest there and then, and one that nothing was laid out for does all of it. So does
// one whose island couldn't be laid out before anybody was there.
import v8 from 'node:v8';
import { landingsOn } from '../../engine/match/marks.ts';
import { finish } from '../../kit/steps.ts';
import { surveyBase } from './forage/haunts.ts';
import { hostOf, nobodyYet } from './host.ts';
import { island, isIsland } from './island.ts';
import { groundOf, layOut, type Ground, type Layout } from './layout.ts';
import type { Splashdown } from './match.ts';
import type { Ahead } from './protocol.ts';
import { SOLO, type Settings } from './rules.ts';
import { deal as dealTown } from './visitors/town.ts';

/**
 * Milliseconds of a tick for it, over all the rooms on the thread, and how many go by before it must be another tick.
 * The last step begun in that time is finished whatever it takes, which is seldom more than a few milliseconds.
 */
const SLICE = 2;
const APART = 8;
/** Milliseconds into a tick after which it waits for one that is less busy. */
const BUSY = 8;
/** The most rooms on a thread that one is kept for, as the largest island takes some 50 MB. */
export const MOST = 3;
/** Minutes one is kept for a room that doesn't start. */
export const KEPT = 10;
/** The share of the thread's heap that may be in use for another to be begun. */
const ROOMY = 0.75;

export type Ready = {
  ground: Ground;
  layout: Layout;
  /** Whoever it was laid out for goes on with it: until then no time passes there, and nobody is about. */
  begin(m: Splashdown): void;
};

/** What it goes by of the settings, besides those that `Ahead` does. It is given no others. */
const needs = ({ minutes, twist, party }: Settings) => ({ minutes, twist, teams: party !== SOLO });
type Needs = ReturnType<typeof needs>;
const keyOf = (settings: Settings) => JSON.stringify(needs(settings));

/** Yields true where it had better wait until all the places for toys are found, or it would do with those there are. */
export function* prepared({ map, sky, dress }: Ahead, by: Needs, rnd: () => number): Generator<boolean, Ready> {
  const field = island(map);
  const town = isIsland(field) ? dealTown(rnd) : [];
  const ground = yield* calmly(groundOf({ field, sky, states: dress, town }, by, rnd));
  const landings = yield* calmly(landingsOn(ground.world));
  // Every match goes by this one, so there is no need to wait with it.
  yield* calmly(surveyBase(ground.world.under!));
  yield true;
  let match = nobodyYet();
  const host = hostOf(() => match, { ...ground, teams: by.teams, rnd });
  const layout = yield* calmly(layOut(ground, by, host, landings));
  return { ground, layout, begin: m => void (match = m) };
}
function* calmly<T>(work: Generator<void, T>): Generator<boolean, T> {
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
    yield false;
  }
}

/** One on its way, or done. */
class Preparing {
  readonly key: string;
  private readonly steps: Generator<boolean, Ready>;
  private got: Ready | null = null;
  private waits = false;
  constructor(ahead: Ahead, settings: Settings) {
    this.key = keyOf(settings);
    this.steps = prepared(ahead, needs(settings), Math.random);
  }
  /**
   * Goes on with it for that many milliseconds, as far as it can. `toys` is whether all of their places are found. True
   * once there is no more to do for now.
   */
  run(ms: number, toys: boolean) {
    const from = performance.now();
    while (!this.got && (toys || !this.waits)) {
      if (performance.now() - from >= ms) return false;
      const step = this.steps.next();
      if (step.done) this.got = step.value;
      else this.waits = step.value;
    }
    return true;
  }
  finish() {
    return this.got ?? finish(this.steps);
  }
}

/** One for each match dealt, for as long as its room keeps that, or null if it is to be laid out when it starts. */
const all = new WeakMap<Ahead, Preparing | null>();
/** Those kept, the oldest first. */
let kept: WeakRef<Ahead>[] = [];
function begin(ahead: Ahead, settings: Settings) {
  forget(ahead);
  const { used_heap_size: used, heap_size_limit: most } = v8.getHeapStatistics();
  if (used > most * ROOMY) return null;
  const it = new Preparing(ahead, settings);
  // The rooms that have waited longest are the likeliest to be idle.
  for (const old of kept.slice(0, Math.max(0, kept.length + 1 - MOST))) forget(old.deref()!);
  kept.push(new WeakRef(ahead));
  all.set(ahead, it);
  setTimeout(idle, KEPT * 60_000, new WeakRef(ahead), new WeakRef(it)).unref();
  return it;
}
/** Lets go of what was laid out for a match, which then does it when it starts. */
function forget(ahead: Ahead) {
  all.set(ahead, null);
  kept = kept.filter(r => r.deref() && r.deref() !== ahead);
}
/** That room has waited so long that it may never start. */
function idle(room: WeakRef<Ahead>, its: WeakRef<Preparing>) {
  const ahead = room.deref();
  if (ahead && all.get(ahead) === its.deref()) forget(ahead);
}

/** When this began in the thread's tick, and the milliseconds spent on it since. */
let since = -Infinity;
let used = 0;
/**
 * Gets on with the island for a match, for a moment, unless `spent` says that the thread has had enough to do this
 * tick. Called each tick its room waits. True once there is no more to do, or none until all the `toys` are found. If it
 * throws, the match will be laid out when it starts, and the room goes on as it was.
 */
export function prepare(ahead: Ahead, settings: Settings, toys: boolean, spent = 0): boolean {
  let it = all.get(ahead);
  if (it === null) return true;
  if (spent > BUSY) return false;
  if (it?.key !== keyOf(settings)) it = begin(ahead, settings);
  if (!it) return true;
  const from = performance.now();
  if (Math.abs(from - since) > APART) {
    since = from;
    used = 0;
  }
  try {
    return it.run(SLICE - used, toys);
  } catch (e) {
    forget(ahead);
    throw e;
  } finally {
    used += performance.now() - from;
  }
}
/**
 * What was laid out for a match, with the rest of it done now, if any was begun for those settings. It is only for one.
 * If that breaks, `failed` is told, and there is none.
 */
export function take(ahead: Ahead | undefined, settings: Settings, failed?: (e: unknown) => void): Ready | undefined {
  const it = ahead && all.get(ahead);
  if (!it) return undefined;
  forget(ahead);
  if (it.key !== keyOf(settings)) return undefined;
  try {
    return it.finish();
  } catch (e) {
    failed?.(e);
    return undefined;
  }
}
