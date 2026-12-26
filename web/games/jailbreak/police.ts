import { sees } from './aim.ts';
import { COP_ROUTES, blocks, outside, type Spot } from './level.ts';
import { toward, type Paths, type Walker } from './paths.ts';
import { apart, push } from './physics.ts';
import { COP, type Cop as SeenCop } from './rules.ts';
import { toHall, type Happenings, type Seat } from './seat.ts';
import { disguised } from './trade.ts';
import { TICK } from '../../shared/protocol.ts';
import { angle } from '../../kit/math.ts';
import type { Seats } from '../../kit/match/seats.ts';

const RADIUS = 0.42;
/** So near, a cop doesn't lose anyone, seen or not. */
const TOO_NEAR = 3;

/** `leg` is which corner of the round he is walking to. `target` is who he chases, unseen for `lost` seconds. */
type Cop = SeenCop & Walker & { route: readonly Spot[]; leg: number; lost: number; target: number };
type Town = { seats: Seats<Seat>; events: Happenings; paths: Paths };

/** The disguise keeps the police off you. Without it, outside the prison, they chase and send you back. */
const wanted = (s: Seat) => !s.dead && outside(s) && !disguised(s);

/** The police in town, who walk their rounds until they see an inmate in a jumpsuit. */
export class Police {
  list: Cop[];
  private town: Town;
  constructor(town: Town, firstId: number) {
    this.town = town;
    this.list = COP_ROUTES.map((route, i) => ({
      id: firstId + i,
      ...route[0],
      face: 0,
      state: 'patrol',
      moving: false,
      route,
      leg: 1 % route.length,
      lost: 0,
      target: 0,
      way: null,
      wayAt: 0,
    }));
  }

  move() {
    const walls = blocks(4);
    for (const c of this.list) {
      c.moving = false;
      if (c.state === 'patrol') this.patrol(c);
      else if (!this.chase(c)) continue;
      push(c, RADIUS, walls);
    }
  }
  private patrol(c: Cop) {
    const { seats, events, paths } = this.town;
    const corner = c.route[c.leg];
    if (apart(c, corner) < 0.3) c.leg = (c.leg + 1) % c.route.length;
    else paths.walk(c, corner, COP.walk);
    const seen = seats.list.find(s => wanted(s) && spots(c, s));
    if (!seen) return;
    Object.assign(c, { state: 'chase', target: seen.id, lost: 0, way: null });
    events.add({ e: 'spotted', id: seen.id, x: c.x, y: c.y });
  }
  /** False once he gives up. */
  private chase(c: Cop) {
    const { seats, events, paths } = this.town;
    const s = seats.find(c.target);
    if (!s || !wanted(s)) {
      backToRound(c);
      return false;
    }
    c.lost = spots(c, s) || apart(c, s) < TOO_NEAR ? 0 : c.lost + TICK;
    if (c.lost > COP.giveUp) {
      events.add({ e: 'lost', x: c.x, y: c.y });
      backToRound(c);
      return false;
    }
    paths.walk(c, s, COP.run);
    if (apart(c, s) < COP.catch) this.bust(s, c);
    return true;
  }
  /** Caught: back in the hall, with everything still on them. */
  private bust(s: Seat, by: Cop) {
    toHall(s);
    s.way = null;
    this.town.events.must({ e: 'busted', id: s.id, x: by.x, y: by.y });
    for (const c of this.list) {
      if (c.target === s.id) backToRound(c);
    }
  }
}

/** Whether a cop can see someone: in front, near enough, nothing solid between. Fences are see-through. */
const spots = (c: Cop, s: Spot) =>
  apart(c, s) <= COP.sight && Math.abs(angle(toward(c, s) - c.face)) <= COP.cone && sees(c, s);

/** Joins the round again at its nearest corner. */
function backToRound(c: Cop) {
  Object.assign(c, { state: 'patrol', target: 0, lost: 0, way: null });
  c.leg = c.route.reduce((best, p, i) => (apart(c, p) < apart(c, c.route[best]) ? i : best), 0);
}
