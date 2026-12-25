// The server's side of the small animals that take to people: who is with whom, what each has made up its mind to do,
// and the one thing that each is good at. Where one goes from there every browser works out for itself, and so does
// this (go.ts).
import { isRobot } from '../../../kit/robots.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Player } from '../fight/players.ts';
import { ticks } from '../../../engine/numbers.ts';
import { sees } from '../../../engine/world.ts';
import { marksOf } from '../chests/hoard.ts';
import { inTheWay } from '../railway/line.ts';
import { CRAFT, type Drive } from '../fleet/drive.ts';
import type { Kind as Find } from '../gear.ts';
import { jumper, type Host, type Part, type Spot } from '../parts.ts';
import { dreadOf } from '../tempest/great.ts';
import type { Herds } from '../wildlife/herds.ts';
import { strew } from '../toys/toy.ts';
import { cellAt, can, landOf, route, type Needs } from '../wildlife/land.ts';
import { ABOARD, BRACES, GROUND, follows, go, newLead, newPal, put, type Lead, type Pal } from './go.ts';
import { CRAB, DOG, DUCK, FOX, KID, KINDS, PARROT, PIGLET, RACCOON } from './kinds.ts';
import { deal, type Dealt, type Taken } from './place.ts';
import { postsAt, seatIn } from './scenes.ts';
import { rideIn, ridesIn } from './seats.ts';
import { carNo, caught, frameOf, placeIn, placesIn } from './train.ts';
import {
  AWAY,
  BUTT,
  COWER,
  GLAD,
  HEEL,
  PATS,
  POINT,
  REACH,
  RIDE,
  ROOT,
  STAY,
  WAIT,
  WAY,
  tenth,
  voiceOf,
  SHOT,
  BOOM,
  CREAK,
  type Act,
  type Told,
} from './told.ts';

/** Seconds it is glad for, once it has somebody, and once it has been patted. */
const GLADS = 1.7;
const PATTED = 1.3;
/** Seconds one stays by somebody who is out, and then how long it takes over going home before it is there. */
const MOURNS = [28, 40] as const;
const HOMEWARD = 9;
/**
 * How far off one that has lost its person turns up again, in metres, how long that takes at the least, in seconds, and
 * how long it looks for somewhere nobody sees before it settles for far away.
 */
const TURNS_UP = [13, 28] as const;
const LOST = 2.2;
const SETTLES = 14;
const FAR = 44;
/** As far as anybody would notice one coming or going, and how near one behind them has to be for that, in metres. */
const NOTICED = 66;
const BACKS = 11;
/**
 * The most of them that robots have between them, how near one has to come by, in metres, and how likely it is to stop
 * for one each second then.
 */
const ROBOTS = 2;
const PASSES = 3.4;
const FANCIES = 0.2;
/**
 * The dog: how near somebody or something hidden is, in metres, how long before it is sure of them, how long it points,
 * and how long until the next time, in seconds.
 */
const NOSE = 14;
const SURE = 2.2;
const POINTS = 4.2;
const NEXT_POINT = 13;
/** The piglet: how near whatever it smells is, how long it roots for it, and how long until the next time. */
const SNOUT = 11;
const ROOTS = 6.5;
const NEXT_ROOT = 24;
/**
 * The goat: how close behind its person somebody has to come, how near it has to get to them, how fast they go off,
 * along and up, and how long until the next time.
 */
const CROWDS = 2.7;
const BUTTS = 0.95;
const SENDS = [6.4, 4.1] as const;
const NEXT_BUTT = 9;
/** The fox: how far off it hears somebody running, or shooting. */
const HEARS = 24;
const LOUD = 3.4;
/** The raccoon: seconds between one errand and the next, and what it brings back, by how likely. */
const ERRANDS = [65, 105] as const;
const BRINGS: readonly (readonly [Find, number])[] = [
  ['paint', 7],
  ['grenades', 1.2],
  ['smoke', 1],
  ['duck', 1],
  ['pad', 0.8],
  ['slingshot', 0.5],
  ['boots', 0.5],
  ['smock', 0.5],
];
/** The parrot: how far off it hears, how long it remembers, and how long between saying it and saying it again. */
const EARSHOT = 42;
const REMEMBERS = 45;
const REPEATS = [8, 15] as const;
/**
 * How near a twister or an avalanche has to be for one to lie down flat, if nobody it knows is running from it, in
 * metres.
 */
const FEARS = 26;
/** What one needs of the ground to come and go by itself. */
const FEET: Needs = { wide: 0, tall: 8, step: 0.62, wade: 0.3, rails: true };
const FINS: Needs = { ...FEET, float: 0.4 };

type One = {
  n: number;
  s: Dealt;
  pal: Pal;
  home: { x: number; y: number; z: number; yaw: number };
  /** Whom it is with, or 0. */
  by: number;
  act: Act;
  wet: number;
  sign: readonly [number, number];
  /** Somebody has been kind to it, this match. */
  met: boolean;
  /** When it does whatever is next, and when it last had them. */
  till: number;
  next: number;
  gone: number;
  sniffed: Map<number, number>;
  pointed: Set<number>;
  heard: readonly [what: number, at: number];
  brings: Find | null;
  owes: boolean;
};

/** `taken` is whatever else has been put about for this match, and `only` which kinds there may be. */
export const pals = (
  h: Host,
  taken: readonly Taken[] = [],
  wild?: Herds,
  only?: readonly number[],
): Part & { readonly all: readonly One[]; take(p: Player, o: One): void } => {
  const w = h.world;
  const land = landOf(w);
  const rnd = h.rnd;
  const chests = marksOf(w, 'chest');
  const opened = new Set<number>();
  const leads = new Map<number, Lead>();
  const offered = new Map<number, number>();
  const all: One[] = deal(w, rnd, taken, only).map((s, n) => {
    const home = seatIn(s.kind, s.x, s.y, s.z, s.yaw);
    const pal = newPal(KINDS[s.kind], n);
    put(pal, home.x, home.y, home.z, home.yaw);
    pal.act = [WAIT, 0];
    return {
      n,
      s,
      pal,
      home,
      by: 0,
      act: [WAIT, 0],
      wet: 0,
      sign: [0, 0],
      met: false,
      till: 0,
      next: 0,
      gone: 0,
      sniffed: new Map(),
      pointed: new Set(),
      heard: [0, 0],
      brings: null,
      owes: false,
    };
  });
  const movers = all.map(o => o.pal);
  const posts = all.flatMap(({ s }) => postsAt(s.kind, s.x, s.y, s.z, s.yaw));
  strew(w, posts, 'pals');
  // Robots go round whatever they are told of before the match starts, like everything else that stands about.
  if (w.posts) (w.posts as typeof posts).push(...posts);
  const who = all.flatMap(({ s }) => [s.look, tenth(s.x), tenth(s.y), tenth(s.z), Math.round(s.yaw * 100)]);
  const say = (): Told['pals'] => ({
    who,
    with: all.map(o => o.by),
    acts: all.map(o => o.act),
    signs: all.flatMap(o => o.sign),
    wets: all.map(o => o.wet),
    met: all.map(o => (o.met ? 1 : 0)),
  });
  let told = say();
  let changed = false;
  const span = ([a, b]: readonly [number, number]) => h.ticks + ticks(a + rnd() * (b - a));
  const act = (o: One, ...a: number[]) => {
    o.act = [a[0], h.ticks, ...a.slice(1)];
    changed = true;
  };
  const sign = (o: One, what: number) => {
    o.sign = [what, h.ticks];
    changed = true;
  };
  const with_ = (id: number) => all.find(o => o.by === id);

  // ---- Who sees what
  const eye = (p: Player) => p.body.y + (p.body.crouch ? 1.1 : 1.65);
  /**
   * Whether anybody still in would see it there, which nobody does well behind their own back. Robots don't mind where
   * a dog comes from.
   */
  const seen = (x: number, y: number, z: number) =>
    h.players.some(p => {
      if (!p.alive || isRobot(p.id)) return false;
      const { body: b, yaw } = p;
      const dx = x - b.x;
      const dz = z - b.z;
      const d = Math.hypot(dx, dz);
      return (
        d < 4 ||
        (d < NOTICED &&
          (d < BACKS || -(Math.sin(yaw) * dx + Math.cos(yaw) * dz) > d * 0.15) &&
          sees(w, b.x, eye(p), b.z, x, y + 0.45, z))
      );
    });
  const free = (p: Player) => {
    const b = jumper(p);
    return (
      p.alive &&
      !b.aboard &&
      !b.air &&
      !b.drive &&
      !b.seat &&
      !b.rail &&
      !b.ride &&
      !b.mount &&
      !b.glide &&
      !b.tumble &&
      !b.snow &&
      !b.whirl &&
      !b.perch
    );
  };
  const foe = (p: Player, o: Player) => o.id !== p.id && o.alive && !(h.teams && o.team === p.team);

  // ---- Coming and going
  /** A way there over the ground from where that is, as an act, or null if there is none or it is a long way round. */
  function way(o: One, x0: number, z0: number, x1: number, z1: number, most: number): number[] | null {
    const c = route(land, o.pal.kind.float === undefined ? FEET : FINS, x0, z0, x1, z1);
    if (!c) return null;
    let l = 0;
    let x = x0;
    let z = z0;
    for (let i = 0; i < c.length; i += 2) {
      l += Math.hypot(c[i] - x, c[i + 1] - z);
      x = c[i];
      z = c[i + 1];
    }
    return l > most ? null : [tenth(x0), tenth(z0), ...c.map(tenth)];
  }
  /** Somewhere near them that nobody can see, and a way from there to them. */
  function comes(o: One, p: Player): number[] | null {
    const { x, z } = p.body;
    const b = p.body;
    const late = h.ticks - o.gone > ticks(SETTLES);
    for (let i = 0; i < 5; i++) {
      // Behind them, for choice.
      const a = p.yaw + (rnd() - 0.5) * 4.4;
      const d = late ? FAR + rnd() * 8 : TURNS_UP[0] + rnd() * (TURNS_UP[1] - TURNS_UP[0]);
      const tx = x + Math.sin(a) * d;
      const tz = z + Math.cos(a) * d;
      const c = cellAt(land, tx, tz);
      if (
        !can(land, FEET, c) ||
        Math.abs(land.y[c] - b.y) > 9 ||
        inTheWay(tx, land.y[c], tz, 0.8) ||
        seen(tx, land.y[c], tz)
      )
        continue;
      const to = way(o, tx, tz, x, z, d * 1.7);
      if (to) return to;
    }
    return null;
  }
  /** Off home, wherever that is, by itself. */
  function leaves(o: One) {
    o.by = 0;
    o.sign = [0, 0];
    o.brings = null;
    o.owes = false;
    o.sniffed.clear();
    const { x, z } = o.pal;
    const d = Math.hypot(o.home.x - x, o.home.z - z) || 1;
    const on = Math.min(1, 26 / d);
    let to: number[] | null = null;
    if (o.pal.here && o.pal.place === GROUND) {
      for (let i = 0; i < 6 && !to; i++) {
        const a = (rnd() - 0.5) * i;
        const dx = (o.home.x - x) * on;
        const dz = (o.home.z - z) * on;
        const tx = x + dx * Math.cos(a) - dz * Math.sin(a);
        const tz = z + dz * Math.cos(a) + dx * Math.sin(a);
        if (can(land, FEET, cellAt(land, tx, tz))) to = way(o, x, z, tx, tz, 60);
      }
    }
    if (to) act(o, WAY, ...to);
    else act(o, AWAY);
    o.till = h.ticks + ticks(HOMEWARD);
    o.gone = h.ticks;
  }
  /** Goes with them from now on, and whatever they had before goes home. */
  function take(p: Player, o: One) {
    const had = with_(p.id);
    if (had) leaves(had);
    o.by = p.id;
    o.met = true;
    o.brings = null;
    o.owes = false;
    o.next = h.ticks + ticks(9 + rnd() * 6);
    o.gone = 0;
    o.sniffed.clear();
    offered.delete(p.id);
    if (o.s.kind === RACCOON) o.next = span(ERRANDS) - ticks(25);
    act(o, GLAD);
    o.till = h.ticks + ticks(GLADS);
    h.did(p, 'pal', o.s.kind);
  }

  // ---- G
  const waits = (o: One) => !o.by && (o.act[0] === WAIT || o.act[0] === STAY || (o.act[0] === WAY && o.pal.here));
  const off = (p: Player, { pal: { x, y, z } }: One) =>
    Math.abs(y - p.body.y) < 2.6 ? Math.hypot(x - p.body.x, z - p.body.z) : Infinity;
  const at = ({ pal: { x, y, z } }: One): Spot => ({ x, y, z });
  function nearest(p: Player): One | null {
    if (!free(p)) return null;
    let best: One | null = null;
    let near = REACH;
    for (const o of all) {
      if (waits(o)) {
        const d = off(p, o);
        if (d < near) {
          near = d;
          best = o;
        }
      }
    }
    return best;
  }
  /** Their own, close enough to pat. */
  function pats(p: Player): One | null {
    const o = with_(p.id);
    return o &&
      free(p) &&
      o.act[0] === HEEL &&
      o.pal.here &&
      o.pal.place === GROUND &&
      !o.pal.leap &&
      off(p, o) < PATS &&
      Math.hypot(p.body.vx, p.body.vz) < 2
      ? o
      : null;
  }

  // ---- What each is good at
  const LOOKS = ticks(0.25);
  /** Somebody keeping still and out of sight near by, or a chest nobody has opened. All it lets on is which way. */
  function points(o: One, p: Player) {
    const { pal } = o;
    const b = p.body;
    const now = new Set<number>();
    let to: { x: number; z: number } | null = null;
    for (const q of h.players) {
      if (!foe(p, q) || !free(q)) continue;
      const f = q.body;
      const d = Math.hypot(f.x - pal.x, f.z - pal.z);
      if (
        d > NOSE ||
        Math.abs(f.y - pal.y) > 4 ||
        Math.hypot(f.vx, f.vz) > 2.7 ||
        (sees(w, b.x, eye(p), b.z, f.x, f.y + 1.2, f.z) && !h.hid(p, { x: b.x, y: eye(p), z: b.z }, q))
      )
        continue;
      now.add(q.id);
      const for_ = (o.sniffed.get(q.id) ?? 0) + LOOKS;
      o.sniffed.set(q.id, for_);
      if (for_ > ticks(SURE)) {
        to = f;
        o.sniffed.clear();
        break;
      }
    }
    for (const id of o.sniffed.keys()) {
      if (!now.has(id)) o.sniffed.delete(id);
    }
    if (!to) {
      for (let i = 0; i < chests.length && !to; i++) {
        const c = chests[i];
        if (
          !opened.has(i) &&
          !o.pointed.has(i) &&
          Math.hypot(c.x - pal.x, c.z - pal.z) < NOSE &&
          Math.abs(c.y - pal.y) < 3 &&
          Math.hypot(c.x - b.x, c.z - b.z) > 4
        ) {
          o.pointed.add(i);
          to = c;
        }
      }
    }
    if (!to) return;
    const way = Math.round(Math.atan2(to.x - pal.x, to.z - pal.z) / (Math.PI / 8)) * (Math.PI / 8);
    act(o, POINT, tenth(pal.x + Math.sin(way) * 4), tenth(pal.z + Math.cos(way) * 4));
    o.till = h.ticks + ticks(POINTS);
    o.next = o.till + ticks(NEXT_POINT);
  }
  function roots(o: One, p: Player) {
    let to: readonly [number, number, number] | null = null;
    let near = SNOUT;
    for (const f of h.finds()) {
      const [x, y, z] = f.p;
      const d = Math.hypot(x - o.pal.x, z - o.pal.z);
      if (
        d < near &&
        d > 1 &&
        Math.abs(y - o.pal.y) < 0.8 &&
        Math.hypot(x - p.body.x, z - p.body.z) > 3 &&
        !o.pointed.has(Math.round(x) * 1000 + Math.round(z))
      ) {
        near = d;
        to = f.p;
      }
    }
    if (!to || !way(o, o.pal.x, o.pal.z, to[0], to[2], 16)) {
      o.next = h.ticks + ticks(3);
      return;
    }
    o.pointed.add(Math.round(to[0]) * 1000 + Math.round(to[2]));
    act(o, ROOT, tenth(to[0]), tenth(to[2]));
    o.till = h.ticks + ticks(ROOTS);
    o.next = o.till + ticks(NEXT_ROOT);
  }
  function crowded(o: One, p: Player) {
    const b = p.body;
    const fx = -Math.sin(p.yaw);
    const fz = -Math.cos(p.yaw);
    for (const q of h.players) {
      if (!foe(p, q) || !free(q) || jumper(q).swim) continue;
      const x = q.body.x - b.x;
      const z = q.body.z - b.z;
      const d = Math.hypot(x, z);
      if (
        d < CROWDS &&
        Math.abs(q.body.y - b.y) < 1 &&
        x * fx + z * fz < -0.2 * d &&
        Math.hypot(q.body.x - o.pal.x, q.body.z - o.pal.z) < 4
      ) {
        act(o, BUTT, q.id);
        o.till = h.ticks + ticks(BRACES + 0.8);
        o.next = o.till + ticks(NEXT_BUTT);
        return;
      }
    }
  }
  function butts(o: One) {
    const q = h.find(o.act[2]);
    const t = (h.ticks - o.act[1]) * TICK;
    const { pal } = o;
    if (!q || !free(q) || t < BRACES || pal.v < 1.2) return;
    const x = q.body.x - pal.x;
    const z = q.body.z - pal.z;
    const d = Math.hypot(x, z);
    if (d > BUTTS || Math.abs(q.body.y - pal.y) > 1) return;
    const b = q.body;
    const k = d > 0.05 ? 1 / d : 0;
    b.vx = (d > 0.05 ? x * k : -Math.sin(pal.yaw)) * SENDS[0];
    b.vz = (d > 0.05 ? z * k : -Math.cos(pal.yaw)) * SENDS[0];
    b.vy = SENDS[1];
    b.ground = b.climb = false;
    sign(o, 1);
    act(o, HEEL);
  }
  function harks(o: One, p: Player) {
    let way = 0;
    let near = HEARS;
    for (const q of h.players) {
      if (!foe(p, q) || q.body.crouch) continue;
      const x = q.body.x - o.pal.x;
      const z = q.body.z - o.pal.z;
      const d = Math.hypot(x, z);
      if (d < near && (Math.hypot(q.body.vx, q.body.vz) > LOUD || h.ticks - (shots.get(q.id) ?? -999) < 90)) {
        near = d;
        way = 1 + ((Math.round(Math.atan2(x, z) / (Math.PI / 8)) + 16) % 16);
      }
    }
    if (way !== o.sign[0]) sign(o, way);
  }
  /** When each person last fired. */
  const shots = new Map<number, number>();
  const hears = (what: number, x: number, z: number, far = EARSHOT) => {
    for (const o of all) {
      if (o.s.kind === PARROT && o.by && Math.hypot(o.pal.x - x, o.pal.z - z) < far) o.heard = [what, h.ticks];
    }
  };
  function repeats(o: One) {
    const [what, when] = o.heard;
    sign(o, what && h.ticks - when < ticks(REMEMBERS) ? what : 1 + Math.floor(rnd() * 3));
    o.next = span(REPEATS);
  }
  /** Off it goes behind their back, and in a while it is back, with something in its mouth. */
  function errand(o: One, p: Player) {
    const { x, z } = o.pal;
    for (let i = 0; i < 6; i++) {
      const a = p.yaw + (rnd() - 0.5) * 3.6;
      const d = 14 + rnd() * 10;
      const tx = x + Math.sin(a) * d;
      const tz = z + Math.cos(a) * d;
      const to = can(land, FEET, cellAt(land, tx, tz)) ? way(o, x, z, tx, tz, 40) : null;
      if (to) {
        act(o, WAY, ...to);
        o.till = h.ticks + ticks(9);
        o.owes = true;
        o.gone = h.ticks;
        return;
      }
    }
    o.next = h.ticks + ticks(5);
  }
  function fetches(o: One) {
    let sum = 0;
    const all = BRINGS.reduce((n, [, k]) => n + k, 0);
    const pick = rnd() * all;
    for (const [kind, k] of BRINGS) {
      sum += k;
      if (pick < sum) {
        o.brings = kind;
        break;
      }
    }
    o.owes = false;
    sign(o, 1 + BRINGS.findIndex(([k]) => k === o.brings));
  }

  // ---- What it is with, and in
  /** Which of the fleet they are in, how that lies, and whether there is room for one like this. */
  function craftOf(p: Player): Drive | null {
    const b = jumper(p);
    if (b.drive) return b.drive;
    if (!b.seat) return null;
    for (const q of h.players) {
      const d = jumper(q).drive;
      if (d && d.id === b.seat.id) return d;
    }
    return null;
  }
  /**
   * A place in that car of the train that no other has, on the floor for choice if there are ducklings to think of, or
   * -1.
   */
  function roomIn(o: One, car: number): number {
    const most = placesIn(car);
    for (let i = 0; i < most; i++) {
      const n = o.s.kind === DUCK ? most - 1 - i : i;
      if (!all.some(q => q !== o && q.act[0] === RIDE && q.act[2] === carNo(car) && q.act[3] === n)) return n;
    }
    return -1;
  }
  const dreads = ({ x, z }: Spot) => {
    const d = dreadOf(w);
    return !!d && Math.hypot(x - d.x, z - d.z) < Math.min(FEARS, d.r);
  };
  const dt = 2 * TICK;
  /** One step for one of them, every other tick. */
  function step(o: One) {
    const { pal } = o;
    const now = h.ticks;
    const p = o.by ? h.find(o.by) : undefined;
    const k = o.s.kind;
    let lead: Lead | null = null;
    let seat: (Spot & { yaw: number }) | null = null;
    let foes: Spot | null = null;
    if (p) {
      lead = leads.get(o.by) ?? null;
      if (!lead) leads.set(o.by, (lead = newLead()));
      const b = jumper(p);
      follows(lead, w, pal.kind, b.x, b.y, b.z, p.yaw, b.crouch, dt, b.tide);
      if (o.act[0] === RIDE && o.act[2] < 0)
        seat = placeIn(frameOf(w, carNo(o.act[2]), now), carNo(o.act[2]), o.act[3]);
      else if (o.act[0] === RIDE) {
        const d = craftOf(p);
        if (d && d.id === o.act[2]) seat = rideIn(d, CRAFT.indexOf(d.kind), o.act[3]);
      }
      if (o.act[0] === BUTT) foes = h.find(o.act[2])?.body ?? null;
    }
    const tide = p ? jumper(p).tide : undefined;
    if (o.act[0] === WAIT) return;
    go(w, pal, o.act, o.wet, lead, dt, now, movers, seat, foes, null, tide);
    // Nowhere to jump to, and the train is upon it: it is gone before anybody can see how, and turns up again by
    // itself.
    if (pal.here && pal.place === GROUND && !pal.leap && caught(w, pal, now)) {
      act(o, AWAY);
      o.gone = now;
      return;
    }
    const what = o.act[0];
    if (!o.by) {
      // Nobody's: by where somebody went out, on its way home, or home before anybody knew.
      if (what === STAY && now > o.till) leaves(o);
      else if (what === WAY && now > o.till && (!seen(pal.x, pal.y, pal.z) || now > o.till + ticks(40))) {
        act(o, AWAY);
        o.gone = now;
      } else if (what === WAY && pal.since > 1.5 && now < o.till && !seen(pal.x, pal.y, pal.z)) {
        act(o, AWAY);
        o.gone = now;
      } else if (what === AWAY && now - o.gone > ticks(6) && now % 30 < 2 && !seen(o.home.x, o.home.y, o.home.z)) {
        act(o, WAIT);
        put(pal, o.home.x, o.home.y, o.home.z, o.home.yaw);
        pal.act = o.act;
      }
      return;
    }
    if (!p || !p.alive) return;
    const b = jumper(p);
    const quiet = pal.here && pal.place !== ABOARD && !pal.leap;
    if (what === GLAD) {
      if (now > o.till) act(o, HEEL);
      return;
    }
    if (what === AWAY) {
      if (now - o.gone < ticks(o.owes ? 7 : LOST) || (now % 60 >= 2 && !craftOf(p))) return;
      // Only once they are somewhere it can come to.
      if (lead!.on && lead!.v < 7.5) {
        const to = comes(o, p);
        if (to) {
          if (o.owes) fetches(o);
          act(o, WAY, ...to);
          o.till = now + ticks(11);
        }
      }
      return;
    }
    if (what === WAY) {
      const near = Math.hypot(b.x - pal.x, b.z - pal.z);
      if (o.owes) {
        if ((pal.since > 0.5 || now > o.till) && !seen(pal.x, pal.y, pal.z)) {
          act(o, AWAY);
          o.gone = now;
        } else if (now > o.till + ticks(8)) {
          o.owes = false;
          act(o, HEEL);
        }
      } else if (near < 5 || pal.since > 0.2 || now > o.till) act(o, HEEL);
      return;
    }
    const car = jumper(p).train?.on?.c ?? -1;
    if (what === RIDE && o.act[2] < 0 && car >= 0) {
      if (now % 60 < 2 && car !== carNo(o.act[2]) && !pal.leap) {
        const n = roomIn(o, car);
        if (n >= 0) act(o, RIDE, carNo(car), n);
      }
      return;
    }
    if (what === RIDE) {
      const d = craftOf(p);
      if (!d || d.id !== o.act[2]) act(o, HEEL);
      return;
    }
    if (what === BUTT) {
      butts(o);
      if (o.act[0] === BUTT && now > o.till) act(o, HEEL);
      return;
    }
    if (what === COWER) {
      if (now % 20 < 2 && (!dreads(pal) || (lead!.on && lead!.v > 2))) act(o, HEEL);
      return;
    }
    if (what === POINT || what === ROOT) {
      if (
        now > o.till ||
        Math.hypot(b.x - pal.x, b.z - pal.z) > 17 ||
        (what === ROOT && Math.hypot(b.x - o.act[2] / 10, b.z - o.act[3] / 10) < 1.3)
      )
        act(o, HEEL);
      return;
    }
    // ---- Along with them
    if (now % 20 < 2 && pal.place === GROUND && !pal.leap && !pal.swims && !(lead!.on && lead!.v > 2) && dreads(pal)) {
      act(o, COWER);
      return;
    }
    // Up into the train with them, from wherever it can run alongside.
    if (car >= 0 && !pal.kind.shoulder) {
      const n = now % 10 < 2 && !pal.leap ? roomIn(o, car) : -1;
      const to = n < 0 ? null : placeIn(frameOf(w, car, now), car, n);
      if (to && Math.hypot(to.x - pal.x, to.z - pal.z) < 7 && Math.abs(to.y - pal.y) < 4) {
        act(o, RIDE, carNo(car), n);
        return;
      }
    }
    const c = craftOf(p);
    if (c && now % 10 < 2) {
      const n = CRAFT.indexOf(c.kind);
      const at = Math.hypot(c.x - pal.x, c.z - pal.z) < 7 || pal.place !== GROUND ? ridesIn(n) : 0;
      const free = Array.from({ length: at }, (_, i) => i).find(
        i => !all.some(q => q !== o && q.act[0] === RIDE && q.act[2] === c.id && q.act[3] === i),
      );
      if (free !== undefined && !pal.kind.shoulder) {
        act(o, RIDE, c.id, free);
        return;
      }
    }
    if (pal.lost && now % 20 < 2 && !pal.leap) {
      // Out of the way before it goes, if anybody is looking, for as long as that is any use.
      if (!o.gone) o.gone = now;
      if (!seen(pal.x, pal.y, pal.z) || now - o.gone > ticks(12)) {
        act(o, AWAY);
        o.gone = now;
        return;
      }
    } else if (!pal.lost) o.gone = 0;
    if (
      o.brings &&
      quiet &&
      Math.hypot(b.x - pal.x, b.z - pal.z) < 2.6 &&
      (Math.hypot(b.vx, b.vz) < 3 || now > o.till + ticks(8))
    ) {
      h.lay(o.brings, [pal.x, pal.y, pal.z]);
      o.brings = null;
      o.next = span(ERRANDS);
      sign(o, 0);
      act(o, GLAD);
      o.till = now + ticks(PATTED);
      return;
    }
    if (!quiet || !lead!.on || pal.lost) return;
    if (k === FOX) {
      if ((now + o.n * 7) % 90 < 2) harks(o, p);
      return;
    }
    if (k === CRAB) return;
    if (now < o.next) return;
    if (k === DOG) {
      if ((now + o.n) % LOOKS < 2 && pal.place === GROUND && !pal.swims) points(o, p);
    } else if (k === PIGLET) {
      if (now % 40 < 2) roots(o, p);
    } else if (k === KID) {
      if (now % 6 < 2) crowded(o, p);
    } else if (k === RACCOON) {
      if (!o.brings && lead!.v < 4 && h.left > 40) errand(o, p);
    }
  }

  return {
    is: 'pal',
    all,
    take,
    // Patting their own is as far off as can be, so that it comes after everything else that G would do.
    reach(p) {
      const o = nearest(p);
      return o ? at(o) : pats(p) && { x: p.body.x + 1e4, y: p.body.y, z: p.body.z };
    },
    press(p) {
      const o = nearest(p);
      if (o) {
        take(p, o);
        return true;
      }
      const mine = pats(p);
      if (!mine) return false;
      act(mine, GLAD);
      mine.till = h.ticks + ticks(PATTED);
      return true;
    },
    tick() {
      const now = h.ticks;
      if (h.played && !h.over) {
        for (const p of h.players) {
          if (p.fired) {
            shots.set(p.id, now);
            if (p.alive) hears(SHOT + p.weapon.gun, p.body.x, p.body.z);
          }
          // One that happens to be going by, and has none.
          if (
            isRobot(p.id) &&
            (now + p.id * 7) % 60 === 0 &&
            !with_(p.id) &&
            free(p) &&
            all.filter(o => isRobot(o.by)).length < ROBOTS
          ) {
            const o = all.find(o => o.act[0] === WAIT && off(p, o) < PASSES);
            if (o && rnd() < FANCIES) take(p, o);
          }
        }
      }
      for (const o of all) {
        if ((now + o.n) % 2 === 0) step(o);
        // Whatever it last heard, it says, wherever it is.
        if (o.s.kind === PARROT && o.by && now > o.next && o.pal.here) repeats(o);
        // A small breath of the air in its cup, now and then.
        if (o.s.kind === CRAB && o.by && now % 2 && o.pal.place !== GROUND) {
          const p = h.find(o.by);
          const b = p && jumper(p);
          if (b && b.breath !== undefined && b.breath > 0 && b.swim?.under) b.breath += 1;
        }
      }
      // On the same tick as what G is for is worked out, and after they have moved.
      if (h.played && !h.over) {
        for (const p of h.players) {
          if ((now + p.id) % 3 === 0 && !isRobot(p.id)) {
            const o = p.alive ? nearest(p) : null;
            const mine = o || !p.alive ? null : pats(p);
            if (o) offered.set(p.id, o.n + 1);
            else if (mine) offered.set(p.id, -mine.n - 1);
            else offered.delete(p.id);
          }
        }
      }
      if (wild && now % 45 === 0) {
        for (const o of all) {
          if (o.s.kind === PARROT && o.by) {
            const a = wild.all[Math.floor(rnd() * wild.all.length)];
            const what = a ? voiceOf(a.h.k.name) : 0;
            if (what && Math.hypot(a.at.x - o.pal.x, a.at.z - o.pal.z) < EARSHOT) o.heard = [what, now];
          }
        }
      }
      if (changed) {
        changed = false;
        told = say();
      }
    },
    // Balls go straight through one, but not without wetting it.
    blocks(ox, oy, oz, dx, dy, dz) {
      for (const o of all) {
        const { pal } = o;
        if (!pal.here || h.ticks - o.wet < 40) continue;
        const [l, , tall] = pal.kind.size;
        const x = (pal.x + pal.hx) / 2 - ox;
        const y = pal.y + tall / 2 - oy;
        const z = (pal.z + pal.hz) / 2 - oz;
        const d2 = dx * dx + dy * dy + dz * dz || 1;
        const f = Math.max(0, Math.min(1, (x * dx + y * dy + z * dz) / d2));
        const a = x - dx * f;
        const b = y - dy * f;
        const c = z - dz * f;
        if (Math.abs(b) < tall / 2 + 0.1 && a * a + c * c < (l * 0.4 + 0.1) ** 2) {
          o.wet = h.ticks;
          changed = true;
        }
      }
      return null;
    },
    boom(_, at, reach) {
      hears(BOOM, at[0], at[2], 70);
      for (const o of all) {
        if (
          o.pal.here &&
          Math.hypot(o.pal.x - at[0], o.pal.y - at[1], o.pal.z - at[2]) < reach &&
          h.ticks - o.wet > 40
        ) {
          o.wet = h.ticks;
          changed = true;
        }
      }
    },
    did(p, what, which) {
      if (what === 'chest') {
        opened.add(which);
        hears(CREAK, p.body.x, p.body.z, 30);
      }
    },
    out(p) {
      offered.delete(p.id);
      leads.delete(p.id);
      shots.delete(p.id);
      const o = with_(p.id);
      if (!o) return;
      o.by = 0;
      o.sign = [0, 0];
      o.brings = null;
      o.owes = false;
      // It sits where they were, for a while.
      if (o.pal.here && Math.hypot(o.pal.x - p.body.x, o.pal.z - p.body.z) < 40 && lands(p)) {
        act(o, STAY, tenth(p.body.x), tenth(p.body.z));
        o.till = span(MOURNS);
      } else {
        act(o, AWAY);
        o.gone = h.ticks;
      }
    },
    own(id) {
      const n = offered.get(id);
      return n ? { pal: n } : {};
    },
    view: () => ({ pals: told }),
  };
  /** Whether they went out somewhere it can get to. */
  function lands(p: Player) {
    const c = cellAt(land, p.body.x, p.body.z);
    return c >= 0 && Math.abs(land.y[c] - p.body.y) < 1.2;
  }
};
