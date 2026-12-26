// Robots at the wheel: they take a cart or a buggy that stands by their way, and think ahead a second for each way they
// could steer it.
import { angle } from '../../../kit/math.ts';
import { isRobot } from '../../../kit/robots.ts';
import type { Step } from '../../../engine/inbox.ts';
import type { World } from '../../../engine/world.ts';
import type { Player } from '../fight/players.ts';
import * as K from '../fight/messages.ts';
import { jumper, type Host, type Spot } from '../parts.ts';
import { moveOn, type Drive } from './drive.ts';
import { waterAt } from './solid.ts';
import { Trips, apart, onFoot, type Trip } from './trips.ts';

const HABITS = { far: 75, longer: 1.2, fancy: 0.55, lasts: 50, slow: 5, rests: 40 };
/** How far they go out of their way to one, on the level and up or down, in metres. */
const NEAR = 32;
const LEVEL = 5;
/** Ticks they take to pull up, at the most. */
const PULLS_UP = 90;
/**
 * What they try in their heads, one a tick: how far to steer, and forward or back. Then the ticks ahead they look, and
 * how often they think again.
 */
type Try = readonly [side: number, fwd: number];
const TRIES: readonly Try[] = [
  [0, 1],
  [-0.45, 1],
  [0.45, 1],
  [-1, 1],
  [1, 1],
  [-0.8, -1],
  [0.8, -1],
];
const AHEAD = 66;
const AGAIN = 14;

type Drives = Trip & {
  /** Where they get in. */
  by: Spot;
  /** What they do now, and the best so far of what they are thinking over. */
  now: Try;
  next: Try;
  score: number;
};
export type Garage = {
  count(): number;
  /** Where to get into one, if there is anywhere. */
  beside(id: number): Spot | null;
  /** Where one stands, if nobody has it. */
  free(id: number): Drive | null;
  /** Gets them out. */
  leave(p: Player): void;
};

/** How good it would be to have done that for a second: nearer, still going, not in the water, and not off an edge. */
function worth(w: World, from: Drive, [side, fwd]: Try, to: Spot): number {
  const k = K.tidy({ ...K.IDLE, fwd, side });
  let q = from;
  let bumps = 0;
  for (let i = 0; i < AHEAD; i++) {
    const was = q;
    q = moveOn(w, q, k);
    if (Math.hypot(q.vx, q.vz) < Math.hypot(was.vx, was.vz) - 1) bumps++;
  }
  const sea = waterAt(w, q.x, q.z);
  const wet = sea && sea.y - q.y > 0.25 ? 40 : 0;
  const way = Math.atan2(q.x - to.x, q.z - to.z);
  return (
    apart(from, to) -
    apart(q, to) +
    2.5 * Math.cos(angle(way - q.yaw)) +
    Math.min(4, Math.hypot(q.vx, q.vz)) -
    bumps * 3 -
    wet -
    Math.max(0, from.y - q.y - 4) * 3 -
    (fwd < 0 ? 2 : 0)
  );
}

export function chauffeur(host: Host, garage: Garage) {
  const trips = new Trips<Drives>(host, HABITS);
  /** The nearest that stands by their way, or null. */
  function byTheWay(p: Player, to: Spot): Drive | null {
    const b = jumper(p);
    let best: Drive | null = null;
    let near = NEAR;
    for (let id = 0; id < garage.count(); id++) {
      const q = garage.free(id);
      if (!q || (q.kind !== 'cart' && q.kind !== 'buggy')) continue;
      const d = apart(b, q);
      if (d > near || Math.abs(q.y - b.y) > LEVEL || !trips.onTheWay(b, q, to) || trips.claimed(id)) continue;
      near = d;
      best = q;
    }
    return best;
  }
  const drives = (q: Drive, [side, fwd]: Try): Step[] => [
    { seq: 1, k: K.tidy({ ...K.IDLE, side, fwd, yaw: q.yaw, pitch: -0.05 }) },
  ];
  /** Goes over what it could do, one thing a tick, and then does the best of them. */
  function think(q: Drive, trip: Drives) {
    const n = host.ticks % AGAIN;
    if (n >= TRIES.length) return;
    const it = TRIES[n];
    const score = worth(host.world, q, it, trip.to) + (it === trip.now ? 0.6 : 0);
    if (!n || score > trip.score) {
      trip.score = score;
      trip.next = it;
    }
    if (n === TRIES.length - 1) trip.now = trip.next;
  }

  return {
    /** Off to the wheel first, if one stands by the way to where they were going. */
    heed(p: Player, to: Spot | null): Spot | null {
      if (!to || !onFoot(p)) return to;
      const trip = trips.of(p);
      if (trip && !trip.aboard) {
        if (garage.free(trip.id) && host.ticks < trip.till) {
          trip.to = to;
          return trip.by;
        }
        trips.done(p);
      }
      const best = trips.tempted(p, to) ? byTheWay(p, to) : null;
      const by = best && garage.beside(best.id);
      if (!best || !by) return to;
      trips.start(p, to, best.id, { by, now: TRIES[0], next: TRIES[0], score: -1e9 });
      return by;
    },
    /** Which one they mean to take the wheel of, or -1. */
    wants: (p: Player) => trips.wants(p),
    set: (p: Player) => trips.board(p),
    out: (p: Player) => trips.forget(p),
    /** What a robot at the wheel does this tick, or null for one that has none. */
    steps(p: Player): Step[] | null {
      const b = jumper(p);
      const q = b.drive;
      if (!q || !isRobot(p.id)) return null;
      const trip = trips.of(p);
      const far = trip ? apart(q, trip.to) : 0;
      if (trip) trips.follow(trip, far);
      const foe = trips.foeInSight(p, q);
      if (trip && !foe && !b.tide && !trips.over(trip, far)) {
        think(q, trip);
        return drives(q, trip.now);
      }
      // It stops first, unless there is somebody to see to.
      if (!foe && trip && Math.hypot(q.vx, q.vz) > 3 && trips.stopping(trip, PULLS_UP)) {
        const ahead = -Math.sin(q.yaw) * q.vx - Math.cos(q.yaw) * q.vz > 0;
        return drives(q, [0, ahead ? -1 : 1]);
      }
      garage.leave(p);
      trips.done(p);
      return null;
    },
  };
}
