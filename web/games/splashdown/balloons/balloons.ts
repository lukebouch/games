// The server's side of the balloons: where each one is and who is in it, getting in and out, paint and lightning and
// geysers and everything else that happens to one, those that drift about by themselves, and robots that take one.
import { isRobot } from '../../../kit/robots.ts';
import type { Player } from '../fight/players.ts';
import { REWIND } from '../fight/players.ts';
import * as K from '../fight/messages.ts';
import { block } from '../../../engine/nav.ts';
import { cast, groundAt, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { bulky } from '../fleet/fleet.ts';
import { BASKET_AT } from '../fleet/drive.ts';
import { waterAt } from '../fleet/solid.ts';
import { AGAINST, jumper, type Host, type Part, type Spot } from '../parts.ts';
import { ASHORE } from '../places.ts';
import { gushAt, ridesOf } from '../rides/lines.ts';
import { boltAt } from '../skies/bolt.ts';
import { dayAt, type Told as Sky } from '../skies/today.ts';
import { nowOf } from '../tempest/sway.ts';
import { DESIGNS, GUESTS, fatOf } from './designs.ts';
import { BURNS, VENTS, fly, resting, type Balloon } from './fly.ts';
import { courseTo, dry, hold, steer, type Course } from './helm.ts';
import { berths } from './place.ts';
import { aeronauts } from './aeronauts.ts';
import { BASKET, MIDDLE, NEAR, REACH, SEATS } from './shape.ts';
import { besideOf, free, levelWith, over, stand, type Aboard } from './step.ts';
import { BURN, DOWN, TIED, VENT, cellAt, last, met, type Fat, type Stands, type Told } from './told.ts';
import { GUSTY, blown, blowAt, dealWinds, type Winds } from './wind.ts';

/**
 * How likely one, two and three of them are, that one of those is up already, and that somebody odd is along in one
 * that is, and in one that isn't.
 */
const MANY = [0.3, 0.45, 0.25];
const ADRIFT = 0.45;
const GUEST = 0.6;
const LURKS = 0.12;
/**
 * Once that time is over, how many seconds ahead of where it goes it looks for somewhere to come down, and for how many
 * it is particular about that.
 */
const SOON = 16;
const LATE = 60;
/**
 * How high one that drifts goes, for how many seconds, and how much gas is left in it, at the least and the most. It
 * uses none till somebody is in it.
 */
const HEIGHT = [32, 62] as const;
const STAYS = [80, 190] as const;
const LEFT = [0.4, 0.6] as const;
/**
 * The most holes that count, how many a blast makes and how many a twister, and how near a bolt has to come down to
 * one, in metres.
 */
const HOLES = 30;
const BLAST = 5;
const RIPS = 6;
const BOLT = 7;
/** Seconds one stands there with no gas, or too many holes, before the air goes out of it, and that this takes. */
const SPENT = 4;
const FALLS = 7;
/** How high up a balloon is that somebody jumps out of rather than steps out of, in metres. */
const HIGH = 2.4;
/** How near the middle of a robot may come to the side of one that stands there. */
const ROUND = 0.36;
/** How far off two keep each other, in metres, and how far off the Thunderbird's wings are felt. */
const APART = REACH * 2 + 0.6;
const WINGS = 24;
/** How high over the ground somebody has to have been up in one for it to count, in metres. */
export const UP = 40;
export type One = {
  at: Balloon;
  readonly design: number;
  guest: number;
  /** Who is in it, whoever has the burner first. */ in: number[];
  torn: number[];
  /** How far it has gone flat, and for how many ticks it has had nothing left to fly with. */ flat: number;
  spent: number;
  /** Ticks it has stood there with somebody in it. */ waits: number;
  /** What its `reel` was the tick before. */ reeled: number;
  /** Where it was the last few ticks, oldest first. */ trail: Stands[];
  now: Stands;
  /** Where it drifts to by itself, and until when it stays up. */ course:
    | (Course & { /** How high it keeps till then. */ up: number })
    | null;
  till: number;
  /** Where it keeps robots from walking, while it stands there. */ kept?: { x: number; z: number; free(): void };
};
/**
 * Every balloon of the match being played in a world, and a way to push one along or put holes in it, for whatever else
 * goes about in it.
 */
export const balloonsOf = new WeakMap<
  World,
  {
    all(): readonly Balloon[];
    push(id: number, vx: number, vy: number, vz: number): void;
    tear(id: number, holes: number): void;
  }
>();
/**
 * What it needs to know of a legend: whether it flies, where it is, and where its lightning strikes, as
 * wildlife/legend.ts has it.
 */
export type Bird = { k: { leaves: string }; at: Spot; gone: boolean; marks: readonly number[] };

/**
 * `there` is whatever else has been put about the island for this match, and how much room it takes, and `meet` is
 * where the balloon meet is, if it is there.
 */
export function balloons(
  host: Host,
  sky: Sky['sky'],
  there: readonly { x: number; z: number; room: number }[],
  bird?: Bird,
  meet?: { x: number; z: number },
): Part & { balloons: readonly One[] } {
  const w = host.world;
  const { rnd } = host;
  const calm = dealWinds(rnd);
  const hw = w.w / 2;
  const hd = w.d / 2;
  const all: One[] = [];
  const taken = [
    ...there,
    ...(w.posts ?? []).map(({ x, z, r }) => ({ x, z, room: r })),
    ...(w.marks ?? [])
      .filter(m => m.is !== 'balloon')
      .map(({ x, z, kind }) => ({ x, z, room: kind === 'craft' ? 3 : 1 })),
  ];
  const clear = (x: number, z: number, room: number) =>
    taken.every(o => (o.x - x) ** 2 + (o.z - z) ** 2 > (o.room + room) ** 2);
  let hard = dayAt(sky, Infinity).wind;
  let winds: Winds = blown(calm, hard);
  const between = ([lo, hi]: readonly [number, number]) => lo + (hi - lo) * rnd();

  // ---- Setting out
  const many = rnd();
  const n = many < MANY[0] ? 1 : many < MANY[0] + MANY[1] ? 2 : 3;
  const looks = new Set<number>();
  const design = () => {
    let d;
    do d = Math.floor(rnd() * DESIGNS.length);
    while (looks.has(d));
    looks.add(d);
    return d;
  };
  const guest = () => 1 + Math.floor(rnd() * (GUESTS.length - 1));
  const add = (at: Balloon, who: number, course: One['course']): One => {
    const o: One = {
      at,
      design: design(),
      guest: who,
      in: [],
      torn: [],
      flat: 0,
      spent: 0,
      waits: 0,
      reeled: 0,
      trail: [],
      now: { x: 0, y: 0, z: 0, yaw: 0, ax: 0, az: 0 },
      course,
      till: 0,
    };
    o.now = stands(at);
    all.push(o);
    return o;
  };
  const drifts = rnd() < ADRIFT;
  const spots = berths(w, drifts ? Math.max(1, n - 1) : n, rnd, clear, meet);
  for (const { x, y, z } of spots) {
    const a = rnd() * Math.PI * 2;
    add({ ...resting(all.length, x, y, z, winds), c: Math.cos(a), s: Math.sin(a) }, rnd() < LURKS ? guest() : 0, null);
  }
  if (drifts || !all.length) {
    // Up already, a good way upwind of somewhere, so that it comes over the island.
    const to = ASHORE[Math.floor(rnd() * ASHORE.length)];
    const y = between(HEIGHT);
    const v = blowAt(winds, y, { x: 0, z: 0 });
    const far = 60 + rnd() * 90;
    const l = Math.hypot(v.x, v.z);
    const x = Math.max(60 - hw, Math.min(hw - 60, to.x - (v.x / l) * far));
    const z = Math.max(60 - hd, Math.min(hd - 60, to.z - (v.z / l) * far));
    const up = Math.max(y, groundAt(w, x, z) + 30);
    const o = add(
      {
        ...resting(all.length, x, up, z, winds),
        tied: false,
        down: false,
        heat: 0.5 + (up / 170) ** 2,
        gas: between(LEFT),
        vx: v.x,
        vz: v.z,
      },
      rnd() < GUEST ? guest() : 0,
      { ...courseTo(to.x, to.z, up), up },
    );
    o.till = Math.round(between(STAYS) / TICK);
  }
  function stands(q: Balloon): Stands {
    return { x: q.x, y: q.y, z: q.z, yaw: Math.atan2(q.s, q.c), ax: q.ax, az: q.az };
  }

  // ---- Getting in and out
  const inside = (p: Player): One | undefined => all.find(c => c.in.includes(p.id));
  /** Puts how one goes back where it is kept, which is with everyone in it. */
  function put(c: One, q: Balloon) {
    c.at = q;
    c.in.forEach((id, i) => {
      const p = host.find(id);
      if (p) seat(p, c, i === 0);
    });
  }
  function seat(p: Player, c: One, pilot: boolean) {
    const b = jumper(p);
    const r = b.rail as Aboard;
    const { does: _, ...rest } = r;
    b.rail = pilot && isRobot(p.id) ? { ...rest, pilot, does: r.does ?? 0, q: c.at } : { ...rest, pilot, q: c.at };
    stand(b, b.rail);
  }
  function load(c: One) {
    put(c, { ...c.at, load: c.in.length });
  }
  /** How far it is down from its basket to land or water. */
  const height = (q: Balloon) =>
    Math.min(
      cast(w, q.x, q.y + 0.05, q.z, 0, -1, 0, 90)?.dist ?? 90,
      q.y - (waterAt(w, q.x, q.z, tide(), true)?.y ?? -Infinity),
    );
  function board(p: Player, c: One) {
    const b = jumper(p);
    const q = c.at;
    const dx = b.x - q.x;
    const dz = b.z - q.z;
    const m = BASKET.room;
    const lim = (v: number) => Math.max(-m, Math.min(m, v));
    delete b.swim;
    delete b.breath;
    delete b.line;
    delete b.glide;
    delete b.near;
    delete b.jet;
    const robot = isRobot(p.id);
    const first = host.find(c.in[0]);
    // A robot gives up the burner to a person.
    if (!robot && first && isRobot(first.id)) c.in.unshift(p.id);
    else c.in.push(p.id);
    b.rail = {
      on: 'balloon',
      n: q.id,
      t: 0,
      r: lim(dx * q.c - dz * q.s),
      d: lim(dx * q.s + dz * q.c),
      vr: 0,
      vd: 0,
      pilot: false,
      q,
    };
    c.course = null;
    load(c);
  }
  /** Leaves nobody's place empty, and says whether they were in it. */
  function gone(id: number): One | undefined {
    const c = all.find(c => c.in.includes(id));
    if (c) {
      c.in = c.in.filter(i => i !== id);
      load(c);
    }
    return c;
  }
  function getOut(p: Player) {
    const c = inside(p);
    const b = jumper(p);
    if (!c) return;
    const high = height(c.at) > HIGH;
    c.in = c.in.filter(i => i !== p.id);
    over(w, b, p.yaw, high);
    load(c);
  }
  /** The nearest they could get into from there. */
  function handy(p: Player): One | null {
    const b = jumper(p);
    if (!free(b)) return null;
    let best: One | null = null;
    let near = NEAR;
    for (const c of all) {
      if (c.flat || !levelWith(c.at, b.y)) continue;
      const d = besideOf(c.at, b.x, b.z);
      if (d < near && (c.in.length < SEATS || (!isRobot(p.id) && c.in.some(isRobot) && height(c.at) < HIGH))) {
        near = d;
        best = c;
      }
    }
    return best;
  }

  // ---- What happens to one
  function tear(c: One, by: number, cell: number, holes: number) {
    c.torn.push(cell, by);
    if (c.torn.length > HOLES * 2) c.torn = c.torn.slice(-HOLES * 2);
    // Told to browsers as it is, so replaced and not changed.
    c.torn = [...c.torn];
    put(c, { ...c.at, holes: Math.min(HOLES, c.at.holes + holes) });
    // With nobody in it, one that drifts about comes down if it is shot at.
    if (c.course && c.at.holes > 5) c.till = 0;
  }
  const struck = (c: One) => {
    for (let i = 0; i < BLAST; i++) tear(c, 0, Math.floor(rnd() * 512), 1);
  };
  const tide = () => {
    for (const p of host.players) {
      const t = p.alive && jumper(p).tide;
      if (t) return t;
    }
    return undefined;
  };
  const nudge = (c: One, x: number, y: number, z: number, heat = 0) =>
    put(c, { ...c.at, vx: c.at.vx + x, vy: c.at.vy + y, vz: c.at.vz + z, heat: Math.min(1, c.at.heat + heat) });
  const geysers = ridesOf(w).geysers;
  const gush = { warn: 0, up: 0, since: 0 };
  function suffers(c: One) {
    const q = c.at;
    if (q.tied || c.flat) return;
    for (const g of geysers) {
      const x = q.x - g.x;
      const z = q.z - g.z;
      if (x * x + z * z < 30 && q.y > g.y - 1 && q.y < g.y + g.h + 2 && gushAt(g, host.ticks, gush).up > 0.2)
        nudge(c, x * 0.3 * TICK, (q.vy < 6 ? 9 : 0) * TICK, z * 0.3 * TICK, 0.05 * TICK);
    }
    for (const o of all) {
      if (o !== c && !o.flat && Math.abs(o.at.y - q.y) < 13) {
        const x = q.x - o.at.x;
        const z = q.z - o.at.z;
        const d = Math.sqrt(x * x + z * z) || 1;
        if (d < APART) nudge(c, (x / d) * (APART - d) * 1.2 * TICK, 0, (z / d) * (APART - d) * 1.2 * TICK);
      }
    }
    if (bird && !bird.gone && bird.k.leaves === 'flies') {
      const { at, marks } = bird;
      const x = q.x - at.x;
      const z = q.z - at.z;
      const d = Math.sqrt(x * x + z * z) || 1;
      if (d < WINGS && Math.abs(at.y - q.y - MIDDLE) < 16)
        nudge(c, (x / d) * (1 - d / WINGS) * 7 * TICK, 0, (z / d) * (1 - d / WINGS) * 7 * TICK);
      // It doesn't care for anything taller than it is.
      for (let i = 0; i < marks.length; i += 4) {
        if (marks[i + 3] === host.ticks && (marks[i] / 10 - q.x) ** 2 + (marks[i + 1] / 10 - q.z) ** 2 < BOLT * BOLT)
          struck(c);
      }
    }
    if (winds[GUSTY] > 0) {
      const b = boltAt(host.ticks, dayAt(sky, host.left).storm, w.w, w.d);
      if (b && b.at === host.ticks && (b.x - q.x) ** 2 + (b.z - q.z) ** 2 < BOLT * BOLT * 2) struck(c);
    }
  }
  /**
   * What does the work in one that drifts by itself. It stays up for its time, and then comes down where that is a good
   * place to.
   */
  function drift(c: One): number {
    const q = c.at;
    const r = c.course!;
    const far = Math.abs(q.x) > hw * 0.75 || Math.abs(q.z) > hd * 0.75;
    if (host.ticks > c.till) {
      if (q.down) {
        c.course = null;
        return 0;
      }
      // Wherever it is then, it makes for whatever lies nearest the way it goes, or it might be up there looking for a
      // wind back for the rest of the match.
      if (!r.lands && host.ticks % 240 === 0) {
        const x = q.x + q.vx * SOON;
        const z = q.z + q.vz * SOON;
        const off = (o: { x: number; z: number }) => (o.x - x) ** 2 + (o.z - z) ** 2;
        const to = ASHORE.reduce((a, b) => (off(b) < off(a) ? b : a));
        r.x = to.x;
        r.z = to.z;
        if (host.ticks > c.till + LATE / TICK && dry(w, q.x, q.z)) r.lands = true;
      }
      return steer(w, q, r, host.ticks);
    }
    // The wind takes it where it likes, until that is out to sea.
    if (!far) return hold(q, Math.max(r.up, groundAt(w, q.x, q.z) + 20));
    // Until then it is always on its way to somewhere else.
    if (r.lands || (host.played && host.ticks % 300 === 0 && !host.inside(r.x, r.z, 60))) {
      const to = ASHORE[Math.floor(rnd() * ASHORE.length)];
      Object.assign(r, courseTo(to.x, to.z, r.y));
    }
    return steer(w, q, r, host.ticks);
  }
  /** Has robots walk round one while it stands somewhere, and lets them through again when it has gone. */
  function keep(c: One) {
    const { x, y, z, down } = c.at;
    const r = BASKET.half * 1.3 + ROUND;
    const k = c.kept;
    if (k && (!down || (k.x - x) ** 2 + (k.z - z) ** 2 > 0.04)) {
      k.free();
      delete c.kept;
    }
    if (down && !c.kept && host.guide)
      c.kept = {
        x,
        z,
        free: block(
          host.guide,
          x - r,
          z - r,
          x + r,
          z + r,
          (px, py, pz) => py < y + 1.2 && py + 1.8 > y && besideOf(c.at, px, pz) < ROUND,
        ),
      };
  }

  const robots = aeronauts(host, () => all, { board, getOut, height });
  /** Every basket, for whoever walks or drives into one. */
  const bulk = () =>
    all.flatMap(({ at: q, now }) => [
      BASKET_AT,
      K.mm(q.x),
      K.mm(q.y),
      K.mm(q.z),
      K.mm(now.yaw),
      K.mm(q.vx),
      K.mm(q.vz),
    ]);
  let baskets = bulk();
  bulky.set(w, () => baskets);
  balloonsOf.set(w, {
    all: () => all.map(c => c.at),
    push: (id, vx, vy, vz) => {
      const c = all[id];
      put(c, { ...c.at, vx, vy, vz, tied: false, down: false });
    },
    tear: (id, holes) => {
      for (let i = 0; i < holes; i++) tear(all[id], 0, Math.floor(rnd() * 512), 1);
    },
  });
  const highest = new Map<number, number>();
  const shape = (c: One): Fat | null => (c.flat > 0.15 ? null : fatOf(c.design));
  return {
    is: 'balloon',
    balloons: all,
    press(p) {
      if (inside(p)) {
        getOut(p);
        return true;
      }
      const c = handy(p);
      if (!c) return false;
      if (c.in.length >= SEATS) getOut(host.find(c.in.findLast(isRobot)!)!);
      board(p, c);
      return true;
    },
    reach(p) {
      const { x, y, z } = p.body;
      if (inside(p)) return p.body;
      const c = handy(p)?.at;
      if (!c) return null;
      const k = Math.max(AGAINST, besideOf(c, x, z)) / (Math.sqrt((c.x - x) ** 2 + (c.z - z) ** 2) || 1);
      return { x: x + (c.x - x) * k, y, z: z + (c.z - z) * k };
    },
    out(p) {
      const c = gone(p.id);
      const b = jumper(p);
      if (c && b.rail?.on === 'balloon') delete b.rail;
      robots.out(p);
    },
    heed: robots.heed,
    quest: robots.quest,
    /**
     * Robots in a balloon shoot at whoever is about as they would on foot, and what they do at the burner is seen to
     * below.
     */
    tick() {
      const now = host.ticks;
      const wave = tide();
      if (now % 60 === 0) {
        const blows = Math.round(dayAt(sky, host.left).wind * 20) / 20;
        if (blows !== hard) {
          hard = blows;
          winds = blown(calm, hard);
          for (const c of all) put(c, { ...c.at, winds });
        }
      }
      for (const p of host.players) {
        const b = jumper(p);
        // Whoever has just taken over from a robot is put in its place, and whoever has gone is let go of.
        if (b.rail?.on === 'balloon' && !inside(p)) {
          const c = all[b.rail.n];
          const i = c.in.findIndex(id => !host.find(id));
          if (p.alive && i >= 0) {
            c.in[i] = p.id;
            load(c);
          } else {
            delete b.rail;
          }
        }
      }
      for (const c of all) {
        for (const id of [...c.in]) {
          const p = host.find(id);
          if (!p?.alive || jumper(p).rail?.on !== 'balloon') gone(id);
        }
        const p = c.in.length ? host.find(c.in[0]) : undefined;
        if (p) {
          c.at = (jumper(p).rail as Aboard).q;
        } else {
          const does = c.course ? drift(c) : 0;
          const { gas } = c.at;
          c.at = fly(w, c.at, !!(does & BURNS), !!(does & VENTS), { ...nowOf(w), tide: wave });
          if (c.course) c.at.gas = gas;
        }
        // It doesn't come out of a twister in one piece.
        if (c.at.reel < 0 && c.reeled >= 0) {
          for (let i = 0; i < RIPS; i++) tear(c, 0, Math.floor(rnd() * 512), 1);
        }
        c.reeled = c.at.reel;
        suffers(c);
        // Whoever only rides in it is put where it has got to.
        for (let i = 0; i < c.in.length; i++) seat(host.find(c.in[i])!, c, i === 0);
        c.waits = c.in.length && c.at.down ? c.waits + 1 : 0;
        c.now = stands(c.at);
        c.trail.push(c.now);
        if (c.trail.length > REWIND + 1) c.trail.shift();
        keep(c);
        // Nothing left to fly with: the air goes out of it.
        c.spent = c.at.down && !c.at.tied && (c.at.gas <= 0 || (c.at.holes > 20 && !c.in.length)) ? c.spent + 1 : 0;
        if (c.flat || c.spent > SPENT / TICK) c.flat = Math.min(1, c.flat + TICK / FALLS);
      }
      if (now % 15 === 0) {
        for (const c of all) {
          for (const id of c.in) {
            const up = height(c.at);
            const was = highest.get(id) ?? 0;
            if (up > was) {
              highest.set(id, up);
              if (was < UP && up >= UP) host.did(host.find(id)!, 'balloon', c.at.id);
            }
          }
        }
      }
      robots.tick();
      baskets = bulk();
    },
    blocks(...way) {
      return met(
        all.map(c => [c.trail[0] ?? c.now, shape(c)] as const),
        ...way,
      );
    },
    hit(by) {
      const c = all[last.n];
      if (c && last.cell >= 0) tear(c, by.id, last.cell, 1);
    },
    boom(by, at, reach) {
      for (const c of all) {
        const { x, y, z, yaw, ax, az } = c.now;
        const dx = at[0] - x - ax * MIDDLE;
        const dy = at[1] - y - MIDDLE;
        const dz = at[2] - z - az * MIDDLE;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (c.flat || d > REACH + reach * 0.6) continue;
        const round = Math.atan2(dx, dz) - yaw;
        for (let i = 0; i < BLAST; i++)
          tear(c, by.id, cellAt(round + (((i * 7) % 5) - 2) * 0.16, dy / (d || 1) + (((i * 3) % 5) - 2) * 0.13), 1);
      }
    },
    baits: p => robots.baits(p),
    view() {
      const r = (n: number) => Math.round(n * 1000) / 1000;
      const cents = (n: number) => Math.round(n * 100) / 100;
      const told: number[] = [];
      for (const { at: q, design, guest, in: who, flat, now } of all) {
        told.push(
          design,
          cents(q.x),
          cents(q.y),
          cents(q.z),
          r(now.yaw),
          r(q.ax),
          r(q.az),
          cents(q.heat),
          cents(q.gas),
          (q.on & BURNS ? BURN : 0) | (q.on & VENTS ? VENT : 0) | (q.tied ? TIED : 0) | (q.down ? DOWN : 0),
          q.holes,
          cents(flat),
          guest,
        );
        for (let i = 0; i < SEATS; i++) {
          const p = who[i] ? host.find(who[i]) : undefined;
          const at = p && jumper(p).rail;
          if (at?.on === 'balloon') told.push(p!.id, cents(at.r), cents(at.d));
          else told.push(0, 0, 0);
        }
      }
      return { winds, balloons: told, torn: all.map(c => c.torn) } satisfies Told;
    },
  };
}
