// Getting in and out of whatever there is to drive, on the server: who may get into what, and where they are put down.
import { isRobot } from '../../../kit/robots.ts';
import { cast } from '../../../engine/world.ts';
import type { Player } from '../fight/players.ts';
import * as P from '../fight/guns.ts';
import { AGAINST, jumper, type Host, type Spot } from '../parts.ts';
import { SPEC } from './craft.ts';
import { sit, type Drive } from './drive.ts';
import { meet, out, waterAt } from './solid.ts';
import { HALF, PERSON, standAt, tideOf } from './stands.ts';
import { REACH, besideOf, levelWith } from './told.ts';
import type { Vehicle, Vehicles } from './vehicles.ts';

/** How far from its side they are put down, in metres, and how much further if there is no room there. */
const ASIDE = 0.45;
const FURTHER = 0.7;
/** How high over its foot it must be seen from where they are put down. */
const EYE = 1.25;
/** Higher than this over land and water they come off a carpet into the air, and may open their parachute, in metres. */
const HIGH = 2.4;
/** Robots get in with someone of theirs who stops within this many metres of them, for this many ticks. */
const HAIL = 22;
const WAIT = 25;

export class Seats {
  private readonly host: Host;
  private readonly vehicles: Vehicles;

  constructor(host: Host, vehicles: Vehicles) {
    this.host = host;
    this.vehicles = vehicles;
  }

  /** Puts them in that seat, whatever they were doing. */
  take(p: Player, v: Vehicle, n: number) {
    const b = jumper(p);
    delete b.swim;
    delete b.breath;
    delete b.line;
    delete b.glide;
    delete b.near;
    delete b.drive;
    delete b.seat;
    v.seats[n] = p.id;
    this.vehicles.changed = true;
    if (n) {
      b.seat = { id: v.at.id, n };
    } else {
      b.drive = v.at;
      this.vehicles.wake(v);
    }
    sit(b, v.at, n);
  }
  /** The nearest they could get into from there. */
  handy(p: Player): Vehicle | null {
    const b = jumper(p);
    if (b.rail || b.mount) return null;
    let best: Vehicle | null = null;
    let near = REACH;
    for (const v of this.vehicles.all) {
      if (!levelWith(v.at, b.y)) continue;
      const d = besideOf(v.at, b.x, b.z);
      if (d < near && (v.seats.includes(0) || v.seats.some(isRobot))) {
        near = d;
        best = v;
      }
    }
    return best;
  }
  getIn(p: Player): boolean {
    const v = this.handy(p);
    if (!v) return false;
    let n = v.seats.indexOf(0);
    // A robot gives up its seat to a person.
    if (n < 0) {
      n = v.seats.findIndex(isRobot);
      const robot = this.host.find(v.seats[n]);
      if (robot) this.getOut(robot);
      v.seats[n] = 0;
    }
    this.take(p, v, n);
    return true;
  }
  /** What G does for them. False if it is for something else. */
  press(p: Player): boolean {
    const at = this.vehicles.seatOf(p);
    if (!at) return this.getIn(p);
    const [v, n] = at;
    // With nobody at the wheel, a passenger takes it first.
    if (n && !v.seats[0]) {
      v.seats[n] = 0;
      this.take(p, v, 0);
    } else {
      this.getOut(p);
    }
    return true;
  }
  /** Where what G is for is. */
  reach(p: Player): Spot | null {
    if (this.vehicles.seatOf(p)) return p.body;
    const q = this.handy(p)?.at;
    if (!q) return null;
    const { x, y, z } = p.body;
    // The nearest side of it, more or less, as some of them are long. Right up against it is still a little way off, so
    // that where they look counts.
    const k = Math.max(AGAINST, besideOf(q, x, z)) / (Math.hypot(q.x - x, q.z - z) || 1);
    return { x: x + (q.x - x) * k, y, z: z + (q.z - z) * k };
  }

  /** Whether anyone standing there would be in another of them than `not`. */
  private inAnother(not: Vehicle, x: number, y: number, z: number): boolean {
    return this.vehicles.all.some(v => {
      const { at } = v;
      const { low, high, wide, long } = SPEC[at.kind];
      return (
        v !== not &&
        y < at.y + high &&
        y + PERSON > at.y + low &&
        meet(x, z, 0, HALF, HALF, at.x, at.z, at.yaw, wide, long) > 0
      );
    });
  }
  /**
   * Somewhere to stand beside one, or to swim: in sight of it, with room, and not in another. `dry` is only on their
   * feet, and about level with it.
   */
  beside(v: Vehicle, n: number, dry: boolean): (Spot & { afloat: boolean }) | null {
    const level = { ...v.at, pitch: 0, roll: 0 };
    const { seats, wide, long } = SPEC[v.at.kind];
    const [seatX, , seatZ] = seats[n];
    const across = (seatX < 0 ? -1 : 1) * (wide + ASIDE);
    const ahead = long + ASIDE;
    // Off their own side first, by their seat, then at the front, the back, and round the ends of it.
    const places = [
      [across, seatZ],
      [-across, seatZ],
      [across, -long * 0.6],
      [-across, -long * 0.6],
      [across, long * 0.7],
      [-across, long * 0.7],
      [0, ahead],
      [0, -ahead],
    ];
    for (const more of [0, FURTHER]) {
      const k = 1 + more / (wide + ASIDE);
      for (const [px, pz] of places) {
        const { x, z } = out(level, px * k, 0, pz * (Math.abs(pz) > long ? k : 1));
        const spot = standAt(this.host, v.at, EYE, x, z, dry);
        if (spot && !this.inAnother(v, x, spot.y, z)) return spot;
      }
    }
    return null;
  }
  /** Takes them out of the seat they are in, and leaves them where they are. */
  letGo(p: Player) {
    const at = this.vehicles.seatOf(p);
    const b = jumper(p);
    if (at) {
      const [v, n] = at;
      if (!n && b.drive) v.at = b.drive;
      v.seats[n] = 0;
      this.vehicles.wake(v);
    }
    delete b.drive;
    delete b.seat;
  }
  /** Whether a carpet is so high up that whoever gets off it falls. */
  private isHigh({ kind, x, y, z }: Drive): boolean {
    if (kind !== 'carpet') return false;
    const w = this.host.world;
    const sea = waterAt(w, x, z, tideOf(this.host), true);
    return !(sea && y - sea.y < HIGH) && !cast(w, x, y + 0.1, z, 0, -1, 0, HIGH);
  }
  /** Off the side of it, to fall clear of it. */
  private leap(p: Player, q: Drive, n: number) {
    const b = jumper(p);
    const w = this.host.world;
    const { wide, high, seats } = SPEC[q.kind];
    const level = { ...q, pitch: 0, roll: 0 };
    const own = seats[n][0] < 0 ? -1 : 1;
    const side = [own, -own].find(s => {
      const at = out(level, s * (wide + ASIDE), 0.5, seats[n][2]);
      return P.fits(w, at.x, at.y, at.z);
    });
    const at = side ? out(level, side * (wide + ASIDE), 0.5, seats[n][2]) : { x: q.x, y: q.y + high + 0.05, z: q.z };
    Object.assign(b, at);
    const away = (side ?? 0) * 3;
    b.vx = q.vx + Math.cos(q.yaw) * away;
    b.vy = Math.max(0, q.vy) + 2.5;
    b.vz = q.vz - Math.sin(q.yaw) * away;
    b.ground = false;
    b.rail = { on: 'flung', n: -1, t: 0 };
    if (!P.fits(w, b.x, b.y, b.z)) P.unstick(w, b);
  }
  /** Puts them down beside it, or if there is no room, on top. */
  getOut(p: Player) {
    const at = this.vehicles.seatOf(p);
    const b = jumper(p);
    if (!at) {
      this.letGo(p);
      return;
    }
    const [v, n] = at;
    if (!n && b.drive) v.at = b.drive;
    const q = v.at;
    if (this.isHigh(q)) {
      this.letGo(p);
      this.leap(p, q, n);
      return;
    }
    const spot = this.beside(v, n, true) ?? this.beside(v, n, false);
    this.letGo(p);
    b.ground = false;
    b.vx = q.vx * 0.6;
    b.vz = q.vz * 0.6;
    b.vy = Math.min(0, q.vy);
    if (spot) {
      b.x = spot.x;
      b.y = spot.y;
      b.z = spot.z;
      if (!spot.afloat) b.vx = b.vz = 0;
    } else {
      b.x = q.x;
      b.y = q.y + SPEC[q.kind].high + 0.05;
      b.z = q.z;
    }
    const w = this.host.world;
    if (!P.fits(w, b.x, b.y, b.z)) P.unstick(w, b);
  }

  /** One that somebody of theirs has stopped in, near by and with a seat left, for a robot to get in with them. */
  hailed(p: Player): Vehicle | null {
    const { host } = this;
    const b = jumper(p);
    if (!host.teams) return null;
    for (const v of this.vehicles.all) {
      const { kind, x, y, z } = v.at;
      if (v.stood < WAIT || kind === 'jetski' || v.seats.indexOf(0, 1) < 0) continue;
      if (Math.hypot(x - b.x, z - b.z) > HAIL || Math.abs(y - b.y) > 4) continue;
      const driver = this.vehicles.driverOf(v);
      if (driver && !isRobot(driver.id) && driver.team === p.team) return v;
    }
    return null;
  }
}
