// The island's people of one match as the server keeps them: who they are, what each is at, and how they are set to
// something else. What makes them choose it is in the files beside this one.
import { ticks } from '../../../engine/numbers.ts';
import type { World } from '../../../engine/world.ts';
import { seeded } from '../../../kit/math.ts';
import type { Kind } from '../gear.ts';
import type { Host, Spot } from '../parts.ts';
import { dayAt } from '../skies/today.ts';
import { strew } from '../toys/toy.ts';
import {
  DOWN,
  DUCK,
  GONE,
  HOVER,
  NAP,
  RISE,
  RUN,
  Trail,
  WALK,
  WORK,
  crew,
  here,
  lasts,
  newAt,
  there,
  where,
  type Act,
  type At,
} from './act.ts';
import { straight, type Lie } from './ground.ts';
import { way } from './way.ts';
import type { Busy, Site } from './homes.ts';
import { linesOf, type Cue } from './lines.ts';
import { lumpsOf } from './lumps.ts';
import { FOLK, type Person } from './people.ts';

/** Ticks before what they decide begins, so that word of it is everywhere by then, and between two thoughts. */
export const REACT = 6;
export const THINK = 10;

/** Something they would like done, or have to swap. */
export type Offer = {
  /** Which of FAVOURS, or SWAPS. */
  favour: number;
  /** What they give for it. */
  kind: Kind;
  /** The balls in it, if somebody handed it over. */
  n?: number;
  at: Spot;
  on: number;
  has: number;
};
/** What somebody is doing for one of them. */
export type Errand = {
  asker: Folk;
  offer: Offer;
  stage: number;
  /** For how many ticks they have kept still for it. */
  still: number;
  /** When word of it goes. */
  till: number;
};
/** How far they have got with going away for good. */
export const STAYS = 0;
export const PACKING = 1;
export const SETTING_OFF = 2;
export const LEAVING = 3;

export type Folk = {
  i: number;
  /** Which of FOLK they are. */
  who: number;
  person: Person;
  home: Site;
  act: Act;
  was: Act;
  at: At;
  /** Done with what they are at, by then. */
  until: number;
  trail: Trail;
  crew: At[];
  coat: readonly number[];
  dries: number;
  /** Until when they are cross with each person, by id. */
  cross: Map<number, number>;
  angry: number;
  /** When paint last came near, and how many times it has lately. */
  shy: number;
  scares: number;
  offer: Offer | null;
  next: number;
  /** When they last said something, and what they said, with the tick of it. */
  said: number;
  line: readonly [number, number];
  called: number;
  going: number;
  /** They have run from the wave, or know of it by then. */
  fled: boolean;
  heed: number;
  /**
   * Ways up from the wave found before they need them, in the order they would be tried, for as long as they go on with
   * `act`.
   */
  ways?: {
    act: Act;
    done: boolean;
    all: { from: Spot; to: Spot; corners: Spot[] | null; lie: Lie }[];
  };
  /** Not in bed until then. */
  up: number;
  dodged: number;
  /** What they are handing over, to whom, and when they let go of it. */
  gift: { to: number; at: number; offer: Offer } | null;
};

type Flat = { x: number; z: number };
export const apart = (a: Flat, b: Flat) => Math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);
/** Which way somebody at `a` faces to look at `b`. */
export const yawTo = (a: Flat, b: Flat) => Math.atan2(a.x - b.x, a.z - b.z);

export class Village {
  readonly host: Host;
  readonly world: World;
  /**
   * From where the toys have come to stand, which is never the same twice. Not a roll of the match's own dice, so
   * whatever else those are for comes out as it would without them.
   */
  readonly rnd: () => number;
  readonly night: boolean;
  readonly all: Folk[] = [];
  /** Told.who. */
  who: number[] = [];
  /** What each person is on, by id, and whom G is for where they are. */
  readonly errands = new Map<number, Errand>();
  readonly talks = new Map<number, number>();
  /** Where one of them will be, as `soon` last worked it out. */
  readonly spot = newAt();
  private readonly sky: readonly [number, number];

  constructor(host: Host, sky: readonly [number, number], room: readonly Busy[]) {
    this.host = host;
    this.world = host.world;
    this.sky = sky;
    this.rnd = seeded(
      room.reduce((a, b) => (a * 31 + Math.round(b.x * 10) * 7 + Math.round(b.z * 10)) % 2147483647, 7) + 2147483647,
    );
    this.night = this.day().hour === 'night';
  }

  day() {
    return dayAt([...this.sky] as [number, number], this.host.left);
  }
  span(a: number, b: number): number {
    return a + this.rnd() * (b - a);
  }
  some<T>(l: readonly T[]): T {
    return l[Math.floor(this.rnd() * l.length)];
  }
  /** That many seconds from now. */
  after(seconds: number): number {
    return this.host.ticks + ticks(seconds);
  }

  /** Somebody new, at home. */
  moveIn(who: number, home: Site) {
    const { all, world } = this;
    const person = FOLK[who];
    // They come to work from somewhere about the place, so that whoever is with them has a way to be on.
    const from = home.yard.find(q => apart(q, home.work) > 4.5 && straight(world, q, home.work)) ?? home.work;
    const act = there(WORK, -600, WALK, home.work.yaw, from, [home.work]);
    const f: Folk = {
      i: all.length,
      who,
      person,
      home,
      act,
      was: act,
      at: newAt(),
      until: ticks(this.span(6, 20)),
      trail: new Trail(6),
      crew: [],
      coat: [],
      dries: 0,
      cross: new Map(),
      angry: 0,
      shy: -9999,
      scares: 0,
      offer: null,
      next: 0,
      said: -9999,
      line: [0, -9999],
      called: -9999,
      going: STAYS,
      fled: false,
      heed: 0,
      up: 0,
      dodged: 0,
      gift: null,
    };
    where(world, person.pace, act, 0, f.at);
    f.trail.from(f.at, f.at.yaw, act);
    if (person.with) crew(person.with, !!person.beside, f.trail, f.at, f.crew);
    all.push(f);
  }
  /** Sets out what of theirs is in the way. */
  litter() {
    const { all } = this;
    strew(
      this.world,
      lumpsOf(this.who, this.night, i => all[i].act[0] === RISE || all[i].act[0] === GONE),
    );
  }

  // ---- What they are at
  /** Moves one of them on to where they are now, and whoever is with them. */
  moves(f: Folk) {
    const { person } = f;
    const now = this.host.ticks;
    where(this.world, person.pace, this.told(f, now), now, f.at);
    if (person.with) {
      f.trail.add(f.at);
      crew(person.with, !!person.beside, f.trail, f.at, f.crew);
    }
  }
  told(f: Folk, tick: number): Act {
    return tick < f.act[1] ? f.was : f.act;
  }
  /** The tick by which word of what is next is everywhere, with where they will be then in `spot`. */
  soon(f: Folk): number {
    const tick = this.host.ticks + REACT;
    where(this.world, f.person.pace, this.told(f, tick), tick, this.spot);
    return tick;
  }
  begin(f: Folk, act: Act, stays: number) {
    f.was = this.told(f, this.host.ticks);
    f.act = act;
    f.until = act[1] + ticks(lasts(f.person.pace, act) + stays);
    if (act[0] === RISE || act[0] === GONE) this.litter();
  }
  /** Something to do right there. */
  stop(f: Folk, what: number, yaw: number, stays: number) {
    const tick = this.soon(f);
    this.begin(f, here(what, tick, this.spot, yaw), stays);
  }
  /** The same, of what goes on until the tick that comes last (act.ts), or for good. */
  stopForNow(f: Folk, what: number) {
    this.begin(f, [...here(what, this.soon(f), this.spot, f.at.yaw), 0], 1e5);
  }
  /** Something to do over there, if there is a way. */
  go(f: Folk, what: number, pace: number, to: Spot, yaw: number, stays: number): boolean {
    const tick = this.soon(f);
    const { x, y, z } = this.spot;
    const from = { x, y, z };
    if (apart(from, to) < 0.3) {
      this.begin(f, here(what, tick, from, yaw), stays);
      return true;
    }
    const corners = way(this.world, from, to);
    if (!corners) return false;
    this.begin(f, there(what, tick, pace, yaw, from, corners), stays);
    return true;
  }
  asleep(f: Folk): boolean {
    return this.night && f.act[0] === NAP && apart(f.at, f.home.bed) < 0.6;
  }

  // ---- What they say
  /** One of theirs for that, unless they have only just said something and this can wait. */
  say(f: Folk, cue: Cue, n = -1, now = false) {
    const { ticks: tick } = this.host;
    if (!now && tick - f.said < ticks(3.5)) return;
    const lines = n < 0 ? linesOf(f.who, cue).length : 1;
    if (!lines) return;
    f.said = tick;
    f.line = [cue * 64 + (n < 0 ? Math.floor(this.rnd() * lines) : n), tick];
  }
}

/** In the air, or on their way out: past asking. */
export const isAway = (f: Folk) => f.going > STAYS || f.act[0] === HOVER;
const isRunning = (f: Folk) => f.act[2] === RUN && f.at.rest < 0;
/** On their feet, or in bed, and able to talk. */
export const canTalk = (f: Folk) => !isAway(f) && f.act[0] !== DUCK && f.act[0] !== DOWN && !isRunning(f);
