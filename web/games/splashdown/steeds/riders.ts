// Robots in the saddle: one bound for somewhere far off gets on an animal that stands by its way, rides as near as it
// gets, and walks the rest. It gets off to fight.
import { angle, mod } from '../../../kit/math.ts';
import { isRobot } from '../../../kit/robots.ts';
import type { Step } from '../../../engine/inbox.ts';
import type { Player } from '../fight/players.ts';
import * as K from '../fight/messages.ts';
import { sees } from '../../../engine/world.ts';
import { jumper, type Host, type Spot } from '../parts.ts';
import { dreadOf } from '../tempest/great.ts';
import { can, cellAt, route, walks, type Land, type Needs } from '../wildlife/land.ts';
import type { Name } from './kinds.ts';
import type { Steed } from './move.ts';

/**
 * How far off a place must be to be worth riding to, how far they go out of their way to an animal, how much longer
 * that may make it, and how often they think of it.
 */
const FAR = 60;
const NEAR = 30;
const LONGER = 1.25;
const FANCY = 0.6;
/**
 * Seconds they try to get to one, ride at the most, may go without getting any nearer, and leave them all alone after.
 */
const WALK = 14;
const RIDE = 45;
const SLOW = 4;
const ENOUGH = 35;
/** How near to where they are going they get off, and how near one of the other side in sight makes them. */
const THERE = 9;
const FOE = 26;
/** How far ahead they plan their way, in metres, how often, in ticks, and how near a corner is as good as there. */
const PLANS = 46;
const AGAIN = 75;
const CORNER = 3;
/** Which way they try when there is no way round to be found, off the straight one, in radians. */
const FAN = [0, 0.4, -0.4, 0.9, -0.9, 1.5, -1.5, 2.3, -2.3];
/** What they'd ride: none of those that are slow, or only at sea. */
export const rides = (kind: Name) => kind !== 'tortoise' && kind !== 'dolphin';

type Trip = {
  to: Spot;
  /** Which one they are after or on. */ id: number;
  till: number;
  on: boolean;
  /** The nearest they have been, and when. */ best: number;
  at: number;
  way: number[];
  plan: number;
};

/** `ones` are those there are, `free` whether one would have them, and `leave` gets them off. */
export function riders(
  host: Host,
  land: () => Land,
  needs: (kind: Name) => Needs,
  ones: () => readonly Steed[],
  free: (id: number) => boolean,
  leave: (p: Player) => void,
) {
  const w = host.world;
  const trips = new Map<number, Trip>();
  const tired = new Map<number, number>();
  const asked = new Map<number, Spot>();
  const fled = new Set<number>();
  const after = (seconds: number) => host.ticks + seconds * 60;
  const off = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
  const done = (p: Player) => {
    trips.delete(p.id);
    tired.set(p.id, after(ENOUGH));
  };
  /** Corners of a way there, or as far toward it as they look, or null. */
  function plan(q: Steed, to: Spot): number[] {
    const l = land();
    const n = needs(q.kind);
    const far = off(q, to);
    const way = Math.atan2(q.x - to.x, q.z - to.z);
    for (const by of far > PLANS ? [PLANS, PLANS * 0.6] : [far]) {
      const x = q.x - Math.sin(way) * by;
      const z = q.z - Math.cos(way) * by;
      const end = [
        [0, 0],
        [4, 0],
        [-4, 0],
        [0, 4],
        [0, -4],
        [8, 8],
        [-8, -8],
      ]
        .map(([a, b]) => [x + a, z + b] as const)
        .find(([a, b]) => can(l, n, cellAt(l, a, b)));
      const r = end && route(l, n, q.x, q.z, end[0], end[1]);
      if (r) return r;
    }
    // Nothing planned: whichever way is open for longest, and least out of their way.
    let best = way;
    let most = -1;
    for (const a of FAN) {
      const s = walks(l, n, q.x, q.z, q.x - Math.sin(way + a) * 22, q.z - Math.cos(way + a) * 22) * (1.2 + Math.cos(a));
      if (s > most) {
        most = s;
        best = way + a;
      }
    }
    return [q.x - Math.sin(best) * 16, q.z - Math.cos(best) * 16];
  }
  return {
    /** Off to the saddle first, if one stands by the way to where they were going. */
    heed(p: Player, to: Spot | null): Spot | null {
      const b = jumper(p);
      const t = trips.get(p.id);
      if (!to || !isRobot(p.id) || b.drive || b.seat || b.rail || b.swim) return to;
      if (b.mount) {
        if (t) t.to = to;
        return to;
      }
      const all = ones();
      if (t && !t.on) {
        if (free(t.id) && host.ticks < t.till && off(all[t.id], b) < NEAR * 1.5) {
          t.to = to;
          return all[t.id];
        }
        done(p);
      }
      const far = off(b, to);
      const was = asked.get(p.id);
      if (far < FAR || b.tide || host.ticks < (tired.get(p.id) ?? 0) || (was && off(was, to) < 1)) return to;
      // Once for each place they set out for, so that not everyone always does.
      asked.set(p.id, to);
      if (host.rnd() > FANCY) return to;
      let best: Steed | null = null;
      let near = NEAR;
      for (const q of all) {
        const d = rides(q.kind) ? off(b, q) : 99;
        if (
          d > near ||
          Math.abs(q.y - b.y) > 4 ||
          d + off(q, to) > far * LONGER ||
          !free(q.id) ||
          [...trips.values()].some(o => o.id === q.id)
        )
          continue;
        near = d;
        best = q;
      }
      if (!best) return to;
      trips.set(p.id, { to, id: best.id, till: after(WALK), on: false, best: 1e9, at: 0, way: [], plan: 0 });
      return best;
    },
    /** Whether they mean to get on that one. */
    wants: (p: Player) => {
      const t = trips.get(p.id);
      return t && !t.on ? t.id : -1;
    },
    set(p: Player) {
      const t = trips.get(p.id);
      if (t) {
        t.on = true;
        t.till = after(RIDE);
        t.best = 1e9;
        t.at = host.ticks;
      }
    },
    out(p: Player) {
      trips.delete(p.id);
      fled.delete(p.id);
    },
    /** What a robot in the saddle does this tick, or null for one that isn't. */
    steps(p: Player): Step[] | null {
      const b = jumper(p);
      const q = b.mount;
      const t = trips.get(p.id);
      if (!q || !isRobot(p.id)) return null;
      const far = t ? off(q, t.to) : 0;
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
            off(o.body, b) < FOE &&
            !jumper(o).aboard &&
            !host.hid(p, { x: b.x, y: b.y + 1.6, z: b.z }, o) &&
            sees(w, b.x, b.y + 1.6, b.z, o.body.x, o.body.y + 1.2, o.body.z),
        );
      if (!t || foe || far < THERE || host.ticks > t.till || host.ticks - t.at > SLOW * 60) {
        // It pulls up first, unless there is somebody to see to.
        if (!foe && t && Math.hypot(q.vx, q.vz) > 3) {
          t.till = Math.min(t.till, host.ticks);
          if (host.ticks - t.till < 80)
            return [{ seq: 1, k: K.tidy({ ...K.IDLE, yaw: q.yaw, pitch: 0, b: K.holding(p.weapon.gun) }) }];
        }
        leave(p);
        done(p);
        return null;
      }
      // Nobody rides into a twister, or on down before an avalanche.
      const d = dreadOf(w);
      const near = d ? Math.max(0.1, off(q, d)) : 1;
      if (d && near < d.r * 1.3) {
        t.at = host.ticks;
        if (host.ticks > t.plan || !fled.has(p.id)) {
          t.way = plan(q, { x: q.x + ((q.x - d.x) / near) * PLANS, y: q.y, z: q.z + ((q.z - d.z) / near) * PLANS });
          t.plan = host.ticks + AGAIN;
          fled.add(p.id);
        }
      } else {
        fled.delete(p.id);
      }
      while (t.way.length > 2 && Math.hypot(t.way[0] - q.x, t.way[1] - q.z) < CORNER) t.way.splice(0, 2);
      if (!t.way.length || host.ticks > t.plan || Math.hypot(t.way[0] - q.x, t.way[1] - q.z) < CORNER) {
        t.way = plan(q, t.to);
        t.plan = host.ticks + AGAIN;
      }
      const way = Math.atan2(q.x - t.way[0], q.z - t.way[1]);
      const turn = angle(way - p.yaw);
      // They look where they are going, and bring their eyes round no faster than anyone would.
      const yaw = p.yaw + Math.max(-0.09, Math.min(0.09, turn));
      const a = way - yaw;
      return [
        {
          seq: 1,
          k: K.tidy({ ...K.IDLE, yaw, pitch: -0.03, fwd: Math.cos(a), side: -Math.sin(a), b: K.holding(p.weapon.gun) }),
        },
      ];
    },
  };
}
