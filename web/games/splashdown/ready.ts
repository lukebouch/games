// The next match's island, laid out while the room waits, so that starting it doesn't hold up every other room on the
// server's thread. It is for the match that `Ahead` was dealt for, and for the settings the island goes by. A match that
// starts before it is done does the rest there and then, and one that nothing was laid out for does all of it.
import { landingsOn } from '../../engine/match/marks.ts';
import { finish } from '../../kit/steps.ts';
import { Phases } from '../../kit/match/phase.ts';
import * as G from './fight/numbers.ts';
import { surveyBase } from './forage/haunts.ts';
import { hostOf } from './host.ts';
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
/** The most rooms on a thread that one is kept for, as the largest island takes some 50 MB. */
export const MOST = 3;

export type Ready = {
  ground: Ground;
  layout: Layout;
  /** Whoever it was laid out for goes on with it: until then no time passes there, and nobody is about. */
  begin(m: Splashdown): void;
};
/** The match its parts know until there is one, which is as one is before its first tick. */
const waiting = () =>
  ({ ticks: 0, players: [], phase: new Phases('ready', G.ticks(G.COUNTDOWN)) }) as unknown as Splashdown;

/** Yields true where it had better wait until all the places for toys are found, or it would do with those there are. */
function* prepared({ map, sky, dress }: Ahead, settings: Settings, rnd: () => number): Generator<boolean, Ready> {
  const field = island(map);
  const town = isIsland(field) ? dealTown(rnd) : [];
  const ground = yield* calmly(groundOf({ field, sky, states: dress, town }, settings, rnd));
  const landings = yield* calmly(landingsOn(ground.world));
  // Every match goes by this one, so there is no need to wait with it.
  yield* calmly(surveyBase(ground.world.under!));
  yield true;
  let match = waiting();
  const host = hostOf(() => match, { ...ground, teams: settings.party !== SOLO, rnd });
  const layout = yield* calmly(layOut(ground, settings, host, landings));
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
    this.steps = prepared(ahead, { ...settings }, Math.random);
  }
  /**
   * Goes on with it for that many milliseconds, as far as it can. `toys` is whether all of their places are found. True
   * once it is done.
   */
  run(ms: number, toys: boolean) {
    for (const from = performance.now(); !this.got && (toys || !this.waits) && performance.now() - from < ms;) {
      const step = this.steps.next();
      if (step.done) this.got = step.value;
      else this.waits = step.value;
    }
    return !!this.got;
  }
  finish() {
    return this.got ?? finish(this.steps);
  }
}
/** The settings it goes by, besides those that `Ahead` does. */
const keyOf = ({ minutes, twist, party }: Settings) => [minutes, twist, party === SOLO].join();

/** One for each match dealt, for as long as its room keeps that, or null if it has had to make room for others. */
const all = new WeakMap<Ahead, Preparing | null>();
/** Those kept, the oldest first. */
let kept: WeakRef<Ahead>[] = [];
function begin(ahead: Ahead, settings: Settings) {
  const it = new Preparing(ahead, settings);
  kept = kept.filter(r => r.deref() && r.deref() !== ahead);
  // The rooms that have waited longest are the likeliest to be idle.
  for (const old of kept.splice(0, Math.max(0, kept.length + 1 - MOST))) all.set(old.deref()!, null);
  kept.push(new WeakRef(ahead));
  all.set(ahead, it);
  return it;
}

/** When this began in the thread's tick, and the milliseconds spent on it since. */
let since = -Infinity;
let spent = 0;
/** Gets on with the island for a match, for a moment. Called each tick its room waits. True once no more is to be done. */
export function prepare(ahead: Ahead, settings: Settings, toys: boolean): boolean {
  let it = all.get(ahead);
  if (it === null) return true;
  if (it?.key !== keyOf(settings)) it = begin(ahead, settings);
  const from = performance.now();
  if (from - since > APART) {
    since = from;
    spent = 0;
  }
  try {
    return it.run(SLICE - spent, toys);
  } catch (e) {
    // The room goes on as it was, and the match is laid out when it starts.
    console.error('splashdown.prepare', e);
    all.set(ahead, null);
    return true;
  } finally {
    spent += performance.now() - from;
  }
}
/** What was laid out for a match, with the rest of it done now, if any was begun for those settings. It is only for one. */
export function take(ahead: Ahead | undefined, settings: Settings): Ready | undefined {
  const it = ahead && all.get(ahead);
  if (!it) return undefined;
  all.delete(ahead);
  kept = kept.filter(r => r.deref() !== ahead);
  return it.key === keyOf(settings) ? it.finish() : undefined;
}
