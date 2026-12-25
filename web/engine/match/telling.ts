// What a match has to tell everyone since their last view: what happened, who went out, and for whoever has just come,
// all of it from before.
import { Events } from '../../kit/match/events.ts';
import type { Full, Paint } from './events.ts';
import type { Marks } from './marks.ts';

/** An event as it happens, before it has its number. */
export type Fresh<T> = T extends { id: number } ? Omit<T, 'id'> : never;
type InAir = { view: { tick: number }; as?: { fan?: unknown } };

export class Telling<Event extends { id: number }, Splat> {
  /** Someone has come, and has to be told everything. */
  full = true;
  private readonly events = new Events<Event>();
  private last = 0;
  private readonly feed: Splat[] = [];
  /** How many of the feed have come since everyone was last told, and at which tick that was. */
  private fresh = 0;
  private seen = 0;
  /** How many of the latest splats the feed keeps. */
  private readonly kept: number;
  constructor(kept: number) {
    this.kept = kept;
  }

  /** Tells everyone, and gives back what they are told. */
  say(e: Fresh<Event>): Event {
    const made = { ...e, id: ++this.last } as unknown as Event;
    this.events.must(made);
    return made;
  }
  /** Puts a splat in the feed. */
  list(splat: Splat) {
    this.feed.push(splat);
    this.fresh++;
    if (this.feed.length > this.kept) this.feed.shift();
  }
  /** Everything as it was before this view's events, which everyone gets anyway. Call before `take`. */
  before<Mark extends Paint<number>, Ball extends InAir>(marks: Marks<Mark>, balls: readonly Ball[]) {
    return {
      last: this.last - this.events.size,
      paint: marks.told(),
      balls: balls.filter(b => b.view.tick <= this.seen && !b.as?.fan).map(b => b.view),
      feed: this.feed.slice(0, Math.max(0, this.feed.length - this.fresh)),
    } as Full<Mark, Ball['view'], Splat>;
  }
  /** What has happened since the last view, which everyone has now been told, at this tick. */
  take(now: number): Event[] {
    this.full = false;
    this.fresh = 0;
    this.seen = now;
    return this.events.take();
  }
}
