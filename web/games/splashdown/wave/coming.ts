// The server's side of the great wave: when it comes and from where, and what it does to whoever and whatever is in its
// way.
import { clamp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import * as P from '../fight/guns.ts';
import type { Player } from '../fight/players.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import { GUN_OF, KINDS, type Kind } from '../gear.ts';
import { jumper, type Host, type Part, type Spot } from '../parts.ts';
import { CLEARINGS, LOOT } from '../places.ts';
import type { Surface, Tide } from '../sea/surface.ts';
import { bedOf } from './bed.ts';
import { Scout, scoutOf, shoreOf } from './scout.ts';
import { TORN } from './swept.ts';
import { Run, forget, runOf, sample, surgeOf } from './tide.ts';
import { CELL } from './water.ts';
import { EVERY, LASTS, STEPS, WAYS } from './wave.ts';
import { claim, isFirst, release } from '../tempest/great.ts';

export type Told = {
  /** The wave that is about, or none: its number, the tick it set off, which way it goes, and its size. */
  wave: number[];
  /** Who it has off their feet. */
  tumbling: number[];
  /**
   * What it is carrying off, four numbers each: its own number, what it is, by its place in KINDS, and where, in tenths
   * of a metre.
   */
  adrift: number[];
};

/**
 * When it sets off, as shares of the match. It takes about 40 seconds to reach the shore, and by then people should be
 * down and looking about. The second is only for long matches, and not for every one.
 */
const FIRST = [0.16, 0.27] as const;
const SECOND = [0.42, 0.52] as const;
const LONG_ONE = 10 * 60;
const AGAIN = 0.65;
/**
 * Seconds before it sets off that it is looked ahead at, at this much of a step a tick, and how long after that whoever
 * is on the shore should still be inside the ring.
 */
const AHEAD = 62;
const SPARE = 109;
const LOOKING = 0.34;
/**
 * How much of the water's next step is worked out in each tick before it is due, so that no tick has all of it to do.
 */
const SHARE = 0.25;
/** The same of its first two, which nobody waits for: they are done while it is still being looked ahead at. */
const EARLY = 0.1;
/** How many stretches of shore it has to come in at to be worth it. */
const WORTH = 45;
/** Seconds before robots have noticed, at the least and at the most, and until they come back down. */
const NOTICE = [2, 11] as const;
const BACK_DOWN = 92;
/** Seconds they try to get to somewhere dry, and one more for every three metres. */
const TRY = 8;
/**
 * How many things worth having lie on the bared sea bed, what they are, how far apart, and for how many steps their
 * spot must lie bare.
 */
const TREASURE = 5;
const WORTHWHILE: readonly Kind[] = ['goldRifle', 'goldSniper', 'goldMachine', 'smock', 'rpg', 'wings', 'sentry'];
const APART = 26;
const LONG_ENOUGH = 70;
/**
 * Water this deep and fast picks up what lies about, and lets it lie again once it is as shallow as this. It goes this
 * much of the water's speed, for at most so many steps.
 */
const LIFTS = 0.35;
const FAST = 0.9;
const LETS = 0.22;
const FLOATS = 0.8;
const LONGEST = 450;

type Adrift = {
  id: number;
  kind: Kind;
  n: number;
  x: number;
  z: number;
  since: number;
  /** The last of the land it came over. */ land: Spot;
};
/**
 * Where a robot has made for out of its way, the tick it goes on from there, or gives up on getting there, and where it
 * has been since it came up.
 */
type Refuge = { to: Spot; till: number; been: Spot[] };

/**
 * Works out the sea bed and the shore of an island, once, so that a match needn't stop for it when its first wave is
 * due.
 */
export const scoutShore = (w: World) => {
  shoreOf(bedOf(w), WAYS);
};

export const coming = (host: Host): Part & { send(from: number, size: number): void } => {
  const w = host.world;
  const plan: number[] = [];
  const self = {};
  let next: { from: number; size: number; scout: Scout; run: Run } | null = null;
  let on: { id: number; start: number; tide: Tide; run: Run; scout: Scout } | null = null;
  let floated = 0;
  let adrift: Adrift[] = [];
  let treasure: { x: number; y: number; z: number; at: number; kind: Kind }[] = [];
  const refuges = new Map<number, Refuge>();
  const between = ([a, b]: readonly [number, number]) => a + host.rnd() * (b - a);

  /** Which way it should go to come in at plenty of shore that the ring leaves alone, or -1. */
  function side() {
    const open = WAYS.map(() => 0);
    for (const s of shoreOf(bedOf(w), WAYS)) {
      if (host.inside(s.x, s.z, SPARE)) {
        for (let n = 0; n < WAYS.length; n++) {
          if ((s.open >> n) & 1) open[n]++;
        }
      }
    }
    const best = Math.max(...open);
    if (best < WORTH) return -1;
    let pick = host.rnd() * open.reduce((a, n) => a + (n > best * 0.6 ? n : 0), 0);
    return open.findIndex(n => n > best * 0.6 && (pick -= n) <= 0);
  }
  function begin(from: number, size: number, scout: Scout, begun?: Run) {
    claim(w, self);
    const tide = { id: 1 + Math.floor(host.rnd() * 1e9), from, size, t: 0 };
    // A match cut short may have left one by the same number.
    forget(w, tide.id);
    on = { id: tide.id, start: host.ticks, tide, run: runOf(w, tide, begun), scout };
    treasure = [];
  }
  function end() {
    if (!on) return;
    forget(w, on.id);
    host.surge(undefined);
    release(w, self);
    for (const a of adrift) settle(a);
    adrift = [];
    treasure = [];
    refuges.clear();
    on = null;
    for (const p of host.players) delete jumper(p).tide;
  }
  /** What will lie on the bared bed, in the sun for a while. */
  function hide(s: Scout) {
    const { nx, x0, z0, high } = s.bed;
    const spots: number[] = [];
    for (let c = 0; c < s.bare.length; c++) {
      if (s.bare[c] >= LONG_ENOUGH && s.from[c] > 0) spots.push(c);
    }
    for (let i = 0; i < 200 && treasure.length < TREASURE && spots.length; i++) {
      const c = spots[Math.floor(host.rnd() * spots.length)];
      const x = x0 + ((c % nx) + 0.5) * CELL;
      const z = z0 + (Math.floor(c / nx) + 0.5) * CELL;
      if (
        Math.abs(x) > w.w / 2 - 6 ||
        Math.abs(z) > w.d / 2 - 6 ||
        !host.inside(x, z, 40) ||
        treasure.some(t => Math.hypot(t.x - x, t.z - z) < APART)
      )
        continue;
      const y = groundAt(w, x, z);
      if (Math.abs(y - high[c]) < 2 && P.fits(w, x, y + 0.02, z))
        treasure.push({ x, y, z, at: s.from[c] + 8, kind: WORTHWHILE[Math.floor(host.rnd() * WORTHWHILE.length)] });
    }
  }
  /** The surface at a spot after the last step, or null where it is dry. */
  const water = (x: number, z: number): Surface | null => {
    const s = on!.run.after(Math.min(STEPS - 1, Math.floor(on!.tide.t / EVERY)));
    return s && sample(on!.run.bed, s, x, z);
  };
  const under = (x: number, y: number, z: number, deep: number) => {
    const s = water(x, z);
    return !!s && s.y > y + deep ? s : null;
  };
  function settle(a: Adrift) {
    const y = groundAt(w, a.x, a.z);
    const at = y > on!.run.bed.sea - 0.6 && P.fits(w, a.x, y + 0.02, a.z) ? { x: a.x, y, z: a.z } : a.land;
    host.lay(a.kind, [at.x, at.y, at.z], GUN_OF[a.kind] === undefined ? undefined : a.n);
  }
  /** Whatever is afloat goes where the water does, and is left lying where that runs out. */
  function carry(n: number) {
    const ex = w.w / 2 - 3;
    const ez = w.d / 2 - 3;
    adrift = adrift.filter(a => {
      const s = water(a.x, a.z);
      const g = groundAt(w, a.x, a.z);
      if (!s || (s.y - g < LETS && n - a.since > 10) || n - a.since > LONGEST) {
        settle(a);
        return false;
      }
      const x = clamp(a.x + s.vx * 0.1 * FLOATS, -ex, ex);
      const z = clamp(a.z + s.vz * 0.1 * FLOATS, -ez, ez);
      if (groundAt(w, x, z) < s.y) {
        a.x = x;
        a.z = z;
      }
      const y = groundAt(w, a.x, a.z);
      if (y > on!.run.bed.sea + 0.3 && y < s.y + 1 && P.fits(w, a.x, y + 0.02, a.z)) a.land = { x: a.x, y, z: a.z };
      return true;
    });
  }
  function float(kind: Kind, n: number, x: number, y: number, z: number, step: number) {
    adrift.push({ id: ++floated, kind, n, x, z, since: step, land: { x, y, z } });
  }
  /** What it does once a step to whatever is in it. */
  function works(n: number) {
    for (const t of treasure) {
      if (n >= t.at && !water(t.x, t.z)) {
        host.lay(t.kind, [t.x, t.y, t.z]);
        t.at = Infinity;
      }
    }
    // Half a second is soon enough for what only lies there.
    if (n % 5 === 0) {
      // What lies on the sea's own bed stays there.
      for (const f of host.sweep((x, y, z) => {
        if (y < on!.run.bed.sea - 2) return false;
        const s = under(x, y, z, LIFTS);
        return !!s && s.vx * s.vx + s.vz * s.vz > FAST * FAST;
      }))
        float(f.kind, f.n, f.p[0], f.p[1], f.p[2], n);
      host.wash(
        (x, y, z) => !!under(x, y, z, 0.05),
        (x, y, z) => {
          const s = under(x, y, z, 0.45);
          return !!s && s.vx * s.vx + s.vz * s.vz > 1.7;
        },
      );
    }
    carry(n);
  }
  /** Whether it gets to someone there, and hasn't been and gone. */
  const danger = (s: Spot) => !!on && on.tide.t * TICK < BACK_DOWN && on.scout.reaches(s.x, s.y, s.z);
  /**
   * The nearest place it doesn't get to, with a little to choose between, and once there the nearest they haven't been
   * to.
   */
  function refuge(p: Player): Spot {
    const had = refuges.get(p.id);
    const been = had?.been ?? [];
    const { x, y, z } = p.body;
    if (had && host.ticks < had.till && (had.to === been.at(-1) || Math.hypot(had.to.x - x, had.to.z - z) > 3))
      return had.to;
    if (had) been.push(had.to);
    let best: Spot | null = null;
    let near = Infinity;
    for (const all of [LOOT, CLEARINGS]) {
      for (const [sx, sy, sz] of all) {
        const d = Math.hypot(sx - x, sz - z) + 2 * Math.abs(sy - y);
        if (
          d > near ||
          d < 3 ||
          !host.inside(sx, sz, 40) ||
          been.some(o => o.x === sx && o.z === sz) ||
          on!.scout.reaches(sx, sy - 0.5, sz)
        )
          continue;
        const far = d * (0.8 + 0.5 * host.rnd());
        if (far < near) {
          near = far;
          best = { x: sx, y: sy, z: sz };
        }
      }
    }
    // With nowhere left to go they stay where they are.
    const to = best ?? { x, y, z };
    if (!best) been.push(to);
    refuges.set(p.id, { to, till: host.ticks + (best ? TRY + near / 3 : TRY) / TICK, been });
    return to;
  }
  return {
    /** For trying one out: this one now, and none of its own after it. */
    send(from, size) {
      next = null;
      plan.length = 0;
      const scout = new Scout(w, from, size);
      scout.go(Infinity);
      end();
      begin(from, size, scout);
      hide(scout);
    },
    tick() {
      if (!plan.length && host.played < 1) {
        const all = host.played + host.left;
        // Where there is a twister, that comes first instead.
        if (!isFirst(w)) plan.push(all * between(FIRST));
        if (all >= LONG_ONE && host.rnd() < AGAIN) plan.push(all * between(SECOND));
      }
      if (!on && !next && plan.length && host.played > plan[0] - AHEAD) {
        const from = side();
        if (from < 0) {
          plan.shift();
        } else {
          const size = Math.round((0.9 + host.rnd() * 0.25) * 100) / 100;
          next = { from, size, scout: scoutOf(w, from, size), run: new Run(w, from, size) };
        }
      }
      next?.run.some(1, EARLY);
      // Four ticks to a step, which is done just before it is due.
      if (next?.scout.some(LOOKING) && host.played >= plan[0] && claim(w, self)) {
        const { from, size, scout, run } = next;
        next = null;
        plan.shift();
        begin(from, size, scout, run);
        hide(scout);
      }
      if (!on) return;
      const t = host.ticks - on.start;
      const n = Math.floor(t / EVERY);
      if (t * TICK >= LASTS) {
        end();
        return;
      }
      on.tide = { ...on.tide, t };
      on.run.reach(n + 1);
      on.run.some(n + 2, SHARE);
      if (t % EVERY === 0) {
        host.surge(surgeOf(on.run.bed, on.run.after(n)));
        works(n);
      }
      for (const p of host.players) {
        if (p.alive) jumper(p).tide = on.tide;
      }
    },
    moved(p) {
      const b = jumper(p);
      // Two, as one is taken off before what else is in hand is asked for.
      if (b.tumble && b.tumble.t >= 0) p.busy = Math.max(p.busy, 2);
      if (on && b.tumble?.t === TORN) {
        const had = host.disarm(p);
        if (had) float(had.kind, had.n, b.x, b.y, b.z, Math.floor(on.tide.t / EVERY));
      }
    },
    heed(p, to) {
      if (!on || on.tide.t * TICK < NOTICE[0] + (((NOTICE[1] - NOTICE[0]) * (((p.id * 0.618) % 1) + 1)) % 1)) return to;
      // Once they have gone up they stay up until it is over, rather than set off down again as soon as their own feet
      // would keep dry.
      return (on.tide.t * TICK < BACK_DOWN && refuges.has(p.id)) || danger(p.body) || (to && danger(to))
        ? refuge(p)
        : to;
    },
    out(p) {
      const b = jumper(p);
      delete b.tide;
      delete b.tumble;
      refuges.delete(p.id);
    },
    view() {
      const tumbling: number[] = [];
      const drift: number[] = [];
      if (on) {
        for (const p of host.players) {
          if (p.alive && (jumper(p).tumble?.t ?? -1) >= 0) tumbling.push(p.id);
        }
        for (const a of adrift) drift.push(a.id, KINDS.indexOf(a.kind), Math.round(a.x * 10), Math.round(a.z * 10));
      }
      return { wave: on ? [on.id, on.start, on.tide.from, on.tide.size] : [], tumbling, adrift: drift };
    },
  };
};
