// The server's side of a player's controls: used in order and at real speed, however unevenly they arrive.
// Not the kit's Inbox: controls come in batches, a gap is made up for with a burst rather than skipped, and a body that
// falls
// behind is run without its player. The browser's prediction (kit/net/predictor.ts) is built around all three.
import { IDLE, MAX_BATCH, unpack, type Control } from './control.ts';

/**
 * `seq` is 0 for a tick made up because nothing arrived, and `t` is the server tick others were drawn at when they
 * pressed it.
 */
export type Step = { seq: number; k: Control; t?: number | null };
/** Ticks of silence that can be made up for later, and after which a body goes on without its player. */
export const SLACK = 12;
/** Controls run in one tick when catching up. */
export const BURST = 4;
/** A seq further ahead than this is nonsense. */
const LEAP = 3600;
const SPAN = 60;

/**
 * What a game's own bits of Control.b need: those still held in a tick made up without its player, those kept when the
 * browser starts counting again, and those that say something is moved, which must not be lost.
 */
export type Bits = { held: number; kept: number; moves?: number };

export class Inbox {
  private readonly bits: Bits;
  constructor(bits: Bits) {
    this.bits = bits;
  }
  ack = 0;
  /** The last control used, for looking around. */
  held: Control = IDLE;
  private queue: Step[] = [];
  private last = 0;
  private owed = SLACK / 2;
  private dry = 0;
  /** Ticks their body has fallen behind real time. */
  private behind = 0;
  private span = 0;
  private least = Infinity;

  /** Untrusted. */
  push(k: unknown, t?: number | null) {
    if (!Array.isArray(k) || k.length > MAX_BATCH) return;
    for (const p of k) {
      const c = unpack(p);
      if (!c || c.seq <= this.last || c.seq > this.last + LEAP) continue;
      this.last = c.seq;
      this.queue.push({ ...c, t });
    }
    // After a long gap only the newest can still be run in time.
    if (this.queue.length > 2 * SLACK) this.skip(this.queue.length - SLACK);
  }
  /**
   * Lets go of the oldest few. Where something of theirs was moved to still counts, as their browser has it there from
   * then on.
   */
  private skip(n: number) {
    const { moves = 0 } = this.bits;
    for (const {
      k: { b },
    } of this.queue.splice(0, n)) {
      if (b & moves) {
        const next = this.queue.find(s => !(s.k.b & moves));
        if (next) next.k = { ...next.k, b: next.k.b | (b & moves) };
      }
    }
  }
  /**
   * What to run this tick: usually one, none in a short gap, a few just after it. Never more than one a tick on the
   * whole.
   */
  next(): Step[] {
    this.owed = Math.min(SLACK, this.owed + 1);
    const out = this.queue.splice(0, Math.min(Math.floor(this.owed), BURST));
    if (out.length) {
      this.dry = 0;
      const s = out.at(-1)!;
      this.ack = s.seq;
      this.held = s.k;
    } else {
      this.dry++;
    }
    // Otherwise someone could hang in the air by going quiet, or by only whispering. Nothing is fired or jumped for
    // them, and after a while they stop.
    this.behind = Math.max(0, this.behind + 1 - out.length);
    if (this.behind > SLACK) {
      this.behind--;
      out.push({
        seq: 0,
        k: { ...this.held, b: this.held.b & this.bits.held, ...(this.dry > SLACK ? { side: 0, fwd: 0 } : {}) },
      });
    }
    // Old gaps are forgiven slowly, so that ordinary lateness long after one is still exact.
    else if (out.length) this.behind = Math.max(0, this.behind - 0.1);
    this.owed -= out.length;
    // Controls that keep waiting are only delay, as when a browser's clock is a little fast.
    this.least = Math.min(this.least, this.queue.length);
    if (++this.span >= SPAN) {
      if (this.least > 2) this.skip(this.least - 1);
      this.span = 0;
      this.least = Infinity;
    }
    return out;
  }
  /** The browser starts counting again. */
  reset() {
    this.ack = this.last = this.dry = this.behind = this.span = 0;
    this.queue = [];
    this.owed = SLACK / 2;
    this.least = Infinity;
    this.held = { ...this.held, b: this.held.b & this.bits.kept, side: 0, fwd: 0 };
  }
}
