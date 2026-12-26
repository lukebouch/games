// The server's side of the twister: whether this match has one and when, which way it had best wander, and what it does
// to whoever and whatever is under it.
import { clamp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import * as P from '../fight/guns.ts';
import type { Player } from '../fight/players.ts';
import { groundAt } from '../../../engine/world.ts';
import { GUN_OF, KINDS, type Kind } from '../gear.ts';
import { jumper, type Host, type Part, type Spot } from '../parts.ts';
import { CLEARINGS, LOOT } from '../places.ts';
import { ridesOf } from '../rides/lines.ts';
import { DAYS } from '../skies/days.ts';
import { claim, comesFirst, dread, release } from './great.ts';
import { EASES, halt } from './halts.ts';
import { setNow } from './sway.ts';
import { whirling } from './whirled.ts';
import { FAILS, LASTS, REACHES, TOUCHES, Twister, bends, newFoot, twisterOf } from './wind.ts';

export type Told = {
  /**
   * The twister that is about, or none: its number, which all of it follows from, and the tick its cloud began to turn.
   */
  twister: number[];
  /** Who is going round in it. */
  whirled: number[];
  /**
   * What it has taken up and will let fall, ALOFT numbers each: its own number, what it is, by its place in KINDS, the
   * tick it was taken and from where, and the tick it lands and where. Places in tenths of a metre.
   */
  windblown: number[];
  /** When the cable cars stand still, three numbers each: which line of cable, from which tick, and until which. */
  halts: number[];
};
export const ALOFT = 10;

/** How likely there is one, on a day with thunder about and on one that only blows and rains. */
const STORMY = 0.95;
const WINDY = 0.62;
const BLOWY = 1.3;
/**
 * When it begins, as shares of the match. Where the storm only comes in as they play, that many seconds after it does.
 */
const BEGINS = [0.17, 0.27] as const;
const AFTER = 26;
/** How many ways it might go are looked at, one a tick, and how many seconds before it begins. */
const LOOKS = 32;
const AHEAD = 6;
/**
 * How near its foot what lies about is taken up, how near it strips paint, and how near it breaks what is set down, all
 * in metres.
 */
const TAKES = 8;
const STRIPS = 17;
const BREAKS = 8.5;
/**
 * Seconds whatever it takes up stays up, at the least and the most, how far off it falls, in metres, and how much there
 * may be of it at once.
 */
const UP = [5, 9.5] as const;
const FALLS = [14, 58] as const;
const HOLDS = 40;
/** How near a line of cable it stops the cars, and for how many ticks before it is as near as that. */
const STOPS = 80;
const EARLY = 160;
/** How far off animals run from it, in metres. */
const DREADED = 75;
/**
 * Seconds robots look ahead, how near it may come to where they are or are going, in metres, and seconds they stick to
 * where they have run to.
 */
const LOOKS_ON = [0, 3, 6, 9, 12, 16, 20];
const NEAR = 44;
const STICKS = 7;

type Aloft = { id: number; kind: Kind; n: number; at: number; from: Spot; to: number; land: Spot };

export const twister = (host: Host, day: number, turns: number): Part & { strike(id: number, skip?: number): void } => {
  const w = host.world;
  const self = {};
  const foot = newFoot();
  const then = newFoot();
  const between = ([a, b]: readonly [number, number]) => a + host.rnd() * (b - a);
  let due = -1;
  let dealt = true;
  let looks: { id: number; score: number }[] = [];
  let on: { id: number; start: number; t: Twister } | null = null;
  let aloft: Aloft[] = [];
  let flat: number[] = [];
  let taken_ = 0;
  let halts: number[] = [];
  const runs = new Map<number, { to: Spot; till: number }>();
  const { look, turns: later } = DAYS[day] ?? DAYS[0];
  const stormy = !!(look.bolts || later?.look.bolts);
  const blowy = !stormy && (look.wind ?? 1) >= BLOWY && !DAYS[day]?.white;
  // Settled before anything else is, as whatever comes first in other matches gives way to it.
  if ((stormy || blowy) && host.rnd() < (stormy ? STORMY : WINDY)) {
    dealt = false;
    comesFirst(w);
  }

  /** How good a way for it to go one is: over land, by where there is something, and inside the ring. */
  function judge(id: number, after: number) {
    const t = new Twister(w, id);
    let score = 0;
    for (let s = TOUCHES; s < FAILS; s += 2.5) {
      t.at(s / TICK, foot);
      if (!host.inside(foot.x, foot.z, s + after)) {
        score -= 0.4;
        continue;
      }
      if (foot.wet) {
        score += s < TOUCHES + 25 ? 0.3 : -0.2;
        continue;
      }
      score += 0.5;
      let near = 70;
      for (let i = 0; i < LOOT.length; i += 3)
        near = Math.min(near, Math.abs(LOOT[i][0] - foot.x) + Math.abs(LOOT[i][2] - foot.z));
      score += (70 - near) / 70;
    }
    return score;
  }
  function begin(id: number, skip = 0) {
    on = { id, start: host.ticks - skip, t: twisterOf(w, id) };
    host.nature({ gale: b => bends(foot, b) });
    // The cable cars stop while it is anywhere near their line.
    ridesOf(w).cables.forEach((c, i) => {
      let from = -1;
      let until = -1;
      for (let t = 0; t <= FAILS / TICK; t += 30) {
        on!.t.at(t, foot);
        if (foot.down < 0.2) continue;
        let near = false;
        for (let j = 0; j < c.tracks[0].x.length && !near; j += 12)
          near = Math.hypot(c.tracks[0].x[j] - foot.x, c.tracks[0].z[j] - foot.z) < STOPS;
        if (near) {
          if (from < 0) from = t;
          until = t;
        }
      }
      if (from < 0) return;
      const a = Math.max(host.ticks + 12, on!.start + from - EARLY);
      const b = Math.max(a + 2 * EASES, on!.start + until + EARLY);
      halts = [...halts, i, a, b];
      halt(
        c,
        halts.flatMap((n, k) => (k % 3 === 0 && n === i ? [halts[k + 1], halts[k + 2]] : [])),
      );
    });
  }
  function end() {
    if (!on) return;
    for (const a of aloft) drop(a);
    aloft = [];
    flat = [];
    on = null;
    runs.clear();
    host.nature({ gale: undefined });
    setNow(w, { gale: undefined });
    dread(w, null);
    release(w, self);
    for (const p of host.players) {
      const b = jumper(p);
      delete b.gale;
      if (whirling(b)) b.whirl = { t: Math.max(b.whirl!.t, 10_000) };
    }
  }
  const drop = (a: Aloft) => {
    host.lay(a.kind, [a.land.x, a.land.y, a.land.z], GUN_OF[a.kind] === undefined ? undefined : a.n);
  };
  /** Somewhere it can come down and be got to, some way off from where the foot will be by then, or where it was. */
  function landing(t: number, from: Spot): Spot {
    on!.t.at(t, then);
    for (let i = 0; i < 24; i++) {
      const a = host.rnd() * Math.PI * 2;
      const d = between(FALLS);
      const x = clamp(then.x + Math.sin(a) * d, 6 - w.w / 2, w.w / 2 - 6);
      const z = clamp(then.z + Math.cos(a) * d, 6 - w.d / 2, w.d / 2 - 6);
      const y = groundAt(w, x, z);
      if (y > 0.4 && host.inside(x, z, 40) && P.fits(w, x, y + 0.02, z) && P.fits(w, x, y + 2.5, z)) return { x, y, z };
    }
    return from;
  }
  function lift() {
    if (aloft.length >= HOLDS) return;
    const r = TAKES * foot.wide;
    const got = host.sweep(
      (x, y, z) =>
        (x - foot.x) * (x - foot.x) + (z - foot.z) * (z - foot.z) < r * r && y > foot.y - 5 && y < foot.y + 9 && y > -1,
    );
    for (const g of got) {
      const from = { x: g.p[0], y: g.p[1], z: g.p[2] };
      const to = host.ticks + Math.round(between(UP) / TICK);
      aloft.push({ id: ++taken_, kind: g.kind, n: g.n, at: host.ticks, from, to, land: landing(to - on!.start, from) });
    }
    if (got.length) tell();
  }
  const tell = () => {
    const d = (n: number) => Math.round(n * 10);
    flat = aloft.flatMap(a => [
      a.id,
      KINDS.indexOf(a.kind),
      a.at,
      d(a.from.x),
      d(a.from.y),
      d(a.from.z),
      a.to,
      d(a.land.x),
      d(a.land.y),
      d(a.land.z),
    ]);
  };

  /** How near it comes to a spot over the next while, counting for less the longer off that is. */
  function comes(x: number, z: number) {
    let near = Infinity;
    const t = host.ticks - on!.start;
    for (const s of LOOKS_ON) {
      on!.t.at(t + s / TICK, then);
      if (then.down > 0.1) near = Math.min(near, Math.hypot(then.x - x, then.z - z) + s * 0.8);
    }
    return near;
  }
  function flees(p: Player): Spot {
    const had = runs.get(p.id);
    const { x, y, z } = p.body;
    if (had && host.ticks < had.till && Math.hypot(had.to.x - x, had.to.z - z) > 3) return had.to;
    let best: Spot = { x, y, z };
    let score = -Infinity;
    const now = Math.hypot(foot.x - x, foot.z - z);
    for (const all of [LOOT, CLEARINGS]) {
      for (const [sx, sy, sz] of all) {
        const d = Math.hypot(sx - x, sz - z);
        if (d < 8 || d > 110 || !host.inside(sx, sz, 30)) continue;
        const off = comes(sx, sz);
        const half = Math.hypot(foot.x - (x + sx) / 2, foot.z - (z + sz) / 2);
        // Not past it, nor to somewhere it is going, and no farther than need be.
        const s = Math.min(off, 90) + Math.min(0, half - now) * 1.5 - d * 0.35 - Math.abs(sy - y) - host.rnd() * 12;
        if (s > score) {
          score = s;
          best = { x: sx, y: sy, z: sz };
        }
      }
    }
    runs.set(p.id, { to: best, till: host.ticks + STICKS / TICK });
    return best;
  }
  return {
    /** For trying one out: this one now, `skip` ticks into it. */
    strike(id, skip = 0) {
      end();
      due = -1;
      dealt = true;
      claim(w, self);
      begin(id, skip);
    },
    tick() {
      if (!dealt && host.played < 1) {
        dealt = true;
        const all = host.played + host.left;
        due = later?.look.bolts ? all - turns + AFTER : all * between(BEGINS);
      }
      if (due >= 0 && !on && host.played > due - AHEAD) {
        if (looks.length < LOOKS) {
          const id = 1 + Math.floor(host.rnd() * 1e9);
          looks.push({ id, score: judge(id, Math.max(0, due - host.played)) });
        } else if (host.played >= due) {
          // Not always the very best of them, or it would always go by the same places.
          const best = looks.sort((a, b) => b.score - a.score)[Math.floor(host.rnd() * 5)];
          if (best.score < 6) {
            due = -1;
            looks = [];
          } else if (claim(w, self)) {
            due = -1;
            looks = [];
            begin(best.id);
          }
        }
      }
      if (!on) return;
      const t = host.ticks - on.start;
      if (t * TICK >= LASTS) {
        end();
        return;
      }
      on.t.at(t, foot);
      const gale = { id: on.id, t };
      setNow(w, { gale });
      for (const p of host.players) {
        if (p.alive) jumper(p).gale = gale;
      }
      dread(w, t * TICK > REACHES ? { x: foot.x, z: foot.z, r: DREADED } : null);
      if (foot.force > 0.4) {
        if (t % 6 === 0) lift();
        if (t % 12 === 0) {
          const near = (x: number, y: number, z: number, r: number) =>
            (x - foot.x) * (x - foot.x) + (z - foot.z) * (z - foot.z) < r * r * foot.wide * foot.wide &&
            y > foot.y - 8 &&
            y < foot.y + 45;
          host.wash(
            (x, y, z) => near(x, y, z, STRIPS),
            (x, y, z) => near(x, y, z, BREAKS),
          );
        }
      }
      if (aloft.some(a => host.ticks >= a.to)) {
        for (const a of aloft) {
          if (host.ticks >= a.to) drop(a);
        }
        aloft = aloft.filter(a => host.ticks < a.to);
        tell();
      }
    },
    // Two, as one is taken off before what else is in hand is asked for.
    moved(p) {
      if (whirling(jumper(p))) p.busy = Math.max(p.busy, 2);
    },
    safe: p => whirling(jumper(p)),
    heed(p, to) {
      if (
        !on ||
        (host.ticks - on.start) * TICK < REACHES + 4 * ((((p.id * 0.618) % 1) + 1) % 1) ||
        (foot.force <= 0 && (host.ticks - on.start) * TICK > FAILS)
      )
        return to;
      const had = runs.get(p.id);
      const b = p.body;
      if (had && host.ticks < had.till) return flees(p);
      return comes(b.x, b.z) < NEAR || (to && comes(to.x, to.z) < NEAR) ? flees(p) : to;
    },
    out(p) {
      const b = jumper(p);
      delete b.gale;
      delete b.whirl;
      runs.delete(p.id);
    },
    view: () => ({
      twister: on ? [on.id, on.start] : [],
      whirled: on ? host.players.filter(p => p.alive && whirling(jumper(p))).map(p => p.id) : [],
      windblown: flat,
      halts,
    }),
  };
};
