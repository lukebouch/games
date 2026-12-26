// How the craft of a match go on from tick to tick: with somebody at the wheel or rolling on without, into each other, out
// of the way of the train, and with whoever is in them.
import { isRobot } from '../../../kit/robots.ts';
import type { World } from '../../../engine/world.ts';
import type { Player } from '../fight/players.ts';
import { jumper, type Host } from '../parts.ts';
import { shunted } from '../railway/shunt.ts';
import type { Tide } from '../sea/surface.ts';
import { stirs, sway, torn, type Now } from '../tempest/sway.ts';
import { stirred } from '../wave/tide.ts';
import { SPEC } from './craft.ts';
import { HORN, coast, resting, sit, type Drive } from './drive.ts';
import type { Seats } from './seats.ts';
import { meet } from './solid.ts';
import { leaveTrail, sameList } from './stands.ts';
import type { Vehicle, Vehicles } from './vehicles.ts';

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
export type Weather = {
  tide: Tide | undefined;
  nature: Now | undefined;
  /** What else there is to bump into. */
  more: readonly number[];
};

export class Traffic {
  private readonly host: Host;
  private readonly w: World;
  private readonly vehicles: Vehicles;
  private readonly seats: Seats;

  constructor(host: Host, vehicles: Vehicles, seats: Seats) {
    this.host = host;
    this.w = host.world;
    this.vehicles = vehicles;
    this.seats = seats;
  }

  /** Whoever has just taken over from a robot, or has gone, is put right. */
  claim(p: Player) {
    const b = jumper(p);
    const seat = b.drive ?? b.seat;
    if (!seat || this.vehicles.seatOf(p)) return;
    const v = this.vehicles.all[seat.id];
    const n = b.seat?.n ?? 0;
    if (p.alive && !this.host.find(v.seats[n])) {
      v.seats[n] = p.id;
      this.vehicles.changed = true;
    } else {
      delete b.drive;
      delete b.seat;
    }
  }

  /** Empties the seats of whoever is no longer in them, and of everyone if it blows too hard to stay in. */
  private empty(v: Vehicle) {
    for (let i = 0; i < v.seats.length; i++) {
      if (!v.seats[i]) continue;
      const p = this.host.find(v.seats[i]);
      if (p?.alive && (i ? jumper(p).seat : jumper(p).drive)) continue;
      v.seats[i] = 0;
      this.vehicles.wake(v);
    }
    if (!v.seats.some(Boolean) || !torn(this.w, v.at)) return;
    for (const id of [...v.seats]) {
      const p = id && this.host.find(id);
      if (p) this.seats.getOut(p);
    }
  }

  /** One with nobody at the wheel rolls on, until it has come to rest. */
  private rolls(v: Vehicle, { tide, nature, more }: Weather) {
    const was = v.at;
    if (v.moored) return;
    if (!v.awake && !(tide && stirred(this.w, tide, was.x, was.z)) && !(nature && stirs(this.w, was))) return;
    v.awake = true;
    this.vehicles.changed = true;
    const near = this.vehicles.near(was.x, was.y, was.z, FAR, v, more);
    v.at = sway(this.w, coast(this.w, was, tide, near), nature?.gale, nature?.slip);
    if (!resting(was, v.at)) v.still = 0;
    else if (++v.still > SETTLE) {
      v.awake = false;
      v.at = { ...v.at, vx: 0, vy: 0, vz: 0, turn: 0, steer: 0, gas: 0 };
      v.trail.length = 0;
    }
  }

  goOn(v: Vehicle, weather: Weather) {
    this.empty(v);
    const driver = this.vehicles.driverOf(v);
    v.vx = v.at.vx;
    v.vz = v.at.vz;
    if (driver) {
      v.at = jumper(driver).drive!;
      v.awake = true;
      v.still = 0;
      this.vehicles.changed = true;
    } else {
      this.rolls(v, weather);
    }
    if (v.at.on & HORN) v.toot = this.host.ticks + TOOT;
    if (v.toot >= this.host.ticks) this.vehicles.changed = true;
    v.stood = driver && Math.hypot(v.at.vx, v.at.vz) < WAITS ? v.stood + 1 : 0;
    v.empty = driver ? 0 : v.empty + 1;
  }

  bumps() {
    const { all } = this.vehicles;
    for (let i = 0; i < all.length; i++) {
      if (!all[i].awake) continue;
      for (let j = 0; j < all.length; j++) {
        if (j !== i && (j > i || !all[j].awake)) bump(this.vehicles, all[i], all[j]);
      }
    }
  }

  /** The one that the train may be about to run into, for `fitsThere` to be the same for all of them. */
  private shunting: Drive | null = null;
  private readonly fitsThere = (x: number, z: number) => this.vehicles.fits(this.shunting!, x, z);
  shunt(v: Vehicle) {
    this.shunting = v.at;
    const to = shunted(this.w, this.host.ticks, v.at, SPEC[v.at.kind], this.fitsThere);
    if (to) this.vehicles.put(v, to);
  }

  /** Notes where one has got to, and takes its passengers along. */
  carryOn(v: Vehicle) {
    v.hinders.update(this.host.guide, !v.awake, v.at, SPEC[v.at.kind]);
    if (v.awake) {
      this.vehicles.place(v);
      leaveTrail(v.trail, v.at);
    }
    for (let i = 1; i < v.seats.length; i++) {
      if (!v.seats[i]) continue;
      const p = this.host.find(v.seats[i])!;
      sit(jumper(p), v.at, i);
      if (isRobot(p.id) && v.empty > LEFT && (v.empty > LONG_LEFT || this.seats.beside(v, i, true)))
        this.seats.getOut(p);
    }
  }

  /** Tells everyone what there is about them to bump into. */
  tellNear(p: Player, more: readonly number[]) {
    const b = jumper(p);
    const q = b.drive;
    let near: readonly number[] | undefined;
    if (!(b.seat || b.aboard || b.air || b.rail))
      near = q
        ? this.vehicles.near(q.x, q.y, q.z, FAR, this.vehicles.all[q.id], more)
        : this.vehicles.near(b.x, b.y, b.z, CLOSE, null, more);
    if (sameList(b.near, near)) return;
    if (near) b.near = [...near];
    else delete b.near;
  }
}
