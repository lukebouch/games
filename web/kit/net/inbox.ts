// The server's side of a player's controls. What is in them is the game's business.

/**
 * Makes the control that stands in for two: what is run `next`, and what is `skipped` before it. `last` is what was run
 * before both.
 */
export type Merge<C> = (next: C, skipped: C, last: C) => C;
/**
 * For keys that matter when they go down or come up. A change is only ever put off, so a skipped release doesn't hide
 * the next press.
 */
export const edges =
  <C>(...keys: (keyof C)[]): Merge<C> =>
  (next, skipped, last) => {
    const k = { ...next };
    for (const n of keys) {
      if (skipped[n] !== last[n]) k[n] = skipped[n];
    }
    return k;
  };

/** The most controls that can be waiting. */
const MOST = 20;
/**
 * At least this many waiting for this many ticks is what a stall leaves behind. Jitter lets it drop lower sooner than
 * that.
 */
const DEEP = 8;
const LONG = 20;
/** Controls in order, one per tick, however unevenly they arrive. */
export class Inbox<C> {
  ack = 0;
  private queue: { seq: number; k: C }[] = [];
  private held: C;
  private dry = 0;
  private deep = 0;
  private low = 0;
  private owed = 0;
  private spare = 0;
  private least = 0;
  private even = false;
  private idle: C;
  private merge: Merge<C>;

  /** `merge` carries whatever can't be lost, such as a press, from a control that is skipped into the next. */
  constructor(idle: C, merge: Merge<C> = next => next) {
    this.idle = this.held = idle;
    this.merge = merge;
  }

  /** `seq` is untrusted, but `k` must be tidy already. */
  push(seq: unknown, k: C) {
    if (!Number.isSafeInteger(seq) || (seq as number) <= (this.queue.at(-1)?.seq ?? this.ack)) return;
    this.queue.push({ seq: seq as number, k });
    if (this.queue.length > MOST) this.skip(this.held);
  }
  next(): C {
    this.recover();
    // A gap repeats what they were doing for a moment, which also builds just enough slack to ride out the next one.
    const p = this.queue.shift();
    if (!p) {
      if (++this.dry > 30) this.held = this.idle;
      return this.held;
    }
    const last = this.held;
    this.dry = 0;
    this.use(p.seq, p.k);
    // Slack that has gone unused for a second is only delay, so one control is skipped.
    this.least = Math.min(this.least, this.queue.length);
    if (++this.spare >= 60) {
      if (!this.owed && (this.least > 1 || this.queue.length > 12)) {
        const extra = this.queue.shift();
        if (extra) this.use(extra.seq, this.merge(extra.k, p.k, last));
      }
      this.spare = 0;
      this.least = this.queue.length;
    }
    return this.held;
  }
  /** Paid back every other tick, so each correction in the browser is small. Two are left, against jitter. */
  private recover() {
    const n = this.queue.length;
    if (n < DEEP) {
      this.deep = 0;
    } else {
      this.low = this.deep ? Math.min(this.low, n) : n;
      if (++this.deep === LONG) {
        this.owed = this.low - 2;
        this.deep = 0;
      }
    }
    if (n < 3) this.owed = 0;
    else if (this.owed && !(this.even = !this.even)) {
      this.owed--;
      this.skip(this.held);
    }
  }
  /** The oldest goes, into the one after it. */
  private skip(last: C) {
    const p = this.queue.shift()!;
    const next = this.queue[0];
    next.k = this.merge(next.k, p.k, last);
  }
  private use(seq: number, k: C) {
    this.ack = seq;
    this.held = k;
  }
  /** The browser starts counting again. */
  reset() {
    this.ack = 0;
    this.queue = [];
    this.held = this.idle;
    this.dry = this.deep = this.owed = this.spare = this.least = 0;
  }
}

export type MeteredOptions = {
  /** How many can be waiting, and which goes when one too many arrives. */
  queue?: number;
  full?: 'oldest' | 'refuse';
  /** How many ticks can be owed, and run in one to catch up. */
  credit?: number;
  perTick?: number;
  /** Catching up leaves this many waiting. */
  cushion?: number;
};
/**
 * Runs each control exactly once or not at all. Earned credit absorbs jitter without letting anyone move faster than
 * real time.
 */
export class Metered<C> {
  ack = 0;
  private queue: { seq: number; k: C }[] = [];
  private credit = 0;
  private o: Required<MeteredOptions>;
  constructor(o: MeteredOptions = {}) {
    this.o = { queue: 12, credit: 12, perTick: 2, cushion: 1, full: 'oldest', ...o };
  }

  push(seq: unknown, k: C) {
    if (!Number.isSafeInteger(seq) || (seq as number) <= (this.queue.at(-1)?.seq ?? this.ack)) return;
    const { queue, full } = this.o;
    if (full === 'refuse' && this.queue.length >= queue) return;
    this.queue.push({ seq: seq as number, k });
    if (this.queue.length > queue) this.queue.shift();
  }
  /** Call once a tick. `apply` runs once, not at all, or more to catch up. */
  drain(apply: (k: C) => void) {
    const { credit, perTick, cushion } = this.o;
    this.credit = Math.min(credit, this.credit + 1);
    for (let n = 0; n < perTick && this.queue.length && this.credit >= 1; n++) {
      if (n && this.queue.length <= cushion) break;
      this.credit--;
      const { seq, k } = this.queue.shift()!;
      this.ack = seq;
      apply(k);
    }
  }
  /** Forgets what hasn't run yet. */
  drop() {
    this.queue = [];
  }
  /** The browser starts counting again. */
  reset() {
    this.drop();
    this.ack = 0;
  }
}
