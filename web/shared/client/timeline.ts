import { clamp, toward } from '../../kit/math.ts';

/**
 * How much later than the quickest every view has to come, in seconds, and for how long, before the quickest no longer
 * counts: the server's clock has fallen behind, as it leaves out what it can't keep up with, or the way here has grown
 * longer. Any less and others are still drawn as they were going (`ahead`) until the next view, rather than stand still.
 */
const SLIPPED = 0.13;
const LONG = 1;
/** The most of that time that one wait for a view counts for. After a longer one, those held up come all at once. */
const WAIT = 0.1;
/**
 * The furthest that `behind` and `ahead` go together, and the most that the clock is out for a moment once it has been
 * put right. That far ahead of the newest view, what is drawn stays where it had stopped. From there it runs at half its
 * speed until it is right, so nothing goes backward. If the views come quicker again, it runs half as fast again.
 */
const REACH = 0.2;

/** Recent server views, for drawing others slightly in the past, blended between two known positions. */
export class Timeline<V extends { time: number }> {
  /** Oldest first. */
  readonly seen: V[] = [];
  /** The smallest delay seen, which is the best estimate of the clock difference for as long as any come near it. */
  private offset = Infinity;
  /** Once that has slipped: the clock difference gone by at the last view, on its way to the best estimate. */
  private eased: { from: number; at: number } | null = null;
  /** Since views all come late: how late the first and the quickest of them were, and for how long that has gone on. */
  private late: { first: number; least: number; secs: number } | null = null;
  private heard = 0;
  /** The server's clock as of the newest view that could have arrived by `now`. */
  time(now: number) {
    return now - this.delay(now);
  }
  private delay(now: number) {
    const { eased, offset } = this;
    return eased ? toward(eased.from, offset, (now - eased.at) / 2) : offset;
  }
  push(v: V, now: number) {
    const later = now - v.time;
    const was = this.delay(now);
    const least = this.slipped(later, now);
    this.offset = least ?? Math.min(this.offset + 0.0002, later);
    if (least !== null || this.eased)
      this.eased = { from: clamp(was, this.offset - REACH, this.offset + REACH), at: now };
    this.seen.push(v);
    if (this.seen.length > 30) this.seen.shift();
  }
  /** How late even the quickest view has come for some time, once that is too late to go on by the quickest ever. */
  private slipped(later: number, now: number) {
    const wait = Math.min(now - this.heard, WAIT);
    this.heard = now;
    if (later <= this.offset + SLIPPED) {
      this.late = null;
      return null;
    }
    // Much less late than the first: what was held up is still coming in, and may yet catch up.
    if (!this.late || later < this.late.first - SLIPPED) {
      this.late = { first: later, least: later, secs: 0 };
      return null;
    }
    const { late } = this;
    late.least = Math.min(late.least, later);
    late.secs += wait;
    if (late.secs < LONG) return null;
    this.late = null;
    return late.least;
  }
  /**
   * The views either side of the moment to draw, and how far between them it is. Push one first. Once the moment is
   * past the newest, what the last two show goes on for at most `ahead` seconds, with `f` beyond 1, before it stops
   * there.
   */
  at(now: number, behind = 0.1, ahead = 0) {
    const t = this.time(now) - behind;
    const last = this.seen.length - 1;
    let i = last;
    while (i > 0 && this.seen[i].time > t) i--;
    if (ahead > 0 && i === last && i > 0 && t > this.seen[i].time) {
      const a = this.seen[i - 1];
      const b = this.seen[i];
      const span = b.time - a.time;
      return { a, b, f: span > 0 ? 1 + Math.min(t - b.time, ahead) / span : 1 };
    }
    const a = this.seen[i];
    const b = this.seen[i + 1] ?? a;
    return { a, b, f: b.time > a.time ? Math.max(0, Math.min(1, (t - a.time) / (b.time - a.time))) : 0 };
  }
}
