// The server's side of the animals people ride: which are out, who is on what, what those left alone get up to, and how
// each takes paint, a bang, or somebody it won't have.
import { angle, clamp } from '../../../kit/math.ts';
import { isRobot } from '../../../kit/robots.ts';
import type { Player } from '../fight/players.ts';
import { REWIND } from '../fight/players.ts';
import { block } from '../../../engine/nav.ts';
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import { AFLOAT as FLOATS, cast, segment } from '../../../engine/world.ts';
import { craftOf } from '../fleet/fleet.ts';
import { meet, waterAt } from '../fleet/solid.ts';
import { AGAINST, jumper, plainly, type Host, type Part, type Spot } from '../parts.ts';
import { dreadOf } from '../tempest/great.ts';
import { onto } from '../tempest/slide.ts';
import { beside } from '../wildlife/haunts.ts';
import {
  DESERT,
  GRASS,
  SAND,
  WOODS,
  can,
  cellAt,
  floorAt,
  landOf,
  route,
  walks,
  type Land,
  type Needs,
} from '../wildlife/land.ts';
import { inTheWay } from '../railway/line.ts';
import { struck } from '../railway/shunt.ts';
import { spouting } from '../rides/lines.ts';
import { stirred } from '../wave/tide.ts';
import { against, listed, met as into, leavesOf } from './ground.ts';
import { KINDS, LIVES, RAIL, SPEC, type Home, type Name } from './kinds.ts';
import { AFLOAT, ALOFT, BALKS, GRAZES, SLEEPS, UNDER, moveOn, standing, type Steed } from './move.ts';
import { riders } from './riders.ts';
import { REACH, besideOf, free, sit, within } from './step.ts';
import { met, stopped, type Told, type ToldOne } from './told.ts';

export type { Told, ToldOne };

/** How far off others are told of to whoever rides, and to whoever is on foot. */
const FAR = 14;
const CLOSE = 6;
/** Ticks at rest before one is left alone. */
const SETTLE = 30;
/** Metres round where it was left that it looks for somewhere to graze, and how far it strays from there. */
const LOOKS = 26;
const STRAYS = 11;
/** Seconds it bears a grudge against whoever painted it, and that it won't be ridden by anyone after a fright. */
const GRUDGE = 12;
const SULKS = 1.5;
/** The most paint kept on one. */
const COAT = 14;
/** How near paint lands to give the skittish a start, and somebody on foot running up to it. */
const STARTS = 2.6;
/** How often an ostrich that is painted throws whoever is on it. */
const THROWS = 0.45;
/** How far off a dolphin notices somebody in the water, and how near it comes to them. */
const CURIOUS = 34;
const COMES = 1.5;
const seconds = (n: number) => Math.round(n * 60);
/** What each needs of the ground when it finds its own way. */
const NEEDS: Record<Name, Needs> = {
  horse: { wide: 1, tall: 24, step: 0.56, wade: 0.7 },
  bison: { wide: 1, tall: 24, step: 0.56, wade: 0.6 },
  ostrich: { wide: 1, tall: 27, step: 0.56, wade: 0.4 },
  tortoise: { wide: 1, tall: 20, step: 0.56, wade: 0.4 },
  moose: { wide: 1, tall: 28, step: 0.56, wade: 9 },
  dolphin: { wide: 1, tall: 12, step: 9, wade: 99, float: 0.1, least: 1.6 },
};
/** The same with somebody on its back, or when it only wants to be off the railway: over the line it goes. */
const OVER = Object.fromEntries(KINDS.map(k => [k, { ...NEEDS[k], rails: true }])) as Record<Name, Needs>;
const LIKES: Record<Name, readonly number[]> = {
  horse: [GRASS, DESERT, SAND],
  bison: [GRASS],
  ostrich: [DESERT, SAND, GRASS],
  tortoise: [SAND, GRASS],
  moose: [GRASS, WOODS, SAND],
  dolphin: [],
};
/** How fast each goes about by itself, in metres a second. */
const STROLL: Record<Name, number> = { horse: 1.5, bison: 1.1, ostrich: 1.7, tortoise: 0.55, moose: 1.2, dolphin: 4.5 };

type One = {
  at: Steed;
  coat: number;
  paint: number[];
  rider: number;
  awake: boolean;
  still: number;
  /** Where it was the last few ticks, oldest first, while it moves. */ trail: Steed[];
  /** Round where it grazes, and whether it is hitched to the rail and waits there. */ home: Home;
  hitched: boolean;
  /** Corners of the way it is going, until when it tries, and until when it stays as it is. */ way: number[];
  till: number;
  until: number;
  /** Until when it won't be ridden, and whom it won't have until when. */ sulks: number;
  hates: number;
  grudge: number;
  /** Until when it shows somebody what it thinks of that. */ balks: number;
  /** Where it keeps robots from walking, while it stands there. */ kept?: {
    x: number;
    z: number;
    yaw: number;
    free(): void;
  };
};

/**
 * `only` is for trying them out: exactly these, facing north, whatever the luck of the match. They may be changed
 * later, too.
 */
export type Steeds = Part & {
  readonly all: readonly One[];
  only(these: readonly (readonly [kind: Name, x: number, z: number])[]): void;
  leave(p: Player): void;
};
export const steeds = (host: Host): Steeds => {
  const w = host.world;
  const all: One[] = [];
  const { rnd } = host;
  let ground: Land | null = null;
  let hitch: Steed | null = null;
  const land = () => (ground ??= landOf(w));
  const span = (a: number, b: number) => a + rnd() * (b - a);

  // ---- Who is out today, and where
  const likes = (kind: Name, x: number, z: number) => {
    const l = land();
    const c = cellAt(l, x, z);
    return (
      can(l, NEEDS[kind], c) &&
      (kind === 'dolphin' ? l.head[c] > 60 : l.head[c] > 40 && !l.thick[c] && LIKES[kind].includes(l.of[c]))
    );
  };
  /** Somewhere good in a home, with good ground about it, or null. */
  function spot(kind: Name, [x, z, r]: Home, tries = 30): { x: number; z: number } | null {
    let best: { x: number; z: number } | null = null;
    let most = 3;
    for (let i = 0; i < tries; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * r;
      const p = { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d };
      if (
        !likes(kind, p.x, p.z) ||
        all.some(o => Math.hypot(o.at.x - p.x, o.at.z - p.z) < 5) ||
        against(w, kind, p.x, floorAt(land(), p.x, p.z), p.z, a, undefined, undefined)
      )
        continue;
      let good = 0;
      for (let j = 0; j < 8; j++) {
        if (likes(kind, p.x + Math.cos(j * 0.785) * 4, p.z + Math.sin(j * 0.785) * 4)) good++;
      }
      if (good > most) {
        most = good;
        best = p;
      }
    }
    return best;
  }
  function add(kind: Name, x: number, z: number, yaw: number, home: Home, hitched = false) {
    const y = kind === 'dolphin' ? (waterAt(w, x, z)?.y ?? 0) - 0.12 : floorAt(land(), x, z);
    all.push({
      at: standing(all.length, kind, x, y, z, yaw),
      coat: Math.floor(rnd() * SPEC[kind].coats),
      paint: [],
      rider: 0,
      awake: true,
      still: 0,
      trail: [],
      home,
      hitched,
      way: [],
      till: 0,
      until: host.ticks + seconds(span(2, 12)),
      sulks: 0,
      hates: 0,
      grudge: 0,
      balks: 0,
    });
  }
  function deal() {
    // Two at the rail in Dry Gulch, and the rest out to grass.
    const fx = -Math.sin(RAIL.yaw);
    const fz = -Math.cos(RAIL.yaw);
    const back = SPEC.horse.long + 0.55;
    const stalls = [-0.95, 0.95].map(a => ({ x: RAIL.x - fx * back + fz * a, z: RAIL.z - fz * back - fx * a }));
    if (stalls.every(s => likes('horse', s.x, s.z))) {
      hitch = standing(0, 'horse', RAIL.x, floorAt(land(), RAIL.x, RAIL.z), RAIL.z, RAIL.yaw);
      for (const s of rnd() < 0.6 ? stalls : [stalls[rnd() < 0.5 ? 0 : 1]])
        add('horse', s.x, s.z, RAIL.yaw, [s.x - fx * 6, s.z - fz * 6, STRAYS], true);
    }
    for (const kind of KINDS) {
      const {
        n: [least, most],
        often,
        homes,
      } = LIVES[kind];
      const left = [...homes];
      if (rnd() * 10 >= often) continue;
      for (let n = least + Math.floor(rnd() * (most - least + 1)); n > 0 && left.length; n--) {
        // One of them is always at the farm, where anyone would look for a horse.
        const [home] = left.splice(
          kind === 'horse' && left.length === homes.length ? 0 : Math.floor(rnd() * left.length),
          1,
        );
        const at = spot(kind, home);
        if (at) add(kind, at.x, at.z, rnd() * Math.PI * 2, home);
      }
    }
  }

  // ---- On and off
  const wake = (s: One) => {
    s.awake = true;
    s.still = 0;
  };
  const mine = (p: Player): One | null => {
    const m = jumper(p).mount;
    const s = m && all[m.id];
    return s && s.rider === p.id ? s : null;
  };
  /** Puts how one goes back where it is kept, which is with its rider if it has one. */
  function put(s: One, at: Steed) {
    s.at = at;
    const p = s.rider ? host.find(s.rider) : undefined;
    if (p && jumper(p).mount) jumper(p).mount = at;
    wake(s);
  }
  function on(p: Player, s: One) {
    const b = jumper(p);
    delete b.swim;
    delete b.line;
    delete b.glide;
    delete b.jet;
    delete b.herd;
    s.rider = p.id;
    s.way = [];
    s.hitched = false;
    b.mount = { ...s.at, on: s.at.on & ~(GRAZES | SLEEPS) };
    s.at = b.mount;
    wake(s);
    sit(b, b.mount);
    host.did(p, 'ride', KINDS.indexOf(s.at.kind));
  }
  /** Lets go of one that somebody was on. It looks about for somewhere near by to graze. */
  function loose(s: One) {
    s.rider = 0;
    s.way = [];
    s.until = host.ticks + seconds(span(3, 6));
    wake(s);
    const { x, y, z, kind } = s.at;
    const near = spot(kind, [x, z, LOOKS], 40);
    const way = near && (kind === 'dolphin' ? [] : route(land(), OVER[kind], x, z, near.x, near.z));
    s.home = near && way ? [near.x, near.z, STRAYS] : [x, z, 6];
    // Left on the railway, it doesn't stay to graze.
    if (way && inTheWay(x, y, z, 1)) {
      s.way = way;
      s.till = host.ticks + seconds(12);
    }
  }
  /**
   * Somewhere to stand beside one, or to swim: in sight of it, with room, and not in another. `dry` is only on their
   * feet, and about level with it.
   */
  function besides(q: Steed, dry: boolean, look: number): { x: number; y: number; z: number } | null {
    const s = SPEC[q.kind];
    const sn = Math.sin(q.yaw);
    const cs = Math.cos(q.yaw);
    const first = angle(look - q.yaw) > 0 ? -1 : 1;
    const W = s.wide + 0.42;
    const L = s.long + 0.45;
    for (const more of [1, 1.6]) {
      for (const [lx, lz] of [
        [first * W, 0],
        [-first * W, 0],
        [first * W, 0.8],
        [-first * W, 0.8],
        [0, L],
        [0, -L],
      ]) {
        const x = q.x + (lx * cs + lz * sn) * more;
        const z = q.z + (lz * cs - lx * sn) * more;
        const down = cast(w, x, q.y + 1.3, z, 0, -1, 0, 40);
        const floor = down ? down.y : q.y - 40;
        const sea = waterAt(w, x, z, tide());
        let y = floor + 0.01;
        const afloat = !!sea && sea.y - floor > FLOATS;
        if (afloat) y = Math.min(sea.y - FLOATS - 0.1, Math.max(y, q.y - 0.6));
        if (dry && (afloat || Math.abs(y - q.y) > 1.35)) continue;
        if (!P.fits(w, x, y, z) || segment(w, q.x, q.y + 1.2, q.z, x, y + 1.2, z)) continue;
        if (
          all.some(
            o =>
              o.at !== q &&
              Math.abs(o.at.y - y) < 2 &&
              meet(x, z, 0, 0.3, 0.3, o.at.x, o.at.z, o.at.yaw, SPEC[o.at.kind].wide, SPEC[o.at.kind].long),
          )
        )
          continue;
        return { x, y, z };
      }
    }
    return null;
  }
  function off(p: Player) {
    const s = mine(p);
    const b = jumper(p);
    if (!s) {
      delete b.mount;
      return;
    }
    const q = b.mount!;
    const spot = besides(q, true, p.yaw) ?? besides(q, false, p.yaw);
    s.at = q;
    delete b.mount;
    loose(s);
    b.ground = false;
    b.vx = q.vx * 0.5;
    b.vz = q.vz * 0.5;
    b.vy = Math.min(0, q.vy);
    // Slid down its side, or if there is no room at either, off over its back.
    if (spot) {
      b.x = spot.x;
      b.y = spot.y;
      b.z = spot.z;
    } else {
      b.x = q.x;
      b.y = q.y + SPEC[q.kind].seat[1] + 0.05;
      b.z = q.z;
    }
    b.crouch = false;
    if (!P.fits(w, b.x, b.y, b.z)) P.unstick(w, b);
  }
  /** Off over its shoulder. */
  function thrown(p: Player, s: One) {
    const b = jumper(p);
    const q = s.at;
    const side = rnd() < 0.5 ? -1 : 1;
    off(p);
    b.x = q.x;
    b.z = q.z;
    b.y = q.y + SPEC[q.kind].seat[1] - 0.3;
    if (!P.fits(w, b.x, b.y, b.z)) P.unstick(w, b);
    b.vx = q.vx * 0.5 + Math.cos(q.yaw) * 4 * side;
    b.vz = q.vz * 0.5 - Math.sin(q.yaw) * 4 * side;
    b.vy = 6;
    b.ground = false;
  }

  // ---- What it won't have
  /** Away from there, whichever way it could run furthest. */
  function away(q: Steed, x: number, z: number): number {
    const from = Math.atan2(x - q.x, z - q.z);
    if (q.kind === 'dolphin') return from;
    let best = from;
    let most = -1;
    for (const a of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
      const s =
        walks(land(), NEEDS[q.kind], q.x, q.z, q.x - Math.sin(from + a) * 24, q.z - Math.cos(from + a) * 24) *
        (1.3 + Math.cos(a));
      if (s > most) {
        most = s;
        best = from + a;
      }
    }
    return best;
  }
  /** A fright: it bolts, charges, sits down or draws its head in, by kind. Never while it has one already. */
  function scare(s: One, x: number, z: number, share = 1): boolean {
    const spec = SPEC[s.at.kind];
    if (s.at.wild > 0 || host.ticks < s.sulks - seconds(SULKS)) return false;
    // A bison goes for what is in front of it, and so does whoever is on it.
    const flee = spec.fright === 'charge' && s.rider ? s.at.yaw : away(s.at, x, z);
    put(s, { ...s.at, wild: seconds(spec.scared * share), flee: angle(flee), on: s.at.on & ~(GRAZES | SLEEPS) });
    s.way = [];
    s.hitched = false;
    s.sulks = host.ticks + seconds(spec.scared * share + SULKS);
    s.until = s.sulks + seconds(span(1, 4));
    if (!s.rider) {
      const { x, z } = s.at;
      if (spec.fright !== 'tuck' && spec.fright !== 'sit')
        s.home = [x - Math.sin(flee) * 14, z - Math.cos(flee) * 14, STRAYS];
    }
    return true;
  }
  const refuses = (p: Player, s: One) =>
    s.at.wild > 0 || host.ticks < s.sulks || (p.id === s.hates && host.ticks < s.grudge);
  /** It shows them what it thinks of that: a step away, a shake of the head, or it is gone into its shell. */
  function refuse(p: Player, s: One) {
    if (host.ticks < s.balks) return;
    const { kind } = s.at;
    const { fright } = SPEC[kind];
    s.balks = host.ticks + seconds(1);
    wake(s);
    if (s.at.wild > 0) return;
    if (fright === 'tuck' || fright === 'sit' || fright === 'dive') {
      scare(s, p.body.x, p.body.z, 0.6);
      return;
    }
    if (fright === 'charge') return;
    const at = beside(land(), NEEDS[kind], s.at, 6, rnd, 3);
    if (at && Math.hypot(at.x - p.body.x, at.z - p.body.z) > 3) {
      s.way = [at.x, at.z];
      s.till = host.ticks + seconds(4);
    }
  }
  function getOn(p: Player, id: number): boolean {
    const b = jumper(p);
    const s = all[id];
    if (!s || !p.alive || !free(b)) return false;
    // A robot gives up its place to a person.
    if (s.rider) {
      const r = host.find(s.rider);
      if (!r || !isRobot(r.id) || isRobot(p.id)) return false;
      off(r);
    }
    if (refuses(p, s)) {
      refuse(p, s);
      return false;
    }
    on(p, s);
    return true;
  }

  // ---- Left to itself
  /** Off, away from a twister or an avalanche, and up onto whatever snow has set where it stands. */
  function minds(s: One) {
    const { x, y, z, id, kind } = s.at;
    const d = dreadOf(w);
    const up = { x, y, z };
    if (kind === 'dolphin') return;
    if (d && (host.ticks + id) % 20 === 0 && Math.hypot(x - d.x, z - d.z) < d.r) scare(s, d.x, d.z);
    onto(w, up);
    // Snow that still comes may go from under it as well.
    if (up.y > y) put(s, { ...s.at, y: up.y });
    else if (d?.until) wake(s);
  }
  /** What it does by itself this tick, as if somebody had the reins. */
  function mind(s: One): K.Control {
    const q = s.at;
    const now = host.ticks;
    const { kind } = q;
    if (kind === 'dolphin') return swims(s);
    if (s.way.length) {
      const [x, z] = s.way;
      const d = Math.hypot(x - q.x, z - q.z);
      if (now > s.till) {
        s.way = [];
        s.until = now + seconds(span(2, 5));
      } else if (d < (s.way.length > 2 ? 1.1 : 0.7)) {
        s.way = s.way.slice(2);
        if (!s.way.length) s.until = now + seconds(span(7, 20));
      } else {
        return {
          ...K.IDLE,
          yaw: Math.atan2(q.x - x, q.z - z),
          fwd: Math.min(1, (STROLL[kind] * (now < s.balks + 60 ? 2 : 1)) / SPEC[kind].top),
        };
      }
    } else if (now > s.until && !s.hitched) {
      s.until = now + seconds(span(6, 14));
      const [x, z, r] = s.home;
      const needs = (inTheWay(q.x, q.y, q.z, 1) ? OVER : NEEDS)[kind];
      const far = Math.hypot(x - q.x, z - q.z);
      const to = far > r + 6 ? { x, z } : beside(land(), needs, q, 9, rnd, 3);
      if (to && (far > r + 6 || Math.hypot(to.x - x, to.z - z) < r + 2)) {
        const way = route(land(), needs, q.x, q.z, to.x, to.z, 10);
        if (way) {
          s.way = way;
          s.till = now + seconds(10 + (far / STROLL[kind]) * 1.6);
        } else if (far > r + 6) s.home = [q.x, q.z, 6];
      } else {
        s.at = { ...q, on: (q.on & ~GRAZES) | (rnd() < 0.75 ? GRAZES : 0) };
      }
    }
    return { ...K.IDLE, yaw: q.yaw };
  }
  /** Round and about, leaping now and then, and over to have a look at anyone who is in the water. */
  function swims(s: One): K.Control {
    const q = s.at;
    const now = host.ticks;
    const [hx, hz, r] = s.home;
    let near: Player | null = null;
    let best = CURIOUS;
    for (const p of host.players) {
      const b = jumper(p);
      if (!p.alive || !b.swim || (p.id === s.hates && now < s.grudge)) continue;
      const d = Math.hypot(b.x - q.x, b.z - q.z);
      if (d < best) {
        best = d;
        near = p;
      }
    }
    if (near && now > s.sulks) {
      // It stops beside them, side on, for them to take hold of its fin.
      const { x, z } = near.body;
      const yaw = Math.atan2(q.x - x, q.z - z);
      return best < COMES + 0.9
        ? { ...K.IDLE, yaw: q.yaw }
        : { ...K.IDLE, yaw, fwd: clamp((best - COMES) / 14, 0.12, 0.75) };
    }
    if (now > s.until) {
      s.until = now + seconds(span(7, 16));
      s.till = now + 2;
    }
    const a = Math.atan2(q.x - hx, q.z - hz);
    const out = Math.hypot(q.x - hx, q.z - hz);
    const yaw = out > r * 0.8 ? a : angle(a + Math.PI / 2 + (r * 0.55 - out) * 0.05 * -1);
    return {
      ...K.IDLE,
      yaw,
      fwd: s.until - now < 60 ? 0.8 : STROLL.dolphin / SPEC.dolphin.top,
      b: s.till > now ? K.JUMP : 0,
    };
  }

  // ---- Meetings
  /** The great wave is the same for everyone. */
  const tide = () => {
    for (const p of host.players) {
      const t = p.alive && jumper(p).tide;
      if (t) return t;
    }
    return undefined;
  };
  const herdBuf: number[] = [];
  function herd(x: number, y: number, z: number, far: number, not: One | null): number[] | undefined {
    herdBuf.length = 0;
    for (const s of all) {
      const q = s.at;
      if (s === not || Math.abs(q.x - x) > far || Math.abs(q.z - z) > far || Math.abs(q.y - y) > 8) continue;
      const r = s.rider ? host.find(s.rider) : undefined;
      herdBuf.push(
        q.id,
        KINDS.indexOf(q.kind),
        K.mm(q.x),
        K.mm(q.y),
        K.mm(q.z),
        K.mm(q.yaw),
        K.mm(q.vx),
        K.mm(q.vz),
        !r || isRobot(r.id) ? 1 : 0,
      );
    }
    if (hitch && Math.abs(hitch.x - x) < far && Math.abs(hitch.z - z) < far)
      herdBuf.push(-1, KINDS.length, hitch.x, hitch.y, hitch.z, hitch.yaw, 0, 0, 0);
    return herdBuf.length ? herdBuf : undefined;
  }
  const same = (a: readonly number[] | undefined, b: readonly number[] | undefined) => {
    if (a === b) return true;
    if (!a || !b || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  };
  /** One that is heavy and going somewhere puts lighter ones and craft out of its way. */
  function barge(s: One) {
    const q = s.at;
    const { mass, toss, wide, long } = SPEC[q.kind];
    const fast = Math.hypot(q.vx, q.vz);
    if (!toss || fast < 3.5) return;
    for (const o of all) {
      const e = o.at;
      if (
        o === s ||
        SPEC[e.kind].mass >= mass ||
        Math.abs(e.x - q.x) > 5 ||
        Math.abs(e.z - q.z) > 5 ||
        Math.abs(e.y - q.y) > 2 ||
        !meet(q.x, q.z, q.yaw, wide + 0.15, long + 0.25, e.x, e.z, e.yaw, SPEC[e.kind].wide, SPEC[e.kind].long)
      )
        continue;
      const side = (e.x - q.x) * Math.cos(q.yaw) - (e.z - q.z) * Math.sin(q.yaw) < 0 ? -1 : 1;
      put(o, { ...e, vx: q.vx * 0.8 + Math.cos(q.yaw) * side * 3, vz: q.vz * 0.8 - Math.sin(q.yaw) * side * 3 });
      scare(o, q.x, q.z, 0.6);
    }
    if (mass < 10) return;
    const fleet = craftOf.get(w);
    for (const c of fleet?.all() ?? []) {
      if (
        Math.abs(c.x - q.x) < 6 &&
        Math.abs(c.z - q.z) < 6 &&
        Math.abs(c.y - q.y) < 2 &&
        against(
          w,
          q.kind,
          q.x - Math.sin(q.yaw) * 0.3,
          q.y,
          q.z - Math.cos(q.yaw) * 0.3,
          q.yaw,
          undefined,
          listed([c], q.x, q.y, q.z, 6),
        ) > 0 &&
        into.x * q.vx + into.z * q.vz < 0
      )
        fleet!.push(c.id, q.vx * 0.85, q.vz * 0.85);
    }
  }
  /** Has robots walk round one while it stands somewhere, and lets them through again when it has gone. */
  function keep(s: One) {
    const k = s.kept;
    if (!s.awake && k && s.at.kind !== 'dolphin') return;
    const { x, y, z, yaw, kind } = s.at;
    const { wide, long, high } = SPEC[kind];
    const far = Math.hypot(wide, long) + 0.36;
    const here = !s.awake && kind !== 'dolphin';
    if (k && (!here || Math.abs(k.x - x) + Math.abs(k.z - z) > 0.2 || Math.abs(angle(k.yaw - yaw)) > 0.1)) {
      k.free();
      delete s.kept;
    }
    if (here && !s.kept && host.guide)
      s.kept = {
        x,
        z,
        yaw,
        free: block(
          host.guide,
          x - far,
          z - far,
          x + far,
          z + far,
          (px, py, pz) => py < y + high && py + 1.8 > y && meet(px, pz, 0, 0.36, 0.36, x, z, yaw, wide, long) > 0,
        ),
      };
  }
  let railed = false;
  function fence() {
    if (railed || !hitch || !host.guide) return;
    railed = true;
    const { x, y, z } = hitch;
    const r = RAIL.long + 0.4;
    block(
      host.guide,
      x - r,
      z - r,
      x + r,
      z + r,
      (px, py, pz) => py < y + 1 && py + 1.8 > y && meet(px, pz, 0, 0.36, 0.36, x, z, RAIL.yaw, RAIL.long, 0.12) > 0,
    );
  }
  const saddled = riders(
    host,
    land,
    kind => OVER[kind],
    () => all.map(s => s.at),
    id => {
      const s = all[id];
      return !!s && !s.rider && s.at.wild <= 0 && host.ticks > s.sulks && Math.hypot(s.at.vx, s.at.vz) < 4;
    },
    off,
  );

  // ---- Paint
  let hitOne: One | null = null;
  const poses: [Steed, number, boolean][] = [];
  /** Its coat keeps the paint, where it landed. */
  function stain(s: One, by: Player, x: number, y: number, z: number) {
    const q = s.at;
    const { long, wide, high } = SPEC[q.kind];
    const sn = Math.sin(q.yaw);
    const cs = Math.cos(q.yaw);
    const dx = x - q.x;
    const dz = z - q.z;
    const along = clamp((dx * sn + dz * cs) / (long * 2), -0.5, 0.5);
    const across = clamp((dx * cs - dz * sn) / (wide * 2), -0.5, 0.5);
    const up = clamp((y - q.y) / high - (q.kind === 'dolphin' ? 0 : 0.5), -0.5, 0.5);
    const c = host.teams ? by.team : by.color;
    const side = up > 0.4 ? 2 : Math.abs(along) > 0.46 ? (along < 0 ? 4 : 3) : across < 0 ? 0 : 1;
    const u = Math.round((along + 0.5) * 15);
    const v = Math.round(((side === 2 ? across : up) + 0.5) * 15);
    const n = c + 32 * (side + 8 * (u + 16 * v));
    s.paint = s.paint.length < COAT ? [...s.paint, n] : s.paint.with(Math.floor(rnd() * COAT), n);
  }
  /** Paint has met one. */
  function stung(s: One, by: Player, y: number, ahead: number) {
    const q = s.at;
    const r = s.rider ? host.find(s.rider) : undefined;
    const { fright } = SPEC[q.kind];
    // Their own side's paint is only a nuisance to it.
    if (r && r !== by && host.teams && r.team === by.team) return;
    if (!r) {
      s.hates = by.id;
      s.grudge = host.ticks + seconds(GRUDGE);
    }
    // What is a shell for? Only its head and legs mind.
    if (fright === 'tuck' && ahead < 1.15 && y - q.y > 0.3) return;
    if (!scare(s, by.body.x, by.body.z)) return;
    if (r && fright === 'dash' && rnd() < THROWS) thrown(r, s);
  }

  /** The nearest side of the one they could get on, more or less, as they are long. */
  function near(p: Player): Spot | null {
    const b = jumper(p);
    const q = all[within(b, b.herd)]?.at;
    if (!q) return null;
    const k =
      Math.max(AGAINST, besideOf(KINDS.indexOf(q.kind), q.x, q.z, q.yaw, b.x, b.z)) /
      (Math.hypot(q.x - b.x, q.z - b.z) || 1);
    return { x: b.x + (q.x - b.x) * k, y: b.y, z: b.z + (q.z - b.z) * k };
  }
  /** Which of them G is for, for somebody there, by its id, unless it is more plainly for something else, or -1. */
  function handy(p: Player): number {
    const at = near(p);
    const b = jumper(p);
    if (!at) return -1;
    const least = plainly(p, at) - 1e-6;
    return host.reached(p).some(o => plainly(p, o) < least) ? -1 : within(b, b.herd);
  }

  deal();
  // Now, or everybody waits for it when the first of them takes a step.
  leavesOf(w);
  return {
    is: 'steed',
    all,
    only(these) {
      all.length = 0;
      hitch = null;
      for (const [kind, x, z] of these) add(kind, x, z, 0, [x, z, STRAYS]);
    },
    leave: off,
    press(p) {
      const b = jumper(p);
      if (b.mount) {
        off(p);
        return true;
      }
      const id = handy(p);
      if (id < 0) return false;
      // Whether it will have them or not, that was what they asked.
      getOn(p, id);
      return true;
    },
    reach: p => (jumper(p).mount ? p.body : near(p)),
    own(id) {
      const p = host.find(id);
      const n = p?.alive && !isRobot(id) ? handy(p) : -1;
      return n < 0 ? {} : { steed: n };
    },
    out(p) {
      saddled.out(p);
      const s = mine(p);
      if (s) {
        s.at = jumper(p).mount!;
        loose(s);
      }
      delete jumper(p).mount;
    },
    heed: saddled.heed,
    steps: saddled.steps,
    tick() {
      if (!all.length) return;
      fence();
      const wave = tide();
      let crafts: ReturnType<NonNullable<ReturnType<typeof craftOf.get>>['all']> | null = null;
      for (const p of host.players) {
        const b = jumper(p);
        const m = b.mount;
        if (!m) continue;
        // Whoever has just taken over from a robot is put right here, and whoever has stepped across into something
        // else is let go.
        const s = all[m.id];
        if (s.rider !== p.id) {
          if (p.alive && !host.find(s.rider)) s.rider = p.id;
          else delete b.mount;
        }
        if (b.mount && (b.drive || b.seat || b.rail || b.air || b.aboard)) {
          s.at = b.mount;
          delete b.mount;
          if (s.rider === p.id) loose(s);
        }
      }
      for (const s of all) {
        const p = s.rider ? host.find(s.rider) : undefined;
        // Gone, or flung off.
        if (s.rider && !(p?.alive && jumper(p).mount)) {
          loose(s);
          if (p?.alive) scare(s, p.body.x, p.body.z);
        }
        if (s.rider) {
          s.at = jumper(p!).mount!;
          wake(s);
        } else {
          minds(s);
          // The train puts one that is in its way out of it, and it goes on by itself from there.
          const hit = struck(w, s.at, host.ticks, 0);
          if (hit) {
            put(s, hit);
            scare(s, hit.x - hit.vx, hit.z - hit.vz, 0.6);
          }
          const was = s.at;
          const k = mind(s);
          const moves = !!k.fwd || !!k.b || was.wild > 0;
          if (moves || (wave && stirred(w, wave, was.x, was.z)) || was !== s.at) wake(s);
          if (s.awake) {
            crafts ??= craftOf.get(w)?.all() ?? [];
            const next = moveOn(
              w,
              s.at,
              k,
              wave,
              herd(was.x, was.y, was.z, 9, s),
              listed(crafts, was.x, was.y, was.z, 9),
              false,
            );
            if (moves) next.on &= ~GRAZES;
            s.at = next;
            const rests =
              Math.hypot(next.vx, next.vz) < 0.03 &&
              Math.abs(next.y - was.y) < 0.0005 &&
              Math.abs(next.turn) < 0.01 &&
              Math.abs(next.pitch - was.pitch) < 0.0005 &&
              !next.wild &&
              !(next.on & (ALOFT | AFLOAT));
            if (!rests || moves) s.still = 0;
            else if (++s.still > SETTLE) {
              s.awake = false;
              s.at = { ...next, vx: 0, vy: 0, vz: 0, turn: 0 };
              s.trail.length = 0;
            }
          }
          stranded(s, wave !== undefined);
        }
        if (host.ticks < s.balks) {
          if (!(s.at.on & BALKS)) s.at = { ...s.at, on: s.at.on | BALKS };
        } else if (s.at.on & BALKS && !s.awake) s.at = { ...s.at, on: s.at.on & ~BALKS };
      }
      for (const s of all) {
        if (s.awake) barge(s);
        gush(s);
      }
      for (const s of all) {
        keep(s);
        if (s.awake) {
          s.trail.push(s.at);
          if (s.trail.length > REWIND + 1) s.trail.shift();
        }
      }
      for (const p of host.players) {
        if (p.alive) {
          const b = jumper(p);
          const to =
            b.aboard || b.air || b.seat || b.drive || b.rail
              ? undefined
              : b.mount
                ? herd(b.x, b.y, b.z, FAR, all[b.mount.id])
                : herd(b.x, b.y, b.z, CLOSE, null);
          if (same(b.herd, to)) continue;
          if (to) b.herd = [...to];
          else delete b.herd;
        }
      }
      if (host.ticks % 10 === 0) {
        for (const p of host.players) {
          if (p.alive && isRobot(p.id)) {
            const s = all[saddled.wants(p)];
            const b = jumper(p);
            if (
              s &&
              free(b) &&
              besideOf(KINDS.indexOf(s.at.kind), s.at.x, s.at.z, s.at.yaw, b.x, b.z) < REACH &&
              Math.abs(b.y - s.at.y) < 2 &&
              getOn(p, s.at.id)
            )
              saddled.set(p);
          }
        }
      }
    },
    blocks(...way) {
      poses.length = 0;
      for (const s of all) poses.push([s.trail[0] ?? s.at, KINDS.indexOf(s.at.kind), s.rider > 0]);
      if (hitch) poses.push([hitch, KINDS.length, false]);
      const at = stopped(poses, ...way);
      if (at !== null) hitOne = all[met.n] ?? null;
      return at;
    },
    hit(by, [x, y, z]) {
      const s = hitOne;
      if (!s) return;
      const q = s.at;
      const ahead = -((x - q.x) * Math.sin(q.yaw) + (z - q.z) * Math.cos(q.yaw));
      stain(s, by, x, y, z);
      stung(s, by, y, ahead);
      host.did(by, 'animal', 1000 + q.id);
    },
    painted(_, [x, y, z]) {
      for (const s of all) {
        if (
          !s.rider &&
          s.at.kind === 'ostrich' &&
          Math.hypot(s.at.x - x, s.at.z - z) < STARTS &&
          Math.abs(s.at.y - y) < 3
        )
          scare(s, x, z);
      }
    },
    boom(by, [x, y, z], reach) {
      for (const s of all) {
        const q = s.at;
        const d = Math.hypot(q.x - x, q.y + 1 - y, q.z - z);
        if (d > reach + 2) continue;
        if (d < reach * 0.9) {
          for (let i = 0; i < 3; i++)
            stain(
              s,
              by,
              x + (q.x - x) * 0.6 + span(-0.7, 0.7),
              q.y + rnd() * SPEC[q.kind].high,
              z + (q.z - z) * 0.6 + span(-0.7, 0.7),
            );
        }
        scare(s, x, z);
      }
    },
    view() {
      const list: number[] = [];
      const mm = K.mm;
      for (const { at: q, coat, rider } of all)
        list.push(
          KINDS.indexOf(q.kind) * 8 + coat,
          mm(q.x),
          mm(q.y),
          mm(q.z),
          mm(angle(q.yaw)),
          mm(q.pitch),
          q.on & 255 & ~(q.kind === 'dolphin' ? 0 : UNDER),
          rider,
        );
      if (hitch) list.push(KINDS.length * 8, hitch.x, mm(hitch.y), hitch.z, hitch.yaw, 0, 0, 0);
      return { steeds: list, steedCoats: all.map(s => s.paint) };
    },
  };
  /** A dolphin the great wave has left on dry land finds its own way back, once nobody is looking for it there. */
  function stranded(s: One, wave: boolean) {
    const q = s.at;
    if (q.kind !== 'dolphin' || wave || q.on & (AFLOAT | ALOFT) || waterAt(w, q.x, q.z)) {
      if (q.kind === 'dolphin') s.balks = 0;
      return;
    }
    if (host.ticks % 60 || host.players.some(p => p.alive && Math.hypot(p.body.x - q.x, p.body.z - q.z) < 40)) return;
    const at = LIVES.dolphin.homes.map(h => [h, spot('dolphin', h)] as const).find(([, p]) => p);
    if (at) {
      s.home = at[0];
      put(s, {
        ...standing(q.id, q.kind, at[1]!.x, (waterAt(w, at[1]!.x, at[1]!.z)?.y ?? 0) - 1.5, at[1]!.z, q.yaw),
        wild: 0,
      });
    }
  }
  /** Over a geyser as it goes off, whoever is on one goes up without it. */
  function gush(s: One) {
    if (host.ticks % 6 || !s.awake) return;
    const q = s.at;
    const up = spouting(w, q.x, q.y, q.z, host.ticks);
    if (!up) return;
    const p = s.rider ? host.find(s.rider) : undefined;
    if (p) {
      const b = jumper(p);
      off(p);
      b.x = q.x;
      b.z = q.z;
      b.y = q.y + SPEC[q.kind].seat[1];
      b.vx = b.vz = 0;
      b.vy = up;
      b.ground = false;
    }
    put(s, { ...s.at, vy: 9, up: 0.1 });
    scare(s, q.x + 1, q.z);
  }
};
