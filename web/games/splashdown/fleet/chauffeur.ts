// Robots at the wheel: one bound for somewhere far off takes a cart or a buggy that stands by its way, drives as near
// as it gets, and walks the rest.
import { angle, mod } from '../../../kit/math.ts';
import { isRobot } from '../../../kit/robots.ts';
import type { Step } from '../../../engine/inbox.ts';
import type { Player } from '../fight/players.ts';
import * as K from '../fight/messages.ts';
import { sees } from '../../../engine/world.ts';
import { jumper, type Host, type Spot } from '../parts.ts';
import { moveOn, type Drive } from './drive.ts';
import { waterAt } from './solid.ts';

/**
 * How far off a place must be to be worth driving to, how far they go out of their way to one, how much longer that may
 * make it, and how often they think of it.
 */
const FAR = 75;
const NEAR = 32;
const LONGER = 1.2;
const FANCY = 0.55;
/**
 * Seconds they try to get to one, drive at the most, may go without getting any nearer, and leave them all alone after.
 */
const WALK = 14;
const DRIVE = 50;
const SLOW = 5;
const ENOUGH = 40;
/** How near to where they are going they get out, and how near one of the other side in sight makes them. */
const THERE = 9;
const FOE = 26;
/**
 * What they try in their heads, one a tick: how far to steer, and forward or back. Then the ticks ahead they look, and
 * how often they think again.
 */
const TRIES = [
  [0, 1],
  [-0.45, 1],
  [0.45, 1],
  [-1, 1],
  [1, 1],
  [-0.8, -1],
  [0.8, -1],
] as const;
const AHEAD = 66;
const AGAIN = 14;

type Trip = {
  to: Spot;
  /** Where they get in. */ by: Spot;
  /** Which one they are after or in. */ id: number;
  till: number;
  aboard: boolean;
  /** The nearest they have been, and when. */ best: number;
  at: number;
  /** What they do now, and the best so far of what they are thinking over. */ now: readonly [number, number];
  next: readonly [number, number];
  score: number;
};

/** `beside` is where to get in, `free` is where one stands if nobody has it, and `leave` gets them out. */
export function chauffeur(
  host: Host,
  count: () => number,
  beside: (id: number) => Spot | null,
  free: (id: number) => Drive | null,
  leave: (p: Player) => void,
) {
  const w = host.world;
  const trips = new Map<number, Trip>();
  const tired = new Map<number, number>();
  const asked = new Map<number, Spot>();
  const after = (seconds: number) => host.ticks + seconds * 60;
  const off = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
  const done = (p: Player) => {
    trips.delete(p.id);
    tired.set(p.id, after(ENOUGH));
  };
  /**
   * How good it would be to have done that for a second: nearer, still going, not in the water, and not off an edge.
   */
  function worth(q: Drive, [side, fwd]: readonly [number, number], to: Spot) {
    const k = K.tidy({ ...K.IDLE, fwd, side });
    let o = q;
    let bumps = 0;
    for (let i = 0; i < AHEAD; i++) {
      const was = o;
      o = moveOn(w, o, k);
      if (Math.hypot(o.vx, o.vz) < Math.hypot(was.vx, was.vz) - 1) bumps++;
    }
    const sea = waterAt(w, o.x, o.z);
    const wet = sea && sea.y - o.y > 0.25 ? 40 : 0;
    const way = Math.atan2(o.x - to.x, o.z - to.z);
    return (
      off(q, to) -
      off(o, to) +
      2.5 * Math.cos(angle(way - o.yaw)) +
      Math.min(4, Math.hypot(o.vx, o.vz)) -
      bumps * 3 -
      wet -
      Math.max(0, q.y - o.y - 4) * 3 -
      (fwd < 0 ? 2 : 0)
    );
  }
  return {
    /** Off to the wheel first, if one stands by the way to where they were going. */
    heed(p: Player, to: Spot | null): Spot | null {
      const b = jumper(p);
      const t = trips.get(p.id);
      if (!to || !isRobot(p.id) || b.drive || b.seat || b.rail || b.swim) return to;
      if (t && !t.aboard) {
        const c = free(t.id);
        if (c && host.ticks < t.till) {
          t.to = to;
          return t.by;
        }
        done(p);
      }
      const far = off(b, to);
      const was = asked.get(p.id);
      if (far < FAR || b.tide || host.ticks < (tired.get(p.id) ?? 0) || (was && off(was, to) < 1)) return to;
      // Once for each place they set out for, so that not everyone always does.
      asked.set(p.id, to);
      if (host.rnd() > FANCY) return to;
      let best: Drive | null = null;
      let near = NEAR;
      for (let id = 0; id < count(); id++) {
        const c = free(id);
        const d = c && (c.kind === 'cart' || c.kind === 'buggy') ? off(b, c) : 99;
        if (
          !c ||
          d > near ||
          Math.abs(c.y - b.y) > 5 ||
          d + off(c, to) > far * LONGER ||
          [...trips.values()].some(o => o.id === id)
        )
          continue;
        near = d;
        best = c;
      }
      const by = best && beside(best.id);
      if (!best || !by) return to;
      trips.set(p.id, {
        to,
        by,
        id: best.id,
        till: after(WALK),
        aboard: false,
        best: 1e9,
        at: 0,
        now: TRIES[0],
        next: TRIES[0],
        score: -1e9,
      });
      return by;
    },
    /** Whether they mean to take the wheel of that one. */
    wants: (p: Player) => {
      const t = trips.get(p.id);
      return t && !t.aboard ? t.id : -1;
    },
    set(p: Player) {
      const t = trips.get(p.id);
      if (t) {
        t.aboard = true;
        t.till = after(DRIVE);
        t.best = 1e9;
        t.at = host.ticks;
      }
    },
    out(p: Player) {
      trips.delete(p.id);
    },
    /** What a robot at the wheel does this tick, or null for one that has none. */
    steps(p: Player): Step[] | null {
      const b = jumper(p);
      const q = b.drive;
      const t = trips.get(p.id);
      if (!q || !isRobot(p.id)) return null;
      const go = (side: number, fwd: number): Step[] => [
        { seq: 1, k: K.tidy({ ...K.IDLE, side, fwd, yaw: q.yaw, pitch: -0.05 }) },
      ];
      const far = t ? off(q, t.to) : 0;
      const fast = Math.hypot(q.vx, q.vz);
      if (t && far < t.best - 1.5) {
        t.best = far;
        t.at = host.ticks;
      }
      const foe =
        host.ticks % 10 === mod(p.id, 10) &&
        host.players.some(
          o =>
            o.alive &&
            o !== p &&
            !(host.teams && o.team === p.team) &&
            off(o.body, q) < FOE &&
            !jumper(o).aboard &&
            !host.hid(p, { x: q.x, y: q.y + 1.6, z: q.z }, o) &&
            sees(w, q.x, q.y + 1.6, q.z, o.body.x, o.body.y + 1.2, o.body.z),
        );
      if (!t || foe || b.tide || far < THERE || host.ticks > t.till || host.ticks - t.at > SLOW * 60) {
        // It stops first, unless there is somebody to see to.
        if (!foe && t && fast > 3) {
          t.till = Math.min(t.till, host.ticks);
          if (host.ticks - t.till < 90) return go(0, -Math.sin(q.yaw) * q.vx - Math.cos(q.yaw) * q.vz > 0 ? -1 : 1);
        }
        leave(p);
        done(p);
        return null;
      }
      const n = host.ticks % AGAIN;
      if (n < TRIES.length) {
        const s = worth(q, TRIES[n], t.to) + (TRIES[n] === t.now ? 0.6 : 0);
        if (!n || s > t.score) {
          t.score = s;
          t.next = TRIES[n];
        }
        if (n === TRIES.length - 1) t.now = t.next;
      }
      return go(...t.now);
    },
  };
}
