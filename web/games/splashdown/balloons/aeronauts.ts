// Robots in balloons: now and then one bound for somewhere far off climbs into a balloon that stands by its way, if the
// wind goes there at any height, flies it to somewhere near, lands and gets out. Several of a side go together, and
// whoever is in one shoots from it as on foot.
import { isRobot } from '../../../kit/robots.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Bait, Player } from '../fight/players.ts';
import { nodeAt } from '../../../engine/nav.ts';
import { jumper, type Host, type Spot } from '../parts.ts';
import { chartOf } from '../chart.ts';
import { nowOf } from '../tempest/sway.ts';
import type { Crew } from './crew.ts';
import type { One } from './one.ts';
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
/** Seconds they fly on for from somewhere they can't walk away from. */
const AGAIN = 40;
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

type Place = { x: number; z: number };
/** A robot on its way to a balloon: which, where it is bound, and until when it tries. */
type Trip = { id: number; to: Spot; till: number };
/** What a balloon with a robot at its burner is up to: whose it is, where it is bound, and until when. */
type Flight = {
  by: number;
  course: Course;
  till: number;
  /** When it was boarded. */ since: number;
  /** It has been off the ground. */ flew: boolean;
  /** How long it has been down, and how often it has come down where nobody can walk away. */ down: number;
  tries: number;
};
const spread = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.z - b.z);
/**
 * How far to the side of a spot the wind at any one height would take one from where it is, or Infinity if none goes
 * that way.
 */
function aside({ at: q }: One, to: Place) {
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
const placeOf = ({ at: { x, y, z } }: One): Spot => ({ x, y, z });

export function aeronauts(host: Host, all: () => readonly One[], crew: Crew) {
  const field = new Field(host, all);
  const seekers = new Seekers(host, all, field);
  const pilots = new Pilots(host, crew, field);

  /** Whoever stands at the side of the one they are on their way to, or of one that waits for them, gets in. */
  function getIn(p: Player) {
    const b = jumper(p);
    if (!p.alive || !isRobot(p.id) || !free(b)) return;
    const trip = seekers.of(p.id);
    const c = trip && !all()[trip.id].in.length ? all()[trip.id] : field.hailed(p);
    if (!c || !field.canUse(c) || besideOf(c.at, b.x, b.z) >= 1.9 || !levelWith(c.at, b.y)) return;
    const course = field.bound(c, trip?.to ?? null);
    crew.board(p, c);
    if (c.in[0] === p.id) pilots.begin(c, p, course, false);
    seekers.done(p.id);
  }
  /** Whoever only came along gets out with the balloon on the ground and nobody of theirs at the burner. */
  function getOut(c: One) {
    const stranded = c.in.length > 1 && !isRobot(c.in[0]) && (c.flat || c.at.gas <= 0);
    if (stranded && crew.height(c.at) < LOW) allOut(host, crew, c);
  }
  return {
    heed: (p: Player, to: Spot | null) => seekers.heed(p, to),
    quest(p: Player): Spot | null {
      const c = isRobot(p.id) && free(jumper(p)) ? field.hailed(p) : null;
      return c && placeOf(c);
    },
    out(p: Player) {
      seekers.forget(p.id);
    },
    /**
     * What there is of the other side's to shoot at: the cloth over anyone who is up, for some of them, until it is
     * coming down as it is.
     */
    baits(p: Player): readonly Bait[] {
      if (p.id % 3 || jumper(p).rail?.on === 'balloon') return [];
      const isUp = (c: One) => c.in.length && !c.at.down && !c.flat && c.at.holes < RIDDLED;
      return all()
        .filter(c => isUp(c) && !c.in.some(id => id === p.id || field.areMates(p, id)))
        .map(({ at: q, in: [by] }) => ({
          id: -9000 - q.id,
          by,
          x: q.x + q.ax * MIDDLE,
          y: q.y + MIDDLE - 1.5,
          z: q.z + q.az * MIDDLE,
        }));
    },
    tick() {
      if (host.ticks % 10 === 0) for (const p of host.players) getIn(p);
      for (const c of all()) pilots.fly(c);
      if (host.ticks % 20 === 0) all().forEach(getOut);
    },
  };
}
function allOut(host: Host, crew: Crew, c: One) {
  for (const id of c.in.filter(isRobot)) {
    const p = host.find(id);
    if (p) crew.getOut(p);
  }
}

/** What robots make of the balloons that there are, and of the wind. */
class Field {
  private readonly host: Host;
  private readonly all: () => readonly One[];
  constructor(host: Host, all: () => readonly One[]) {
    this.host = host;
    this.all = all;
  }
  areMates(p: Player, id: number) {
    const o = this.host.find(id);
    return !!o && this.host.teams && o.team === p.team;
  }
  /** Nobody in their right mind goes up in one with a twister about. */
  blows() {
    return !!nowOf(this.host.world)?.gale;
  }
  canUse({ flat, at }: One) {
    return !this.blows() && !flat && at.holes < 6 && at.gas > 0.35 && at.down;
  }
  /** Someone of theirs who has stood waiting in one, a person if there is one. */
  hailed(p: Player): One | null {
    if (!this.host.teams) return null;
    const isNear = ({ at }: One) => spread(at, p.body) < HAIL && Math.abs(at.y - p.body.y) < 4;
    const waits = (c: One) => c.in.length > 0 && c.in.length < SEATS && c.waits > STOOD;
    return this.all().find(c => waits(c) && this.canUse(c) && this.areMates(p, c.in[0]) && isNear(c)) ?? null;
  }
  /**
   * Somewhere to fly to from there: near where they were going if the wind goes there, else wherever it does go that
   * the ring leaves alone.
   */
  bound(c: One, to: Spot | null): Course {
    const { host } = this;
    const isGood = (o: Place) => !host.played || host.inside(o.x, o.z, 100);
    if (to && isGood(to) && spread(to, c.at) > WALKS && aside(c, to) < ASIDE * 1.5) return courseTo(to.x, to.z, c.at.y);
    const { ashore } = chartOf(this.host.world);
    let best = ashore[0];
    let least = Infinity;
    for (const o of ashore) {
      const far = spread(o, c.at);
      const cost =
        aside(c, o) + Math.abs(far - 150) * 0.2 + (isGood(o) ? 0 : 500) + (far < WALKS ? 400 : 0) + host.rnd() * 25;
      if (cost < least) {
        least = cost;
        best = o;
      }
    }
    return courseTo(best.x, best.z, c.at.y);
  }
  /** Whether somebody could walk on from where one stands, or swim. */
  canLeave({ at: { x, y, z } }: One): boolean {
    const { guide, world } = this.host;
    return !guide || !dry(world, x, z) || nodeAt(guide.nav, x, y, z, 5, guide.good) >= 0;
  }
}

/** Those who go to a balloon that stands by their way, if the wind goes where they are bound. */
class Seekers {
  private readonly trips = new Map<number, Trip>();
  /** Until when each leaves them alone, and where it was bound when it last thought of one. */
  private readonly tired = new Map<number, number>();
  private readonly asked = new Map<number, Spot>();
  private readonly host: Host;
  private readonly all: () => readonly One[];
  private readonly field: Field;
  constructor(host: Host, all: () => readonly One[], field: Field) {
    this.host = host;
    this.all = all;
    this.field = field;
  }
  of(id: number) {
    return this.trips.get(id);
  }
  forget(id: number) {
    this.trips.delete(id);
  }
  /** They have been, or thought better of it. */
  done(id: number) {
    this.trips.delete(id);
    this.tired.set(id, this.after(ENOUGH));
  }
  private after(seconds: number) {
    return this.host.ticks + Math.round(seconds / TICK);
  }
  heed(p: Player, to: Spot | null): Spot | null {
    const b = jumper(p);
    if (!to || !isRobot(p.id) || !free(b) || b.swim) return to;
    const trip = this.trips.get(p.id);
    if (trip) {
      const c = this.all()[trip.id];
      // Not if they have thought of somewhere nearer on the way, or they would stand in it with nowhere to fly to.
      const goesOn = this.host.ticks < trip.till && !c.in.length && this.field.canUse(c) && spread(c.at, to) > WALKS;
      if (goesOn) {
        trip.to = to;
        return placeOf(c);
      }
      this.done(p.id);
    }
    if (b.tide || !this.isWorthIt(p, to)) return to;
    const c = this.onTheWay(p, to);
    if (!c) return to;
    // Once for each place they set out for, so that not everyone always does.
    this.asked.set(p.id, to);
    const { host } = this;
    if (host.rnd() > FANCY || (host.played && !host.inside(c.at.x, c.at.z, 45))) return to;
    this.trips.set(p.id, { id: c.at.id, to, till: this.after(WALK) });
    return c.at;
  }
  private isWorthIt({ id, body }: Player, to: Spot) {
    const far = spread(body, to);
    if (far < FAR || far > FURTHEST || this.host.ticks < (this.tired.get(id) ?? 0)) return false;
    const was = this.asked.get(id);
    return !was || spread(was, to) >= 1;
  }
  /** One nobody is in or on their way to, near by, that the wind would take there. */
  private onTheWay({ body }: Player, to: Spot) {
    const isTaken = (c: One) => [...this.trips.values()].some(o => o.id === c.at.id);
    const isNear = ({ at }: One) => spread(body, at) < NEAR && Math.abs(at.y - body.y) < 9;
    return this.all().find(
      c => !c.in.length && this.field.canUse(c) && isNear(c) && aside(c, to) < ASIDE && !isTaken(c),
    );
  }
}

/** Those at a burner. */
class Pilots {
  private readonly flights = new Map<number, Flight>();
  private readonly host: Host;
  private readonly crew: Crew;
  private readonly field: Field;
  constructor(host: Host, crew: Crew, field: Field) {
    this.host = host;
    this.crew = crew;
    this.field = field;
  }
  begin(c: One, p: Player, course: Course, flew: boolean): Flight {
    const { ticks } = this.host;
    const flight = { by: p.id, course, till: ticks + Math.round(FLIGHT / TICK), since: ticks, flew, down: 0, tries: 0 };
    this.flights.set(c.at.id, flight);
    return flight;
  }
  /** One tick of a balloon, if it is a robot that has its burner. */
  fly(c: One) {
    const { host } = this;
    const q = c.at;
    const p = c.in.length ? host.find(c.in[0]) : undefined;
    if (!p || !isRobot(p.id)) {
      this.flights.delete(q.id);
      return;
    }
    let flight = this.flights.get(q.id);
    // Left with the burner by whoever had it: it takes it from there.
    if (!flight || flight.by !== p.id) flight = this.begin(c, p, this.field.bound(c, null), !q.down);
    const at = jumper(p).rail as Aboard;
    at.does = 0;
    this.thinkAgain(c, flight);
    // Caught outside the ring, they jump for it once that is quicker.
    const jumps = host.played > 0 && !host.inside(q.x, q.z, 0) && host.ticks % 30 === 0 && this.crew.height(q) < 25;
    if (!q.down) flight.flew = true;
    flight.down = q.down ? flight.down + 1 : 0;
    if (jumps || flight.down > (flight.flew ? STILL : HEATS / TICK)) {
      this.getOut(c, flight, jumps);
      return;
    }
    // A moment for whoever else is coming.
    const waits = q.tied && host.teams && c.in.length < SEATS && host.ticks - flight.since < WAIT / TICK;
    if (!waits) at.does = steer(host.world, q, flight.course, host.ticks);
  }
  /** The ring has got to where it was going, or it has taken long enough: down it goes, wherever that is. */
  private thinkAgain(c: One, flight: Flight) {
    const { host } = this;
    const { x, z, lands } = flight.course;
    if (host.ticks % 120 === 0 && !lands && host.played && !host.inside(x, z, 25))
      flight.course = this.field.bound(c, null);
    if ((host.ticks > flight.till || this.field.blows()) && !flight.course.lands) {
      flight.course.lands = true;
      flight.course.next = Infinity;
    }
  }
  /** All of them, or it goes up again, if nobody could walk away from where it stands. */
  private getOut(c: One, flight: Flight, jumps: boolean) {
    if (!jumps && !this.field.canLeave(c) && flight.tries < 3 && c.at.gas > 0.08) {
      flight.tries++;
      flight.down = 0;
      flight.flew = false;
      flight.course = this.field.bound(c, null);
      flight.till = this.host.ticks + Math.round(AGAIN / TICK);
      return;
    }
    allOut(this.host, this.crew, c);
    this.flights.delete(c.at.id);
  }
}
