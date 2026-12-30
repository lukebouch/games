// The server's side of the great wave: when it comes and from where, and what it does to whoever and whatever is in its
// way.
import { TICK } from '../../../shared/protocol.ts';
import type { World } from '../../../engine/world.ts';
import { firstWeather } from '../events/islands.ts';
import type { Player } from '../fight/players.ts';
import { jumper, type Host, type Part, type Spot } from '../parts.ts';
import type { Surface, Tide } from '../sea/surface.ts';
import { claim, isFirst, release } from '../tempest/great.ts';
import { nearestHaven } from '../tempest/refuge.ts';
import { bedOf } from './bed.ts';
import { Flotsam } from './flotsam.ts';
import { Scout, scoutOf, shoreOf } from './scout.ts';
import { TORN } from './swept.ts';
import { Run, forget, runOf, sample, surgeOf } from './tide.ts';
import { Treasure } from './treasure.ts';
import { EVERY, LASTS, STEPS, WAYS } from './wave.ts';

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
/**
 * How many stretches of shore it has to come in at to be worth it, and how many of them a way has to have beside the
 * best, to be one it may go.
 */
const WORTH = 45;
const NEARLY_BEST = 0.6;
/** Seconds before robots have noticed, at the least and at the most, and until they come back down. */
const NOTICE = [2, 11] as const;
const BACK_DOWN = 92;
/** Seconds they try to get to somewhere dry, and one more for every three metres. */
const TRY = 8;
/** Water this deep, in metres, and this fast, in metres a second, picks up what lies about. */
const LIFTS = 0.35;
const FAST = 0.9;
/** Water this deep, and this fast by the square of its speed, breaks what is set down. */
const BREAKS_DEEP = 0.45;
const BREAKS_FAST = 1.7;
/** Steps between two looks at what lies in its way: half a second is soon enough for that. */
const SWEEPS_EVERY = 5;

/** One that is looked ahead at before it comes, and one that is on its way. */
type Next = { from: number; size: number; scout: Scout; run: Run };
type On = { id: number; start: number; tide: Tide; run: Run; scout: Scout };
/**
 * Where a robot has made for out of its way, the tick it goes on from there, or gives up on getting there, and where it
 * has been since it came up.
 */
type Refuge = { to: Spot; till: number; been: Spot[] };
type Wave = Part & {
  /** For trying one out: this one now, and none of its own after it. */
  send(from: number, size: number): void;
};

/**
 * Works out the sea bed and the shore of an island, once, so that a match needn't stop for it when its first wave is
 * due.
 */
export const scoutShore = (w: World) => {
  shoreOf(bedOf(w), WAYS);
};

export const coming = (host: Host): Wave => new Coming(host);

class Coming implements Wave {
  private readonly host: Host;
  private readonly world: World;
  private readonly treasure: Treasure;
  private readonly flotsam: Flotsam;
  private readonly refuges = new Map<number, Refuge>();
  /** When each still to come sets off, in seconds of play. */
  private readonly plan: number[] = [];
  private next: Next | null = null;
  private on: On | null = null;

  constructor(host: Host) {
    this.host = host;
    this.world = host.world;
    this.treasure = new Treasure(host);
    this.flotsam = new Flotsam(host);
  }

  send(from: number, size: number) {
    this.next = null;
    this.plan.length = 0;
    const scout = new Scout(this.world, from, size);
    scout.go(Infinity);
    this.end();
    this.begin(from, size, scout);
  }

  tick() {
    this.settlePlan();
    this.lookAhead();
    if (this.on) this.goOn(this.on);
  }

  /** When they come, once play has begun. */
  private settlePlan() {
    const { host, plan } = this;
    if (plan.length || host.played >= 1) return;
    const between = ([a, b]: readonly [number, number]) => a + host.rnd() * (b - a);
    const all = host.played + host.left;
    // Where there is a twister, that comes first instead.
    if (!isFirst(this.world)) plan.push(firstWeather(this.world, all, FIRST, host.rnd()));
    if (all >= LONG_ONE && host.rnd() < AGAIN) plan.push(all * between(SECOND));
  }

  /** Works out the next one bit by bit before it is due, and sets it off once it is. */
  private lookAhead() {
    const { host, world, plan } = this;
    if (!this.on && !this.next && plan.length && host.played > plan[0] - AHEAD) {
      const from = this.side();
      if (from < 0) {
        plan.shift();
      } else {
        const size = Math.round((0.9 + host.rnd() * 0.25) * 100) / 100;
        this.next = { from, size, scout: scoutOf(world, from, size), run: new Run(world, from, size) };
      }
    }
    if (!this.next) return;
    const { from, size, scout, run } = this.next;
    run.some(1, EARLY);
    // Four ticks to a step, which is done just before it is due.
    if (scout.some(LOOKING) && host.played >= plan[0] && claim(world, this)) {
      this.next = null;
      plan.shift();
      this.begin(from, size, scout, run);
    }
  }

  /** Which way it should go to come in at plenty of shore that the ring leaves alone, or -1. */
  private side() {
    const { host } = this;
    const open = WAYS.map(() => 0);
    for (const s of shoreOf(bedOf(this.world), WAYS)) {
      if (!host.inside(s.x, s.z, SPARE)) continue;
      for (let n = 0; n < WAYS.length; n++) {
        if ((s.open >> n) & 1) open[n]++;
      }
    }
    const best = Math.max(...open);
    if (best < WORTH) return -1;
    const least = best * NEARLY_BEST;
    let pick = host.rnd() * open.reduce((a, n) => a + (n > least ? n : 0), 0);
    return open.findIndex(n => n > least && (pick -= n) <= 0);
  }

  private begin(from: number, size: number, scout: Scout, begun?: Run) {
    const { host, world } = this;
    claim(world, this);
    const tide = { id: 1 + Math.floor(host.rnd() * 1e9), from, size, t: 0 };
    // A match cut short may have left one by the same number.
    forget(world, tide.id);
    this.on = { id: tide.id, start: host.ticks, tide, run: runOf(world, tide, begun), scout };
    this.treasure.clear();
    this.treasure.hide(scout);
  }

  private end() {
    const { host, on, world } = this;
    if (!on) return;
    forget(world, on.id);
    host.surge(undefined);
    release(world, this);
    this.flotsam.settleAll(on.run.bed);
    this.treasure.clear();
    this.refuges.clear();
    this.on = null;
    for (const p of host.players) delete jumper(p).tide;
  }

  /** A tick of the one that is about. */
  private goOn(on: On) {
    const { host } = this;
    const t = host.ticks - on.start;
    if (t * TICK >= LASTS) {
      this.end();
      return;
    }
    const step = Math.floor(t / EVERY);
    on.tide = { ...on.tide, t };
    on.run.reach(step + 1);
    on.run.some(step + 2, SHARE);
    if (t % EVERY === 0) {
      host.surge(surgeOf(on.run.bed, on.run.after(step)));
      this.works(on, step);
    }
    for (const p of host.players) {
      if (p.alive) jumper(p).tide = on.tide;
    }
  }

  /** What it does once a step to whatever is in it. */
  private works({ run }: On, step: number) {
    const now = run.after(Math.min(STEPS - 1, step));
    const waterAt = (x: number, z: number): Surface | null => now && sample(run.bed, now, x, z);
    this.treasure.uncover(step, waterAt);
    if (step % SWEEPS_EVERY === 0) {
      /** The water over a spot, if there is more than `deep` of it. */
      const over = (x: number, y: number, z: number, deep: number) => {
        const s = waterAt(x, z);
        return s && s.y > y + deep ? s : null;
      };
      const swept = this.host.sweep((x, y, z) => {
        // What lies on the sea's own bed stays there.
        if (y < run.bed.sea - 2) return false;
        const s = over(x, y, z, LIFTS);
        return !!s && s.vx * s.vx + s.vz * s.vz > FAST * FAST;
      });
      for (const { kind, n, p } of swept) this.flotsam.float(kind, n, { x: p[0], y: p[1], z: p[2] }, step);
      this.host.wash(
        (x, y, z) => !!over(x, y, z, 0.05),
        (x, y, z) => {
          const s = over(x, y, z, BREAKS_DEEP);
          return !!s && s.vx * s.vx + s.vz * s.vz > BREAKS_FAST;
        },
      );
    }
    this.flotsam.carry(run.bed, waterAt, step);
  }

  moved(p: Player) {
    const b = jumper(p);
    // Two, as one is taken off before what else is in hand is asked for.
    if (b.tumble && b.tumble.t >= 0) p.busy = Math.max(p.busy, 2);
    if (this.on && b.tumble?.t === TORN) {
      const had = this.host.disarm(p);
      if (had) this.flotsam.float(had.kind, had.n, b, Math.floor(this.on.tide.t / EVERY));
    }
  }

  heed(p: Player, to: Spot | null) {
    const { on } = this;
    if (!on) return to;
    const since = on.tide.t * TICK;
    const notices = NOTICE[0] + (((NOTICE[1] - NOTICE[0]) * (((p.id * 0.618) % 1) + 1)) % 1);
    if (since < notices || since >= BACK_DOWN) return to;
    // Once they have gone up they stay up until it is over, rather than set off down again as soon as their own feet
    // would keep dry.
    const getsTo = (s: Spot) => on.scout.reaches(s.x, s.y, s.z);
    return this.refuges.has(p.id) || getsTo(p.body) || (to && getsTo(to)) ? this.refuge(p, on.scout) : to;
  }

  /**
   * The nearest place it doesn't get to, with a little to choose between, and once there the nearest they haven't been
   * to.
   */
  private refuge(p: Player, scout: Scout): Spot {
    const { host, refuges } = this;
    const had = refuges.get(p.id);
    const been = had?.been ?? [];
    const { x, y, z } = p.body;
    if (had) {
      const stays = had.to === been.at(-1);
      if (host.ticks < had.till && (stays || Math.hypot(had.to.x - x, had.to.z - z) > 3)) return had.to;
      been.push(had.to);
    }
    const best = nearestHaven(this.world, {
      from: p.body,
      rnd: () => host.rnd(),
      least: 3,
      effort: (flat, up) => flat + 2 * Math.abs(up),
      chance: [0.8, 0.5],
      safe: (x, y, z) =>
        host.inside(x, z, 40) && !been.some(o => o.x === x && o.z === z) && !scout.reaches(x, y - 0.5, z),
    });
    // With nowhere left to go they stay where they are.
    const to = best?.to ?? { x, y, z };
    if (!best) been.push(to);
    refuges.set(p.id, { to, till: host.ticks + (best ? TRY + best.far / 3 : TRY) / TICK, been });
    return to;
  }

  out(p: Player) {
    const b = jumper(p);
    delete b.tide;
    delete b.tumble;
    this.refuges.delete(p.id);
  }

  view(): Told {
    const { on } = this;
    if (!on) return { wave: [], tumbling: [], adrift: [] };
    const tumbling = this.host.players.filter(p => p.alive && (jumper(p).tumble?.t ?? -1) >= 0).map(p => p.id);
    return { wave: [on.id, on.start, on.tide.from, on.tide.size], tumbling, adrift: this.flotsam.told() };
  }
}
