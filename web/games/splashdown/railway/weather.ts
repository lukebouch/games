// What the train does about a twister and an avalanche. It stands still where the one won't come by, short of the other
// until that has set, and then puts its cowcatcher to what lies on the line.
import { TICK } from '../../../shared/protocol.ts';
import type { World } from '../../../engine/world.ts';
import { dreadOf } from '../tempest/great.ts';
import { LASTS as SETTLES } from '../tempest/slide.ts';
import { nowOf } from '../tempest/sway.ts';
import { FAILS, newFoot, twisterOf } from '../tempest/wind.ts';
import { NOSE, TAIL } from './cars.ts';
import { LENGTH, newOn, on, wrap } from './line.ts';
import { EASES, lost, newNow, type Plan } from './plan.ts';
import { railsOf } from './rails.ts';

/**
 * How near any of it may be to a twister's foot, in metres, and how long before the snow gets anywhere it has to be out
 * of there, in seconds.
 */
const OFF = 46;
const EARLY = 2;
/**
 * Ticks between the moments that are looked at, between one place to stop and the next that is tried, and between one
 * wait and a longer one. How soon it can begin to brake, so that every browser has heard of it by then.
 */
const EACH = 30;
const PLACES = 60;
const WAITS = 120;
const SOON = 15;
/** Along it, from its middle, for where it is as a whole. */
const PARTS = [-TAIL, -TAIL / 2, 0, NOSE / 2, NOSE];
const here = newOn();
const at = newNow();
/** Where each metre of the line is, x and z. */
const metres: number[] = [];

/** How far within bounds the train is with its middle at `s`, at so many ticks from now: over 0 is well. */
type Clear = (t: number, s: number) => number;
/**
 * When it had best stand still, from which tick until which, for it to be clear of something over the next `long`
 * ticks, or null if it is anyway or never could be.
 */
export function wait(plan: Plan, tick: number, long: number, clear: Clear): [from: number, until: number] | null {
  const n = Math.ceil(long / EACH) + 1;
  const places = Array.from({ length: n }, (_, i) => plan.at(tick + i * EACH, at).s);
  /** The worst of it with a halt so long from then on, or anything no better than `floor`. */
  const worst = (from: number, stay: number, floor: number) => {
    let w = Infinity;
    for (let i = 0; i < n && w > floor; i++) {
      const t = i * EACH;
      w = Math.min(w, clear(t, places[Math.round((t - lost(t - from, stay)) / EACH)]));
    }
    return w;
  };
  let first = 0;
  while (first < n && clear(first * EACH, places[first]) > 0) first++;
  if (first === n) return null;
  let best = worst(Infinity, 0, -Infinity);
  let pick: [number, number] | null = null;
  const soon = Math.max(SOON, (plan.halts.at(-1) ?? 0) - tick);
  // The shortest wait that will do, as near as it can get.
  for (let stay = EASES * 2 + WAITS; stay < long + EASES * 2; stay += WAITS) {
    for (let from = Math.max(soon, first * EACH); from >= soon; from -= PLACES) {
      const w = worst(from, stay, best);
      if (w <= best) continue;
      best = w;
      pick = [Math.round(tick + from), Math.round(tick + from + stay)];
      if (w > 0) return pick;
    }
  }
  return pick;
}

/** What it has to wait for of whatever the weather has just begun, if anything. The server's. */
export function halting(w: World, plan: Plan, tick: number): [from: number, until: number] | null {
  const n = nowOf(w);
  if (n?.gale) {
    if (!metres.length) {
      for (let s = 0; s <= LENGTH; s++) {
        on(s, here);
        metres.push(here.x, here.z);
      }
    }
    const { id, t } = n.gale;
    const long = FAILS / TICK - t;
    const tw = twisterOf(w, id);
    const feet = Array.from({ length: Math.ceil(long / EACH) + 2 }, (_, i) => ({ ...tw.at(t + i * EACH, newFoot()) }));
    return wait(plan, tick, long, (k, s) => {
      const f = feet[Math.round(k / EACH)];
      if (f.down < 0.05) return Infinity;
      let near = Infinity;
      for (const o of PARTS) {
        const m = Math.floor(wrap(s + o)) * 2;
        const x = metres[m] - f.x;
        const z = metres[m + 1] - f.z;
        near = Math.min(near, x * x + z * z);
      }
      return Math.sqrt(near) - OFF;
    });
  }
  const until = n?.slip && dreadOf(w)?.until;
  if (!until) return null;
  // How long the snow takes to every four metres of the line. If it can't be clear of all of that, as little of it as
  // can be is to be in there.
  const comes = Array.from({ length: Math.ceil(LENGTH / 4) }, (_, i) => {
    on(i * 4, here);
    return (until(here.x, here.z) - EARLY) / TICK;
  });
  const long = SETTLES - n.slip!.t;
  return comes.some(t => t < Infinity)
    ? wait(plan, tick, long, (k, s) => {
        let under = 0;
        for (let o = -TAIL - 2; o < NOSE + 6; o += 4) {
          if (k > comes[Math.floor(wrap(s + o) / 4)]) under++;
        }
        return under ? -under : 1;
      })
    : null;
}

/** Which metres of the line it has been over since the snow set there, and up to when that is known. */
const passes = new WeakMap<Float64Array, { t: number; been: Uint8Array }>();
/** How far to each side it clears, in metres, and how many ticks at a time its way is gone over. */
const SWATHE = 2.4;
const STRIDE = 6;
/**
 * Ploughs the snow off the line wherever the train has been since `from`, when that had set, in `high`, which is the
 * ground as it stands. Whether there is any less of it than there was. The server and browsers both do it, and come to
 * the same.
 */
export function ploughed(w: World, high: Float64Array, from: number, tick: number): boolean {
  const plan = railsOf(w)?.plan;
  if (!plan) return false;
  let p = passes.get(high);
  let less = false;
  if (!p) passes.set(high, (p = { t: from, been: new Uint8Array(LENGTH + 1) }));
  for (; p.t <= tick; p.t += STRIDE) {
    const { s } = plan.at(p.t, at);
    for (let q = Math.floor(s - TAIL) - 1; q <= s + NOSE + 1; q++) {
      const m = Math.floor(wrap(q));
      if (p.been[m]) continue;
      p.been[m] = 1;
      on(m, here);
      for (let o = -SWATHE; o <= SWATHE; o += 0.6) {
        const c = Math.floor(here.z + here.dx * o + w.d / 2) * w.w + Math.floor(here.x - here.dz * o + w.w / 2);
        const g = w.terrain.h[c];
        // Not what lies on the hill over a tunnel.
        if (high[c] > g && g < here.y + 1.5 && g > here.y - 1.5) {
          high[c] = g;
          less = true;
        }
      }
    }
  }
  return less;
}
