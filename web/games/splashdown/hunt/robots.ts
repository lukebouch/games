// What robots make of treasure hunts: now and then one goes after a clue nobody is by, and digs where it says.
import { isRobot } from '../../../kit/robots.ts';
import { ticks } from '../../../engine/numbers.ts';
import type { Step } from '../../../engine/inbox.ts';
import * as K from '../fight/messages.ts';
import type { Player } from '../fight/players.ts';
import { jumper, type Host, type Spot } from '../parts.ts';
import { awayFrom, isForTaking, type Clue, type Clues } from './clues.ts';
import { handsFree, type Digging } from './digging.ts';
import type { Sketches } from './sketches.ts';
import { CRAB, DIGS, PINNED, STROKE } from './told.ts';

/** Where one is going and until when it tries, and the clue it is after, or 0. */
type Plan = { to: Spot; clue: number; till: number };
/**
 * How likely a match is to have a clue that robots may go for, how long people have to themselves first, how far off
 * one will go for a clue, how far off anybody else has to be from it, and how long it tries, in seconds and metres.
 */
const ONE = 0.6;
const FIRST = 55;
const STROLL = 95;
const SHY = 34;
const TRY = 100;
/** Seconds before one thinks of it again: after a look round, a clue it didn't get to and a sketch it gave up on. */
const LOOK_AGAIN = 4;
const LOST = 60;
const GAVE_UP = 120;
/** How far in front of a sign one stands, in metres. */
const BEFORE = 0.9;

export class HuntingRobots {
  private readonly plans = new Map<number, Plan>();
  /** Who has gone for one, and how many may in this match. */
  private readonly took = new Set<number>();
  private readonly most: number;
  private readonly host: Host;
  private readonly clues: Clues;
  private readonly sketches: Sketches;
  private readonly digging: Digging;
  private readonly floor: (x: number, y: number, z: number) => number;
  constructor(given: {
    host: Host;
    rnd: () => number;
    clues: Clues;
    sketches: Sketches;
    digging: Digging;
    floor: (x: number, y: number, z: number) => number;
  }) {
    this.host = given.host;
    this.clues = given.clues;
    this.sketches = given.sketches;
    this.digging = given.digging;
    this.floor = given.floor;
    this.most = given.rnd() < ONE ? 1 : 0;
  }

  forget(id: number) {
    this.plans.delete(id);
  }
  isAfter(id: number, c: Clue) {
    return this.plans.get(id)?.clue === c.id;
  }
  /** It has the clue it was after, and goes where that leads. */
  follow(p: Player) {
    const to = this.sketches.leadOf(p.id)?.view.cross;
    if (!to) return;
    const walk = Math.hypot(to.x - p.body.x, to.z - p.body.z) / 2.5;
    this.plans.set(p.id, { to, clue: 0, till: this.host.ticks + ticks(30 + walk) });
  }
  private rest(p: Player, seconds: number) {
    this.plans.set(p.id, { to: p.body, clue: 0, till: this.host.ticks + ticks(seconds) });
  }

  quest(p: Player): Spot | null {
    if (!handsFree(p) || jumper(p).swim) return null;
    const plan = this.plans.get(p.id);
    const going = plan && this.host.ticks < plan.till;
    const lead = this.sketches.leadOf(p.id);
    if (lead) {
      if (going && lead.dug < DIGS) return plan.to;
      this.sketches.drop(p);
      this.rest(p, GAVE_UP);
      return null;
    }
    if (plan?.clue) {
      if (going && this.clues.all.some(c => c.id === plan.clue)) return plan.to;
      this.rest(p, LOST);
      return null;
    }
    if (going) return null;
    this.rest(p, LOOK_AGAIN);
    if (this.host.played < FIRST || this.took.size >= this.most || this.took.has(p.id)) return null;
    const c = this.clues.all.find(c => this.isWorthIt(p, c));
    if (!c) return null;
    this.took.add(p.id);
    const to = this.standFor(c);
    this.plans.set(p.id, { to, clue: c.id, till: this.host.ticks + ticks(TRY) });
    return to;
  }
  private isWorthIt(p: Player, c: Clue) {
    return (
      c.how !== CRAB &&
      isForTaking(c) &&
      awayFrom(c, p) < STROLL &&
      this.host.inside(c.x, c.z, 90) &&
      !this.host.players.some(o => !isRobot(o.id) && o.alive && awayFrom(c, o) < SHY)
    );
  }
  /** Where to go for a clue: right where it lies, or in front of its sign. */
  private standFor(c: Clue): Spot {
    const yaw = c.how === PINNED ? c.yaw : 0;
    const x = c.x + Math.sin(yaw) * BEFORE;
    const z = c.z + Math.cos(yaw) * BEFORE;
    const y = this.floor(x, c.y, z);
    return c.how === PINNED ? { x, y, z } : { x: c.x, y, z: c.z };
  }

  /** Digs, if it is where its sketch leads or has begun already. */
  steps(p: Player): Step[] | null {
    const c = this.digging.at(p.id) ?? this.sketches.leadOf(p.id);
    if (!c || c.dug >= DIGS || !handsFree(p) || !p.body.ground) return null;
    const { cross } = c.view;
    if (Math.hypot(cross.x - p.body.x, cross.z - p.body.z) > 1.1 || Math.abs(cross.y - p.body.y) > 1.1) return null;
    const { ticks: now } = this.host;
    // It would rather not be found at it.
    if (now % 15 === 0 && [...p.near.values()].some(t => t > now - 90)) {
      this.digging.stop(p.id);
      return null;
    }
    const since = this.digging.since(p.id);
    if (since === undefined || now - since > STROKE + 8) this.digging.dig(p, c);
    const yaw = Math.atan2(p.body.x - cross.x, p.body.z - cross.z);
    return [{ seq: 1, k: K.tidy({ ...K.IDLE, yaw, pitch: -0.5, b: K.holding(p.weapon.gun) }) }];
  }
}
