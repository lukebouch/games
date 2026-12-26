// Robots in balloons: now and then one bound for somewhere far off climbs into a balloon that stands by its way, if the
// wind goes there at any height, flies it to somewhere near, lands and gets out. Several of a side go together, and
// whoever is in one shoots from it as on foot.
import { isRobot } from '../../../kit/robots.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Bait, Player } from '../fight/players.ts';
import { nodeAt } from '../../../engine/nav.ts';
import { jumper, type Host, type Spot } from '../parts.ts';
import { ASHORE } from '../places.ts';
import { nowOf } from '../tempest/sway.ts';
import type { One } from './balloons.ts';
import { courseTo, dry, steer, type Course } from './helm.ts';
import { MIDDLE, SEATS } from './shape.ts';
import { besideOf, free, levelWith, type Aboard } from './step.ts';
import { EACH, LAYERS } from './wind.ts';

/**
 * How far off somewhere must be to be worth flying to, and at the most, how far they go out of their way to a balloon,
 * and how often they think of it.
 */
const FAR = 90;
const FURTHEST = 330;
const NEAR = 60;
const FANCY = 0.5;
/** Anywhere nearer to a balloon than this is quicker on foot, in metres. */
const WALKS = 50;
/** How far to the side of where they want to be the wind may carry them, in metres. */
const ASIDE = 45;
/**
 * Seconds they try to get to one, fly at the most, wait in it for the rest of their side, and leave them all alone
 * after.
 */
const WALK = 20;
const FLIGHT = 150;
const WAIT = 4;
const ENOUGH = 120;
/**
 * How far off robots go along with somebody of theirs who waits in one, and how many ticks that must be waiting for.
 */
const HAIL = 24;
const STOOD = 40;
/**
 * Holes in one that is coming down anyway, ticks it has to stand still before they get out, and seconds they give it to
 * get off the ground.
 */
const RIDDLED = 14;
const STILL = 20;
const HEATS = 16;
/** How near the ground, in metres, somebody nobody carries on for jumps. */
const LOW = 3;

type Trip = { id: number; to: Spot; till: number };

export function aeronauts(
  host: Host,
  all: () => readonly One[],
  does: { board(p: Player, c: One): void; getOut(p: Player): void; height(q: One['at']): number },
) {
  const w = host.world;
  const trips = new Map<number, Trip>();
  const tired = new Map<number, number>();
  const asked = new Map<number, Spot>();
  /**
   * What each balloon with a robot at its burner is up to: where it is bound, until when, when it was boarded, how long
   * it has been down, and how often it has come down where nobody can walk away.
   */
  const flights = new Map<
    number,
    {
      by: number;
      course: Course;
      till: number;
      since: number;
      /** It has been off the ground. */ flew: boolean;
      down: number;
      tries: number;
    }
  >();
  const after = (seconds: number) => host.ticks + Math.round(seconds / TICK);
  const off = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
  const mates = (p: Player, id: number) => {
    const o = host.find(id);
    return !!o && host.teams && o.team === p.team;
  };
  /**
   * How far to the side of a spot the wind at any one height would take one from where it is, or Infinity if none goes
   * that way.
   */
  function aside(c: One, to: { x: number; z: number }) {
    const q = c.at;
    const dx = to.x - q.x;
    const dz = to.z - q.z;
    let best = Infinity;
    for (let i = 1; i < LAYERS; i++) {
      const vx = q.winds[i * EACH + 1];
      const vz = q.winds[i * EACH + 2];
      const v = Math.hypot(vx, vz) || 1;
      if (dx * vx + dz * vz > 0) best = Math.min(best, Math.abs(dx * vz - dz * vx) / v);
    }
    return best;
  }
  /**
   * Somewhere to fly to from there: near where they were going if the wind goes there, else wherever it does go that
   * the ring leaves alone.
   */
  function bound(c: One, to: Spot | null): Course {
    const good = (o: { x: number; z: number }) => !host.played || host.inside(o.x, o.z, 100);
    if (to && good(to) && off(to, c.at) > WALKS && aside(c, to) < ASIDE * 1.5) return courseTo(to.x, to.z, c.at.y);
    let best = ASHORE[0];
    let least = Infinity;
    for (const o of ASHORE) {
      const d = off(o, c.at);
      const s = aside(c, o) + Math.abs(d - 150) * 0.2 + (good(o) ? 0 : 500) + (d < WALKS ? 400 : 0) + host.rnd() * 25;
      if (s < least) {
        least = s;
        best = o;
      }
    }
    return courseTo(best.x, best.z, c.at.y);
  }
  /** Whether somebody could walk on from where one stands, or swim. */
  function lands(c: One): boolean {
    const g = host.guide;
    const { x, y, z } = c.at;
    return !g || !dry(w, x, z) || nodeAt(g.nav, x, y, z, 5, g.good) >= 0;
  }
  /** Nobody in their right mind goes up in one with a twister about. */
  const blows = () => !!nowOf(w)?.gale;
  const open = (c: One) => !blows() && !c.flat && c.at.holes < 6 && c.at.gas > 0.35 && c.at.down;
  /** Someone of theirs who has stood waiting in one, a person if there is one. */
  function hailed(p: Player): One | null {
    if (!host.teams) return null;
    for (const c of all()) {
      if (
        c.in.length &&
        c.in.length < SEATS &&
        c.waits > STOOD &&
        open(c) &&
        mates(p, c.in[0]) &&
        off(c.at, p.body) < HAIL &&
        Math.abs(c.at.y - p.body.y) < 4
      )
        return c;
    }
    return null;
  }
  return {
    heed(p: Player, to: Spot | null): Spot | null {
      const b = jumper(p);
      const t = trips.get(p.id);
      if (!to || !isRobot(p.id) || !free(b) || b.swim) return to;
      if (t) {
        const c = all()[t.id];
        // Not if they have thought of somewhere nearer on the way, or they would stand in it with nowhere to fly to.
        if (host.ticks < t.till && !c.in.length && open(c) && off(c.at, to) > WALKS) {
          t.to = to;
          return { x: c.at.x, y: c.at.y, z: c.at.z };
        }
        trips.delete(p.id);
        tired.set(p.id, after(ENOUGH));
      }
      const far = off(b, to);
      const was = asked.get(p.id);
      if (far < FAR || far > FURTHEST || b.tide || host.ticks < (tired.get(p.id) ?? 0) || (was && off(was, to) < 1))
        return to;
      const near = all().filter(
        c =>
          !c.in.length &&
          open(c) &&
          off(b, c.at) < NEAR &&
          Math.abs(c.at.y - b.y) < 9 &&
          aside(c, to) < ASIDE &&
          ![...trips.values()].some(o => o.id === c.at.id),
      );
      if (!near.length) return to;
      // Once for each place they set out for, so that not everyone always does.
      asked.set(p.id, to);
      if (host.rnd() > FANCY || (host.played && !host.inside(near[0].at.x, near[0].at.z, 45))) return to;
      trips.set(p.id, { id: near[0].at.id, to, till: after(WALK) });
      return near[0].at;
    },
    quest(p: Player): Spot | null {
      const c = isRobot(p.id) && free(jumper(p)) ? hailed(p) : null;
      return c ? { x: c.at.x, y: c.at.y, z: c.at.z } : null;
    },
    out(p: Player) {
      trips.delete(p.id);
    },
    /**
     * What there is of the other side's to shoot at: the cloth over anyone who is up, for some of them, until it is
     * coming down as it is.
     */
    baits(p: Player): readonly Bait[] {
      if (p.id % 3 || jumper(p).rail?.on === 'balloon') return [];
      return all()
        .filter(
          c =>
            c.in.length &&
            !c.at.down &&
            !c.flat &&
            c.at.holes < RIDDLED &&
            !c.in.some(id => id === p.id || mates(p, id)),
        )
        .map(({ at: q, in: [by] }) => ({
          id: -9000 - q.id,
          by,
          x: q.x + q.ax * MIDDLE,
          y: q.y + MIDDLE - 1.5,
          z: q.z + q.az * MIDDLE,
        }));
    },
    tick() {
      if (host.ticks % 10 === 0) {
        for (const p of host.players) {
          if (p.alive && isRobot(p.id)) {
            const b = jumper(p);
            if (!free(b)) continue;
            const t = trips.get(p.id);
            const c = t && !all()[t.id].in.length ? all()[t.id] : hailed(p);
            if (c && open(c) && besideOf(c.at, b.x, b.z) < 1.9 && levelWith(c.at, b.y)) {
              const course = bound(c, t?.to ?? null);
              does.board(p, c);
              if (c.in[0] === p.id)
                flights.set(c.at.id, {
                  by: p.id,
                  course,
                  till: after(FLIGHT),
                  since: host.ticks,
                  flew: false,
                  down: 0,
                  tries: 0,
                });
              trips.delete(p.id);
              tired.set(p.id, after(ENOUGH));
            }
          }
        }
      }
      for (const c of all()) {
        const p = c.in.length ? host.find(c.in[0]) : undefined;
        const q = c.at;
        if (!p || !isRobot(p.id)) {
          flights.delete(q.id);
          continue;
        }
        let f = flights.get(q.id);
        // Left with the burner by whoever had it: it takes it from there.
        if (!f || f.by !== p.id)
          flights.set(
            q.id,
            (f = {
              by: p.id,
              course: bound(c, null),
              till: after(FLIGHT),
              since: host.ticks,
              flew: !q.down,
              down: 0,
              tries: 0,
            }),
          );
        const r = jumper(p).rail as Aboard;
        const up = host.ticks - f.since;
        r.does = 0;
        // The ring has got to where it was going, or it has taken long enough: down it goes, wherever that is.
        if (host.ticks % 120 === 0 && !f.course.lands && host.played && !host.inside(f.course.x, f.course.z, 25))
          f.course = bound(c, null);
        if ((host.ticks > f.till || blows()) && !f.course.lands) {
          f.course.lands = true;
          f.course.next = Infinity;
        }
        // Caught outside the ring, they jump for it once that is quicker.
        const late = host.played > 0 && !host.inside(q.x, q.z, 0) && host.ticks % 30 === 0 && does.height(q) < 25;
        if (!q.down) f.flew = true;
        f.down = q.down ? f.down + 1 : 0;
        if (late || f.down > (f.flew ? STILL : HEATS / TICK)) {
          if (!late && !lands(c) && f.tries < 3 && q.gas > 0.08) {
            f.tries++;
            f.down = 0;
            f.flew = false;
            f.course = bound(c, null);
            f.till = after(40);
          } else {
            for (const id of [...c.in]) {
              const o = host.find(id);
              if (o && isRobot(id)) does.getOut(o);
            }
            flights.delete(q.id);
          }
          continue;
        }
        // A moment for whoever else is coming.
        if (q.tied && host.teams && c.in.length < SEATS && up < WAIT / TICK) continue;
        r.does = steer(w, q, f.course, host.ticks);
      }
      // Whoever only came along gets out with the balloon on the ground and nobody of theirs at the burner.
      if (host.ticks % 20 === 0) {
        for (const c of all()) {
          if (c.in.length > 1 && !isRobot(c.in[0]) && (c.flat || c.at.gas <= 0) && does.height(c.at) < LOW) {
            for (const id of c.in.filter(isRobot)) {
              const o = host.find(id);
              if (o) does.getOut(o);
            }
          }
        }
      }
    },
  };
}
