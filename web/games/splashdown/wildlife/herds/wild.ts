// All the animals of a match and the ground they are on, and how one of them is set to do something. What makes them do
// it is in the other files here, each of which is handed this.
import { TICK } from '../../../../shared/protocol.ts';
import type { Player } from '../../fight/players.ts';
import { STUCK } from '../../forage/plants.ts';
import type { Kind as Find } from '../../gear.ts';
import { jumper, type Host } from '../../parts.ts';
import { onto } from '../../tempest/slide.ts';
import { gap, type Perch, type Place } from '../haunts.ts';
import type { Home, Kind } from '../kinds.ts';
import { landOf, route, tenths, walks, type Land, type Needs } from '../land.ts';
import {
  BALL,
  BOLT,
  FLY,
  HIDE,
  LEAP,
  LOOK,
  SOAR,
  SWARM,
  lasts,
  newAt,
  ticks,
  where,
  yawTo,
  type Act,
  type At,
} from '../way.ts';

/** Ticks before anything an animal decides begins, so that word of it is everywhere by then. */
export const REACT = 7;
/** Each herd thinks once in this many ticks. */
export const THINK = 10;

export type Animal = {
  i: number;
  k: Kind;
  h: Herd;
  look: number;
  act: Act;
  at: At;
  /** What it was at before that, and still is until shortly before that begins. */
  was: Act;
  /** When it has got there and had enough of it. */
  until: number;
  /** How long somebody has been too near it, in ticks, and when it will next mind that. */
  crowded: number;
  calm: number;
  /** Whom it is about to go for, when, and how often it has. */
  mad: { p: Player; at: number; went: number } | null;
  /** What it carries off, and what it is after. */
  load: { kind: Find; n: number } | null;
  quest: Place | null;
  /** In its hole. */
  under: boolean;
  /** The act for which `at` was last worked out, so that those who only stand there needn't be again. */
  placed?: Act;
  /** Where it was, in a place of its own: on the shore and in the water, on its perch, under its roof. */
  dry?: Place;
  deep?: Place;
  perch?: Perch;
};
export type Herd = {
  k: Kind;
  home: Home;
  all: Animal[];
  /** Where they are grazing now, and when they next go on. */
  x: number;
  z: number;
  move: number;
  /** Ticks somebody has been standing there watching them, and when they can next all be sent off. */
  watched: number;
  calm: number;
  den: Place | null;
  out: number[];
  roosts: Perch[];
  crags: Place[];
  hoard: number;
  tempt: Place | null;
  /** When it gets wind of the great wave, and where its home is while that is about and it has gone uphill. */
  heed?: number;
  low?: Home;
};
/** Whoever is nearest to a herd, how far off they seem, and to which of it. */
export type Threat = { p: Player; d: number; a: Animal };

/** Seconds and ticks to go on for, or to wait first. */
type When = { stays: number; late?: number };

/** What an animal is at that has to be worked out anew each tick, even once it has got there. */
const RESTLESS: ReadonlySet<number> = new Set([SOAR, SWARM, FLY, LEAP]);

/** Running, with more than that many seconds of it to go. */
export const bolting = (a: Animal, left = 0) => a.act[0] === BOLT && a.at.rest < -left;
/** Looking somewhere already, near enough. */
export const watches = (a: Animal, to: Place, slack: number) =>
  a.act[0] === LOOK && Math.abs(Math.sin((yawTo(to.x - a.at.x, to.z - a.at.z) - a.act[4]) / 200)) < slack;
/** It has something else on its mind. */
export const busy = (a: Animal) => !!(a.mad || a.load || a.quest);
export const hidden = (a: Animal) => a.under || a.act[0] === HIDE;
export const balled = (a: Animal) => a.act[0] === BALL;

export class Wild {
  readonly host: Host;
  readonly rnd: () => number;
  land: Land;
  readonly herds: Herd[] = [];
  readonly all: Animal[] = [];
  /** Those of them that mind being bothered: only these ever go for anyone. */
  readonly tempers: Animal[] = [];
  readonly coat: number[][] = [];
  readonly dens: number[] = [];
  /** Those who are about on foot, or near enough to it to matter. */
  about: readonly Player[] = [];
  /** Where one will be when it next does something. */
  readonly spot: At = newAt();
  /** When each person was last thrown. */
  private readonly thrown = new Map<number, number>();

  constructor(host: Host) {
    this.host = host;
    this.rnd = host.rnd;
    this.land = landOf(host.world);
  }

  span(low: number, high: number) {
    return low + this.rnd() * (high - low);
  }

  /** How far off the ground something it ate has one of them (forage/beasts.ts), in metres. */
  lift: (i: number, tick: number) => number = () => 0;
  /**
   * What everybody is told it is doing. What it has a mind to do later is kept until just before it begins, or it would
   * be seen to skip ahead to where that sets off from.
   */
  told(a: Animal): Act {
    return this.host.ticks < a.act[1] - REACT ? a.was : a.act;
  }
  /** Whether it stands where it did, so that nothing about where it is has to be worked out. */
  private stands(a: Animal, tick: number): boolean {
    return (
      a.placed === a.act &&
      a.at.rest > 0 &&
      tick >= a.act[1] - REACT &&
      !RESTLESS.has(a.act[0]) &&
      !this.host.world.high &&
      !this.lift(a.i, tick)
    );
  }
  place(a: Animal, tick: number) {
    if (this.stands(a, tick)) {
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
   * Works out in `spot` where it will be when it begins on whatever is next, `late` ticks after everyone has had word
   * of it, and gives that tick.
   */
  from(a: Animal, late = 0): number {
    const { land, host, spot } = this;
    const t = host.ticks + REACT + Math.round(late);
    where(land, a.k.needs, a.k.pace, this.told(a), a.i, t, spot);
    onto(host.world, spot);
    spot.x = tenths(spot.x) / 10;
    spot.z = tenths(spot.z) / 10;
    return t;
  }
  /**
   * Sets it doing something from where it is then, `more` being what follows in the act, and `stays` how many seconds
   * it is content with that once there.
   */
  set(a: Animal, act: number, more: readonly number[], stays: number, late = 0) {
    const t = this.from(a, late);
    a.was = this.told(a);
    a.act = [act, t, tenths(this.spot.x), tenths(this.spot.z), ...more];
    a.until = t + ticks(lasts(a.k.pace, a.act) + stays);
    a.under = false;
  }
  face(a: Animal, act: number, to: Place, stays: number, late = 0) {
    this.from(a, late);
    this.set(a, act, [yawTo(to.x - this.spot.x, to.z - this.spot.z)], stays, late);
  }
  /** On its way somewhere, by whatever way there is. False if there is none. */
  send(a: Animal, act: number, to: Place, stays: number, late = 0): boolean {
    const { spot } = this;
    this.from(a, late);
    const way = route(this.land, a.k.needs, spot.x, spot.z, tenths(to.x) / 10, tenths(to.z) / 10);
    if (!way) return false;
    this.set(a, act, way.map(tenths), stays, late);
    return true;
  }
  /** As far as it can go straight that way. */
  dash(a: Animal, act: number, to: Place, { stays, late = 0 }: When): boolean {
    const { spot } = this;
    this.from(a, late);
    const way = this.straight(a.k.needs, spot, to);
    if (!way || Math.hypot(way[0] / 10 - spot.x, way[1] / 10 - spot.z) < 1) return false;
    this.set(a, act, way, stays, late);
    return true;
  }
  /**
   * Where it gets to going straight from one place toward another, in tenths of a metre, or null if it can't set off.
   */
  straight(n: Needs, from: Place, to: Place): [x: number, z: number] | null {
    const { x: x0, z: z0 } = from;
    const d = gap(to, from) || 1;
    // Rounded, it may clip a corner that the way itself did not, and then it stops a little shorter.
    for (let f = walks(this.land, n, x0, z0, to.x, to.z), go = 0; go < 4 && f > 0; go++, f -= 0.35 / d) {
      const x = tenths(x0 + (to.x - x0) * f);
      const z = tenths(z0 + (to.z - z0) * f);
      if (walks(this.land, n, x0, z0, x / 10, z / 10) === 1) return [x, z];
    }
    return null;
  }
  /** One by itself, this way and that, away from somewhere. */
  flee(a: Animal, from: Place, far: number, late = this.rnd() * 6): boolean {
    this.from(a, late);
    const at: Place = { x: this.spot.x, z: this.spot.z };
    const away = Math.atan2(at.x - from.x, at.z - from.z);
    const { needs } = a.k;
    for (const turn of [this.rnd() - 0.5, 0.8, -0.8, 1.5, -1.5, 2.4, -2.4]) {
      const mid = this.straight(needs, at, ahead(at, away + turn, far));
      if (!mid) continue;
      const corner: Place = { x: mid[0] / 10, z: mid[1] / 10 };
      if (gap(corner, at) < 3.5) continue;
      const end = this.straight(needs, corner, onward(corner, away + turn - Math.sign(turn || 1) * 0.9, far));
      const goesOn = end && Math.hypot(end[0] / 10 - corner.x, end[1] / 10 - corner.z) > 2;
      this.set(a, BOLT, goesOn ? [...mid, ...end] : mid, this.span(2, 4), late);
      return true;
    }
    return false;
  }
  /** In the air, or on its way there: nothing else can be asked of it until it is down. */
  away(a: Animal): boolean {
    return (a.act[0] === FLY || a.act[0] === SWARM || a.act[0] === LEAP) && this.host.ticks < a.until;
  }

  /** Whether they can be thrown: on their own two feet, and not still flying from the last time. */
  loose(p: Player): boolean {
    const b = jumper(p);
    const carried = b.air || b.ride || b.rail || b.seat || b.drive || b.swim;
    return p.alive && this.host.ticks >= (this.thrown.get(p.id) ?? 0) && !carried && b.ate?.k !== STUCK;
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
}
const ahead = (at: Place, yaw: number, far: number): Place => ({
  x: at.x + Math.sin(yaw) * far,
  z: at.z + Math.cos(yaw) * far,
});
/** The second stretch of a flight is shorter than the first. */
const onward = (at: Place, yaw: number, far: number): Place => ({
  x: at.x + Math.sin(yaw) * far * 0.7,
  z: at.z + Math.cos(yaw) * far * 0.7,
});
