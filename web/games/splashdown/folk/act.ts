// What each of the island's people is doing, as a short list of numbers the server sends once, when it changes: what,
// since which tick, at what pace, which way they face once there, and the way they go.
// From that both sides work out where they are at any tick: the server for what paint hits and who is near, and
// browsers for what they draw.
import { TICK } from '../../../shared/protocol.ts';
import type { World } from '../../../engine/world.ts';
import type { Spot } from '../parts.ts';
import { DOWNWIND } from '../skies/today.ts';
import { onto } from '../tempest/slide.ts';
import { footing } from './ground.ts';

/**
 * What they do once they are where they are going:
 * - IDLE stands about, WORK is what they do all day and HABIT what else each of them does (looks.ts), NAP is asleep, in
 * bed if they are by it at night.
 * - DUCK has their hands over their head, CROSS shakes a fist, SULK has their back turned, DANCE, HAIL waves, GIVE
 * holds something out, WATCH shades their eyes to look a long way off.
 * - POINT has an arm out the way they face.
 * - PACK is getting their things into a suitcase, and OFF going, suitcase in hand.
 * - RISE goes up in a balloon and away, and HOVER up and stays there until the tick that comes last, or for good while
 * that is 0. SAIL goes off in a boat, the way that comes last. DOWN climbs into a cellar, and out again just before the
 * tick that comes last, if there is one and that isn't 0. GONE is gone.
 */
export const IDLE = 0;
export const WORK = 1;
export const HABIT = 2;
export const NAP = 3;
export const DUCK = 4;
export const CROSS = 5;
export const SULK = 6;
export const DANCE = 7;
export const HAIL = 8;
export const GIVE = 9;
export const WATCH = 10;
export const PACK = 11;
export const OFF = 12;
export const RISE = 13;
export const HOVER = 14;
export const SAIL = 15;
export const DOWN = 16;
export const GONE = 17;
export const POINT = 18;
/** Paces: a walk, in a hurry, and as fast as they can. */
export const WALK = 0;
export const HURRY = 1;
export const RUN = 2;
/**
 * [what, tick, pace, yaw in hundredths, then x, y and z of where they were and each corner of the way, in tenths of a
 * metre]. RISE, HOVER and SAIL have one place, and then two numbers more.
 */
export type Act = readonly number[];
export type Paces = readonly [walk: number, hurry: number, run: number];
/**
 * Where somebody is: `v` metres a second, `s` metres along their way, `up` how far off the ground, and `rest` the
 * seconds since they got there, below 0 while they are going.
 */
export type At = { x: number; y: number; z: number; yaw: number; v: number; s: number; up: number; rest: number };
export const newAt = (): At => ({ x: 0, y: 0, z: 0, yaw: 0, v: 0, s: 0, up: 0, rest: 0 });

const HEAD = 4;
export const dm = (n: number) => Math.round(n * 10);
/** Something to do right where they are. */
export const here = (what: number, tick: number, at: Spot, yaw: number): number[] => [
  what,
  tick,
  WALK,
  Math.round(yaw * 100),
  dm(at.x),
  dm(at.y),
  dm(at.z),
];
/** Something to do somewhere else, by way of each of `corners`. */
export const there = (
  what: number,
  tick: number,
  pace: number,
  yaw: number,
  from: Spot,
  corners: readonly Spot[],
): number[] => [
  what,
  tick,
  pace,
  Math.round(yaw * 100),
  ...[from, ...corners].flatMap(p => [dm(p.x), dm(p.y), dm(p.z)]),
];
const flies = (what: number) => what === RISE || what === HOVER || what === SAIL;
/** How far their way is, in metres. */
export function length(a: Act): number {
  let l = 0;
  if (!flies(a[0])) {
    for (let i = HEAD; i + 5 < a.length; i += 3) l += Math.sqrt((a[i + 3] - a[i]) ** 2 + (a[i + 5] - a[i + 2]) ** 2);
  }
  return l / 10;
}
/** Seconds until they have got there. */
export const lasts = (p: Paces, a: Act) => length(a) / p[a[2]];

/**
 * Seconds a balloon takes to fill, how fast it goes up, in metres a second, how soon it goes as fast as that, and how
 * high it waits.
 */
export const FILLS = 3.6;
export const CLIMBS = 3.4;
export const HIGH = 24;
const GATHERS = 2.5;
const DRIFT = 2.4;
/** Ticks a balloon that waits up there takes to come down. */
export const DOWNS = Math.round((HIGH / CLIMBS + GATHERS / 2) / TICK);
/** Ticks after it began that one is as high as that, and drifts off from there. */
export const UPS = Math.round((FILLS + HIGH / CLIMBS + GATHERS / 2) / TICK);
/** Seconds a boat takes to put off in, and how fast it goes. */
export const BOARDS = 1.6;
export const ROWS = 2.7;
/** Seconds after they get there that a cellar's door is up, and that they are down it. */
export const OPENS = 0.9;
export const UNDER = 2.6;
/** How far something has got that takes `up` seconds to go at `v`. */
const along = (t: number, v: number, up: number) => (t <= 0 ? 0 : t < up ? (v * t * t) / (2 * up) : v * (t - up / 2));

/** Down to the floor there, or up onto whatever snow has come down on it. */
function level(w: World, o: At, x = o.x, z = o.z) {
  o.y = footing(w, x, z, o.y);
  onto(w, o);
}
/** Where somebody is at a tick, on the floors of `w` if there is one. */
export function where(w: World | null, p: Paces, a: Act, tick: number, o: At): At {
  const t = (tick - a[1]) * TICK;
  const what = a[0];
  o.up = 0;
  o.v = 0;
  o.s = 0;
  o.yaw = a[3] / 100;
  o.rest = Math.max(0, t);
  o.x = a[HEAD] / 10;
  o.y = a[HEAD + 1] / 10;
  o.z = a[HEAD + 2] / 10;
  if (what === RISE || what === HOVER) {
    const down = a[HEAD + 3];
    const left = (down - tick) * TICK;
    o.up = along(t - FILLS, CLIMBS, GATHERS);
    if (what === HOVER) {
      o.up = Math.min(o.up, HIGH, ...(down ? [Math.max(0, along(left, CLIMBS, GATHERS))] : []));
    } else {
      const off = (Math.max(0, o.up - HIGH) / CLIMBS) * DRIFT;
      o.x += off * DOWNWIND[0];
      o.z += off * DOWNWIND[1];
    }
    if (w) level(w, o, a[HEAD] / 10, a[HEAD + 2] / 10);
    o.y += o.up;
    return o;
  }
  if (what === SAIL) {
    const far = along(t - BOARDS, ROWS, 2);
    o.x += (a[HEAD + 3] / 100) * far;
    o.z += (a[HEAD + 4] / 100) * far;
    o.s = far;
    o.v = far ? ROWS : 0;
    return o;
  }
  const v = p[a[2]];
  let left = Math.max(0, t) * v * 10;
  let i = HEAD;
  let all = 0;
  for (; i + 5 < a.length; i += 3) {
    const dx = a[i + 3] - a[i];
    const dz = a[i + 5] - a[i + 2];
    const d = Math.sqrt(dx * dx + dz * dz);
    if (left >= d) {
      left -= d;
      all += d;
      o.x = a[i + 3] / 10;
      o.y = a[i + 4] / 10;
      o.z = a[i + 5] / 10;
      continue;
    }
    const f = left / d;
    o.x = (a[i] + dx * f) / 10;
    o.y = (a[i + 1] + (a[i + 4] - a[i + 1]) * f) / 10;
    o.z = (a[i + 2] + dz * f) / 10;
    o.yaw = Math.atan2(-dx, -dz);
    o.v = v;
    o.s = (all + left) / 10;
    o.rest = Math.min(0, t - lasts(p, a));
    if (w) level(w, o);
    return o;
  }
  o.s = all / 10;
  o.rest = left / 10 / v;
  // Whoever comes up again does it all the other way round.
  if (what === DOWN && a[HEAD + 3]) o.rest = Math.min(o.rest, Math.max(0, (a[HEAD + 3] - tick) * TICK));
  if (w) level(w, o);
  return o;
}

/** Where somebody has been, so that whoever comes along behind them goes the same way. */
export class Trail {
  private pts: Spot[] = [];
  /** Metres to look back over. */
  private long: number;
  constructor(long: number) {
    this.long = long;
  }
  /** As if they had come straight here, facing that way, or by the way of what they do. */
  from(at: Spot, yaw: number, a?: Act) {
    this.pts = [];
    const come: Spot[] = [];
    if (a) {
      for (let i = HEAD; i + 2 < a.length && !flies(a[0]); i += 3)
        come.push({ x: a[i] / 10, y: a[i + 1] / 10, z: a[i + 2] / 10 });
    }
    const first = come[0] ?? at;
    this.pts.push({ x: first.x + Math.sin(yaw) * this.long, y: first.y, z: first.z + Math.cos(yaw) * this.long });
    // Only as far as they have got.
    let left = Math.sqrt((at.x - first.x) ** 2 + (at.z - first.z) ** 2);
    for (const p of come) {
      this.pts.push(p);
      const d = Math.sqrt((at.x - p.x) ** 2 + (at.z - p.z) ** 2);
      if (d > left + 1) break;
      left = d;
    }
    this.pts.push({ x: at.x, y: at.y, z: at.z });
  }
  add(at: Spot) {
    const last = this.pts[this.pts.length - 1];
    if (!last) {
      this.pts.push({ x: at.x, y: at.y, z: at.z });
      return;
    }
    if ((at.x - last.x) ** 2 + (at.z - last.z) ** 2 < 0.04) return;
    this.pts.push({ x: at.x, y: at.y, z: at.z });
    if (this.pts.length > 160) this.pts.splice(0, 60);
  }
  /** That many metres behind whoever is at `at`, into `o`, facing the way they went. */
  behind(at: Spot, far: number, o: At): At {
    let x = at.x;
    let y = at.y;
    let z = at.z;
    let left = far;
    for (let i = this.pts.length - 1; i >= 0; i--) {
      const p = this.pts[i];
      const dx = p.x - x;
      const dz = p.z - z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < 1e-3) continue;
      o.yaw = Math.atan2(dx, dz);
      if (left <= d) {
        const f = left / d;
        o.x = x + dx * f;
        o.y = y + (p.y - y) * f;
        o.z = z + dz * f;
        return o;
      }
      left -= d;
      x = p.x;
      y = p.y;
      z = p.z;
    }
    o.x = x;
    o.y = y;
    o.z = z;
    return o;
  }
}

/**
 * Where each of those who are with somebody is, `with` metres behind them on the way they came, and side by side once
 * they are there. Facing as they do.
 */
export function crew(far: readonly number[], beside: boolean, trail: Trail, at: At, out: At[]) {
  for (let i = 0; i < far.length; i++) {
    const o = (out[i] ??= newAt());
    trail.behind(at, far[i], o);
    o.v = at.v;
    o.up = at.up;
    o.s = at.s - far[i];
    o.rest = at.rest;
    if (at.rest <= 0) continue;
    // A second's shuffle into place.
    const u = Math.min(1, at.rest);
    const k = u * u * (3 - 2 * u);
    const turn = Math.atan2(Math.sin(at.yaw - o.yaw), Math.cos(at.yaw - o.yaw));
    if (beside) {
      o.x += (at.x + Math.cos(at.yaw) * far[i] - o.x) * k;
      o.z += (at.z - Math.sin(at.yaw) * far[i] - o.z) * k;
      o.y += (at.y - o.y) * k;
    }
    o.yaw += turn * k;
    if (u < 1 && beside) o.v = 0.8;
  }
}
