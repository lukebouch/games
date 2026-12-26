// When the train is where, all match long. It follows from the tick the match began, how long it is, its ring, one
// number dealt at the start and any time it stands still for something in its way, so it is worked out in every browser
// and never sent.
import { TICK } from '../../../shared/protocol.ts';
import { circleOf, type Ring } from '../fight/ring.ts';
import { STANDS, along, legFrom, newOn, on, type Leg } from './line.ts';

/** Ticks it stands at a station, and before it first sets off. */
export const STOP = 660;
/** How far inside the ring it likes to stay, in metres, and for how many seconds after it gets anywhere. */
const INSIDE = 10;
const AFTER = 8;
/** Ticks it takes to come to a stand out on the line, and to be up to its speed again. */
export const EASES = 270;
/** How many ticks of its timetable it has lost, `t` ticks into standing still for `long` of them. */
export const lost = (t: number, long: number) => {
  const s = t - long + EASES;
  return t <= 0
    ? 0
    : t < EASES
      ? (t * t) / (2 * EASES)
      : s <= 0
        ? t - EASES / 2
        : s < EASES
          ? long - 1.5 * EASES + s - (s * s) / (2 * EASES)
          : long - EASES;
};
/** It leaves one station at `at` and is at the next at `till`. */
export type Run = { at: number; till: number; leg: Leg };
/**
 * `s` is how far along the line its middle is, `v` how fast it goes there, below 0 if backwards, `at` the station it
 * stands at or -1, and `leaves` the tick it goes, from there or from wherever it stands still, if it ever will.
 */
export type Now = { s: number; v: number; d: 1 | -1; at: number; leaves: number; run: Run | null };
export const newNow = (): Now => ({ s: 0, v: 0, d: 1, at: 0, leaves: Infinity, run: null });

export class Plan {
  private readonly runs: Run[] = [];
  private done = false;
  private last = 0;
  private readonly step = { s: 0, v: 0 };
  private going = 1;
  private again = 0;
  readonly since: number;
  readonly whole: number;
  readonly seed: number;
  readonly ring: Ring | null;
  /** From which tick to which each time that it stands still out on the line, in order. Its timetable knows nothing of that: it is only so much later from then on. */ readonly halts: readonly number[];
  /** The station it sets off from. */ readonly begins: number;
  /** `since` is the tick play began at, and `whole` how many ticks it lasts. */
  constructor(since: number, whole: number, seed: number, ring: Ring | null, halts: readonly number[] = []) {
    this.halts = halts;
    this.since = since;
    this.whole = whole;
    this.seed = seed;
    this.ring = ring;
    this.begins = seed % STANDS.length;
  }
  /**
   * The match's tick as its timetable has it, and how fast that goes by, from 0 to 1, into `going`, and once it stands
   * still when it sets off again into `again`. Only halts that began before `known` count.
   */
  private own(tick: number, known = Infinity): number {
    let all = 0;
    this.going = 1;
    for (let i = 0; i < this.halts.length && this.halts[i] < known; i += 2) {
      const t = tick - this.halts[i];
      const long = this.halts[i + 1] - this.halts[i];
      const s = t - long + EASES;
      if (t <= 0) break;
      all += lost(t, long);
      if (s < EASES) {
        this.going = t < EASES ? 1 - t / EASES : s <= 0 ? 0 : s / EASES;
        this.again = this.halts[i + 1] - EASES;
      }
    }
    return tick - all;
  }
  /** The first of the match's ticks that its timetable has as `t`. */
  private real(t: number, known = Infinity): number {
    if (!this.halts.length || !Number.isFinite(t)) return t;
    let low = t;
    let high = t;
    for (let i = 0; i < this.halts.length && this.halts[i] < known; i += 2) high += this.halts[i + 1] - this.halts[i];
    while (high - low > 0.01) {
      const mid = (low + high) / 2;
      if (this.own(mid, known) >= t) high = mid;
      else low = mid;
    }
    return Math.ceil(high - 0.02);
  }
  /**
   * Whether it gets all the way to the next station that way with the ring still well off it. What stops it after it
   * has left can't be known yet.
   */
  private clear(q: Leg, from: number): boolean {
    if (!this.ring) return true;
    const p = newOn();
    const m = q.t.length - 1;
    from = this.real(from, this.real(from));
    for (let k = 0; k <= m; k = k < m ? Math.min(m, k + 12) : m + 1) {
      const c = circleOf(this.ring, (this.whole - (from - this.since)) * TICK - q.t[k] - (k === m ? AFTER : 0));
      on(q.s + q.d * k * q.ds, p);
      const x = p.x - c.x;
      const z = p.z - c.z;
      const r = c.r - INSIDE;
      if (r <= 0 || x * x + z * z > r * r) return false;
    }
    return true;
  }
  /** Works out as many runs as it takes to know where it is then, by its own timetable. */
  private upTo(tick: number) {
    while (!this.done && (this.runs.at(-1)?.till ?? this.since) + STOP <= tick + 1) {
      const was = this.runs.at(-1);
      const i = was ? was.leg.to : this.begins;
      const d = was?.leg.d ?? 1;
      const at = was ? was.till + STOP : this.since + STOP;
      // On round if it can, or back the way it came. Once it can do neither it stays where it is for good, and its fire
      // goes out.
      const leg = [legFrom(i, d), legFrom(i, d > 0 ? -1 : 1)].find(q => this.clear(q, at));
      if (!leg || at > this.since + this.whole + 36000) {
        this.done = true;
        break;
      }
      this.runs.push({ at, till: at + Math.ceil(leg.t[leg.t.length - 1] / TICK), leg });
    }
  }
  at(when: number, to: Now): Now {
    const tick = this.own(when);
    const { going, again } = this;
    this.upTo(tick);
    let i = Math.min(this.last, this.runs.length - 1);
    while (i >= 0 && tick < this.runs[i].at) i--;
    while (i + 1 < this.runs.length && tick >= this.runs[i + 1].at) i++;
    this.last = Math.max(0, i);
    const run = i < 0 ? null : this.runs[i];
    const next = this.runs[i + 1];
    to.leaves = this.real(
      next ? next.at : this.done && i === this.runs.length - 1 ? Infinity : (run ? run.till : this.since) + STOP,
    );
    if (!run || tick >= run.till) {
      to.at = run ? run.leg.to : this.begins;
      to.s = STANDS[to.at];
      to.v = 0;
      to.d = next ? next.leg.d : (run?.leg.d ?? 1);
      to.run = run;
      return to;
    }
    along(run.leg, (tick - run.at) * TICK, this.step);
    to.at = -1;
    to.d = run.leg.d;
    to.s = run.leg.s + run.leg.d * this.step.s;
    to.v = run.leg.d * this.step.v * going;
    to.run = run;
    if (!going) to.leaves = again;
    return to;
  }
  /** The tick it is next at a station from then on, or Infinity: now, if it stands there. */
  due(station: number, tick: number): number {
    if (this.at(tick, spare).at === station) return tick;
    const own = this.own(tick);
    this.upTo(own + 3600 * 5);
    for (const r of this.runs) {
      if (r.till >= own && r.leg.to === station) return this.real(r.till);
    }
    return Infinity;
  }
}
const spare = newNow();
