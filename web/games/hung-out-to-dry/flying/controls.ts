// The server's side of a player's controls, and of how they fly. Their plane never waits for controls that are late:
// the last ones stand in for them, and once they come it is flown again from there as it really was. So a player's own
// plane is just where their browser thought, however unevenly their controls arrive, and everybody else sees it put
// right by a few centimetres.
import * as physics from '../physics.ts';
import { Ease, pace, soften } from './ease.ts';
import { TICK } from '../../../shared/protocol.ts';
import { turn } from '../../../kit/math.ts';

/**
 * Controls this many ticks late aren't waited for any longer: it flies straight on. With more than MANY waiting, all
 * but the newest go.
 */
const LATE = 30;
const MANY = 12;
/** With no word from them for this many ticks nobody is flying it. */
const GONE = 180;
/** How often it is asked whether they are always late, or always early, in ticks. */
const LOOK = 60;
/** As it goes on while nothing new is known. Nothing is pressed twice. */
const held = (k: physics.Control): physics.Control => (k.fire || k.roll ? { ...k, fire: false, roll: false } : k);

export class Controls {
  /** The last of theirs that was used. */
  ack = 0;
  private queue: { seq: number; k: physics.Control }[] = [];
  private last = physics.IDLE;
  /** The plane, how it was after the last control of theirs, and how many ticks have been stood in for since. */
  private body: physics.Body | null = null;
  private sure = physics.newBody(0, 0, 0, 0);
  private owed = 0;
  /** Nothing has come yet, or for too long. What comes next is for the tick it comes in. */
  private away = true;
  /** Ticks since anything came. */
  private quiet = 0;
  /**
   * How far from where it is everybody else is shown it, so that it doesn't hop there when it is put right: x, y, z,
   * yaw and pitch.
   */
  readonly off = new Ease(5, 8);
  /** How it goes on from the last tick, whatever is put right: itself or `guess`. */
  private seen = this.sure;
  private guess = physics.newBody(0, 0, 0, 0);
  private before = physics.newBody(0, 0, 0, 0);
  /**
   * How many were waiting, or if below 0 owed, at the least and at the most, in the `n` ticks since that was last
   * asked.
   */
  private least = Infinity;
  private most = -Infinity;
  private n = 0;

  /** `seq` is untrusted, but `k` must be tidy already. */
  push(seq: unknown, k: physics.Control) {
    if (!Number.isSafeInteger(seq) || (seq as number) <= (this.queue.at(-1)?.seq ?? this.ack)) return;
    this.queue.push({ seq: seq as number, k });
    this.quiet = 0;
    if (this.queue.length > LATE + MANY) this.skip();
  }
  /** Silence counts from now, as nobody sends anything before it starts. */
  listen() {
    this.quiet = 0;
  }
  /** Nobody is there: their page is still loading, or in the background, or their connection has stopped. */
  get silent() {
    return this.quiet > GONE;
  }
  /** A tick without a plane, so that nothing old is waiting when there is one. */
  idle() {
    this.quiet++;
    const q = this.queue.shift();
    if (q) {
      this.ack = q.seq;
      this.last = q.k;
    }
  }
  /**
   * A tick of flying `b`, in place, by these controls or by `robot`: what was pressed, in time or late, and whether it
   * crashed.
   */
  fly(b: physics.Body, robot?: physics.Control): { k: physics.Control; crashed: boolean } {
    const { off, before, guess } = this;
    this.quiet++;
    Object.assign(before, b);
    this.seen = b;
    if (b !== this.body) {
      this.body = b;
      this.settle();
      off.clear();
    }
    const did = robot ? { k: robot, crashed: physics.step(b, robot, TICK) } : this.follow(b);
    if (!did.crashed) soften(off, before, this.seen);
    off.fade(TICK);
    if (this.seen === guess) {
      const v = pace(guess);
      const w = pace(b);
      off.shift(0, guess.x - b.x, v[0] - w[0]);
      off.shift(1, guess.y - b.y, v[1] - w[1]);
      off.shift(2, guess.z - b.z, v[2] - w[2]);
      off.shift(3, turn(guess.yaw - b.yaw), guess.w - b.w);
      off.shift(4, guess.pitch - b.pitch, 0);
    }
    return did;
  }
  private follow(b: physics.Body): { k: physics.Control; crashed: boolean } {
    const { sure, queue, guess, before } = this;
    const late = this.owed;
    // Whatever else has been done to it counts too.
    if (!this.owed) Object.assign(sure, b);
    else sure.n = b.n;
    if (queue.length - this.owed > MANY) {
      while (queue.length > 1) this.skip();
    }
    if (this.away && !queue.length) return { k: physics.IDLE, crashed: physics.step(b, physics.IDLE, TICK) };
    this.away = false;
    this.owed++;
    let k = held(this.last);
    let crashed = false;
    if (!queue.length) {
      // Nobody crashes only because their controls are late, unless they never come.
      const hit = physics.step(b, k, TICK);
      // Until then it waits in front of whatever it would hit, and isn't seen to go on into the hill.
      if (hit) Object.assign(b, before);
      if (this.owed > LATE) {
        crashed = hit;
        this.away = true;
        this.last = physics.IDLE;
        this.settle();
      }
    } else {
      if (late) {
        Object.assign(guess, b);
        physics.step(guess, k, TICK);
        this.seen = guess;
      }
      while (this.owed && queue.length && !crashed) {
        const q = queue.shift()!;
        this.ack = q.seq;
        this.last = q.k;
        this.owed--;
        k = { ...q.k, fire: k.fire || q.k.fire, roll: k.roll || q.k.roll };
        crashed = physics.step(sure, q.k, TICK);
      }
      Object.assign(b, sure);
      for (let i = 0; i < this.owed && !crashed; i++) {
        if (physics.step(b, held(this.last), TICK)) break;
      }
    }
    this.look();
    return { k, crashed };
  }
  /** The plane as of the last control of theirs that was used, which their browser goes on from. */
  known(b: physics.Body): physics.Body {
    if (!this.owed || b !== this.body) return b;
    this.sure.n = b.n;
    return this.sure;
  }
  private look() {
    const by = this.queue.length - this.owed;
    this.least = Math.min(this.least, by);
    this.most = Math.max(this.most, by);
    if (++this.n < LOOK) return;
    // Something that always waits is only delay. And if they have been late every time, it isn't lateness: their clock
    // is behind.
    for (let i = this.least; i > 0; i--) this.skip();
    for (let i = this.most; i < 0 && this.owed; i++) {
      physics.step(this.sure, held(this.last), TICK);
      this.owed--;
    }
    this.least = Infinity;
    this.most = -Infinity;
    this.n = 0;
  }
  /** The oldest goes, into the one after it. */
  private skip() {
    const [p, next] = this.queue;
    if (!next) return;
    this.queue.shift();
    next.k = { ...next.k, roll: next.k.roll || p.k.roll, fire: next.k.fire || p.k.fire };
  }
  private settle() {
    this.owed = this.n = 0;
    this.least = Infinity;
    this.most = -Infinity;
  }
  /** The browser starts counting again, once it is ready to. */
  reset() {
    this.ack = 0;
    this.quiet = Infinity;
    this.queue = [];
    this.last = physics.IDLE;
    this.away = true;
    this.settle();
  }
}
