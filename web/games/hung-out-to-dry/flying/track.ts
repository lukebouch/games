// Everyone else, drawn a little in the past, where there is a view on either side to go by. Loads without three.js.
import * as rules from '../rules.ts';
import * as physics from '../physics.ts';
import type { Drawn } from './drawn.ts';
import { AXES, Ease, JUMP } from './ease.ts';
import { TICK } from '../../../shared/protocol.ts';
import { clamp, turn } from '../../../kit/math.ts';

/**
 * Others are drawn at least this far behind, and as far as this if their views come unevenly, a few hundredths of a
 * second slower or faster until they are.
 */
const BEHIND = 0.1;
const FURTHEST = 0.2;
const SLEW = 0.03;
/**
 * If even the quickest of this many views came this much later than the quickest before them, it is the server's clock
 * that has fallen behind, as it leaves out what it can't keep up with, or the way there has grown longer.
 */
const LATELY = 60;
const SLIPPED = 0.05;
/** From here on it is put right faster, the more it is out. Beyond the last it jumps, as after a sleep. */
const OUT = 0.06;
const HASTE = 0.4;
const LOST = 0.7;
/** When views are late, the others fly on as they were for this long, and then slow down and stop. */
const FLY_ON = 0.3;
const SLOW_DOWN = 0.2;
/** How many views are kept of each. */
const KEEP = 12;

/**
 * The server's clock, read off when views come but running as evenly as frames do. If it didn't, everything that flies
 * by would shiver.
 */
export class Clock {
  time = NaN;
  /** How much later than the quickest nearly all views come. */
  private late = 0;
  private behind = BEHIND;
  private off = Infinity;
  /** How late the last LATELY views came. */
  private lately: number[] = [];
  /** The moment others are drawn in. */
  get moment() {
    return this.time - this.behind;
  }
  heard(time: number, now: number) {
    const later = now - time;
    const { lately } = this;
    lately.push(later);
    if (lately.length > LATELY) lately.shift();
    this.off = Math.min(this.off + 0.00005, later);
    if (lately.length === LATELY) {
      const least = Math.min(...lately);
      if (least > this.off + SLIPPED) {
        this.off = least;
        this.late = 0;
      }
    }
    this.late = Math.max(0, this.late + (later - this.off > this.late ? 0.004 : -0.0002));
  }
  run(now: number, dt: number) {
    const to = now - this.off;
    const by = to - this.time;
    const most = Math.min(HASTE, SLEW + Math.max(0, Math.abs(by) - OUT));
    this.time = Math.abs(by) < LOST ? this.time + dt * (1 + clamp(by * 2, -most, most)) : to;
    this.behind += clamp(clamp(this.late + 0.045, BEHIND, FURTHEST) - this.behind, -SLEW * dt, SLEW * dt);
  }
}
/** One plane in one view. `numbers` are its `p` there, but `yaw` goes on past half a turn. */
type Seen = { time: number; life: number; flags: number; numbers: number[] };
type Place = Omit<Drawn, 'v' | 'on' | 'trail' | 'hang'>;
export const place = (): Place => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, w: 0, roll: 0, side: 1, flags: 0, life: 0 });
/** Which of a plane's `numbers` is which. The first are the AXES. */
const X = 0;
const Y = 1;
const Z = 2;
const YAW = 3;
const PITCH = 4;
const TURNING = 5;
const ROLL = 6;
const isOut = (seen: Seen) => (seen.flags & rules.IS_OUT) !== 0;
const sideOf = (seen: Seen) => (seen.flags & rules.LEFT ? -1 : 1);
/** The way someone else has flown, as a smooth curve through where the views had them. */
export class Track {
  private seen: Seen[] = [];
  private off = new Ease(AXES.length, 10);
  private life = 0;
  /** Where they were drawn before another view came, now and a tick ago, and where they are after it. */
  private before = place();
  private beforeThat = place();
  private after = place();
  private afterThat = place();
  get newest() {
    return this.seen.at(-1);
  }
  /**
   * Another view of them. What is drawn at `moment` doesn't jump, though this may show that they weren't quite where we
   * thought.
   */
  add(time: number, plane: rules.Plane, moment: number) {
    if (time <= (this.newest?.time ?? -Infinity)) return;
    const { before, beforeThat, after, afterThat } = this;
    const drawn = this.newest?.life === plane.life && this.at(moment, before) && this.at(moment - TICK, beforeThat);
    this.keep(time, plane);
    if (!drawn || !this.at(moment, after) || !this.at(moment - TICK, afterThat)) return;
    if (Math.hypot(before.x - after.x, before.y - after.y, before.z - after.z) > JUMP) return;
    for (let i = 0; i < AXES.length; i++) {
      const axis = AXES[i];
      const faster = (before[axis] - beforeThat[axis] - after[axis] + afterThat[axis]) / TICK;
      this.off.shift(i, before[axis] - after[axis], faster);
    }
  }
  private keep(time: number, { p, f, life }: rules.Plane) {
    const { seen } = this;
    const last = seen.at(-1);
    // How they got here while nothing was heard isn't known.
    if (last && time - last.time > FLY_ON + SLOW_DOWN) seen.length = 0;
    // Told twice of the same moment, the last word counts, as nothing can be worked out from no time at all.
    if (last?.time === time) seen.pop();
    const numbers: number[] = [...p];
    if (last) numbers[YAW] = last.numbers[YAW] + turn(p[YAW] - last.numbers[YAW]);
    seen.push({ time, life, flags: f, numbers });
    if (seen.length > KEEP) seen.shift();
  }
  /**
   * How fast number `which` was changing at view `i`, from the views on either side, or if it is the last, as it was
   * coming to.
   */
  private pace(i: number, which: number): number {
    const { seen } = this;
    const here = seen[i];
    if (which === YAW) return here.numbers[TURNING];
    const last = seen[i - 1];
    const next = seen[i + 1];
    const follows = last && last.life === here.life && !isOut(last);
    const goesOn = next && next.life === here.life;
    if (follows && goesOn) return speed(last, next, which);
    if (goesOn) return speed(here, next, which);
    if (!follows) return 0;
    const lately = speed(last, here, which);
    const earlier = seen[i - 2];
    return earlier && earlier.life === here.life && !isOut(earlier) ? 2 * lately - speed(earlier, here, which) : lately;
  }
  /** Where they were at `moment` as far as the views say, into `out`. False if they weren't flying. */
  at(moment: number, out: Place): boolean {
    const { seen } = this;
    let i = seen.length - 1;
    while (i > 0 && seen[i].time > moment) i--;
    const from = seen[i];
    const to = seen[i + 1];
    if (!from) return false;
    out.flags = from.flags;
    out.life = from.life;
    if (isOut(from)) return false;
    const since = moment - from.time;
    rollAt(from, to, since, out);
    if (to && to.life === from.life && since >= 0) this.between(i, since, out);
    else this.beyond(i, since, out);
    return true;
  }
  /** `since` seconds after view `i`, on a smooth curve from it to the next. */
  private between(i: number, since: number, out: Place) {
    const from = this.seen[i];
    const to = this.seen[i + 1];
    const span = to.time - from.time;
    const u = since / span;
    const v = 1 - u;
    for (let j = 0; j < AXES.length; j++)
      out[AXES[j]] =
        (1 + 2 * u) * v * v * from.numbers[j] +
        u * v * v * span * this.pace(i, j) +
        u * u * (3 - 2 * u) * to.numbers[j] -
        u * u * v * span * this.pace(i + 1, j);
  }
  /** With nothing after view `i`, or before it: round the turn they were in. */
  private beyond(i: number, since: number, out: Place) {
    const { numbers } = this.seen[i];
    const t = since > FLY_ON ? FLY_ON + SLOW_DOWN * (1 - Math.exp((FLY_ON - since) / SLOW_DOWN)) : since;
    const turning = numbers[TURNING];
    const vx = this.pace(i, X);
    const vz = this.pace(i, Z);
    const turns = Math.abs(turning) > 1e-3;
    const along = turns ? Math.sin(turning * t) / turning : t;
    const across = turns ? (1 - Math.cos(turning * t)) / turning : 0;
    out.x = numbers[X] + vx * along + vz * across;
    out.y = numbers[Y] + this.pace(i, Y) * t;
    out.z = numbers[Z] + vz * along - vx * across;
    out.yaw = numbers[YAW] + turning * t;
    out.pitch = numbers[PITCH];
    out.w = turning;
  }
  /** Where to draw them at `moment`. */
  draw(moment: number, dt: number, out: Place) {
    const { off } = this;
    off.fade(dt);
    const flying = this.at(moment, out);
    if (!flying || out.life !== this.life) off.clear();
    this.life = out.life;
    if (!flying) return false;
    for (let i = 0; i < AXES.length; i++) out[AXES[i]] += off.get(i);
    return true;
  }
}
/** How fast one of a plane's numbers changed from one view of it to another. */
const speed = (from: Seen, to: Seen, which: number) =>
  (to.numbers[which] - from.numbers[which]) / (to.time - from.time);
/** How much is left of a roll `since` seconds after the view `from`, and which way it goes. */
function rollAt(from: Seen, to: Seen | undefined, since: number, out: Place) {
  const begun = to && to.numbers[ROLL] > from.numbers[ROLL];
  // It rolled between the two, and is known to have been so far through by the second.
  const left = begun ? to.numbers[ROLL] + to.time - from.time - since : Infinity;
  if (begun && left <= physics.ROLL_REST) {
    out.roll = left;
    out.side = sideOf(to);
  } else {
    out.roll = clamp(from.numbers[ROLL] - since, 0, physics.ROLL_REST);
    out.side = sideOf(from);
  }
}
