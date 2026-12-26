// Which robots go by train: when one is worth walking to, where they wait for it, and how far they go.
import type { Player } from '../fight/players.ts';
import { fits } from '../fight/guns.ts';
import { overlaps } from '../../../engine/world.ts';
import { jumper, type Host, type Spot } from '../parts.ts';
import { newFrame, outOf, place } from './cars.ts';
import { STANDS, newOn, on } from './line.ts';
import { STOP, newNow, type Plan } from './plan.ts';
import { STATIONS } from './route.ts';

/** Where the train can be walked into from a platform: which car, and how far behind its middle. */
const DOORS = [
  [2, 3.9],
  [4, 0],
  [3, 2.75],
  [2, -3.9],
  [3, -2.75],
] as const;
/**
 * How far off a station may be to be worth walking to, how many go by train at once, and how long the rest of them wait
 * for one at the most, in seconds.
 */
const NEAR = 75;
const MOST = 5;
const WAIT = 18;
/** Seconds before one that has been, or thought better of it, thinks of it again. */
const ENOUGH = 50;
const UNDECIDED = 15;
/** How fast they walk, in metres a second, and how much further it is than straight there. */
const WALK = 5.5;
const ROUND = 1.35;

export type Trip = {
  /** The station they get on at, or -1 if they were on it already, and the last they were at. */ at: number;
  last: number;
  /** Which way into the train they go for: the car, how far behind its middle, and where that is. */ c: number;
  z: number;
  spot: Spot;
  /** Stations left to ride to. */ stops: number;
  /** The tick by which they have to be on it. */ till: number;
  /** Since when they have been getting off, by the match's ticks. */ off?: number;
};
const here = newOn();
const then = newNow();

export class Trips {
  private readonly all = new Map<number, Trip>();
  private readonly tired = new Map<number, number>();
  private readonly host: Host;
  private readonly plan: () => Plan;
  constructor(host: Host, plan: () => Plan) {
    this.host = host;
    this.plan = plan;
  }
  of(id: number) {
    return this.all.get(id);
  }
  begin(id: number, trip: Trip): Trip {
    this.all.set(id, trip);
    return trip;
  }
  /** They won't think of the train again for a while. */
  done(id: number) {
    this.all.delete(id);
    this.rest(id, ENOUGH);
  }
  forget(id: number) {
    this.all.delete(id);
  }
  tick() {
    for (const [id, trip] of this.all) {
      const p = this.host.find(id);
      if (!p?.alive || (!jumper(p).train?.on && trip.till < this.host.ticks)) this.done(id);
    }
  }
  private rest(id: number, seconds: number) {
    this.tired.set(id, this.host.ticks + seconds * 60);
  }

  /** A train they could catch, if the ring leaves them the time. */
  consider(p: Player): Trip | null {
    const { ticks } = this.host;
    if (this.all.size >= MOST || ticks < (this.tired.get(p.id) ?? 0) || (ticks + p.id * 7) % 40) return null;
    for (let i = 0; i < STATIONS.length; i++) {
      const comes = this.worthIt(p, i);
      if (comes === null) continue;
      if (this.host.rnd() > 0.55) {
        this.rest(p.id, UNDECIDED);
        return null;
      }
      const door = this.door(i, p.id);
      return door && { ...door, at: i, last: i, stops: this.host.rnd() < 0.35 ? 2 : 1, till: comes + STOP };
    }
    return null;
  }
  /** The tick from which they could get on at a station that is near enough, or null. */
  private worthIt({ body }: Player, station: number): number | null {
    const { host } = this;
    const { ticks } = host;
    on(STANDS[station], here);
    const far = Math.hypot(here.x - body.x, here.z - body.z);
    if (far > NEAR) return null;
    const walk = ((far * ROUND) / WALK) * 60 + 60;
    const due = this.plan().due(station, ticks);
    if (due + STOP - 200 < ticks + walk || due - ticks > walk + WAIT * 60) return null;
    if (!host.inside(here.x, here.z, (due - ticks) / 60 + 12)) return null;
    const comes = Math.max(ticks, due);
    const { leaves } = this.plan().at(comes, then);
    if (!Number.isFinite(leaves)) return null;
    const next = this.plan().at(leaves + 1, then).run?.leg.to ?? station;
    if (next === station) return null;
    on(STANDS[next], here);
    return host.inside(here.x, here.z, (leaves - ticks) / 60 + 55) ? comes : null;
  }
  /** Somewhere on a platform to wait, right where a way into the train will be. */
  private door(station: number, id: number): { c: number; z: number; spot: Spot } | null {
    const { world } = this.host;
    const f = newFrame();
    for (let n = 0; n < DOORS.length; n++) {
      const [c, z] = DOORS[(n + Math.abs(id)) % DOORS.length];
      place(c, STANDS[station], 0, f);
      const spot = outOf(f, STATIONS[station].side * 2.6, 1.02, z, { x: 0, y: 0, z: 0 });
      const { x, y, z: atZ } = spot;
      const floor = overlaps(world, x - 0.2, y - 0.3, atZ - 0.2, x + 0.2, y - 0.02, atZ + 0.2);
      if (fits(world, x, y, atZ) && floor) return { c, z, spot };
    }
    return null;
  }
}
