/** Recent server views, for drawing others slightly in the past, blended between two known positions. */
export class Timeline<V extends { time: number }> {
  /** Oldest first. */
  readonly seen: V[] = [];
  private offset = Infinity;
  /** The server's clock as of the newest view that could have arrived by `now`. */
  time(now: number) {
    return now - this.offset;
  }
  push(v: V, now: number) {
    // The smallest delay seen is the best estimate of the clock difference.
    this.offset = Math.min(this.offset + 0.0002, now - v.time);
    this.seen.push(v);
    if (this.seen.length > 30) this.seen.shift();
  }
  /**
   * The views either side of the moment to draw, and how far between them it is. Push one first. Once the moment is
   * past
   * the newest, what the last two show goes on for at most `ahead` seconds, with `f` beyond 1, before it stops there.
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
