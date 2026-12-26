// The server's side of the animals: who is about this match, and what each of them does about whoever comes near.
// Browsers are told only what each is doing (way.ts), never where it has got to.
import { clamp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Player } from '../fight/players.ts';
import { jumper, type Host } from '../parts.ts';
import type { Kind as Find } from '../gear.ts';
import { dreadOf } from '../tempest/great.ts';
import { onto } from '../tempest/slide.ts';
import { can, cellAt, depthAt, floorAt, landOf, route, tenths, walks, type Land, type Needs } from './land.ts';
import { BURROW, LODGE, STUMP } from './dens.ts';
import { KINDS, LEADER, MOST, PLAIN, YOUNG, type Home, type Kind } from './kinds.ts';
import {
  beside,
  brink,
  cave,
  ledges,
  pasture,
  perches,
  shores,
  springs,
  summit,
  type Perch,
  type Place,
} from './haunts.ts';
import { meets } from './meets.ts';
import { REEK, STUCK } from '../forage/plants.ts';
import {
  BALL,
  BOLT,
  CALM,
  CHARGE,
  DRINK,
  FLY,
  GO,
  HIDE,
  LEAP,
  LOOK,
  PERCH,
  SLEEP,
  SOAR,
  SWARM,
  WARN,
  lasts,
  newAt,
  where,
  type Act,
  type At,
} from './way.ts';

/** Ticks before anything an animal decides begins, so that word of it is everywhere by then. */
export const REACT = 7;
/** Each herd thinks once in this many ticks. */
const THINK = 10;
/** How far off a shot, and a grenade, is heard, in metres. */
const SHOT = 38;
const BANG = 75;
/** Splats kept on a coat: on the big ones, and on the rest. */
const COAT = 14;
const FEW = 7;
/** How far a thief smells something worth having, and how many things it hoards. */
const NOSE = 36;
const HOARD = 6;
/**
 * How high up a herd is safe from the great wave (wave/), in metres, how many seconds after that sets off they know of
 * it, which is well before it gets here, and how long they stay off low ground.
 */
const HIGH = 9;
const KNOW = [5, 15] as const;
const KEEP_OFF = 95;
/** How far off they hear somebody playing, in metres. */
const LISTEN = 60;
/** Seconds condors stay over where somebody went out. */
const WAKE = 45;

export type Animal = {
  i: number;
  k: Kind;
  h: Herd;
  look: number;
  act: Act;
  at: At;
  /** What it was at before that, and still is until shortly before that begins. */ was: Act;
  /** When it has got there and had enough of it. */ until: number;
  /** How long somebody has been too near it, in ticks, when it will next put up with that, and whom it is about to go for, when, and how often it has. */ crowded: number;
  calm: number;
  mad: { p: Player; at: number; went: number } | null;
  /** What it carries off, and what it is after. */ load: { kind: Find; n: number } | null;
  quest: Place | null;
  /** In its hole. */ under: boolean;
  /** The act for which `at` was last placed, so stationary animals skip `where()` each tick. */ placed?: Act;
  /** Where it was, in a place of its own: on the shore and in the water, on its perch, under its roof. */ dry?: Place;
  deep?: Place;
  perch?: Perch;
};
export type Herd = {
  k: Kind;
  home: Home;
  all: Animal[];
  /** Where they are grazing now, and when they next go on. */ x: number;
  z: number;
  move: number;
  /** Ticks somebody has been standing there watching them, and when they can next all be sent off. */ watched: number;
  calm: number;
  den: Place | null;
  out: number[];
  roosts: Perch[];
  crags: Place[];
  hoard: number;
  tempt: Place | null;
  /** When it gets wind of the great wave, and where its home is while that is about and it has gone uphill. */ heed?: number;
  low?: Home;
};
type Threat = { p: Player; d: number; a: Animal };

const dm = (n: number) => Math.round(n * 10);
const ticks = (s: number) => Math.round(s / TICK);
const yawTo = (dx: number, dz: number) => Math.round(Math.atan2(-dx, -dz) * 100);
/** Where one will be when it next does something. */
const spot = newAt();

export class Herds {
  readonly herds: Herd[] = [];
  readonly all: Animal[] = [];
  /** Subset of `all` with `k.temper` (only these can warn/charge). */
  private readonly tempers: Animal[] = [];
  readonly coat: number[][] = [];
  readonly dens: number[] = [];
  land: Land;
  private host: Host;
  private rnd: () => number;
  /** When each person was last thrown. */
  private thrown = new Map<number, number>();
  /** Whichever a ball last met. */
  private met: Animal | null = null;

  constructor(host: Host, only?: readonly string[]) {
    this.host = host;
    this.rnd = host.rnd;
    this.land = landOf(host.world);
    const about = KINDS.map(k => ({ k: k as Kind, luck: this.rnd() * 10 })).filter(q =>
      only ? only.includes(q.k.name) : q.luck < q.k.often,
    );
    // Whoever is met first in a match differs, and so does who is left out when it is full.
    about.sort((a, b) => a.luck - b.luck);
    for (const { k } of about) {
      const homes = [...k.homes];
      const herds = 1 + Math.floor(this.rnd() * k.herds);
      for (let i = 0; i < herds && homes.length; i++) {
        let h: Herd | null = null;
        while (!h && homes.length) h = this.settle(k, homes.splice(Math.floor(this.rnd() * homes.length), 1)[0]);
      }
    }
  }
  private span(low: number, high: number) {
    return low + this.rnd() * (high - low);
  }

  // ---- Settling in
  private settle(k: Kind, home: Home): Herd | null {
    const { land: l, rnd } = this;
    const many = Math.min(MOST - this.all.length, Math.round(this.span(k.herd[0], k.herd[1])));
    if (many < k.herd[0]) return null;
    const h: Herd = {
      k,
      home,
      all: [],
      x: home[0],
      z: home[1],
      move: ticks(this.span(8, 40)),
      watched: 0,
      calm: 0,
      den: null,
      out: [],
      roosts: [],
      crags: [],
      hoard: 0,
      tempt: null,
    };
    const acts: number[][] = [];
    const extra: Partial<Animal>[] = [];
    if (k.life === 'perch') {
      h.roosts = perches(this.host.world, l, home, many * 3, rnd);
      if (h.roosts.length < many) return null;
      for (let i = 0; i < many; i++) {
        const p = h.roosts[i];
        acts.push([PERCH, 0, tenths(p.x), tenths(p.z), dm(p.y), Math.round(p.yaw * 100)]);
        extra.push({ perch: p });
      }
    } else if (k.life === 'soar') {
      const y = summit(l, home) + k.wheel![1];
      for (let i = 0; i < many; i++)
        acts.push([SOAR, 0, dm(home[0]), dm(home[1]), dm(y), dm(home[0]), dm(home[1]), dm(y), dm(k.wheel![0])]);
    } else if (k.life === 'cave') {
      const c = cave(this.host.world, l, home, many, rnd);
      if (!c) return null;
      h.out = c.out;
      h.x = c.roof[0].x;
      h.z = c.roof[0].z;
      for (const p of c.roof) {
        acts.push([PERCH, 0, tenths(p.x), tenths(p.z), dm(p.y), Math.round(p.yaw * 100)]);
        extra.push({ perch: p });
      }
    } else if (k.life === 'crag') {
      h.crags = ledges(l, k, home, rnd);
      if (h.crags.length < 12) return null;
      const first = h.crags[0];
      const near = [...h.crags].sort(
        (a, b) => Math.hypot(a.x - first.x, a.z - first.z) - Math.hypot(b.x - first.x, b.z - first.z),
      );
      h.x = first.x;
      h.z = first.z;
      for (let i = 0; i < many; i++) {
        const p = near[i * 2];
        acts.push([LOOK, 0, tenths(p.x), tenths(p.z), Math.round(rnd() * 628)]);
      }
    } else if (k.life === 'shore') {
      const all = shores(l, k, home, many, rnd);
      if (all.length < many) return null;
      h.x = all[0].dry.x;
      h.z = all[0].dry.z;
      for (let i = 0; i < many; i++) {
        const { dry, deep } = all[i];
        acts.push([k.lies ? SLEEP : CALM, 0, tenths(dry.x), tenths(dry.z)]);
        extra.push({ dry, deep });
      }
      if (k.name === 'beaver') {
        const s = all[0];
        const f = 0.55;
        h.den = { x: s.dry.x + (s.deep.x - s.dry.x) * f, z: s.dry.z + (s.deep.z - s.dry.z) * f };
        this.dens.push(LODGE, tenths(h.den.x), tenths(h.den.z));
      }
    } else {
      const at = pasture(l, k, home, many, rnd);
      if (!at) return null;
      h.x = at.x;
      h.z = at.z;
      for (let i = 0; i < many; i++) {
        const p = i ? (beside(l, k.needs, at, 2 + Math.sqrt(many) * k.size[0], rnd, k.size[0]) ?? at) : at;
        const a = rnd() * 6.28;
        acts.push([CALM, 0, tenths(p.x), tenths(p.z)]);
        void a;
      }
      if (k.life === 'thief' || k.name === 'rabbit' || k.name === 'marmot') {
        const p = beside(l, k.needs, at, 9, rnd, 3) ?? at;
        h.den = p;
        this.dens.push(k.life === 'thief' ? STUMP : BURROW, tenths(p.x), tenths(p.z));
      }
    }
    const young = k.young ? Math.round(this.span(0, Math.min(k.young, many - 1))) : 0;
    acts.forEach((act, j) => {
      const look = j === 0 && k.led ? LEADER : j >= many - young ? YOUNG : PLAIN;
      const a: Animal = {
        i: this.all.length,
        k,
        h,
        look,
        act,
        was: act,
        at: newAt(),
        until: ticks(this.span(2, 14)),
        crowded: 0,
        calm: 0,
        mad: null,
        load: null,
        quest: null,
        under: false,
        ...extra[j],
      };
      this.all.push(a);
      if (k.temper) this.tempers.push(a);
      h.all.push(a);
      this.coat.push([]);
      this.place(a, 0);
    });
    this.herds.push(h);
    return h;
  }

  // ---- Doing things
  /** How far off the ground something it ate has one of them (forage/beasts.ts), in metres. */
  lift: (i: number, tick: number) => number = () => 0;
  /** Sends one over to something it would like, if there is a way there and nothing is bothering it. */
  treat(a: Animal, to: Place): boolean {
    return !this.away(a) && !a.mad && !a.load && !a.quest && this.send(a, CALM, to, 6);
  }
  /**
   * What everybody is told it is doing. What it has a mind to do later is kept until just before it begins, or it would
   * be seen to skip ahead to where that sets off from.
   */
  told(a: Animal): Act {
    return this.host.ticks < a.act[1] - REACT ? a.was : a.act;
  }
  private place(a: Animal, tick: number) {
    const act = a.act[0];
    if (
      a.placed === a.act &&
      a.at.rest > 0 &&
      tick >= a.act[1] - REACT &&
      act !== SOAR &&
      act !== SWARM &&
      act !== FLY &&
      act !== LEAP &&
      !this.host.world.high &&
      !this.lift(a.i, tick)
    ) {
      a.at.rest += TICK;
      return;
    }
    const { needs, pace } = a.k;
    const told = this.told(a);
    where(this.land, needs, pace, a.act, a.i, tick, a.at);
    if (told !== a.act) {
      // It is where it was going, but has yet to get to what it has a mind to.
      const { rest } = a.at;
      where(this.land, needs, pace, told, a.i, tick, a.at).rest = rest;
    }
    onto(this.host.world, a.at);
    const up = this.lift(a.i, tick);
    if (up) {
      a.at.y += up;
      a.at.off = 1;
    }
    a.placed = a.act;
  }
  /**
   * Works out where it will be when it begins on whatever is next, `late` ticks after everyone has had word of it, and
   * gives that tick.
   */
  private from(a: Animal, late = 0): number {
    const t = this.host.ticks + REACT + Math.round(late);
    where(this.land, a.k.needs, a.k.pace, this.told(a), a.i, t, spot);
    onto(this.host.world, spot);
    spot.x = tenths(spot.x) / 10;
    spot.z = tenths(spot.z) / 10;
    return t;
  }
  /**
   * Sets it doing something from where it is then, `more` being what follows in the act, and `stays` how many seconds
   * it is content with that once there.
   */
  private set(a: Animal, act: number, more: readonly number[], stays: number, late = 0) {
    const t = this.from(a, late);
    a.was = this.told(a);
    a.act = [act, t, tenths(spot.x), tenths(spot.z), ...more];
    a.until = t + ticks(lasts(a.k.pace, a.act) + stays);
    a.under = false;
  }
  private face(a: Animal, act: number, x: number, z: number, stays: number, late = 0) {
    this.from(a, late);
    this.set(a, act, [yawTo(x - spot.x, z - spot.z)], stays, late);
  }
  /** On its way somewhere, by whatever way there is. False if there is none. */
  private send(a: Animal, act: number, to: Place, stays: number, late = 0): boolean {
    this.from(a, late);
    const way = route(this.land, a.k.needs, spot.x, spot.z, tenths(to.x) / 10, tenths(to.z) / 10);
    if (!way) return false;
    this.set(a, act, way.map(tenths), stays, late);
    return true;
  }
  /** As far as it can go straight that way. */
  private dash(a: Animal, act: number, x: number, z: number, stays: number, late = 0) {
    this.from(a, late);
    const way = this.straight(a.k.needs, spot.x, spot.z, x, z);
    if (!way || Math.hypot(way[0] / 10 - spot.x, way[1] / 10 - spot.z) < 1) return false;
    this.set(a, act, way, stays, late);
    return true;
  }
  /**
   * Where it gets to going straight from one place toward another, in tenths of a metre, or null if it can't set off.
   */
  private straight(n: Needs, x0: number, z0: number, x1: number, z1: number): [x: number, z: number] | null {
    const d = Math.hypot(x1 - x0, z1 - z0) || 1;
    // Rounded, it may clip a corner that the way itself did not, and then it stops a little shorter.
    for (let f = walks(this.land, n, x0, z0, x1, z1), go = 0; go < 4 && f > 0; go++, f -= 0.35 / d) {
      const x = tenths(x0 + (x1 - x0) * f);
      const z = tenths(z0 + (z1 - z0) * f);
      if (walks(this.land, n, x0, z0, x / 10, z / 10) === 1) return [x, z];
    }
    return null;
  }
  /** In the air, or on its way there: nothing else can be asked of it until it is down. */
  private away(a: Animal) {
    return (a.act[0] === FLY || a.act[0] === SWARM || a.act[0] === LEAP) && this.host.ticks < a.until;
  }

  // ---- Who is near
  /** Those who are about on foot, or near enough to it to matter. */
  private people: Player[] = [];
  get about(): readonly Player[] {
    return this.people;
  }
  private nearest(h: Herd): Threat | null {
    let best: Threat | null = null;
    for (const p of this.people) {
      const b = jumper(p);
      if (Math.abs(b.x - h.x) > 90 || Math.abs(b.z - h.z) > 90) continue;
      // Creeping up on them works, and driving up to them doesn't.
      const loud = b.ate?.k === REEK ? 0.45 : b.drive ? 0.6 : b.crouch ? 2 : b.vx * b.vx + b.vz * b.vz < 0.5 ? 1.25 : 1;
      for (const a of h.all) {
        if (a.under) continue;
        const dx = b.x - a.at.x;
        const dz = b.z - a.at.z;
        const dy = (b.y - a.at.y) * 0.8;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) * loud;
        if (!best || d < best.d) best = { p, d, a };
      }
    }
    return best;
  }

  tick() {
    const now = this.host.ticks;
    this.people = this.host.players.filter(p => {
      const b = jumper(p);
      return p.alive && !b.aboard && !b.perch && (!b.air || b.y - floorAt(this.land, b.x, b.z) < 14);
    });
    for (const a of this.all) {
      this.place(a, now);
      if (a.act[0] === HIDE && a.at.rest > 0) a.under = true;
    }
    this.listen(now);
    for (let i = now % THINK; i < this.herds.length; i += THINK) this.think(this.herds[i], now);
    for (const a of this.all) {
      if (a.mad) this.rage(a, now);
      if (a.at.v > 4 && a.k.temper && !a.at.off) this.trample(a);
      if (a.quest || a.load) this.steal(a, now);
    }
  }

  /** Whether the great wave is on its way. */
  private wave = false;
  /** They know before anybody else does. */
  private listen(now: number) {
    const on = !!this.host.world.surge;
    if (on === this.wave) return;
    this.wave = on;
    for (const h of this.herds) {
      h.heed = on && floorAt(this.land, h.x, h.z) < HIGH ? now + ticks(this.span(...KNOW)) : undefined;
      // Home again, once it is over.
      if (!on && h.low) {
        h.home = h.low;
        h.low = undefined;
        h.move = now + ticks(this.span(4, 30));
      }
    }
  }
  /** Up off the shore, all together: the birds into the air, the crabs into the sand and everybody else uphill. */
  private uphill(h: Herd) {
    const { k } = h;
    const { land: l, rnd } = this;
    const now = this.host.ticks;
    const up = k.life === 'flock' || k.life === 'perch';
    if (k.name === 'crab') {
      for (const a of h.all) {
        if (!a.under) this.sink(a, KEEP_OFF, rnd() * 40);
      }
      return;
    }
    if (k.life === 'perch') {
      this.burst(h, { x: h.x + 1, z: h.z });
      return;
    }
    if (['soar', 'cave', 'crag', 'shore'].includes(k.life) || k.needs.float !== undefined) return;
    let to: Place | null = null;
    let best = -Infinity;
    for (let i = 0; i < 90; i++) {
      const a = rnd() * Math.PI * 2;
      const d = 10 + rnd() * (up ? 110 : 48);
      const x = h.x + Math.sin(a) * d;
      const z = h.z + Math.cos(a) * d;
      const c = cellAt(l, x, z);
      if (!can(l, k.needs, c) || depthAt(l, c)) continue;
      // The nearest that is high enough, or else the highest there is.
      const score = l.y[c] >= HIGH ? 100 - d : l.y[c] - floorAt(l, h.x, h.z) > 2 ? l.y[c] : -Infinity;
      if (score > best && (up || route(l, k.needs, h.x, h.z, x, z))) {
        best = score;
        to = { x, z };
      }
    }
    if (!to) return;
    const from = { x: h.x, z: h.z };
    const p = to;
    h.low = h.home;
    h.home = [p.x, p.z, 9];
    h.move = now + ticks(KEEP_OFF);
    h.calm = now + ticks(8);
    if (up) {
      this.burst(h, from);
      return;
    }
    h.x = p.x;
    h.z = p.z;
    h.all.forEach((a, i) => {
      if (!this.away(a) && !a.mad)
        this.send(
          a,
          BOLT,
          i ? (beside(l, k.needs, p, 1.5 + Math.sqrt(h.all.length) * k.size[0], rnd, k.size[0] * 0.8) ?? p) : p,
          this.span(4, 10),
          i * 5 + rnd() * 6,
        );
    });
  }

  private think(h: Herd, now: number) {
    if (h.heed && now >= h.heed) {
      h.heed = undefined;
      this.uphill(h);
      return;
    }
    const { k } = h;
    const t = this.nearest(h);
    const d = k.life !== 'soar' && now >= h.calm && dreadOf(this.host.world);
    // Nothing waits for a twister or an avalanche (tempest/).
    if (d && Math.hypot(h.x - d.x, h.z - d.z) < d.r) {
      this.alarm(h, d.x, d.z, now);
      return;
    }
    switch (k.life) {
      case 'soar':
        return this.soar(h, now);
      case 'cave':
        return this.roost(h, now, t);
      case 'crag':
        return this.climb(h, now, t);
      case 'shore':
        return this.haul(h, now, t);
    }
    for (const a of h.all) this.crowd(a, now);
    if (k.life === 'burrow' && this.dig(h, now, t)) return;
    if (t && t.d < k.flee && now >= h.calm) {
      this.scatter(h, t.p.body, k.temper || k.name === 'cow' ? GO : BOLT, t);
      return;
    }
    if (t && t.d < k.wary && k.wary) {
      this.stare(h, now, t);
      return;
    }
    h.watched = Math.max(0, h.watched - THINK);
    if (k.life === 'thief') this.prowl(h, now);
    else this.pass(h, now);
  }
  /** They stop and look at whoever it is, one after another, and after a while they would rather be somewhere else. */
  private stare(h: Herd, now: number, { p }: Threat) {
    const b = p.body;
    h.watched += THINK;
    if (h.watched > 420 && now >= h.calm && h.k.life !== 'perch') {
      h.watched = 0;
      this.scatter(h, b, GO, null, 12);
      return;
    }
    h.all.forEach((a, i) => {
      if (
        this.away(a) ||
        a.mad ||
        a.load ||
        a.quest ||
        a.act[0] === HIDE ||
        (a.k.rolls && a.act[0] === BALL) ||
        (a.act[0] === BOLT && a.at.rest < 0)
      )
        return;
      const yaw = yawTo(b.x - a.at.x, b.z - a.at.z);
      if ((a.act[0] === LOOK && Math.abs(Math.sin((yaw - a.act[4]) / 200)) < 0.24) || a.k.life === 'perch') {
        a.until = Math.max(a.until, now + 90);
        return;
      }
      this.face(a, LOOK, b.x, b.z, this.span(2, 4), (i % 5) * 6 + this.rnd() * 8);
    });
  }
  /** Off, away from a place, together. */
  private scatter(h: Herd, from: Place, act: number, t: Threat | null, far?: number) {
    const { k } = h;
    const { land: l, rnd } = this;
    const now = this.host.ticks;
    h.calm = now + 80;
    h.watched = 0;
    if (k.life === 'flock' || k.life === 'perch') return this.burst(h, from);
    if (k.rolls) {
      for (const a of h.all) {
        if (a.act[0] !== BALL && !(a.act[0] === BOLT && a.at.rest < 0))
          this.face(a, BALL, from.x, from.z, this.span(4, 7), rnd() * 12);
      }
      return;
    }
    const going = h.all.filter(a => !this.away(a) && !a.mad && !(a.act[0] === BOLT && a.at.rest < -0.8));
    if (!going.length) return;
    let cx = 0;
    let cz = 0;
    for (const a of going) {
      cx += a.at.x / going.length;
      cz += a.at.z / going.length;
    }
    // The way that is most open of those that lead away, leaning toward home once they are far from it.
    const lead = t?.a ?? going[0];
    const v = act === BOLT ? k.pace.run : k.pace.trot;
    const want = far ?? clamp(v * 3, 9, 34);
    const away = Math.atan2(cx - from.x, cz - from.z);
    let best = -Infinity;
    let dx = 0;
    let dz = 0;
    for (const turn of [0, 0.35, -0.35, 0.75, -0.75, 1.2, -1.2, 1.7, -1.7]) {
      const a = away + turn + (rnd() - 0.5) * 0.25;
      const x = Math.sin(a) * want;
      const z = Math.cos(a) * want;
      const open = walks(l, k.needs, lead.at.x, lead.at.z, lead.at.x + x, lead.at.z + z);
      const score =
        open * want -
        Math.abs(turn) * 4 -
        Math.max(0, Math.hypot(cx + x - h.home[0], cz + z - h.home[1]) - h.home[2] * 1.6) * 0.5;
      if (score > best) {
        best = score;
        dx = x * open;
        dz = z * open;
      }
    }
    h.x = cx + dx;
    h.z = cz + dz;
    h.move = now + ticks(this.span(20, 45));
    going.sort((a, b) => Math.hypot(a.at.x - from.x, a.at.z - from.z) - Math.hypot(b.at.x - from.x, b.at.z - from.z));
    going.forEach((a, i) => {
      // Each keeps its place in the herd, more or less.
      const x = a.at.x + dx + (rnd() - 0.5) * 3;
      const z = a.at.z + dz + (rnd() - 0.5) * 3;
      const late = i * (act === BOLT ? 3 : 14) + rnd() * 6;
      if (!this.dash(a, act, x, z, this.span(2, 5), late)) {
        const p = beside(l, k.needs, a.at, 8, rnd, 3);
        if (p) this.dash(a, act, p.x, p.z, this.span(1, 3), late);
      }
    });
  }
  /** Nobody is about: they graze, wander, drink, lie down, and after a while go on to other ground together. */
  private pass(h: Herd, now: number) {
    const { k } = h;
    const { land: l, rnd } = this;
    if (k.life === 'perch') return;
    if (now > h.move) {
      h.move = now + ticks(this.span(26, 60));
      const water = k.drinks && rnd() < 0.4 ? brink(l, k.needs, h, 26, rnd) : null;
      const to = water?.from ?? pasture(l, k, h.home, h.all.length, rnd, 8);
      if (to && route(l, k.needs, h.x, h.z, to.x, to.z)) {
        h.x = to.x;
        h.z = to.z;
        h.all.forEach((a, i) => {
          if (this.away(a) || a.mad || a.act[0] === BALL) return;
          const p = i
            ? (beside(l, k.needs, to, 1.5 + Math.sqrt(h.all.length) * k.size[0], rnd, k.size[0] * 0.8) ?? to)
            : to;
          // The one at the front first, and the rest falling in behind.
          this.send(
            a,
            water ? DRINK : k.pace.walk < 1 || rnd() < 0.8 ? CALM : GO,
            p,
            water ? this.span(6, 14) : this.span(4, 12),
            i * 26 + rnd() * 20,
          );
        });
        return;
      }
    }
    for (const a of h.all) {
      if (now < a.until || this.away(a) || a.mad) continue;
      const u = rnd();
      const r = 1.5 + Math.sqrt(h.all.length) * k.size[0] * 1.2;
      const strayed = Math.hypot(a.at.x - h.x, a.at.z - h.z) > r * 2;
      if (strayed) {
        const p = beside(l, k.needs, h, r, rnd);
        if (p && this.send(a, GO, p, this.span(3, 8))) continue;
      }
      if (k.lies && u < 0.16 && a.act[0] !== SLEEP) {
        const p = beside(l, k.needs, a.at, 3, rnd, 1);
        if (p) this.dash(a, SLEEP, p.x, p.z, this.span(20, 50));
      } else if (u < 0.72) {
        const p = beside(l, k.needs, { x: h.x, z: h.z }, r, rnd);
        if (p && walks(l, k.needs, a.at.x, a.at.z, p.x, p.z) === 1) {
          const d = Math.hypot(p.x - a.at.x, p.z - a.at.z);
          const f = Math.min(1, (k.size[0] * 2.4) / d);
          this.dash(
            a,
            k.pace.trot > 6 && rnd() < 0.5 ? GO : CALM,
            a.at.x + (p.x - a.at.x) * f,
            a.at.z + (p.z - a.at.z) * f,
            this.span(4, 13),
          );
        }
      }
      if (a.until <= now) a.until = now + ticks(this.span(3, 8));
    }
  }

  /**
   * Somebody is playing (band/): those within earshot who have nothing to run from come and stand about to listen, not
   * too near. Nobody minds whoever plays.
   */
  lure(x: number, z: number) {
    const now = this.host.ticks;
    const { land: l, rnd } = this;
    for (const h of this.herds) {
      const { k } = h;
      if (
        ['soar', 'cave', 'crag', 'shore', 'perch'].includes(k.life) ||
        k.needs.float !== undefined ||
        h.heed ||
        h.low ||
        now < h.calm ||
        Math.hypot(h.x - x, h.z - z) > LISTEN
      )
        continue;
      h.all.forEach((a, i) => {
        if (
          this.away(a) ||
          a.mad ||
          a.load ||
          a.quest ||
          a.under ||
          a.act[0] === BOLT ||
          a.act[0] === HIDE ||
          a.act[0] === BALL
        )
          return;
        const d = Math.hypot(a.at.x - x, a.at.z - z);
        if (d < 13) {
          this.face(a, LOOK, x, z, this.span(8, 11), (i % 5) * 5);
          return;
        }
        const way = Math.atan2(a.at.x - x, a.at.z - z) + (rnd() - 0.5) * 1.2;
        const p = beside(l, k.needs, { x: x + Math.sin(way) * 9, z: z + Math.cos(way) * 9 }, 3, rnd, 0);
        if (p) this.send(a, CALM, p, this.span(6, 10), i * 14 + rnd() * 10);
      });
      h.x = x + (h.x - x) * 0.4;
      h.z = z + (h.z - z) * 0.4;
      h.move = now + ticks(30);
    }
  }

  // ---- Up into the air
  /**
   * The whole flock goes up at once, round over the place and down somewhere quieter. Those too young to fly run for
   * it.
   */
  private burst(h: Herd, from: Place) {
    const { k } = h;
    const { rnd, land: l } = this;
    const [wide, high] = k.wheel!;
    const long = ticks(this.span(12, 18));
    const flying = h.all.filter(a => a.look !== YOUNG && !this.away(a));
    const young = h.all.filter(a => a.look === YOUNG && !this.away(a));
    if (!flying.length) return;
    h.calm = this.host.ticks + 120;
    let to: Place | null = null;
    if (k.life !== 'perch') {
      // Back to their own young, and otherwise wherever has nobody near.
      const quiet = (p: Place) => this.people.every(q => Math.hypot(q.body.x - p.x, q.body.z - p.z) > k.flee * 2);
      for (let i = 0; i < 6 && !to && !young.length; i++) {
        const p = pasture(l, k, i < 3 ? h.home : k.homes[Math.floor(rnd() * k.homes.length)], flying.length, rnd, 8);
        if (p && quiet(p) && Math.hypot(p.x - h.x, p.z - h.z) < 170) to = p;
      }
      to ??= { x: h.x, z: h.z };
      h.x = to.x;
      h.z = to.z;
    }
    const away = Math.round(Math.atan2(from.x - flying[0].at.x, from.z - flying[0].at.z) * 100);
    const seats = k.life === 'perch' ? [...h.roosts].sort(() => rnd() - 0.5) : [];
    flying.forEach((a, i) => {
      const p: Perch | null = k.life === 'perch' ? seats[i] : null;
      const down = p ?? beside(l, k.needs, to!, 1.5 + Math.sqrt(flying.length) * k.size[0] * 1.6, rnd, 0.3) ?? to!;
      const y = p
        ? p.y
        : (() => {
            const c = cellAt(l, down.x, down.z);
            return c < 0 ? 0 : Math.max(l.y[c], l.water[c] - (k.needs.float ?? 99));
          })();
      a.perch = p ?? undefined;
      this.set(a, FLY, [dm(a.at.y), tenths(down.x), tenths(down.z), dm(y), long, dm(wide), dm(high), away], 0);
      a.until = a.act[1] + long;
    });
    for (const a of young) {
      const p = beside(l, k.needs, a.at, 9, rnd, 4);
      if (p) this.dash(a, BOLT, p.x, p.z, this.span(1, 3), rnd() * 10);
    }
  }
  /** Round and round over their own peak, but for condors, which come to wherever somebody has just gone out. */
  private soar(h: Herd, now: number) {
    if (h.move > now || !h.tempt) return;
    h.tempt = null;
    this.circle(h, h.home[0], h.home[1], summit(this.land, h.home) + h.k.wheel![1]);
  }
  private circle(h: Herd, x: number, z: number, y: number) {
    const wide = h.tempt ? h.k.wheel![0] * 0.7 : h.k.wheel![0];
    const t = this.host.ticks + REACT;
    for (const a of h.all) {
      // From the middle it has got to, not from where on its round it is.
      const f = a.act;
      const far = Math.hypot(f[5] - f[2], f[6] - f[3]);
      const done = far ? clamp(((t - f[1]) * TICK * 14) / (far / 10 + 12), 0, 1) : 1;
      const s = done * done * (3 - 2 * done);
      const mid = (i: number) => Math.round(f[i] + (f[i + 3] - f[i]) * s);
      a.act = [SOAR, t, mid(2), mid(3), mid(4), dm(x), dm(z), dm(y), dm(wide)];
    }
    h.x = x;
    h.z = z;
  }
  /** Bats, which pour out over whoever has come in, or whatever went bang outside. */
  private roost(h: Herd, now: number, t: Threat | null) {
    if (t && t.d < h.k.flee && now >= h.calm) this.pour(h, now);
  }
  private pour(h: Herd, now: number) {
    if (now < h.calm) return;
    const long = ticks(this.span(15, 20));
    h.calm = now + long + ticks(8);
    for (const a of h.all) {
      const t = now + REACT;
      a.act = [SWARM, t, long, tenths(a.perch!.x), tenths(a.perch!.z), dm(a.perch!.y), ...h.out.map(dm)];
      a.until = t + long;
    }
  }

  // ---- Into the ground, into the water and up the rocks
  /** True if that is all there is to do for now. */
  private dig(h: Herd, now: number, t: Threat | null): boolean {
    const { k } = h;
    let hid = false;
    for (const a of h.all) {
      if (a.under || a.act[0] === HIDE) {
        hid = true;
        // Up again once it has been quiet a while.
        const quiet =
          a.under && this.people.every(p => Math.hypot(p.body.x - a.at.x, p.body.z - a.at.z) > k.wary * 0.7);
        if (!quiet) a.until = Math.max(a.until, now + ticks(this.span(3, 7)));
        else if (now > a.until) {
          const p = beside(this.land, k.needs, a.at, 3, this.rnd, 1.2);
          const stays = this.span(3, 8);
          if (!p || !this.dash(a, CALM, p.x, p.z, stays)) this.set(a, CALM, [], stays);
        }
      }
    }
    if (!t || t.d >= k.flee) return hid && h.all.every(a => a.under);
    if (now < h.calm) return true;
    h.calm = now + 30;
    const { x, z } = t.p.body;
    for (const a of h.all) {
      if (
        a.under ||
        a.act[0] === HIDE ||
        (a.act[0] === BOLT && a.at.rest < -0.3) ||
        Math.hypot(a.at.x - x, a.at.z - z) > k.flee * 1.8
      )
        continue;
      if (k.name === 'crab') {
        this.sink(a, 5, this.rnd() * 14);
        continue;
      }
      const den = h.den!;
      const home = Math.hypot(den.x - a.at.x, den.z - a.at.z);
      const shut = Math.hypot(den.x - x, den.z - z) < home;
      if (
        !shut &&
        home < 26 &&
        (k.name === 'marmot' || this.rnd() < 0.5) &&
        this.send(a, HIDE, den, 4, this.rnd() * 10)
      )
        continue;
      this.flee(a, { x, z }, 11);
    }
    return true;
  }
  /** Straight down into the sand it stands on. */
  private sink(a: Animal, stays: number, late: number) {
    this.from(a, late);
    const x = tenths(Math.floor(spot.x) + 0.5);
    const z = tenths(Math.floor(spot.z) + 0.5);
    this.set(a, HIDE, [x, z], stays, late);
  }
  /** One by itself, this way and that, away from somewhere. */
  private flee(a: Animal, from: Place, far: number, late = this.rnd() * 6) {
    this.from(a, late);
    const { x: x0, z: z0 } = spot;
    const away = Math.atan2(x0 - from.x, z0 - from.z);
    const n = a.k.needs;
    for (const turn of [this.rnd() - 0.5, 0.8, -0.8, 1.5, -1.5, 2.4, -2.4]) {
      const mid = this.straight(n, x0, z0, x0 + Math.sin(away + turn) * far, z0 + Math.cos(away + turn) * far);
      if (!mid || Math.hypot(mid[0] / 10 - x0, mid[1] / 10 - z0) < 3.5) continue;
      const on = away + turn - Math.sign(turn || 1) * 0.9;
      const x = mid[0] / 10;
      const z = mid[1] / 10;
      const end = this.straight(n, x, z, x + Math.sin(on) * far * 0.7, z + Math.cos(on) * far * 0.7);
      this.set(
        a,
        BOLT,
        [...mid, ...(end && Math.hypot(end[0] / 10 - x, end[1] / 10 - z) > 2 ? end : [])],
        this.span(2, 4),
        late,
      );
      return true;
    }
    return false;
  }
  private haul(h: Herd, now: number, t: Threat | null) {
    const { k } = h;
    if (t && t.d < k.flee && now >= h.calm) return this.launch(h, t.p.body);
    if (t && t.d < k.wary) {
      h.all.forEach((a, i) => {
        const yaw = yawTo(t.p.body.x - a.at.x, t.p.body.z - a.at.z);
        if (a.at.rest >= 0 && !(a.act[0] === LOOK && Math.abs(Math.sin((yaw - a.act[4]) / 200)) < 0.3))
          this.face(a, LOOK, t.p.body.x, t.p.body.z, this.span(3, 5), i * 9);
        a.until = Math.max(a.until, now + ticks(this.span(3, 6)));
      });
      return;
    }
    for (const a of h.all) {
      if (now < a.until || a.at.rest < 0) continue;
      const wet = depthAt(this.land, cellAt(this.land, a.at.x, a.at.z)) > 0.5;
      const u = this.rnd();
      if (wet && u < 0.55) {
        if (!this.send(a, GO, a.dry!, this.span(4, 9))) a.until = now + 300;
      } else if (wet || u < 0.35) {
        const p = beside(this.land, k.needs, a.deep!, 7, this.rnd, 1.5);
        if (!p || !this.send(a, CALM, p, this.span(2, 7))) a.until = now + 200;
      } else if (k.lies) {
        this.set(a, SLEEP, [], this.span(18, 45));
      } else {
        const p = beside(this.land, k.needs, a.dry!, 4, this.rnd, 1);
        if (!p || !this.send(a, CALM, p, this.span(4, 9))) a.until = now + 200;
      }
    }
  }
  /** All into the water. */
  private launch(h: Herd, from: Place) {
    const now = this.host.ticks;
    h.calm = now + 90;
    h.all.forEach((a, i) => {
      if (
        depthAt(this.land, cellAt(this.land, a.at.x, a.at.z)) > 0.8 &&
        Math.hypot(a.at.x - from.x, a.at.z - from.z) > h.k.flee
      )
        return;
      const p = beside(this.land, h.k.needs, a.deep!, 6, this.rnd) ?? a.deep!;
      if (!this.send(a, BOLT, p, this.span(8, 16), i * 5)) this.flee(a, from, 8);
    });
  }
  private climb(h: Herd, now: number, t: Threat | null) {
    const scared = !!t && t.d < h.k.flee && now >= h.calm;
    if (scared) h.calm = now + 70;
    for (const a of h.all) this.crowd(a, now);
    for (const a of h.all) {
      if (this.away(a) || a.mad || (a.act[0] === CHARGE && a.at.rest < 0)) continue;
      if (scared && Math.hypot(a.at.x - t.p.body.x, a.at.z - t.p.body.z) < h.k.flee * 1.6) {
        this.spring(h, a, 3, t.p.body);
        continue;
      }
      if (t && t.d < h.k.wary) {
        const yaw = yawTo(t.p.body.x - a.at.x, t.p.body.z - a.at.z);
        if (!(a.act[0] === LOOK && Math.abs(Math.sin((yaw - a.act[4]) / 200)) < 0.3))
          this.face(a, LOOK, t.p.body.x, t.p.body.z, this.span(3, 6), this.rnd() * 30);
        continue;
      }
      if (now < a.until) continue;
      if (this.rnd() < 0.55) this.spring(h, a, this.rnd() < 0.4 ? 2 : 1, null);
      else a.until = now + ticks(this.span(3, 8));
    }
  }
  /** From ledge to ledge, a few at a time, and away from somebody if there is somebody. */
  private spring(h: Herd, a: Animal, hops: number, from: Place | null) {
    const way: number[] = [];
    let at: Place = { x: a.at.x, z: a.at.z };
    const been = [at];
    for (let n = 0; n < hops; n++) {
      let best: Place | null = null;
      let most = -Infinity;
      for (const c of h.crags) {
        if (
          Math.abs(c.x - at.x) > 6.5 ||
          Math.abs(c.z - at.z) > 6.5 ||
          been.some(b => Math.hypot(b.x - c.x, b.z - c.z) < 1.5) ||
          h.all.some(o => o !== a && Math.hypot(o.at.x - c.x, o.at.z - c.z) < 1.5)
        )
          continue;
        const score =
          this.rnd() * 6 +
          (from
            ? Math.hypot(c.x - from.x, c.z - from.z) * 1.5 + floorAt(this.land, c.x, c.z)
            : -Math.hypot(c.x - h.x, c.z - h.z) * 0.15);
        if (score > most && springs(this.land, at, c)) {
          most = score;
          best = c;
        }
      }
      if (!best) break;
      way.push(tenths(best.x), tenths(best.z));
      been.push(best);
      at = best;
    }
    if (way.length) this.set(a, LEAP, way, this.span(4, 11), this.rnd() * 10);
    // Off the ledges, after a charge say: back up on foot.
    else if (!from || !this.flee(a, from, 9)) a.until = this.host.ticks + ticks(4);
  }

  // ---- Not to be bothered
  /** Counts how long somebody has stood too near one of those that mind. */
  private crowd(a: Animal, now: number) {
    if (
      !a.k.temper ||
      a.look === YOUNG ||
      a.mad ||
      now < a.calm ||
      this.away(a) ||
      (a.act[0] === CHARGE && a.at.rest < 0)
    )
      return;
    let who: Player | null = null;
    let near = a.k.temper.near;
    for (const p of this.people) {
      const b = p.body;
      const d = Math.hypot(b.x - a.at.x, b.z - a.at.z);
      if (d < near && Math.abs(b.y - a.at.y) < 3 && !jumper(p).air && jumper(p).ate?.k !== REEK) {
        near = d;
        who = p;
      }
    }
    a.crowded = who ? a.crowded + THINK : Math.max(0, a.crowded - THINK);
    if (who && a.crowded >= 40) this.warn(a, who);
  }
  /** Head down at them. They have until it has finished pawing the ground to be somewhere else. */
  private warn(a: Animal, p: Player, went = 0) {
    const { temper } = a.k;
    if (!temper || a.mad || this.away(a) || a.h.all.some(o => o !== a && o.mad)) return false;
    a.crowded = 0;
    this.face(a, WARN, p.body.x, p.body.z, 9);
    a.mad = { p, at: a.act[1] + ticks(temper.warns * (went ? 0.75 : 1)), went };
    return true;
  }
  private rage(a: Animal, now: number) {
    const m = a.mad!;
    const b = m.p.body;
    const dx = b.x - a.at.x;
    const dz = b.z - a.at.z;
    const d = Math.hypot(dx, dz);
    if (a.act[0] === CHARGE) {
      if (a.at.rest < 0.7) return;
      a.mad = null;
      a.calm = now + ticks(3.5);
      if (m.went < 2 && m.p.alive && d < 13 && Math.abs(b.y - a.at.y) < 3 && this.warn(a, m.p, m.went)) return;
      if (a.k.life !== 'crag') {
        const p = beside(this.land, a.k.needs, a.h, 5, this.rnd);
        if (p) this.send(a, GO, p, 4, 20);
      }
      return;
    }
    if (now < m.at) return;
    a.mad = null;
    a.calm = now + ticks(3);
    if (!m.p.alive || d > 34 || d < 0.3 || jumper(m.p).air || jumper(m.p).ate?.k === REEK) {
      a.until = now;
      return;
    }
    // Straight at where they are now and on past it, as it can't stop.
    this.from(a);
    const far = d + 7;
    const end = this.straight(
      { ...a.k.needs, wide: 0 },
      spot.x,
      spot.z,
      spot.x + (dx / d) * far,
      spot.z + (dz / d) * far,
    );
    if (!end || Math.hypot(end[0] / 10 - spot.x, end[1] / 10 - spot.z) < 2.5) {
      a.until = now;
      return;
    }
    this.set(a, CHARGE, end, 1);
    a.mad = { p: m.p, at: 0, went: m.went + 1 };
  }
  /** Whoever is in the way of one that is running goes flying. It never puts anyone out. */
  private trample(a: Animal) {
    const [l, w, h] = a.k.size;
    const toss = a.k.temper!.toss * (a.act[0] === CHARGE ? 1 : 0.7);
    for (const p of this.people) {
      const b = jumper(p);
      const x = b.x - a.at.x;
      const z = b.z - a.at.z;
      const along = x * a.at.dx + z * a.at.dz;
      const across = x * -a.at.dz + z * a.at.dx;
      if (
        along < -l / 2 - 0.3 ||
        along > l / 2 + 0.9 ||
        Math.abs(across) > w / 2 + 0.55 ||
        b.y > a.at.y + h ||
        b.y < a.at.y - 1.6 ||
        !this.loose(p)
      )
        continue;
      const side = across < 0 ? -1 : 1;
      this.fling(p, a.at.dx * 0.86 - a.at.dz * side * 0.5, a.at.dz * 0.86 + a.at.dx * side * 0.5, toss, toss * 0.62);
    }
  }
  /** Whether they can be thrown: on their own two feet, and not still flying from the last time. */
  loose(p: Player): boolean {
    const b = jumper(p);
    return (
      p.alive &&
      this.host.ticks >= (this.thrown.get(p.id) ?? 0) &&
      !b.air &&
      !b.ride &&
      !b.rail &&
      !b.seat &&
      !b.drive &&
      !b.swim &&
      b.ate?.k !== STUCK
    );
  }
  /** Up and away, at `out` metres a second that way and `up` up. */
  fling(p: Player, dx: number, dz: number, out: number, up: number) {
    const b = p.body;
    b.vx = dx * out;
    b.vz = dz * out;
    b.vy = up;
    b.ground = b.climb = false;
    delete b.glide;
    this.thrown.set(p.id, this.host.ticks + 50);
  }

  // ---- Thieves
  private prowl(h: Herd, now: number) {
    const a = h.all[0];
    if (a.load || a.quest || now < a.until) return;
    let best: Place | null = null;
    let near = NOSE;
    if (h.hoard < HOARD && now > ticks(12)) {
      for (const f of this.host.finds()) {
        const [x, y, z] = f.p;
        const d = Math.hypot(x - a.at.x, z - a.at.z) + (f.kind === 'paint' ? 12 : 0);
        if (
          d < near &&
          Math.abs(floorAt(this.land, x, z) - y) < 0.6 &&
          Math.hypot(x - h.den!.x, z - h.den!.z) > 4 &&
          this.people.every(p => Math.hypot(p.body.x - x, p.body.z - z) > 7)
        ) {
          near = d;
          best = { x, z };
        }
      }
    }
    if (best && this.send(a, GO, best, 1.2)) {
      a.quest = best;
      return;
    }
    if (best) a.until = now + ticks(6);
    else this.pass(h, now);
  }
  private steal(a: Animal, now: number) {
    if (a.at.rest < 0 || now < a.act[1]) return;
    const { h } = a;
    if (a.quest) {
      const at = a.quest;
      a.quest = null;
      if (Math.hypot(at.x - a.at.x, at.z - a.at.z) > 1.4) return;
      for (const f of this.host.finds()) {
        if (Math.hypot(f.p[0] - at.x, f.p[2] - at.z) < 1.5 && Math.abs(f.p[1] - a.at.y) < 1.2) {
          f.take();
          a.load = { kind: f.kind, n: f.n };
          if (!this.send(a, BOLT, h.den!, 1, 14)) this.flee(a, at, 14);
          return;
        }
      }
      return;
    }
    // Home with it, onto the heap.
    const n = h.hoard++;
    const turn = n * 2.4;
    const d = Math.hypot(h.den!.x - a.at.x, h.den!.z - a.at.z) < 3 ? 1.5 : 0;
    const x = a.at.x + Math.cos(turn) * d;
    const z = a.at.z + Math.sin(turn) * d;
    this.shed(a, Math.abs(floorAt(this.land, x, z) - a.at.y) < 0.6 ? { x, z } : a.at);
    a.until = now + ticks(this.span(14, 30));
  }
  private shed(a: Animal, at: Place) {
    if (a.load) this.host.lay(a.load.kind, [at.x, floorAt(this.land, at.x, at.z), at.z], a.load.n);
    a.load = null;
  }

  // ---- Paint, and noise
  /** How far along a ball's way this tick the first animal in it is. */
  blocks(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number | null {
    let near: number | null = null;
    for (const a of this.all) {
      if (a.under) continue;
      const f = meets(a.at, a.k, a.look === YOUNG ? 0.6 : 1, ox, oy, oz, dx, dy, dz);
      if (f !== null && (near === null || f < near)) {
        near = f;
        this.met = a;
      }
    }
    return near;
  }
  hit(by: Player, at: readonly [number, number, number]) {
    const a = this.met;
    if (a) {
      this.stain(a, by, at[0], at[1], at[2]);
      this.sting(a, by);
      this.host.did(by, 'animal', a.i);
    }
  }
  /** Its coat keeps the paint, where it landed. */
  private stain(a: Animal, by: Player, x: number, y: number, z: number) {
    const [l, w, h] = a.k.size;
    const k = a.look === YOUNG ? 0.6 : 1;
    const rx = x - a.at.x;
    const rz = z - a.at.z;
    const along = clamp(-(rx * a.at.dx + rz * a.at.dz) / (l * k), -0.5, 0.5);
    const across = clamp((rx * -a.at.dz + rz * a.at.dx) / (w * k), -0.5, 0.5);
    const up = clamp((y - a.at.y) / (h * k) - 0.5, -0.5, 0.5);
    const c = this.host.teams ? by.team : by.color;
    const side = up > 0.4 ? 2 : Math.abs(along) > 0.46 ? (along < 0 ? 4 : 3) : across < 0 ? 0 : 1;
    const u = Math.round((along + 0.5) * 15);
    const v = Math.round(((side === 2 ? across : up) + 0.5) * 15);
    const coat = this.coat[a.i];
    const most = a.k.temper ? COAT : FEW;
    const n = c + 32 * (side + 8 * (u + 16 * v));
    this.coat[a.i] = coat.length < most ? [...coat, n] : coat.with(Math.floor(this.rnd() * most), n);
  }
  /** Splatted: the big ones turn on whoever did it, and anything else is off. */
  private sting(a: Animal, by: Player) {
    const b = by.body;
    const { h, k } = a;
    if (a.load) {
      this.shed(a, a.at);
      this.flee(a, b, 14, 0);
      return;
    }
    a.quest = null;
    if (this.away(a) || a.mad) return;
    const cross = !!k.temper && a.look !== YOUNG && Math.hypot(b.x - a.at.x, b.z - a.at.z) < 30 && this.warn(a, by);
    if (k.life === 'soar') return;
    if (k.life === 'cave') return this.pour(h, this.host.ticks);
    if (k.life === 'crag') {
      for (const o of h.all) {
        if (o !== a && !this.away(o) && !o.mad) this.spring(h, o, 3, b);
      }
      if (!cross) this.spring(h, a, 3, b);
      return;
    }
    if (k.life === 'shore') return this.launch(h, b);
    if (k.rolls || k.life === 'burrow' || k.life === 'thief') {
      this.flee(a, b, 14, 0);
      return;
    }
    h.calm = 0;
    this.scatter(h, b, BOLT, null);
  }
  /** A shot, a grenade going off, or paint coming down beside them. */
  noise(x: number, z: number, far: number) {
    for (const h of this.herds) {
      const { k } = h;
      const now = this.host.ticks;
      if (now < h.calm || Math.abs(h.x - x) > far + 20 || Math.abs(h.z - z) > far + 20 || k.life === 'soar') continue;
      let near = Infinity;
      for (const a of h.all) {
        if (!a.under) near = Math.min(near, Math.hypot(a.at.x - x, a.at.z - z));
      }
      // The braver a kind is, the nearer it has to be.
      const nerve = k.temper ? 0.3 : k.name === 'cow' ? 0.35 : k.life === 'cave' ? 0.5 : 1;
      if (near <= far * nerve) this.alarm(h, x, z, now);
    }
  }
  /** Whatever a kind does when it wants nothing but to be somewhere else. */
  private alarm(h: Herd, x: number, z: number, now: number) {
    const { k } = h;
    if (k.life === 'cave') this.pour(h, now);
    else if (k.life === 'shore') this.launch(h, { x, z });
    else if (k.life === 'crag') {
      h.calm = now + 90;
      for (const a of h.all) {
        if (!this.away(a) && !a.mad) this.spring(h, a, 2, { x, z });
      }
    } else if (k.life === 'burrow') {
      h.calm = now + 60;
      for (const a of h.all) {
        if (!a.under && a.act[0] !== HIDE) {
          if (k.name === 'crab') this.sink(a, 4, this.rnd() * 10);
          else if (!this.send(a, HIDE, h.den!, 4, this.rnd() * 10)) this.flee(a, { x, z }, 10);
        }
      }
    } else if (k.life !== 'thief') this.scatter(h, { x, z }, BOLT, null);
  }
  shot(x: number, z: number) {
    this.noise(x, z, SHOT);
  }
  boom(by: Player, [x, y, z]: readonly [number, number, number], reach: number) {
    for (const a of this.all) {
      if (a.under) continue;
      const dx = a.at.x - x;
      const dy = a.at.y + a.k.size[2] / 2 - y;
      const dz = a.at.z - z;
      const d = Math.hypot(dx, dy, dz);
      if (d > reach * 0.85) continue;
      for (let i = 0; i < 3; i++)
        this.stain(
          a,
          by,
          a.at.x - dx * 0.5 + this.rnd() * 1.6 - 0.8,
          a.at.y + this.rnd() * a.k.size[2],
          a.at.z - dz * 0.5 + this.rnd() * 1.6 - 0.8,
        );
      this.sting(a, by);
    }
    this.noise(x, z, BANG);
  }
  landed(x: number, y: number, z: number) {
    for (const h of this.herds) {
      if (
        this.host.ticks >= h.calm &&
        Math.abs(h.x - x) < 40 &&
        Math.abs(h.z - z) < 40 &&
        h.all.some(a => !a.under && Math.hypot(a.at.x - x, a.at.y - y, a.at.z - z) < 2.5)
      )
        this.noise(x, z, 6);
    }
  }
  /** Somebody has gone out there. */
  fallen(x: number, z: number) {
    for (const h of this.herds) {
      if (h.k.name === 'condor') {
        h.tempt = { x, z };
        this.circle(h, x, z, floorAt(this.land, x, z) + 24);
        h.move = this.host.ticks + ticks(WAKE);
      }
      const a = h.all[0];
      if (h.k.life === 'thief' && !a.load && !a.quest && h.hoard < HOARD && Math.hypot(a.at.x - x, a.at.z - z) < 60) {
        const to = { x, z };
        if (this.send(a, GO, to, 1.5, 70)) a.quest = to;
      }
    }
  }
  /** Which way a robot had better go to be out of the way of one that is coming, or null if none is. */
  dodge(p: Player): Place | null {
    if (!this.tempers.length) return null;
    const b = p.body;
    for (let i = 0; i < this.tempers.length; i++) {
      const a = this.tempers[i];
      const act = a.act[0];
      if ((act !== WARN && act !== CHARGE) || Math.abs(a.at.x - b.x) > 24 || Math.abs(a.at.z - b.z) > 24) continue;
      const x = b.x - a.at.x;
      const z = b.z - a.at.z;
      const d = Math.hypot(x, z) || 1;
      // Pawing the ground at them: back off. Running at them: aside.
      if (act === WARN && a.mad?.p === p && d < 14) return { x: x / d, z: z / d };
      if (a.at.v < 4 || a.at.off) continue;
      const along = x * a.at.dx + z * a.at.dz;
      const across = x * -a.at.dz + z * a.at.dx;
      if (along > -1 && along < 16 && Math.abs(across) < a.k.size[1] / 2 + 1.7) {
        const s = across < 0 ? -1 : 1;
        return { x: -a.at.dz * s, z: a.at.dx * s };
      }
    }
    return null;
  }
}
