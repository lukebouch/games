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
const held = (controls: physics.Control): physics.Control =>
  controls.fire || controls.roll ? { ...controls, fire: false, roll: false } : controls;

/** `now`, along with whatever was pressed just `before` it. */
const pressed = (now: physics.Control, before: physics.Control): physics.Control => ({
  ...now,
  fire: now.fire || before.fire,
  roll: now.roll || before.roll,
});
/** What was pressed, in time or late, and whether it crashed. */
type Flown = { controls: physics.Control; crashed: boolean };

export class Controls {
  /** The last of theirs that was used. */
  ack = 0;
  private queue: { seq: number; controls: physics.Control }[] = [];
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
   * How many were waiting, or if below 0 owed, at the least and at the most, in the `ticks` since that was last
   * asked.
   */
  private least = Infinity;
  private most = -Infinity;
  private ticks = 0;

  /** `seq` is untrusted, but `controls` must be tidy already. */
  push(seq: unknown, controls: physics.Control) {
    if (!Number.isSafeInteger(seq) || (seq as number) <= (this.queue.at(-1)?.seq ?? this.ack)) return;
    this.queue.push({ seq: seq as number, controls });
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
    const next = this.queue.shift();
    if (next) {
      this.ack = next.seq;
      this.last = next.controls;
    }
  }
  /** A tick of flying `body`, in place, by these controls or by `robot`. */
  fly(body: physics.Body, robot?: physics.Control): Flown {
    const { off, before, guess } = this;
    this.quiet++;
    Object.assign(before, body);
    this.seen = body;
    if (body !== this.body) {
      this.body = body;
      this.settle();
      off.clear();
    }
    const did = robot ? { controls: robot, crashed: physics.step(body, robot, TICK) } : this.follow(body);
    if (!did.crashed) soften(off, before, this.seen);
    off.fade(TICK);
    if (this.seen === guess) {
      const shown = pace(guess);
      const real = pace(body);
      off.shift(0, guess.x - body.x, shown[0] - real[0]);
      off.shift(1, guess.y - body.y, shown[1] - real[1]);
      off.shift(2, guess.z - body.z, shown[2] - real[2]);
      off.shift(3, turn(guess.yaw - body.yaw), guess.w - body.w);
      off.shift(4, guess.pitch - body.pitch, 0);
    }
    return did;
  }
  private follow(body: physics.Body): Flown {
    const { sure, queue } = this;
    const late = this.owed > 0;
    // Whatever else has been done to it counts too.
    if (late) sure.n = body.n;
    else Object.assign(sure, body);
    if (queue.length - this.owed > MANY) {
      while (queue.length > 1) this.skip();
    }
    if (this.away && !queue.length) return { controls: physics.IDLE, crashed: physics.step(body, physics.IDLE, TICK) };
    this.away = false;
    this.owed++;
    const did = queue.length ? this.catchUp(body, late) : this.standIn(body);
    this.keepTime();
    return did;
  }
  /** Nothing has come for this tick, so the last controls do for it. */
  private standIn(body: physics.Body): Flown {
    const controls = held(this.last);
    // Nobody crashes only because their controls are late, unless they never come.
    const hit = physics.step(body, controls, TICK);
    // Until then it waits in front of whatever it would hit, and isn't seen to go on into the hill.
    if (hit) Object.assign(body, this.before);
    if (this.owed <= LATE) return { controls, crashed: false };
    this.away = true;
    this.last = physics.IDLE;
    this.settle();
    return { controls, crashed: hit };
  }
  /** Flies it again from where it was last sure by what has come, and stands in for whatever is still owed. */
  private catchUp(body: physics.Body, late: boolean): Flown {
    const { sure, queue, guess } = this;
    let controls = held(this.last);
    let crashed = false;
    if (late) {
      Object.assign(guess, body);
      physics.step(guess, controls, TICK);
      this.seen = guess;
    }
    while (this.owed && queue.length && !crashed) {
      const next = queue.shift()!;
      this.ack = next.seq;
      this.last = next.controls;
      this.owed--;
      controls = pressed(next.controls, controls);
      crashed = physics.step(sure, next.controls, TICK);
    }
    Object.assign(body, sure);
    for (let i = 0; i < this.owed && !crashed; i++) {
      if (physics.step(body, held(this.last), TICK)) break;
    }
    return { controls, crashed };
  }
  /** The plane as of the last control of theirs that was used, which their browser goes on from. */
  known(body: physics.Body): physics.Body {
    if (!this.owed || body !== this.body) return body;
    this.sure.n = body.n;
    return this.sure;
  }
  /** Asks now and then whether their controls are always early or always late, and moves with them if so. */
  private keepTime() {
    const waiting = this.queue.length - this.owed;
    this.least = Math.min(this.least, waiting);
    this.most = Math.max(this.most, waiting);
    if (++this.ticks < LOOK) return;
    // Something that always waits is only delay. And if they have been late every time, it isn't lateness: their clock
    // is behind.
    for (let i = this.least; i > 0; i--) this.skip();
    for (let i = this.most; i < 0 && this.owed; i++) {
      physics.step(this.sure, held(this.last), TICK);
      this.owed--;
    }
    this.least = Infinity;
    this.most = -Infinity;
    this.ticks = 0;
  }
  /** The oldest goes, into the one after it. */
  private skip() {
    const [oldest, next] = this.queue;
    if (!next) return;
    this.queue.shift();
    next.controls = pressed(next.controls, oldest.controls);
  }
  private settle() {
    this.owed = this.ticks = 0;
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
