// Getting on and off, on the server: which of them somebody would get on, whether it will have them, and where they are
// put down.
import { angle } from '../../../kit/math.ts';
import { isRobot } from '../../../kit/robots.ts';
import type { Player } from '../fight/players.ts';
import * as P from '../fight/guns.ts';
import { meet } from '../fleet/solid.ts';
import { HALF, standAt } from '../fleet/stands.ts';
import { AGAINST, jumper, plainly, type Host, type Spot } from '../parts.ts';
import { onTrack } from '../railway/line.ts';
import { route } from '../wildlife/land.ts';
import { KINDS, SPEC } from './kinds.ts';
import { GRAZES, SLEEPS, type Steed } from './move.ts';
import { OVER, STRAYS, seconds, type Mount, type Stable } from './stable.ts';
import { besideOf, free, sit, within } from './step.ts';
import type { Temper } from './temper.ts';

/** Metres round where it was left that it looks for somewhere to graze. */
const LOOKS = 26;
/** How high over its foot it must be seen from where they are put down. */
const EYE = 1.2;

export class Saddle {
  private readonly host: Host;
  private readonly stable: Stable;
  private readonly temper: Temper;

  constructor(host: Host, stable: Stable, temper: Temper) {
    this.host = host;
    this.stable = stable;
    this.temper = temper;
  }

  // ---- On
  private on(p: Player, m: Mount) {
    const b = jumper(p);
    delete b.swim;
    delete b.line;
    delete b.glide;
    delete b.jet;
    delete b.herd;
    m.rider = p.id;
    m.way = [];
    m.hitched = false;
    b.mount = { ...m.at, on: m.at.on & ~(GRAZES | SLEEPS) };
    m.at = b.mount;
    this.stable.wake(m);
    sit(b, b.mount);
    this.host.did(p, 'ride', KINDS.indexOf(m.at.kind));
  }
  /** Gets them on the one by that id, if it will have them. */
  getOn(p: Player, id: number): boolean {
    const m = this.stable.all[id];
    if (!m || !p.alive || !free(jumper(p))) return false;
    // A robot gives up its place to a person.
    if (m.rider) {
      const rider = this.host.find(m.rider);
      if (!rider || !isRobot(rider.id) || isRobot(p.id)) return false;
      this.off(rider);
    }
    if (this.temper.refuses(p, m)) {
      this.temper.refuse(p, m);
      return false;
    }
    this.on(p, m);
    return true;
  }

  // ---- Off
  /** Lets go of one that somebody was on. It looks about for somewhere near by to graze. */
  loose(m: Mount) {
    const { host, stable } = this;
    m.rider = 0;
    m.way = [];
    m.until = host.ticks + seconds(stable.span(3, 6));
    stable.wake(m);
    const { x, y, z, kind } = m.at;
    const near = stable.spot(kind, [x, z, LOOKS], 40);
    const way = near && (kind === 'dolphin' ? [] : route(stable.land, OVER[kind], x, z, near.x, near.z));
    m.home = near && way ? [near.x, near.z, STRAYS] : [x, z, 6];
    // Left on the railway, it doesn't stay to graze.
    if (way && onTrack(host.world, x, y, z, 1)) {
      m.way = way;
      m.till = host.ticks + seconds(12);
    }
  }
  /** Whether anyone standing there would be in another of them than `not`. */
  private inAnother(not: Steed, { x, y, z }: Spot): boolean {
    return this.stable.all.some(({ at }) => {
      const { wide, long } = SPEC[at.kind];
      return at !== not && Math.abs(at.y - y) < 2 && meet(x, z, 0, HALF, HALF, at.x, at.z, at.yaw, wide, long) > 0;
    });
  }
  /**
   * Somewhere to stand beside one, or to swim: in sight of it, with room, and not in another, on the side they look to
   * first. `dry` is only on their feet, and about level with it.
   */
  private beside(q: Steed, dry: boolean, look: number): Spot | null {
    const { wide, long } = SPEC[q.kind];
    const sn = Math.sin(q.yaw);
    const cs = Math.cos(q.yaw);
    const across = (angle(look - q.yaw) > 0 ? -1 : 1) * (wide + 0.42);
    const ahead = long + 0.45;
    const places = [
      [across, 0],
      [-across, 0],
      [across, 0.8],
      [-across, 0.8],
      [0, ahead],
      [0, -ahead],
    ];
    for (const k of [1, 1.6]) {
      for (const [px, pz] of places) {
        const x = q.x + (px * cs + pz * sn) * k;
        const z = q.z + (pz * cs - px * sn) * k;
        const spot = standAt(this.host, q, EYE, x, z, dry);
        if (spot && !this.inAnother(q, spot)) return spot;
      }
    }
    return null;
  }
  /** Slid down its side, or if there is no room at either, off over its back. */
  off(p: Player) {
    const m = this.stable.of(p);
    const b = jumper(p);
    if (!m) {
      delete b.mount;
      return;
    }
    const q = b.mount!;
    const spot = this.beside(q, true, p.yaw) ?? this.beside(q, false, p.yaw);
    m.at = q;
    delete b.mount;
    this.loose(m);
    b.ground = false;
    b.vx = q.vx * 0.5;
    b.vz = q.vz * 0.5;
    b.vy = Math.min(0, q.vy);
    b.x = spot ? spot.x : q.x;
    b.y = spot ? spot.y : q.y + SPEC[q.kind].seat[1] + 0.05;
    b.z = spot ? spot.z : q.z;
    b.crouch = false;
    this.unstick(p);
  }
  private unstick(p: Player) {
    const w = this.host.world;
    const b = jumper(p);
    if (!P.fits(w, b.x, b.y, b.z)) P.unstick(w, b);
  }
  /** Off over its shoulder. */
  thrown(p: Player, m: Mount) {
    const b = jumper(p);
    const q = m.at;
    const side = this.host.rnd() < 0.5 ? -1 : 1;
    this.off(p);
    b.x = q.x;
    b.z = q.z;
    b.y = q.y + SPEC[q.kind].seat[1] - 0.3;
    this.unstick(p);
    b.vx = q.vx * 0.5 + Math.cos(q.yaw) * 4 * side;
    b.vz = q.vz * 0.5 - Math.sin(q.yaw) * 4 * side;
    b.vy = 6;
    b.ground = false;
  }
  /** Left behind in the air as it goes off without them, straight up. */
  tossed(p: Player, q: Steed, up: number) {
    const b = jumper(p);
    this.off(p);
    b.x = q.x;
    b.z = q.z;
    b.y = q.y + SPEC[q.kind].seat[1];
    b.vx = b.vz = 0;
    b.vy = up;
    b.ground = false;
  }

  // ---- What G is for
  /** The nearest side of the one they could get on, more or less, as they are long. */
  near(p: Player): Spot | null {
    const b = jumper(p);
    const q = this.stable.all[within(b, b.herd)]?.at;
    if (!q) return null;
    const side = besideOf(KINDS.indexOf(q.kind), q.x, q.z, q.yaw, b.x, b.z);
    const k = Math.max(AGAINST, side) / (Math.hypot(q.x - b.x, q.z - b.z) || 1);
    return { x: b.x + (q.x - b.x) * k, y: b.y, z: b.z + (q.z - b.z) * k };
  }
  /** Which of them G is for, for somebody there, by its id, unless it is more plainly for something else, or -1. */
  handy(p: Player): number {
    const at = this.near(p);
    const b = jumper(p);
    if (!at) return -1;
    const least = plainly(p, at) - 1e-6;
    return this.host.reached(p).some(o => plainly(p, o) < least) ? -1 : within(b, b.herd);
  }
}
