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
const ON = 0.3;
const STOP = 0.2;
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
    const o = now - time;
    const { lately } = this;
    lately.push(o);
    if (lately.length > LATELY) lately.shift();
    this.off = Math.min(this.off + 0.00005, o);
    if (lately.length === LATELY) {
      const least = Math.min(...lately);
      if (least > this.off + SLIPPED) {
        this.off = least;
        this.late = 0;
      }
    }
    this.late = Math.max(0, this.late + (o - this.off > this.late ? 0.004 : -0.0002));
  }
  run(now: number, dt: number) {
    const to = now - this.off;
    const by = to - this.time;
    const most = Math.min(HASTE, SLEW + Math.max(0, Math.abs(by) - OUT));
    this.time = Math.abs(by) < LOST ? this.time + dt * (1 + clamp(by * 2, -most, most)) : to;
    this.behind += clamp(clamp(this.late + 0.045, BEHIND, FURTHEST) - this.behind, -SLEW * dt, SLEW * dt);
  }
}
/** One plane in one view. `p` is as in the view, but `yaw` goes on past half a turn. */
type Seen = { t: number; life: number; f: number; p: number[] };
type Place = Omit<Drawn, 'v' | 'on' | 'trail' | 'hang'>;
export const place = (): Place => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, w: 0, roll: 0, side: 1, f: 0, life: 0 });
/** Which number of `p` is which. The first are the AXES. */
const YAW = 3;
const W = 5;
const ROLL = 6;
/** The way someone else has flown, as a smooth curve through where the views had them. */
export class Track {
  private seen: Seen[] = [];
  private off = new Ease(AXES.length, 10);
  private life = 0;
  private a = place();
  private b = place();
  private c = place();
  private d = place();
  get newest() {
    return this.seen.at(-1);
  }
  /**
   * Another view of them. What is drawn at `t` doesn't jump, though this may show that they weren't quite where we
   * thought.
   */
  add(time: number, { p, f, life }: rules.Plane, t: number) {
    if (time <= (this.newest?.t ?? -Infinity)) return;
    const { seen, a, b, c, d } = this;
    const last = seen.at(-1);
    const was = !!last && last.life === life && this.at(t, a) && this.at(t - TICK, b);
    // How they got here while nothing was heard isn't known.
    if (last && time - last.t > ON + STOP) seen.length = 0;
    // Told twice of the same moment, the last word counts, as nothing can be worked out from no time at all.
    if (last?.t === time) seen.pop();
    const way: number[] = [...p];
    if (last) way[YAW] = last.p[YAW] + turn(p[YAW] - last.p[YAW]);
    seen.push({ t: time, life, f, p: way });
    if (seen.length > KEEP) seen.shift();
    if (!was || !this.at(t, c) || !this.at(t - TICK, d) || Math.hypot(a.x - c.x, a.y - c.y, a.z - c.z) > JUMP) return;
    for (let i = 0; i < AXES.length; i++) {
      const k = AXES[i];
      this.off.shift(i, a[k] - c[k], (a[k] - b[k] - c[k] + d[k]) / TICK);
    }
  }
  /**
   * How fast number `j` was changing at view `i`, from the views on either side, or if it is the last, as it was coming
   * to.
   */
  private pace(i: number, j: number): number {
    const { seen } = this;
    const s = seen[i];
    const a = seen[i - 1];
    const b = seen[i + 1];
    const before = a && a.life === s.life && !(a.f & rules.IS_OUT);
    const after = b && b.life === s.life;
    if (j === YAW) return s.p[W];
    if (before && after) return (b.p[j] - a.p[j]) / (b.t - a.t);
    if (after) return (b.p[j] - s.p[j]) / (b.t - s.t);
    if (!before) return 0;
    const v = (s.p[j] - a.p[j]) / (s.t - a.t);
    const q = seen[i - 2];
    return q && q.life === s.life && !(q.f & rules.IS_OUT) ? 2 * v - (s.p[j] - q.p[j]) / (s.t - q.t) : v;
  }
  /** Where they were at `t` as far as the views say, into `o`. False if they weren't flying. */
  at(t: number, o: Place): boolean {
    const { seen } = this;
    let i = seen.length - 1;
    while (i > 0 && seen[i].t > t) i--;
    const a = seen[i];
    const b = seen[i + 1];
    if (!a) return false;
    o.f = a.f;
    o.life = a.life;
    if (a.f & rules.IS_OUT) return false;
    t -= a.t;
    const rolled = b && b.p[ROLL] > a.p[ROLL] ? b.p[ROLL] + b.t - a.t - t : Infinity;
    if (rolled <= physics.ROLL_REST) {
      o.roll = rolled;
      o.side = b.f & rules.LEFT ? -1 : 1;
    } else {
      o.roll = clamp(a.p[ROLL] - t, 0, physics.ROLL_REST);
      o.side = a.f & rules.LEFT ? -1 : 1;
    }
    if (b && b.life === a.life && t >= 0) {
      const h = b.t - a.t;
      const u = t / h;
      const v = 1 - u;
      for (let j = 0; j < AXES.length; j++)
        o[AXES[j]] =
          (1 + 2 * u) * v * v * a.p[j] +
          u * v * v * h * this.pace(i, j) +
          u * u * (3 - 2 * u) * b.p[j] -
          u * u * v * h * this.pace(i + 1, j);
      return true;
    }
    // Nothing after it, or before: round the turn they were in.
    if (t > ON) t = ON + STOP * (1 - Math.exp((ON - t) / STOP));
    const w = a.p[W];
    const vx = this.pace(i, 0);
    const vz = this.pace(i, 2);
    const s = Math.abs(w) > 1e-3 ? Math.sin(w * t) / w : t;
    const c = Math.abs(w) > 1e-3 ? (1 - Math.cos(w * t)) / w : 0;
    o.x = a.p[0] + vx * s + vz * c;
    o.y = a.p[1] + this.pace(i, 1) * t;
    o.z = a.p[2] + vz * s - vx * c;
    o.yaw = a.p[YAW] + w * t;
    o.pitch = a.p[4];
    o.w = w;
    return true;
  }
  /** Where to draw them at `t`. */
  draw(t: number, dt: number, o: Place) {
    const { off } = this;
    off.fade(dt);
    const up = this.at(t, o);
    if (!up || o.life !== this.life) off.clear();
    this.life = o.life;
    if (!up) return false;
    for (let i = 0; i < AXES.length; i++) o[AXES[i]] += off.get(i);
    return true;
  }
}
