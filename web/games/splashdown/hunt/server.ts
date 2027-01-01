// The server's side of treasure hunts: where clues are to be come by, who holds which, who digs where, and what comes
// up.
import { round, seeded, shuffle } from '../../../kit/math.ts';
import { isRobot } from '../../../kit/robots.ts';
import type { Control } from '../../../engine/control.ts';
import { ticks } from '../../../engine/numbers.ts';
import { cast, groundAt, type World } from '../../../engine/world.ts';
import * as K from '../fight/messages.ts';
import type { Player } from '../fight/players.ts';
import { GONE, OFF } from '../folk/act.ts';
import { WHO, type Told as Folk } from '../folk/told.ts';
import { chartOf } from '../chart.ts';
import { jumper, plainly, type Deed, type Host, type Part, type Spot } from '../parts.ts';
import { depthAt, landOf, type Land } from '../wildlife/land.ts';
import { Caches, type Cache, type Taken } from './caches.ts';
import { Clues, awayFrom, isBeside, isForTaking, type Clue } from './clues.ts';
import { CRAB_TICKS, scuttle } from './crab.ts';
import { Digging, handsFree } from './digging.ts';
import { adrift, beach, pinned, seaOf, type Lie } from './lie.ts';
import { HuntingRobots } from './robots.ts';
import { Sketches } from './sketches.ts';
import { BOTTLE, CRAB, DIGS, KEPT, PINNED, TOUCH, met, type Mine } from './told.ts';
import { scoutViews } from './views.ts';

/** Gets on with finding places worth a sketch on an island, for that many milliseconds, so that a match needn't. */
export const scoutHunt = (w: World, ms: number) => scoutViews(w, chartOf(w).pieces, ms);

/** Clues in a match: the fewest that are dealt, and the most there ever are. */
const FEWEST = 2;
const MOST = 4;
/**
 * How near somebody is to a clue that they need a place finding for, in metres, and milliseconds of a tick to look for
 * them in: every tick while there are hardly any, and now and then until there are this many.
 */
const SOON = 60;
const HURRY = 2;
const NOW_AND_THEN = 3;
const AMPLE = 60;
/** Seconds after the great wave until there is a bottle where it was, and until a favour is thanked for with a clue. */
const EBBS = 14;
const THANKS = 0.9;
/** How much further than TOUCH G reaches a clue, in metres. */
const STRETCH = 0.35;
/** How far off somebody hears of a cross that nobody has begun on, in metres. */
const PATCH = 24;

export type Locals = { view(): Folk } | null;
export type Hunting = Part & { readonly clues: readonly Clue[]; readonly caches: readonly Cache[] };
/** What G is for: digging, or having another clue instead of the one they hold. */
type Meant = { dig: Cache } | { clue: Clue };
const spotOf = (m: Meant): Spot => ('dig' in m ? m.dig.view.cross : m.clue);

/**
 * Takes a step for each clue. `about` is whatever else has been put about for this match and how much room it takes. `real` is the island as it was
 * built, or null anywhere that isn't it, where there are no hunts. `only` is for a test that wants clues of these
 * sorts.
 */
export function* hunt(
  host: Host,
  real: World | null,
  about: readonly Taken[] = [],
  locals: Locals = null,
  only?: readonly number[],
): Generator<void, Hunting> {
  return real ? yield* Hunt.dealt(host, real, about, locals, only) : NO_HUNT;
}
const NO_HUNT: Hunting = {
  is: 'hunt',
  clues: [],
  caches: [],
  view: () => ({ clues: [], holes: [], heaved: [], spades: [], sketched: [], mothers: [] }),
};

class Hunt implements Hunting {
  readonly is = 'hunt';
  readonly clues: readonly Clue[];
  readonly caches: readonly Cache[];
  private readonly host: Host;
  private readonly real: World;
  private readonly land: Land;
  private readonly locals: Locals;
  /**
   * Dice of its own, from where the toys have come to stand, so that whatever else the match's are for comes out as it
   * would without this.
   */
  private readonly rnd: () => number;
  private readonly lying: Clues;
  private readonly buried: Caches;
  private readonly sketches: Sketches;
  private readonly digging: Digging;
  private robots!: HuntingRobots;
  private due: { at: number; act(): void }[] = [];
  /** When the great wave last came over the land, or -1, and where it has been that a bottle could lie. */
  private soakedAt = -1;
  private wet: Spot[] = [];
  /** The clue in the way of the ball last asked about, or -1. */
  private struck = -1;

  static *dealt(
    host: Host,
    real: World,
    about: readonly Taken[],
    locals: Locals,
    only?: readonly number[],
  ): Generator<void, Hunt> {
    const it = new Hunt(host, real, about, locals);
    yield* it.deal(only);
    // The last of them to roll the dice.
    it.robots = new HuntingRobots({
      host,
      rnd: it.rnd,
      clues: it.lying,
      sketches: it.sketches,
      digging: it.digging,
      floor: it.floor,
    });
    return it;
  }
  private constructor(host: Host, real: World, about: readonly Taken[], locals: Locals) {
    this.host = host;
    this.real = real;
    this.locals = locals;
    this.land = landOf(host.world);
    const seed = about.reduce((a, b) => (a * 31 + Math.round(b.x * 10) * 7 + Math.round(b.z * 10)) % 2147483647, 11);
    const rnd = (this.rnd = seeded(seed + 2147483647));
    let ids = 0;
    const nextId = () => ++ids;
    const ready = () => this.buried.plenty || scoutHunt(real, 0);
    const { floor } = this;
    const clues = (this.lying = new Clues(host, nextId, floor));
    const caches = (this.buried = new Caches(host, real, this.land, about, rnd, nextId));
    const sketches = (this.sketches = new Sketches(host, clues, caches, ready, floor));
    this.digging = new Digging({
      host,
      rnd,
      clues,
      caches,
      sketches,
      ready,
      floor,
      later: (seconds, act) => this.later(seconds, act),
      dugUp: p => this.robots.forget(p.id),
    });
    this.clues = clues.all;
    this.caches = caches.all;
  }

  // ---- Where they are this match
  private readonly floor = (x: number, y: number, z: number) =>
    cast(this.host.world, x, y + 0.4, z, 0, -1, 0, 6)?.y ?? groundAt(this.host.world, x, z);
  private *deal(only?: readonly number[]): Generator<void> {
    const { rnd } = this;
    const sorts =
      only ?? shuffle([BOTTLE, PINNED, CRAB, KEPT], rnd).slice(0, FEWEST + Math.floor(rnd() * (MOST - FEWEST + 1)));
    for (const how of sorts) {
      yield;
      const at = this.placeFor(how);
      if (at) this.lying.add(how, at);
    }
  }
  private placeFor(how: number): Lie | null {
    const { land, rnd } = this;
    const { world } = this.host;
    const others = this.lying.all;
    if (how === BOTTLE) return adrift(world, land, rnd, others);
    if (how === PINNED) return pinned(world, land, chartOf(world).pieces, rnd, others);
    if (how === CRAB) return beach(world, land, rnd, others);
    const isApart = (o: Lie) => others.every(c => Math.hypot(c.x - o.x, c.z - o.z) > 30);
    return shuffle(this.homes(), rnd).find(isApart) ?? null;
  }
  /** Where everyone who lives there is, with who they are for the way it faces. */
  private homes(): Lie[] {
    const who = this.locals?.view().folk?.who ?? [];
    const out: Lie[] = [];
    for (let i = 0; i < who.length; i += WHO)
      out.push({ x: who[i + 5] / 10, y: who[i + 6] / 10, z: who[i + 7] / 10, yaw: who[i] });
    return out;
  }

  // ---- What G is for
  private meant(p: Player): Meant | null {
    if (!handsFree(p)) return null;
    const cache = jumper(p).swim ? null : this.buried.under(p);
    const clue = this.clues.find(
      c => isForTaking(c) && isBeside(p, c, TOUCH + STRETCH) && (this.sketches.has(p.id) || c.how === PINNED),
    );
    if (cache && (!clue || plainly(p, cache.view.cross) <= plainly(p, clue))) return { dig: cache };
    return clue ? { clue } : null;
  }
  press(p: Player) {
    const at = this.digging.at(p.id);
    if (at && at.dug < DIGS) {
      this.digging.dig(p, at);
      return true;
    }
    const m = this.meant(p);
    if (!m) return false;
    const spot = spotOf(m);
    if (this.host.reached(p).some(o => o !== spot && plainly(p, o) < plainly(p, spot))) return false;
    if ('clue' in m) return this.sketches.take(p, m.clue);
    this.digging.dig(p, m.dig);
    return true;
  }
  reach(p: Player): Spot | null {
    if (this.digging.at(p.id)) return p.body;
    const m = this.meant(p);
    return m && spotOf(m);
  }
  /**
   * Getting wet stops nobody: they go on, or drop the spade by firing or by walking off. Once it is all dug, any step
   * will do.
   */
  moved(p: Player, k: Control) {
    const at = this.digging.at(p.id);
    if (at && (k.b & K.FIRE || (at.dug === DIGS && (k.fwd || k.side)))) this.digging.stop(p.id);
  }
  did(p: Player, what: Deed, which: number) {
    if (what !== 'favour' && what !== 'swap') return;
    const c = this.clues.find(c => c.how === KEPT && c.yaw === which);
    if (!c) return;
    this.later(THANKS, () => {
      if (!this.clues.includes(c)) return;
      if (handsFree(p)) this.sketches.take(p, c);
      else this.lying.leave(c);
    });
  }

  // ---- Each tick
  private later(seconds: number, act: () => void) {
    this.due.push({ at: this.host.ticks + ticks(seconds), act });
  }
  tick() {
    const now = this.host.ticks;
    this.buried.askOne();
    for (let i = this.due.length - 1; i >= 0; i--) {
      if (this.due[i].at <= now) this.due.splice(i, 1)[0].act();
    }
    this.digging.land();
    this.digging.tick();
    this.sketches.tick();
    if (now % CRAB_TICKS === 0) this.moveCrabs();
    if (!this.buried.plenty && this.host.players.some(p => this.mayNeedOne(p))) scoutHunt(this.real, HURRY);
    if (this.soakedAt >= 0 && now - this.soakedAt > ticks(EBBS)) this.washUp();
    if (now % 60 === 0) this.missKeepers();
    if (now % 6 === 0) this.pickUp();
  }
  private moveCrabs() {
    let moved = false;
    for (const c of this.clues) {
      if (c.crab && scuttle(c, c.crab, this.host, this.land, this.rnd)) moved = true;
    }
    if (moved) this.lying.tell();
  }
  private isNearClue(p: Player) {
    return this.clues.some(c => !c.to && awayFrom(c, p) < SOON);
  }
  /**
   * On a server that has only just started, there may be nowhere to send anybody yet. Everybody being in the plane is a
   * good time to look.
   */
  private mayNeedOne(p: Player) {
    return !isRobot(p.id) && p.alive && (!!jumper(p).aboard || this.isNearClue(p));
  }
  /** The great wave has gone, and has left a bottle. */
  private washUp() {
    this.soakedAt = -1;
    const at = this.wet.find(o => this.host.inside(o.x, o.z, 90));
    this.wet = [];
    if (at) this.lying.add(BOTTLE, { ...at, yaw: round(this.rnd() * 6.28, 100) });
  }
  /** What somebody had is anybody's once they have gone. */
  private missKeepers() {
    for (const c of this.clues) {
      if (c.how !== KEPT) continue;
      const folk = this.locals?.view().folk;
      const i = folk ? folk.who.findIndex((n, j) => j % WHO === 0 && n === c.yaw) / WHO : -1;
      if (i < 0 || [OFF, GONE].includes(folk!.acts[i][0])) {
        this.lying.leave(c);
        return;
      }
    }
  }
  /** Whoever walks into a clue has it, and robots only the one they are after. */
  private pickUp() {
    for (const p of this.host.players) {
      if (!p.alive || !handsFree(p)) continue;
      const robot = isRobot(p.id);
      // Looking for places to send people is only worth it once somebody may be about to need one.
      if (!robot && this.buried.views.length < AMPLE && this.isNearClue(p)) scoutHunt(this.real, NOW_AND_THEN);
      if (this.sketches.has(p.id)) continue;
      const c = this.clues.find(
        c => isForTaking(c) && isBeside(p, c, TOUCH) && (!robot || this.robots.isAfter(p.id, c)),
      );
      if (c && this.sketches.take(p, c) && robot) this.robots.follow(p);
    }
  }
  /** Now and then a robot with nothing better to do goes after one, if there is nobody by it. */
  quest(p: Player) {
    return this.robots.quest(p);
  }
  steps(p: Player) {
    return this.robots.steps(p);
  }

  // ---- What happens to them
  blocks(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number) {
    const m = met(this.lying.told, ox, oy, oz, dx, dy, dz);
    this.struck = m ? m.id : -1;
    return m && m.f;
  }
  hit() {
    const c = this.clues.find(c => c.id === this.struck);
    this.struck = -1;
    if (c) this.lying.loosen(c);
  }
  boom(_by: Player, at: readonly number[], reach: number) {
    for (const c of [...this.clues]) {
      if (Math.hypot(c.x - at[0], c.y - at[1], c.z - at[2]) < reach * 0.7) this.lying.loosen(c);
    }
  }
  /** The great wave leaves a bottle somewhere it has been. */
  soaked(rough: (x: number, y: number, z: number) => boolean) {
    const { land, wet } = this;
    if (this.clues.length >= MOST) return;
    this.soakedAt = this.host.ticks;
    for (let i = 0; i < 24 && wet.length < 12; i++) {
      const n = Math.floor(this.rnd() * land.y.length);
      const x = (n % land.w) + 0.5 - land.w / 2;
      const z = Math.floor(n / land.w) + 0.5 - land.d / 2;
      const y = land.y[n];
      if (
        land.wide[n] >= 2 &&
        land.head[n] === 255 &&
        depthAt(land, n) === 0 &&
        y > seaOf(this.host.world) + 0.5 &&
        rough(x, y, z) &&
        !this.buried.taken.some(o => Math.hypot(o.x - x, o.z - z) < o.room + 1)
      )
        wet.push({ x, y, z });
    }
  }
  floored(p: Player) {
    this.digging.forget(p.id);
    this.robots.forget(p.id);
  }
  out(p: Player) {
    this.sketches.drop(p);
    this.digging.forget(p.id);
    this.robots.forget(p.id);
  }

  // ---- What browsers are told
  view() {
    return {
      clues: this.lying.told,
      holes: this.buried.told,
      ...this.digging.view(),
      sketched: this.sketches.holders(),
    };
  }
  own(id: number): Mine {
    const sketch = this.sketches.aimFor(id);
    const patch = this.patchBy(this.host.find(id));
    return { ...(sketch && { sketch }), ...(patch && { patch }) };
  }
  private patchBy(p?: Player): Mine['patch'] {
    if (!p?.alive || isRobot(p.id)) return undefined;
    const { x, z } = p.body;
    const c = this.caches.findLast(
      ({ dug, view: { cross } }) => !dug && Math.abs(cross.x - x) < PATCH && Math.abs(cross.z - z) < PATCH,
    );
    return c && [c.view.cross.x, c.view.cross.y, c.view.cross.z];
  }
}
