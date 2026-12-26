// What robots make of the railway: they wait for the train to go by, get off the line when it comes, and catch it from
// a station now and then, a stop or two further on.
import { isRobot } from '../../../kit/robots.ts';
import type { Step } from '../../../engine/inbox.ts';
import type { Player } from '../fight/players.ts';
import { block, type Guide } from '../../../engine/nav.ts';
import { JUMP, holding, tidy } from '../fight/messages.ts';
import { eyeOf, fits } from '../fight/guns.ts';
import { groundAt, sees } from '../../../engine/world.ts';
import type { Jumper } from '../jumper.ts';
import { jumper, type Host, type Spot } from '../parts.ts';
import { SPEC } from '../steeds/kinds.ts';
import { CARS, NOSE, TAIL, ahead, headOf, into, trainAt, type Train } from './cars.ts';
import { beside, newOn, on, type Beside } from './line.ts';
import type { Plan } from './plan.ts';
import { STATIONS } from './route.ts';
import { Trips, type Trip } from './trips.ts';
import { wayOut, wayToSeat } from './ways-out.ts';

/**
 * Seconds they try to get off on one side of it before they try the other, as a station may have something right up
 * against it there.
 */
const TRIES = 5;
/** How near one of the other side in sight makes them forget about trains, in metres. */
const FOE = 40;
/** How long before it gets there they leave the line, and won't step onto it, in seconds. */
const SOON = 3.4;
/** How far from the middle of the line they are clear of the train. */
const CLEAR = 2.2;
/** The longest they wait for it to go by, in seconds. */
const PASSES = 11;
/** Where it stands when it has stopped between two stations. */
const OUT = 99;
const p: Spot = { x: 0, y: 0, z: 0 };
const here = newOn();

/** A step along the field's axes. */
const toward = (o: Player, x: number, z: number, fwd = 1, keys = 0): Step[] => [
  { seq: 1, k: tidy({ b: holding(o.weapon.gun) | keys, side: 0, fwd, yaw: Math.atan2(-x, -z), pitch: 0 }) },
];
/** Stands there, and turns that way. */
function stand(o: Player, yaw = o.yaw): Step[] {
  const round = Math.atan2(Math.sin(yaw - o.yaw), Math.cos(yaw - o.yaw));
  return [{ seq: 1, k: tidy({ b: holding(o.weapon.gun), side: 0, fwd: 0, yaw: o.yaw + round * 0.12, pitch: 0 }) }];
}
/** Something else has them, or would. */
const elsewhere = (b: Jumper) => b.aboard || b.air || b.drive || b.seat || b.rail || b.swim || b.tumble;

/** The robots on the railway, or near it. */
export function passengers(host: Host, plan: () => Plan) {
  const trips = new Trips(host, plan);
  const wary = new Wary(host);
  const nerves = new Nerves(host);
  const standing = new Standing();
  const train = () => trainAt(plan(), host.ticks);

  /** A step across a car, by it. They hop over what they are up against. */
  function across(o: Player, car: number, dx: number, dz: number, stuck: boolean): Step[] {
    const f = train().cars[car];
    const far = Math.sqrt(dx * dx + dz * dz);
    const hops = stuck && host.ticks % 24 < 3;
    return toward(o, -f.fz * dx - f.fx * dz, f.fx * dx - f.fz * dz, Math.min(1, 0.35 + far), hops ? JUMP : 0);
  }
  /** Those on it get off where they meant to, once the train goes no further, or once the ring is too near. */
  function isGettingOff(b: Jumper, trip: Trip) {
    const { now } = train();
    if (now.at >= 0 && now.at !== trip.last) {
      trip.last = now.at;
      trip.stops--;
    }
    const left = now.leaves - host.ticks;
    return (now.at >= 0 && left > 40 && (trip.stops <= 0 || left === Infinity)) || !host.inside(b.x, b.z, 2);
  }
  function rides(o: Player, b: Jumper): Step[] | null {
    const { c, at } = b.train!.on!;
    const { now, cars } = train();
    const trip =
      trips.of(o.id) ??
      trips.begin(o.id, { at: -1, c, z: at.z, spot: { x: 0, y: 0, z: 0 }, stops: 1, last: now.at, till: 0 });
    const off = isGettingOff(b, trip);
    if (!off && nerves.pressed(o)) return null;
    if (off) trip.off ??= host.ticks;
    else delete trip.off;
    const own = o.id & 1 ? 1 : -1;
    const near = now.at >= 0 ? STATIONS[now.at].side : own;
    const other = off && Math.floor((host.ticks - trip.off!) / 60 / TRIES) % 2;
    const [x, z] = off ? wayOut(c, at.x, at.y, at.z, other ? -near : near) : wayToSeat(o.id, c, at.x, at.z);
    const dx = x - at.x;
    const dz = z - at.z;
    const slow = at.vx * at.vx + at.vz * at.vz < 0.25;
    if (off || (Math.abs(dx) + Math.abs(dz) > 0.3 && at.y < 2.6)) return across(o, c, dx, dz, slow);
    // Looking out at what goes by, this way and that.
    return stand(o, headOf(cars[c]) + own * 1.5 + Math.sin(host.ticks / 160 + o.id) * 0.7);
  }
  /** Whether they stand right by their way into a train that isn't about to leave. */
  function canGetOn(trip: Trip, b: Jumper) {
    const { now } = train();
    const { x, y, z } = trip.spot;
    if (now.at !== trip.at || now.leaves - host.ticks <= 45) return false;
    return Math.abs(x - b.x) + Math.abs(z - b.z) < 2.4 && Math.abs(y - b.y) < 0.6;
  }

  return {
    tick() {
      standing.tick(train(), host.guide);
      trips.tick();
    },
    quest(o: Player): Spot | null {
      if (!isRobot(o.id)) return null;
      const had = trips.of(o.id);
      if (had) return had.at < 0 ? null : had.spot;
      const trip = trips.consider(o);
      return trip && trips.begin(o.id, trip).spot;
    },
    steps(o: Player): Step[] | null {
      const b = jumper(o);
      if (!isRobot(o.id) || !b.train || elsewhere(b)) return null;
      if (b.train.on) return rides(o, b);
      const trip = trips.of(o.id);
      if (trip && trip.at < 0) {
        trips.done(o.id);
        return null;
      }
      if (trip && canGetOn(trip, b) && !nerves.pressed(o)) {
        into(train().cars[trip.c], b.x, b.y, b.z, p);
        return across(o, trip.c, -p.x, trip.z - p.z, false);
      }
      return wary.steps(o, b, train());
    },
    out({ id }: Player) {
      trips.forget(id);
      wary.forget(id);
      nerves.forget(id);
    },
  };
}

/** Anyone of the other side they can see near by, looked for now and then. */
class Nerves {
  private readonly host: Host;
  /** Until which tick each is taken up with somebody. */
  private readonly busy = new Map<number, number>();
  constructor(host: Host) {
    this.host = host;
  }
  pressed(o: Player): boolean {
    const { ticks, players } = this.host;
    if ((ticks + o.id) % 12 === 0 && players.some(foe => this.isThreat(o, foe))) this.busy.set(o.id, ticks + 1.5 * 60);
    return ticks < (this.busy.get(o.id) ?? 0);
  }
  forget(id: number) {
    this.busy.delete(id);
  }
  private isThreat(o: Player, foe: Player) {
    const { host } = this;
    const friend = foe === o || (host.teams && foe.team === o.team);
    if (!foe.alive || friend || jumper(foe).aboard || jumper(foe).air) return false;
    const { x, z } = o.body;
    const to = foe.body;
    if (Math.hypot(to.x - x, to.z - z) >= FOE) return false;
    const y = eyeOf(o.body);
    return !host.hid(o, { x, y, z }, foe) && sees(host.world, x, y, z, to.x, to.y + 1.2, to.z);
  }
}

/** Off the line when the train comes, and not onto it until it has gone by. */
class Wary {
  private readonly host: Host;
  /** Until which tick each of them waits for it to go by. */
  private readonly held = new Map<number, number>();
  constructor(host: Host) {
    this.host = host;
  }
  forget(id: number) {
    this.held.delete(id);
  }
  steps(o: Player, b: Jumper, { now }: Train): Step[] | null {
    const speed = Math.abs(now.v);
    if (speed < 0.3) return null;
    const spot = beside(b.x, b.z);
    const far = b.mount ? 9 : 5;
    if (!spot || Math.abs(spot.off) > far || b.y < spot.y - 1.5 || b.y > spot.y + 2.5) return null;
    const gap = ahead(now, spot.s);
    const soon = gap > -NOSE - TAIL - 2 && gap < Math.max(6, speed * SOON);
    if (!soon) {
      this.held.delete(o.id);
      return null;
    }
    on(spot.s, here);
    const side = spot.off < 0 ? -1 : 1;
    // How fast they come up to the line.
    const nearing = -(b.vx * -here.dz + b.vz * here.dx) * side;
    if (b.mount && this.isUnstoppable(b.mount.kind, spot, nearing)) return null;
    if (Math.abs(spot.off) < CLEAR) return this.getOff(o, b, side, now.d);
    // Only those about to step in front of it wait, and never for longer than it takes to go by.
    const till = this.held.get(o.id);
    if (till === undefined ? nearing < 0.8 : this.host.ticks > till) return null;
    if (till === undefined) this.held.set(o.id, this.host.ticks + PASSES * 60);
    return stand(o);
  }
  /** In the saddle they are over it in a moment, and pull up only where there is still room to. */
  private isUnstoppable(kind: keyof typeof SPEC, { off }: Beside, nearing: number) {
    const pace = Math.max(0, nearing);
    return Math.abs(off) - CLEAR - 1.4 < (pace * pace) / (2 * SPEC[kind].stop);
  }
  /** To the side they are on, or to the other. With walls on both sides they run for it, to where there is room. */
  private getOff(o: Player, b: Jumper, side: number, onward: number) {
    const x = -here.dz;
    const z = here.dx;
    let way = 0;
    if (this.hasRoom(side)) way = side;
    else if (this.hasRoom(-side)) way = -side;
    if (!way) return toward(o, here.dx * onward, here.dz * onward);
    const stuck = b.vx * b.vx + b.vz * b.vz < 0.2 && this.host.ticks % 30 < 3;
    return toward(o, x * way, z * way, 1, stuck ? JUMP : 0);
  }
  /** Whether they could stand beside the line `here`, on that side. */
  private hasRoom(side: number) {
    const w = this.host.world;
    const x = here.x + -here.dz * side * 2.7;
    const z = here.z + here.dx * side * 2.7;
    const y = Math.max(groundAt(w, x, z), here.y);
    return y < here.y + 0.6 && fits(w, x, y + 0.35, z);
  }
}

/** Where the train stands and robots can't walk, while it does. */
class Standing {
  /** The station, or OUT, or -1 while it goes. */
  private at = -1;
  private taken: (() => void)[] | null = null;
  tick({ now, cars }: Train, guide: Guide | null) {
    let stands = now.v ? -1 : OUT;
    if (now.at >= 0) stands = now.at;
    if (this.taken && this.at !== stands) {
      for (const free of this.taken) free();
      this.taken = null;
    }
    if (this.taken || stands < 0 || !guide) return;
    this.at = stands;
    this.taken = cars.map((f, c) => {
      const half = CARS[c].half + 2;
      const by: Spot = { x: 0, y: 0, z: 0 };
      return block(guide, f.x - half, f.z - half, f.x + half, f.z + half, (x, y, z) => {
        into(f, x, y, z, by);
        return Math.abs(by.x) < 1.96 && Math.abs(by.z) < CARS[c].half + 0.4 && by.y > -0.6 && by.y < 3.4;
      });
    });
  }
}
