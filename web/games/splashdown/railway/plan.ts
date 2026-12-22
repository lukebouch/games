// When the train is where, all match long. It follows from the tick the match began, how long it is, its ring and one number dealt at the start, so it is worked out in every browser and never sent.
import { TICK } from '../../../shared/protocol.ts';
import { circleOf, type Ring } from '../../paintball/ring.ts';
import { STANDS, along, legFrom, newOn, on, type Leg } from './line.ts';

/** Ticks it stands at a station, and before it first sets off. */
export const STOP = 660;
/** How far inside the ring it likes to stay, in metres, and for how many seconds after it gets anywhere. */
const INSIDE = 10, AFTER = 8;
/** It leaves one station at `at` and is at the next at `till`. */
export type Run = { at: number; till: number; leg: Leg };
/** `s` is how far along the line its middle is, `v` how fast it goes there, below 0 if backwards, `at` the station it stands at or -1, and `leaves` the tick it goes, if it ever will. */
export type Now = { s: number; v: number; d: 1 | -1; at: number; leaves: number; run: Run | null };
export const newNow = (): Now => ({ s: 0, v: 0, d: 1, at: 0, leaves: Infinity, run: null });

export class Plan {
  private readonly runs: Run[] = []; private done = false;
  private last = 0; private readonly step = { s: 0, v: 0 };
  readonly since: number; readonly whole: number; readonly seed: number; readonly ring: Ring | null;
  /** The station it sets off from. */ readonly begins: number;
  /** `since` is the tick play began at, and `whole` how many ticks it lasts. */
  constructor(since: number, whole: number, seed: number, ring: Ring | null) { this.since = since; this.whole = whole; this.seed = seed; this.ring = ring; this.begins = seed % STANDS.length; }
  /** Whether it gets all the way to the next station that way with the ring still well off it. */
  private clear(q: Leg, from: number): boolean {
    if (!this.ring) return true;
    const p = newOn(), m = q.t.length - 1;
    for (let k = 0; k <= m; k = k < m ? Math.min(m, k + 12) : m + 1) {
      const c = circleOf(this.ring, (this.whole - (from - this.since)) * TICK - q.t[k] - (k === m ? AFTER : 0)); on(q.s + q.d * k * q.ds, p);
      const x = p.x - c.x, z = p.z - c.z, r = c.r - INSIDE; if (r <= 0 || x * x + z * z > r * r) return false;
    }
    return true;
  }
  /** Works out as many runs as it takes to know where it is then. */
  private upTo(tick: number) {
    while (!this.done && (this.runs.at(-1)?.till ?? this.since) + STOP <= tick + 1) {
      const was = this.runs.at(-1), i = was ? was.leg.to : this.begins, d = was?.leg.d ?? 1, at = was ? was.till + STOP : this.since + STOP;
      // On round if it can, or back the way it came. Once it can do neither it stays where it is for good, and its fire goes out.
      const leg = [legFrom(i, d), legFrom(i, d > 0 ? -1 : 1)].find(q => this.clear(q, at));
      if (!leg || at > this.since + this.whole + 36000) { this.done = true; break; }
      this.runs.push({ at, till: at + Math.ceil(leg.t[leg.t.length - 1] / TICK), leg });
    }
  }
  at(tick: number, to: Now): Now {
    this.upTo(tick);
    let i = Math.min(this.last, this.runs.length - 1); while (i >= 0 && tick < this.runs[i].at) i--; while (i + 1 < this.runs.length && tick >= this.runs[i + 1].at) i++;
    this.last = Math.max(0, i); const run = i < 0 ? null : this.runs[i], next = this.runs[i + 1];
    to.leaves = next ? next.at : this.done && i === this.runs.length - 1 ? Infinity : (run ? run.till : this.since) + STOP;
    if (!run || tick >= run.till) { to.at = run ? run.leg.to : this.begins; to.s = STANDS[to.at]; to.v = 0; to.d = next ? next.leg.d : run?.leg.d ?? 1; to.run = run; return to; }
    along(run.leg, (tick - run.at) * TICK, this.step);
    to.at = -1; to.d = run.leg.d; to.s = run.leg.s + run.leg.d * this.step.s; to.v = run.leg.d * this.step.v; to.run = run; return to;
  }
  /** The tick it is next at a station from then on, or Infinity: now, if it stands there. */
  due(station: number, tick: number): number {
    this.upTo(tick + 3600 * 5);
    if (this.at(tick, spare).at === station) return tick;
    for (const r of this.runs) if (r.till >= tick && r.leg.to === station) return r.till;
    return Infinity;
  }
}
const spare = newNow();
