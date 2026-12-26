// Robots in the saddle: they get on an animal that stands by their way, and look out a way round for it as they go. They
// get off to fight.
import { angle } from '../../../kit/math.ts';
import { isRobot } from '../../../kit/robots.ts';
import type { Step } from '../../../engine/inbox.ts';
import type { Player } from '../fight/players.ts';
import * as K from '../fight/messages.ts';
import { Trips, apart, onFoot, type Trip } from '../fleet/trips.ts';
import { jumper, type Host, type Spot } from '../parts.ts';
import { dreadOf } from '../tempest/great.ts';
import { can, cellAt, route, walks, type Land, type Needs } from '../wildlife/land.ts';
import type { Name } from './kinds.ts';
import type { Steed } from './move.ts';

const HABITS = { far: 60, longer: 1.25, fancy: 0.6, lasts: 45, slow: 4, rests: 35 };
/** How far they go out of their way to an animal, on the level and up or down, in metres. */
const NEAR = 30;
const LEVEL = 4;
/** Ticks they take to pull up, at the most. */
const PULLS_UP = 80;
/** How far ahead they plan their way, in metres, how often, in ticks, and how near a corner is as good as there. */
const PLANS = 46;
const AGAIN = 75;
const CORNER = 3;
/** How far about somewhere that can't be walked on they look for somewhere that can. */
const ABOUT = [
  [0, 0],
  [4, 0],
  [-4, 0],
  [0, 4],
  [0, -4],
  [8, 8],
  [-8, -8],
] as const;
/** Which way they try when there is no way round to be found, off the straight one, in radians. */
const FAN = [0, 0.4, -0.4, 0.9, -0.9, 1.5, -1.5, 2.3, -2.3];
/** The furthest they turn their eyes in a tick, in radians. */
const TURNS = 0.09;
/** Whether they'd ride one: none of those that are slow, or only at sea. */
const rides = (kind: Name) => kind !== 'tortoise' && kind !== 'dolphin';

type Rides = Trip & {
  /** Corners of the way they go, x and z of each, and when they next plan it. */
  way: number[];
  plan: number;
};
export type Choice = {
  land(): Land;
  /** What each kind needs of the ground with somebody on its back. */
  needs(kind: Name): Needs;
  ones(): readonly Steed[];
  /** Whether that one would have them. */
  free(id: number): boolean;
  /** Gets them off. */
  leave(p: Player): void;
};

/** Corners of a way there, or as far toward it as they look. */
function plan(land: Land, needs: Needs, q: Steed, to: Spot): number[] {
  const far = apart(q, to);
  const way = Math.atan2(q.x - to.x, q.z - to.z);
  for (const by of far > PLANS ? [PLANS, PLANS * 0.6] : [far]) {
    const x = q.x - Math.sin(way) * by;
    const z = q.z - Math.cos(way) * by;
    const end = ABOUT.find(([a, b]) => can(land, needs, cellAt(land, x + a, z + b)));
    const corners = end && route(land, needs, q.x, q.z, x + end[0], z + end[1]);
    if (corners) return corners;
  }
  // Nothing planned: whichever way is open for longest, and least out of their way.
  let best = way;
  let most = -1;
  for (const a of FAN) {
    const open = walks(land, needs, q.x, q.z, q.x - Math.sin(way + a) * 22, q.z - Math.cos(way + a) * 22);
    const good = open * (1.2 + Math.cos(a));
    if (good > most) {
      most = good;
      best = way + a;
    }
  }
  return [q.x - Math.sin(best) * 16, q.z - Math.cos(best) * 16];
}

export function riders(host: Host, stable: Choice) {
  const trips = new Trips<Rides>(host, HABITS);
  /** Those who are riding away from a twister or an avalanche. */
  const fled = new Set<number>();
  /** The nearest that stands by their way, or null. */
  function byTheWay(p: Player, to: Spot): Steed | null {
    const b = jumper(p);
    let best: Steed | null = null;
    let near = NEAR;
    for (const q of stable.ones()) {
      const d = apart(b, q);
      if (!rides(q.kind) || d > near || Math.abs(q.y - b.y) > LEVEL || !trips.onTheWay(b, q, to)) continue;
      if (!stable.free(q.id) || trips.claimed(q.id)) continue;
      near = d;
      best = q;
    }
    return best;
  }
  const atCorner = (q: Steed, [x, z]: readonly number[]) => Math.hypot(x - q.x, z - q.z) < CORNER;
  /** Brings `trip.way` up to date: nobody rides into a twister, or on down before an avalanche. */
  function lookOut(p: Player, q: Steed, trip: Rides) {
    const planTo = (to: Spot) => {
      trip.way = plan(stable.land(), stable.needs(q.kind), q, to);
      trip.plan = host.ticks + AGAIN;
    };
    const dread = dreadOf(host.world);
    const near = dread ? Math.max(0.1, apart(q, dread)) : 1;
    if (dread && near < dread.r * 1.3) {
      trip.at = host.ticks;
      if (host.ticks > trip.plan || !fled.has(p.id)) {
        planTo({ x: q.x + ((q.x - dread.x) / near) * PLANS, y: q.y, z: q.z + ((q.z - dread.z) / near) * PLANS });
        fled.add(p.id);
      }
    } else {
      fled.delete(p.id);
    }
    while (trip.way.length > 2 && atCorner(q, trip.way)) trip.way.splice(0, 2);
    if (!trip.way.length || host.ticks > trip.plan || atCorner(q, trip.way)) planTo(trip.to);
  }

  return {
    /** Off to the saddle first, if one stands by the way to where they were going. */
    heed(p: Player, to: Spot | null): Spot | null {
      if (!to || !onFoot(p)) return to;
      const b = jumper(p);
      const trip = trips.of(p);
      if (b.mount) {
        if (trip) trip.to = to;
        return to;
      }
      if (trip && !trip.aboard) {
        const q = stable.ones()[trip.id];
        if (stable.free(trip.id) && host.ticks < trip.till && apart(q, b) < NEAR * 1.5) {
          trip.to = to;
          return q;
        }
        trips.done(p);
      }
      const best = trips.tempted(p, to) ? byTheWay(p, to) : null;
      if (!best) return to;
      trips.start(p, to, best.id, { way: [], plan: 0 });
      return best;
    },
    /** Which one they mean to get on, or -1. */
    wants: (p: Player) => trips.wants(p),
    set: (p: Player) => trips.board(p),
    out(p: Player) {
      trips.forget(p);
      fled.delete(p.id);
    },
    /** What a robot in the saddle does this tick, or null for one that isn't. */
    steps(p: Player): Step[] | null {
      const b = jumper(p);
      const q = b.mount;
      if (!q || !isRobot(p.id)) return null;
      const trip = trips.of(p);
      const far = trip ? apart(q, trip.to) : 0;
      if (trip) trips.follow(trip, far);
      const foe = trips.foeInSight(p, b);
      const keeps = K.holding(p.weapon.gun);
      if (!trip || foe || trips.over(trip, far)) {
        // It pulls up first, unless there is somebody to see to.
        if (!foe && trip && Math.hypot(q.vx, q.vz) > 3 && trips.stopping(trip, PULLS_UP))
          return [{ seq: 1, k: K.tidy({ ...K.IDLE, yaw: q.yaw, pitch: 0, b: keeps }) }];
        stable.leave(p);
        trips.done(p);
        return null;
      }
      lookOut(p, q, trip);
      const way = Math.atan2(q.x - trip.way[0], q.z - trip.way[1]);
      // They look where they are going, and bring their eyes round no faster than anyone would.
      const yaw = p.yaw + Math.max(-TURNS, Math.min(TURNS, angle(way - p.yaw)));
      const off = way - yaw;
      const k = K.tidy({ ...K.IDLE, yaw, pitch: -0.03, fwd: Math.cos(off), side: -Math.sin(off), b: keeps });
      return [{ seq: 1, k }];
    },
  };
}
