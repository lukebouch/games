// What robots make of the railway: they wait for the train to go by, get off the line when it comes, and catch it from
// a station now and then, a stop or two further on.
import { isRobot } from '../../../kit/robots.ts';
import type { Step } from '../../../engine/inbox.ts';
import type { Player } from '../fight/players.ts';
import { block } from '../../../engine/nav.ts';
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import { groundAt, overlaps, sees } from '../../../engine/world.ts';
import type { Jumper } from '../jumper.ts';
import { jumper, type Host, type Spot } from '../parts.ts';
import { SPEC } from '../steeds/kinds.ts';
import { CARS, NOSE, TAIL, ahead, into, newFrame, outOf, place, trainAt, type Train } from './cars.ts';
import { STANDS, beside, newOn, on } from './line.ts';
import { STOP, type Plan } from './plan.ts';
import { STATIONS } from './route.ts';
import { headOf, type Rails } from './step.ts';

/** Where the train can be walked into from a platform: which car, and how far behind its middle. */
export const DOORS = [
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
/** Where it stands when it has stopped between two stations. */
const OUT = 99;
type Trip = {
  at: number;
  c: number;
  z: number;
  spot: Spot;
  /** Stations left to ride to, and the last they were at. */ stops: number;
  last: number;
  till: number;
  /** Since when they have been getting off, by the match's ticks. */ off?: number;
};

export function passengers(host: Host, plan: () => Plan, rails: () => Rails) {
  const w = host.world;
  const trips = new Map<number, Trip>();
  const tired = new Map<number, number>();
  const held = new Map<number, number>();
  const busy = new Map<number, number>();
  const here = newOn();
  const at: Spot = { x: 0, y: 0, z: 0 };
  const f = newFrame();
  /** Where it stands and robots can't walk, while it does. */
  let kept: { at: number; free: (() => void)[] } | null = null;
  const now = (): Train => trainAt(plan(), host.ticks);
  const after = (seconds: number) => host.ticks + seconds * 60;
  const done = (p: Player) => {
    trips.delete(p.id);
    tired.set(p.id, after(ENOUGH));
  };
  const toward = (p: Player, wx: number, wz: number, fwd = 1, b = 0): Step[] => [
    { seq: 1, k: K.tidy({ b: K.holding(p.weapon.gun) | b, side: 0, fwd, yaw: Math.atan2(-wx, -wz), pitch: 0 }) },
  ];
  const stand = (p: Player, yaw = p.yaw): Step[] => [
    {
      seq: 1,
      k: K.tidy({
        b: K.holding(p.weapon.gun),
        side: 0,
        fwd: 0,
        yaw: p.yaw + Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw)) * 0.12,
        pitch: 0,
      }),
    },
  ];
  /** A step across a car, to `x` and `z` in it. They hop over what they are up against. */
  function across(
    p: Player,
    t: Train,
    c: number,
    x: number,
    z: number,
    tx: number,
    tz: number,
    stuck: boolean,
  ): Step[] {
    const g = t.cars[c];
    const dx = tx - x;
    const dz = tz - z;
    const d = Math.sqrt(dx * dx + dz * dz);
    return toward(
      p,
      -g.fz * dx - g.fx * dz,
      g.fx * dx - g.fz * dz,
      Math.min(1, 0.35 + d),
      stuck && host.ticks % 24 < 3 ? K.JUMP : 0,
    );
  }
  /** Anyone of the other side they can see near by, looked for now and then. */
  function pressed(p: Player): boolean {
    if ((host.ticks + p.id) % 12 === 0) {
      const b = p.body;
      const y = P.eyeOf(b);
      if (
        host.players.some(
          o =>
            o.alive &&
            o !== p &&
            !(host.teams && o.team === p.team) &&
            !jumper(o).aboard &&
            !jumper(o).air &&
            Math.hypot(o.body.x - b.x, o.body.z - b.z) < FOE &&
            !host.hid(p, { x: b.x, y, z: b.z }, o) &&
            sees(w, b.x, y, b.z, o.body.x, o.body.y + 1.2, o.body.z),
        )
      )
        busy.set(p.id, after(1.5));
    }
    return host.ticks < (busy.get(p.id) ?? 0);
  }
  /** Somewhere on a platform to wait, right where a way into the train will be. */
  function door(i: number, p: Player): { c: number; z: number; spot: Spot } | null {
    for (let n = 0; n < DOORS.length; n++) {
      const [c, z] = DOORS[(n + Math.abs(p.id)) % DOORS.length];
      place(c, STANDS[i], 0, f);
      outOf(f, STATIONS[i].side * 2.6, 1.02, z, at);
      if (
        P.fits(w, at.x, at.y, at.z) &&
        overlaps(w, at.x - 0.2, at.y - 0.3, at.z - 0.2, at.x + 0.2, at.y - 0.02, at.z + 0.2)
      )
        return { c, z, spot: { ...at } };
    }
    return null;
  }
  /** A train they could catch, if the ring leaves them the time. */
  function plans(p: Player): Trip | null {
    const b = p.body;
    const t = host.ticks;
    if (trips.size >= MOST || t < (tired.get(p.id) ?? 0) || (t + p.id * 7) % 40) return null;
    for (let i = 0; i < STATIONS.length; i++) {
      on(STANDS[i], here);
      const d = Math.hypot(here.x - b.x, here.z - b.z);
      if (d > NEAR) continue;
      const walk = ((d * 1.35) / 5.5) * 60 + 60;
      const due = plan().due(i, t);
      if (
        due + STOP - 200 < t + walk ||
        due - t > walk + WAIT * 60 ||
        !host.inside(here.x, here.z, (due - t) / 60 + 12)
      )
        continue;
      const leaves = plan().at(Math.max(t, due), { ...now().now }).leaves;
      if (!Number.isFinite(leaves)) continue;
      const to = plan().at(leaves + 1, { ...now().now }).run?.leg.to ?? i;
      on(STANDS[to], here);
      if (to === i || !host.inside(here.x, here.z, (leaves - t) / 60 + 55)) continue;
      if (host.rnd() > 0.55) {
        tired.set(p.id, after(UNDECIDED));
        return null;
      }
      const q = door(i, p);
      return q && { ...q, at: i, last: i, stops: host.rnd() < 0.35 ? 2 : 1, till: Math.max(t, due) + STOP };
    }
    return null;
  }

  /** The next step on the way out of a car from where they are in it, to its right if `side` is 1. */
  function wayOut(c: number, x: number, y: number, z: number, side: number): [x: number, z: number] {
    const e = z < 0 ? -1 : 1;
    // From a roof, from the coal, or once they are out of it on that side.
    if (y > 2.6 || c === 1 || x * side > 1.35) return [side * 2.7, z];
    // Ahead of the cab, the boiler is between them and the other side, and the cab's front between them and its
    // doorways.
    if (c === 0 && z < 1.3) return [x < 0 ? -2.7 : 2.7, z];
    if (c === 0) return Math.abs(z - 2.8) > 0.35 ? [x, 2.8] : [side * 2.7, 2.8];
    const deck = [0, 0, 3.9, 2.75, 0, 2.45][c];
    const wall = [0, 0, 3.3, 2.3, 0.5, 1.95][c];
    // By the big doors of the freight car, straight in from the doorway at an end.
    if (c === 4) return Math.abs(z) < 0.5 ? [side * 2.7, z] : Math.abs(z) > 2.8 && Math.abs(x) > 0.15 ? [0, z] : [0, 0];
    if (c === 3 && Math.abs(z) < wall) return [x, e * deck];
    if (Math.abs(z) >= wall && (c < 5 || z > 0)) return [side * 2.7, e * deck];
    return Math.abs(x) > 0.2 && Math.abs(z) < wall - 0.35 ? [0, z] : [0, (c === 5 ? 1 : e) * deck];
  }
  /** Where in a car they ride, by who they are, and the next step there. */
  function inside(p: Player, c: number, x: number, z: number): [x: number, z: number] {
    const e = z < 0 ? -1 : 1;
    const own = ((Math.abs(p.id) * 37) % 11) / 5 - 1;
    if (c === 2) return Math.abs(x) > 0.2 && Math.abs(z) > 3.2 ? [0, z] : [0, own * 2.4];
    if (c === 3) return [own * 0.5, e * 2.75];
    if (c === 4) return Math.abs(x) > 0.9 ? [0.4, 0] : [own * 0.6, own < 0 ? -1.7 : 1.7];
    if (c === 5) return [0, z > 2 ? 2.45 : 0.9];
    return [x, z];
  }
  function rides(p: Player, b: Jumper, t: Train): Step[] | null {
    const { c, at: q } = b.train!.on!;
    const { now: n } = t;
    let trip = trips.get(p.id);
    if (!trip) trips.set(p.id, (trip = { at: -1, c, z: q.z, spot: { ...at }, stops: 1, last: n.at, till: 0 }));
    if (n.at >= 0 && n.at !== trip.last) {
      trip.last = n.at;
      trip.stops--;
    }
    const left = n.leaves - host.ticks;
    const over = !host.inside(b.x, b.z, 2);
    const off = (n.at >= 0 && left > 40 && (trip.stops <= 0 || left === Infinity)) || over;
    if (!off && pressed(p)) return null;
    if (!off) delete trip.off;
    else trip.off ??= host.ticks;
    const slow = q.vx * q.vx + q.vz * q.vz < 0.25;
    const near = n.at >= 0 ? STATIONS[n.at].side : p.id & 1 ? 1 : -1;
    const other = off && Math.floor((host.ticks - trip.off!) / 60 / TRIES) % 2;
    const [x, z] = off ? wayOut(c, q.x, q.y, q.z, other ? -near : near) : inside(p, c, q.x, q.z);
    if (off || (Math.abs(x - q.x) + Math.abs(z - q.z) > 0.3 && q.y < 2.6)) return across(p, t, c, q.x, q.z, x, z, slow);
    // Looking out at what goes by, this way and that.
    return stand(p, headOf(t.cars[c]) + (p.id & 1 ? 1 : -1) * 1.5 + Math.sin(host.ticks / 160 + p.id) * 0.7);
  }
  /** Off the line when the train comes, and not onto it until it has gone by. */
  function wary(p: Player, b: Jumper, t: Train): Step[] | null {
    const { now: n } = t;
    if (Math.abs(n.v) < 0.3) return null;
    const q = beside(b.x, b.z);
    const far = b.mount ? 9 : 5;
    if (!q || q.off > far || q.off < -far || b.y < q.y - 1.5 || b.y > q.y + 2.5) return null;
    const gap = ahead(n, q.s);
    const soon = gap > -NOSE - TAIL - 2 && gap < Math.max(6, Math.abs(n.v) * SOON);
    if (!soon) {
      held.delete(p.id);
      return null;
    }
    on(q.s, here);
    const s = q.off < 0 ? -1 : 1;
    const rx = -here.dz;
    const rz = here.dx;
    // In the saddle they are over it in a moment, and pull up only where there is still room to.
    const pace = b.mount ? Math.max(0, -(b.vx * rx + b.vz * rz) * s) : 0;
    if (b.mount && Math.abs(q.off) - CLEAR - 1.4 < (pace * pace) / (2 * SPEC[b.mount.kind].stop)) return null;
    if (Math.abs(q.off) < CLEAR) {
      const room = (o: number) => {
        const x = here.x + rx * o * 2.7;
        const z = here.z + rz * o * 2.7;
        const y = Math.max(groundAt(w, x, z), here.y);
        return y < here.y + 0.6 && P.fits(w, x, y + 0.35, z);
      };
      const way = room(s) ? s : room(-s) ? -s : 0;
      // With walls on both sides they run for it, to where there is room.
      return way
        ? toward(p, rx * way, rz * way, 1, b.vx * b.vx + b.vz * b.vz < 0.2 && host.ticks % 30 < 3 ? K.JUMP : 0)
        : toward(p, here.dx * n.d, here.dz * n.d);
    }
    // Only those about to step in front of it wait, and never for longer than it takes to go by.
    const till = held.get(p.id);
    const into = -(b.vx * rx + b.vz * rz) * s;
    if (till === undefined ? into < 0.8 : host.ticks > till) return null;
    if (till === undefined) held.set(p.id, after(11));
    return stand(p);
  }

  return {
    tick() {
      const t = now();
      const { now: n } = t;
      const stands = n.at >= 0 ? n.at : n.v ? -1 : OUT;
      if (kept && kept.at !== stands) {
        for (const free of kept.free) free();
        kept = null;
      }
      if (!kept && stands >= 0 && host.guide) {
        const { guide } = host;
        kept = {
          at: stands,
          free: t.cars.map((g, c) => {
            const r = CARS[c].half + 2;
            const q: Spot = { x: 0, y: 0, z: 0 };
            return block(guide, g.x - r, g.z - r, g.x + r, g.z + r, (x, y, z) => {
              into(g, x, y, z, q);
              return Math.abs(q.x) < 1.96 && Math.abs(q.z) < CARS[c].half + 0.4 && q.y > -0.6 && q.y < 3.4;
            });
          }),
        };
      }
      for (const [id, trip] of trips) {
        const p = host.find(id);
        if (!p?.alive || (!jumper(p).train?.on && trip.till < host.ticks)) {
          trips.delete(id);
          tired.set(id, after(ENOUGH));
        }
      }
    },
    quest(p: Player): Spot | null {
      if (!isRobot(p.id)) return null;
      const had = trips.get(p.id);
      if (had) return had.at < 0 ? null : had.spot;
      const trip = plans(p);
      if (trip) trips.set(p.id, trip);
      return trip && trip.spot;
    },
    steps(p: Player): Step[] | null {
      const b = jumper(p);
      if (!isRobot(p.id) || !b.train || b.aboard || b.air || b.drive || b.seat || b.rail || b.swim || b.tumble)
        return null;
      const t = now();
      const { now: n } = t;
      if (b.train.on) return rides(p, b, t);
      const trip = trips.get(p.id);
      if (trip && trip.at < 0) {
        done(p);
        return null;
      }
      if (
        trip &&
        n.at === trip.at &&
        n.leaves - host.ticks > 45 &&
        Math.abs(trip.spot.x - b.x) + Math.abs(trip.spot.z - b.z) < 2.4 &&
        Math.abs(trip.spot.y - b.y) < 0.6 &&
        !pressed(p)
      ) {
        into(t.cars[trip.c], b.x, b.y, b.z, at);
        return across(p, t, trip.c, at.x, at.z, 0, trip.z, false);
      }
      return wary(p, b, t);
    },
    out(p: Player) {
      trips.delete(p.id);
      held.delete(p.id);
      busy.delete(p.id);
    },
  };
}
