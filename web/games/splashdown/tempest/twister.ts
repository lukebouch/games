// The server's side of the twister: whether this match has one and when, which way it had best wander, and what it does
// to whoever and whatever is under it.
import { TICK } from '../../../shared/protocol.ts';
import type { World } from '../../../engine/world.ts';
import type { Player } from '../fight/players.ts';
import { jumper, type Host, type Part, type Spot } from '../parts.ts';
import { firstWeather } from '../events/islands.ts';
import { chartOf } from '../chart.ts';
import { ridesOf, type Cable } from '../rides/lines.ts';
import { DAYS } from '../skies/days.ts';
import { claim, comesFirst, dread, release } from './great.ts';
import { EASES, halt, haltsOf } from './halts.ts';
import { slowness } from './refuge.ts';
import { setNow } from './sway.ts';
import { whirling } from './whirled.ts';
import { FAILS, LASTS, REACHES, TOUCHES, Twister, bends, newFoot, twisterOf, type Foot } from './wind.ts';
import { Windblown } from './windblown.ts';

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
/** One of so many of the best of them is taken, unless it is no better than this. */
const BEST = 5;
const POOR = 6;
/**
 * How near its foot it strips paint, and how near it breaks what is set down, both in metres, and how hard it has to
 * blow, from 0 to 1, for either.
 */
const STRIPS = 17;
const BREAKS = 8.5;
const HARD = 0.4;
/** How near a line of cable it stops the cars, and for how many ticks before it is as near as that. */
const STOPS = 80;
const EARLY = 160;
/** How far off animals run from it, in metres. */
const DREADED = 75;
/**
 * Seconds robots look ahead, how near it may come to where they are or are going, in metres, seconds they stick to
 * where they have run to, and seconds that the last of them takes to notice.
 */
const LOOKS_ON = [0, 3, 6, 9, 12, 16, 20];
const NEAR = 44;
const STICKS = 7;
const NOTICE = 4;

type On = { id: number; start: number; twister: Twister };
type Twisters = Part & {
  /** For trying one out: this one now, `skip` ticks into it. */ strike(id: number, skip?: number): void;
};

/** `day` is one of DAYS, and `turns` how many seconds of play are left when its weather does. */
export const twister = (host: Host, day: number, turns: number): Twisters => new Storm(host, day, turns);

class Storm implements Twisters {
  private readonly host: Host;
  private readonly world: World;
  /** Where its foot is now, and somewhere to look ahead with. */
  private readonly foot = newFoot();
  private readonly later = newFoot();
  private readonly windblown: Windblown;
  private readonly runs = new Map<number, { to: Spot; till: number }>();
  /** Seconds of play left when a storm comes in, on a day when one does. */
  private readonly turns: number | null;
  /** Seconds of play after which it begins, or -1, and whether that still has to be settled. */
  private due = -1;
  private undealt = false;
  private looks: { id: number; score: number }[] = [];
  private on: On | null = null;
  private halts: number[] = [];

  constructor(host: Host, day: number, turns: number) {
    this.host = host;
    this.world = host.world;
    this.windblown = new Windblown(host);
    const { look, turns: change, white } = DAYS[day] ?? DAYS[0];
    this.turns = change?.look.bolts ? turns : null;
    const stormy = !!(look.bolts || change?.look.bolts);
    const blowy = !stormy && (look.wind ?? 1) >= BLOWY && !white;
    // Settled before anything else is, as whatever comes first in other matches gives way to it.
    if ((stormy || blowy) && host.rnd() < (stormy ? STORMY : WINDY)) {
      this.undealt = true;
      comesFirst(this.world);
    }
  }

  strike(id: number, skip = 0) {
    this.end();
    this.due = -1;
    this.undealt = false;
    claim(this.world, this);
    this.begin(id, skip);
  }

  tick() {
    this.plan();
    if (!this.on) this.choose();
    if (this.on) this.blows(this.on);
  }

  private plan() {
    const { host, turns } = this;
    if (!this.undealt || host.played >= 1) return;
    this.undealt = false;
    const all = host.played + host.left;
    this.due = turns === null ? firstWeather(this.world, all, BEGINS, host.rnd()) : all - turns + AFTER;
  }

  /** Looks at one more way it might go, once it is nearly due, and sends it the best way when it is. */
  private choose() {
    const { host, due, looks } = this;
    if (due < 0 || host.played <= due - AHEAD) return;
    if (looks.length < LOOKS) {
      const id = 1 + Math.floor(host.rnd() * 1e9);
      looks.push({ id, score: this.judge(id, Math.max(0, due - host.played)) });
      return;
    }
    if (host.played < due) return;
    // Not always the very best of them, or it would always go by the same places.
    const best = looks.sort((a, b) => b.score - a.score)[Math.floor(host.rnd() * BEST)];
    const good = best.score >= POOR;
    if (good && !claim(this.world, this)) return;
    this.due = -1;
    this.looks = [];
    if (good) this.begin(best.id);
  }

  /** How good a way for it to go one is: over land, by where there is something, and inside the ring. */
  private judge(id: number, after: number) {
    const { host, foot } = this;
    const twister = new Twister(this.world, id);
    let score = 0;
    for (let s = TOUCHES; s < FAILS; s += 2.5) {
      twister.at(s / TICK, foot);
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
      const { loot } = chartOf(this.world);
      for (let i = 0; i < loot.length; i += 3)
        near = Math.min(near, Math.abs(loot[i][0] - foot.x) + Math.abs(loot[i][2] - foot.z));
      score += (70 - near) / 70;
    }
    return score;
  }

  private begin(id: number, skip = 0) {
    const { host, foot, world } = this;
    const start = host.ticks - skip;
    const on = { id, start, twister: twisterOf(world, id) };
    this.on = on;
    host.nature({ gale: ball => bends(foot, ball) });
    // The cable cars stop while it is anywhere near their line.
    for (const [line, cable] of ridesOf(world).cables.entries()) {
      const near = whenNear(on.twister, cable, foot);
      if (!near) continue;
      const from = Math.max(host.ticks + 12, start + near.from - EARLY);
      const until = Math.max(from + 2 * EASES, start + near.until + EARLY);
      this.halts = [...this.halts, line, from, until];
      halt(cable, haltsOf(this.halts, line));
    }
  }

  private end() {
    if (!this.on) return;
    const { host, world } = this;
    this.windblown.landAll();
    this.on = null;
    this.runs.clear();
    host.nature({ gale: undefined });
    setNow(world, { gale: undefined });
    dread(world, null);
    release(world, this);
    for (const p of host.players) {
      const b = jumper(p);
      delete b.gale;
      // Long enough in it already to be let go of at once.
      if (whirling(b)) b.whirl = { t: Math.max(b.whirl!.t, 10_000) };
    }
  }

  /** A tick of it. */
  private blows({ id, start, twister }: On) {
    const { host, world, foot } = this;
    const t = host.ticks - start;
    if (t * TICK >= LASTS) {
      this.end();
      return;
    }
    twister.at(t, foot);
    const gale = { id, t };
    setNow(world, { gale });
    for (const p of host.players) {
      if (p.alive) jumper(p).gale = gale;
    }
    dread(world, t * TICK > REACHES ? { x: foot.x, z: foot.z, r: DREADED } : null);
    if (foot.force > HARD) {
      if (t % 6 === 0) this.windblown.lift(twister, foot, start);
      if (t % 12 === 0) this.scours();
    }
    this.windblown.land();
  }

  /** Strips the paint off whatever is round its foot, and breaks what is set down there. */
  private scours() {
    const { foot } = this;
    const near = (x: number, y: number, z: number, r: number) =>
      (x - foot.x) * (x - foot.x) + (z - foot.z) * (z - foot.z) < r * r * foot.wide * foot.wide &&
      y > foot.y - 8 &&
      y < foot.y + 45;
    this.host.wash(
      (x, y, z) => near(x, y, z, STRIPS),
      (x, y, z) => near(x, y, z, BREAKS),
    );
  }

  moved(p: Player) {
    // Two, as one is taken off before what else is in hand is asked for.
    if (whirling(jumper(p))) p.busy = Math.max(p.busy, 2);
  }

  safe(p: Player) {
    return whirling(jumper(p));
  }

  heed(p: Player, to: Spot | null) {
    const { host, on, foot } = this;
    if (!on) return to;
    const s = (host.ticks - on.start) * TICK;
    const unnoticed = s < REACHES + NOTICE * slowness(p.id);
    const blownOut = foot.force <= 0 && s > FAILS;
    if (unnoticed || blownOut) return to;
    const had = this.runs.get(p.id);
    const flees =
      (had && host.ticks < had.till) ||
      this.comes(on, p.body.x, p.body.z) < NEAR ||
      (to && this.comes(on, to.x, to.z) < NEAR);
    return flees ? this.refuge(on, p) : to;
  }

  /** How near it comes to a spot over the next while, counting for less the longer off that is. */
  private comes(on: On, x: number, z: number) {
    const { later } = this;
    let near = Infinity;
    const t = this.host.ticks - on.start;
    for (const s of LOOKS_ON) {
      on.twister.at(t + s / TICK, later);
      if (later.down > 0.1) near = Math.min(near, Math.hypot(later.x - x, later.z - z) + s * 0.8);
    }
    return near;
  }

  private refuge(on: On, p: Player): Spot {
    const { host, foot, runs } = this;
    const had = runs.get(p.id);
    const { x, y, z } = p.body;
    if (had && host.ticks < had.till && Math.hypot(had.to.x - x, had.to.z - z) > 3) return had.to;
    let best: Spot = { x, y, z };
    let score = -Infinity;
    const now = Math.hypot(foot.x - x, foot.z - z);
    for (const [hx, hy, hz] of chartOf(this.world).havens) {
      const d = Math.hypot(hx - x, hz - z);
      if (d < 8 || d > 110 || !host.inside(hx, hz, 30)) continue;
      const off = this.comes(on, hx, hz);
      const half = Math.hypot(foot.x - (x + hx) / 2, foot.z - (z + hz) / 2);
      // Not past it, nor to somewhere it is going, and no farther than need be.
      const s = Math.min(off, 90) + Math.min(0, half - now) * 1.5 - d * 0.35 - Math.abs(hy - y) - host.rnd() * 12;
      if (s > score) {
        score = s;
        best = { x: hx, y: hy, z: hz };
      }
    }
    runs.set(p.id, { to: best, till: host.ticks + STICKS / TICK });
    return best;
  }

  out(p: Player) {
    const b = jumper(p);
    delete b.gale;
    delete b.whirl;
    this.runs.delete(p.id);
  }

  view() {
    const { on, host, windblown, halts } = this;
    return {
      twister: on ? [on.id, on.start] : [],
      whirled: on ? host.players.filter(p => p.alive && whirling(jumper(p))).map(p => p.id) : [],
      windblown: windblown.told,
      halts,
    };
  }
}

/** The first and the last tick of a twister's own at which it is near a line of cable, or null. `foot` is written to. */
function whenNear(twister: Twister, { tracks: [track] }: Cable, foot: Foot): { from: number; until: number } | null {
  let from = -1;
  let until = -1;
  for (let t = 0; t <= FAILS / TICK; t += 30) {
    twister.at(t, foot);
    if (foot.down < 0.2) continue;
    let near = false;
    for (let j = 0; j < track.x.length && !near; j += 12)
      near = Math.hypot(track.x[j] - foot.x, track.z[j] - foot.z) < STOPS;
    if (!near) continue;
    if (from < 0) from = t;
    until = t;
  }
  return from < 0 ? null : { from, until };
}
