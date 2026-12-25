// The server's side of what there is to drive: how each one goes on from tick to tick, and what happens when they meet
// each other, people and paint. Getting in and out is in seats.ts.
import { isRobot } from '../../../kit/robots.ts';
import { angle } from '../../../kit/math.ts';
import { fixed } from '../../../shared/delta.ts';
import type { World } from '../../../engine/world.ts';
import type { Player } from '../fight/players.ts';
import * as K from '../fight/messages.ts';
import { jumper, type Host, type Part } from '../parts.ts';
import { shunted } from '../railway/shunt.ts';
import type { Tide } from '../sea/surface.ts';
import { nowOf, stirs, sway, torn, type Now } from '../tempest/sway.ts';
import { stirred } from '../wave/tide.ts';
import { chauffeur } from './chauffeur.ts';
import { SPEC } from './craft.ts';
import { CRAFT, HORN, coast, resting, sit, type Drive } from './drive.ts';
import { Seats } from './seats.ts';
import { meet } from './solid.ts';
import { leaveTrail, sameList, tideOf } from './stands.ts';
import { REACH, SEATS, besideOf, helm, levelWith, stopped, type Told } from './told.ts';
import { Vehicles, type Vehicle } from './vehicles.ts';

export type { Told };

/** How far off others are told of to whoever drives, and to whoever is on foot, to bump into. */
const FAR = 16;
const CLOSE = 4;
/** Ticks at rest before one is left alone, and that a horn is heard for at the least. */
const SETTLE = 30;
const TOOT = 5;
/**
 * Ticks after nobody drives that robots get out again of what they were driven in, and after which they do so wherever
 * it is.
 */
const LEFT = 60;
const LONG_LEFT = 900;
/** How slowly one goes that waits for somebody to get in, in metres a second. */
const WAITS = 1.4;
/** How fast two must meet to be knocked apart, and how far into each other they may be left, in metres. */
const KNOCKS = -0.35;
const TOUCH = 0.05;

/**
 * Every craft of the match being played in a world, and a way to push one along, for whatever else goes about in it.
 */
export const craftOf = new WeakMap<
  World,
  { all(): readonly Drive[]; push(id: number, vx: number, vz: number): void }
>();
/** Whatever else stands or goes about in a world that people and craft bump into, told as Jumper.near has it. */
export const bulky = new WeakMap<World, () => readonly number[]>();

const way = { x: 0, z: 0 };
/** Two that touch share what speed they met with by their weight, and are never left inside each other. */
function bump(vehicles: Vehicles, a: Vehicle, b: Vehicle) {
  const p = a.at;
  const q = b.at;
  const s = SPEC[p.kind];
  const o = SPEC[q.kind];
  if (Math.abs(p.x - q.x) > 8 || Math.abs(p.z - q.z) > 8) return;
  if (p.y + s.low >= q.y + o.high || p.y + s.high <= q.y + o.low) return;
  const deep = meet(p.x, p.z, p.yaw, s.wide + TOUCH, s.long + TOUCH, q.x, q.z, q.yaw, o.wide, o.long, way);
  if (!deep) return;
  // As fast as they went before each stopped short of the other.
  const met = (a.vx - b.vx) * way.x + (a.vz - b.vz) * way.z;
  const share = o.mass / (s.mass + o.mass);
  const knocked = met < KNOCKS;
  if (!knocked && deep < 0.06) return;
  const by = Math.max(0, deep - TOUCH);
  const moved = (c: Drive, k: number) => {
    const x = c.x + way.x * by * k;
    const z = c.z + way.z * by * k;
    return by && vehicles.fits(c, x, z) ? { x, z } : { x: c.x, z: c.z };
  };
  if (!knocked) {
    vehicles.put(a, { ...p, ...moved(p, share) });
    vehicles.put(b, { ...q, ...moved(q, share - 1) });
    return;
  }
  const push = -1.35 * met;
  const side = way.x * (q.z - p.z) - way.z * (q.x - p.x) > 0 ? 1 : -1;
  const spin = Math.max(-1.2, Math.min(1.2, met * 0.12 * side));
  vehicles.put(a, {
    ...p,
    ...moved(p, share),
    vx: a.vx + way.x * push * share,
    vz: a.vz + way.z * push * share,
    turn: p.turn + spin * share,
  });
  vehicles.put(b, {
    ...q,
    ...moved(q, share - 1),
    vx: b.vx - way.x * push * (1 - share),
    vz: b.vz - way.z * push * (1 - share),
    turn: q.turn + spin * (1 - share),
  });
}

/** What goes for all of them this tick. */
type Weather = {
  tide: Tide | undefined;
  nature: Now | undefined;
  /** What else there is to bump into. */ more: readonly number[];
};

export const fleet = (host: Host): Part => {
  const w = host.world;
  const vehicles = new Vehicles(host);
  const { all } = vehicles;
  const seats = new Seats(host, vehicles);
  const drives = chauffeur(host, {
    count: () => all.length,
    beside(id) {
      const at = seats.beside(all[id], 0, true);
      return at && { x: at.x, y: at.y, z: at.z };
    },
    free(id) {
      const v = all[id];
      return v && !v.seats.some(Boolean) && Math.hypot(v.at.vx, v.at.vz) < 0.5 ? v.at : null;
    },
    leave: p => seats.getOut(p),
  });
  let told: number[] = [];

  /** Whoever has just taken over from a robot, or has gone, is put right. */
  function claim(p: Player) {
    const b = jumper(p);
    const seat = b.drive ?? b.seat;
    if (!seat || vehicles.seatOf(p)) return;
    const v = all[seat.id];
    const n = b.seat?.n ?? 0;
    if (p.alive && !host.find(v.seats[n])) {
      v.seats[n] = p.id;
      vehicles.changed = true;
    } else {
      delete b.drive;
      delete b.seat;
    }
  }
  /** Empties the seats of whoever is no longer in them, and of everyone if it blows too hard to stay in. */
  function empty(v: Vehicle) {
    for (let i = 0; i < v.seats.length; i++) {
      if (!v.seats[i]) continue;
      const p = host.find(v.seats[i]);
      if (p?.alive && (i ? jumper(p).seat : jumper(p).drive)) continue;
      v.seats[i] = 0;
      vehicles.wake(v);
    }
    if (!v.seats.some(Boolean) || !torn(w, v.at)) return;
    for (const id of [...v.seats]) {
      const p = id && host.find(id);
      if (p) seats.getOut(p);
    }
  }
  /** One with nobody at the wheel rolls on, until it has come to rest. */
  function rolls(v: Vehicle, { tide, nature, more }: Weather) {
    const was = v.at;
    if (v.moored) return;
    if (!v.awake && !(tide && stirred(w, tide, was.x, was.z)) && !(nature && stirs(w, was))) return;
    v.awake = true;
    vehicles.changed = true;
    const near = vehicles.near(was.x, was.y, was.z, FAR, v, more);
    v.at = sway(w, coast(w, was, tide, near), nature?.gale, nature?.slip);
    if (!resting(was, v.at)) v.still = 0;
    else if (++v.still > SETTLE) {
      v.awake = false;
      v.at = { ...v.at, vx: 0, vy: 0, vz: 0, turn: 0, steer: 0, gas: 0 };
      v.trail.length = 0;
    }
  }
  function goOn(v: Vehicle, weather: Weather) {
    empty(v);
    const driver = vehicles.driverOf(v);
    v.vx = v.at.vx;
    v.vz = v.at.vz;
    if (driver) {
      v.at = jumper(driver).drive!;
      v.awake = true;
      v.still = 0;
      vehicles.changed = true;
    } else {
      rolls(v, weather);
    }
    if (v.at.on & HORN) v.toot = host.ticks + TOOT;
    if (v.toot >= host.ticks) vehicles.changed = true;
    v.stood = driver && Math.hypot(v.at.vx, v.at.vz) < WAITS ? v.stood + 1 : 0;
    v.empty = driver ? 0 : v.empty + 1;
  }
  function bumps() {
    for (let i = 0; i < all.length; i++) {
      if (!all[i].awake) continue;
      for (let j = 0; j < all.length; j++) {
        if (j !== i && (j > i || !all[j].awake)) bump(vehicles, all[i], all[j]);
      }
    }
  }
  /** The one that the train may be about to run into, for `fitsThere` to be the same for all of them. */
  let shunting: Drive;
  const fitsThere = (x: number, z: number) => vehicles.fits(shunting, x, z);
  function shunt(v: Vehicle) {
    shunting = v.at;
    const to = shunted(w, host.ticks, v.at, SPEC[v.at.kind], fitsThere);
    if (to) vehicles.put(v, to);
  }
  /** Notes where one has got to, and takes its passengers along. */
  function carryOn(v: Vehicle) {
    v.hinders.update(host.guide, !v.awake, v.at, SPEC[v.at.kind]);
    if (v.awake) {
      vehicles.place(v);
      leaveTrail(v.trail, v.at);
    }
    for (let i = 1; i < v.seats.length; i++) {
      if (!v.seats[i]) continue;
      const p = host.find(v.seats[i])!;
      sit(jumper(p), v.at, i);
      if (isRobot(p.id) && v.empty > LEFT && (v.empty > LONG_LEFT || seats.beside(v, i, true))) seats.getOut(p);
    }
  }
  /** Tells everyone what there is about them to bump into. */
  function tellNear(p: Player, more: readonly number[]) {
    const b = jumper(p);
    const q = b.drive;
    let near: readonly number[] | undefined;
    if (!(b.seat || b.aboard || b.air || b.rail))
      near = q ? vehicles.near(q.x, q.y, q.z, FAR, all[q.id], more) : vehicles.near(b.x, b.y, b.z, CLOSE, null, more);
    if (sameList(b.near, near)) return;
    if (near) b.near = [...near];
    else delete b.near;
  }
  /** A robot that has got to what it was after takes the wheel, and one that is waited for gets in. */
  function robotGetsIn(p: Player) {
    const b = jumper(p);
    if (b.drive || b.seat || b.rail || b.aboard || b.air) return;
    const mine = all[drives.wants(p)];
    if (mine && !mine.seats.some(Boolean) && besideOf(mine.at, b.x, b.z) < REACH && levelWith(mine.at, b.y)) {
      seats.take(p, mine, 0);
      drives.set(p);
      return;
    }
    const v = seats.hailed(p);
    if (v && besideOf(v.at, b.x, b.z) < REACH + 0.6 && levelWith(v.at, b.y)) seats.take(p, v, v.seats.indexOf(0, 1));
  }

  craftOf.set(w, {
    all: () => all.map(v => v.at),
    push(id, vx, vz) {
      const v = all[id];
      if (!v.moored) vehicles.put(v, { ...v.at, vx, vz });
    },
  });
  return {
    is: 'craft',
    press: p => seats.press(p),
    reach: p => seats.reach(p),
    out(p) {
      drives.out(p);
      seats.letGo(p);
    },
    heed: drives.heed,
    steps: drives.steps,
    tick() {
      if (!all.length) return;
      const more = bulky.get(w)?.() ?? [];
      const weather = { tide: tideOf(host), nature: nowOf(w), more };
      for (const p of host.players) claim(p);
      for (const v of all) goOn(v, weather);
      bumps();
      for (const v of all) shunt(v);
      for (const v of all) carryOn(v);
      for (const p of host.players) if (p.alive) tellNear(p, more);
      if (host.ticks % 10) return;
      for (const p of host.players) if (p.alive && isRobot(p.id)) robotGetsIn(p);
    },
    /** Robots walk over to someone of theirs who waits for them. */
    quest(p) {
      const v = jumper(p).seat ? null : seats.hailed(p);
      return v && { x: v.at.x, y: v.at.y, z: v.at.z };
    },
    blocks(...ball) {
      return stopped(
        all.map(v => [v.trail[0] ?? v.at, v.at.kind] as const),
        ...ball,
      );
    },
    view() {
      if (!vehicles.changed) return { fleet: told };
      vehicles.changed = false;
      const fleet: number[] = [];
      for (const { at: q, seats, toot } of all) {
        fleet.push(
          CRAFT.indexOf(q.kind),
          K.mm(q.x),
          K.mm(q.y),
          K.mm(q.z),
          K.mm(angle(q.yaw)),
          K.mm(q.pitch),
          K.mm(q.roll),
          Math.round((-Math.sin(q.yaw) * q.vx - Math.cos(q.yaw) * q.vz) * 10) / 10,
          helm(q.steer, q.gas),
          (q.on & ~HORN) | (toot > host.ticks ? HORN : 0),
        );
        for (let i = 0; i < SEATS; i++) fleet.push(seats[i] ?? 0);
      }
      told = fixed(fleet);
      return { fleet: told };
    },
  };
};
