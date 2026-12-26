// The server's side of what grows wild: who eats what, which puffballs have gone off, and which robots and animals help
// themselves.
import { isRobot } from '../../../kit/robots.ts';
import { fixed } from '../../../shared/delta.ts';
import type { Vec } from '../../../engine/control.ts';
import { unaided } from '../jumper.ts';
import type { Player } from '../fight/players.ts';
import { ticks } from '../../../engine/numbers.ts';
import { HULL, REACH as BY, standsOf } from '../parklife/stand.ts';
import { jumper, plainly, type Host, type Part, type Spot } from '../parts.ts';
import type { Season } from '../skies/days.ts';
import type { Herds } from '../wildlife/herds.ts';
import { landOf } from '../wildlife/land.ts';
import { grazing, lures } from './beasts.ts';
import { grown, sow, type Grown, type Taken } from './place.ts';
import { GLOW, HOT, LUNGS, NAMELESS, ODD, PUFFBALL, plantOf, type Effect, type Id } from './plants.ts';
import { Puffballs } from './puffballs.ts';
import { eat } from './step.ts';

export type Told = {
  /**
   * What grows this match, PATCH numbers for each patch (plants.ts), and the plants of it that have been picked or have
   * gone off, by number.
   */
  forage: number[];
  foraged: number[];
  /** Clouds of spores, PUFF numbers each: which puffball it came out of, and the tick it did. */
  puffs: number[];
  /**
   * Who has eaten something that is still at work, ATE numbers each: their id, its effect, the tick it began, and which
   * of PLANTS it was.
   */
  ate: number[];
  /** The same for animals: see beasts.ts GRAZED. */
  grazed: number[];
};
/** The number of the plant that G would have them eat, if there is one, told to nobody else. */
export type Mine = { eats?: number };

/** How likely a robot is to eat each, as it goes by. None is one it would only be the worse for. */
const TASTE: Record<Id, number> = {
  pepper: 0.3,
  lantern: 0.3,
  clock: 0.45,
  garlic: 0.6,
  honey: 0.12,
  grape: 0.9,
  puffball: 0,
  bean: 0.25,
  jack: 0.2,
  ice: 0.6,
  frogbit: 0.5,
  goosegrass: 0.6,
  rosehip: 0.25,
  nameless: 0.7,
};
/** How near one has to come to think of it, and how long until it thinks of another, in seconds. */
const PASSES = 2.2;
const MULLS = 7;
/**
 * Seconds between a robot with nothing better to do fancying something and the next time, how far off it would go for
 * it, in metres, and how long it tries.
 */
const FANCY = [45, 160] as const;
const STROLL = 38;
const TRY = 25;
/** Ticks between looks at who has what in reach. */
const LOOKS = 4;
/**
 * Metres kept, as well as a plant's own reach, from a chest and from the middle of a boat or cart, so that one press is
 * never for both.
 */
const CHEST = 1.9;
const FURTHEST = 1.7;

type Eater = { k: Effect; at: number; plant: number };
export type Foraging = Part & { plants: readonly Grown[]; eats(p: Player, g: Grown): void };

/** `taken` is whatever else has been put about the island for this match, and `only` the kinds a test wants. */
export const forage = (
  h: Host,
  season: Season,
  wild: Herds,
  taken: readonly Taken[] = [],
  only?: readonly string[],
): Foraging => new Forage(h, season, wild, taken, only);

/** Where nothing may grow in this match, and how much room each needs. */
function takenOn(h: Host, taken: readonly Taken[]): Taken[] {
  return [
    ...taken,
    ...(h.world.posts ?? []).map(({ x, z, r }) => ({ x, z, room: r })),
    ...standsOf(h.world).flatMap(s => (s ? [{ x: s.x, z: s.z, room: BY[s.kind] + FURTHEST }] : [])),
    ...(h.world.marks ?? []).flatMap(m => {
      if (m.kind !== 'chest' && m.kind !== 'craft') return [];
      return [{ x: m.x, z: m.z, room: (m.kind === 'chest' ? CHEST : HULL) + FURTHEST }];
    }),
  ];
}
/** Whether they have their hands and mouth free: on their feet, or swimming. */
const isFree = (p: Player) => p.alive && unaided(jumper(p));
/** Whether a plant is in reach of somebody, or as much as `more` metres out of it. */
function touches(p: Player, g: Grown, more: number) {
  const { x, y, z } = p.body;
  const up = g.y - y;
  return up > -2.1 && up < 1.5 && Math.hypot(g.x - x, g.z - z) < plantOf(g.kind).reach + more;
}

class Forage implements Foraging {
  readonly is = 'plant';
  readonly plants: readonly Grown[];
  private readonly host: Host;
  private readonly sown: number[];
  private readonly food: readonly Grown[];
  private readonly balls: Puffballs;
  private readonly beasts: ReturnType<typeof grazing>;
  /** What the nameless berry does this match. */
  private readonly odd: Effect;
  /** What has been picked or has gone off, and that as browsers are told it, in a new list whenever it changes. */
  private readonly gone = new Set<number>();
  private foraged: number[] = [];
  private readonly eaters = new Map<number, Eater>();
  private toldEaters: number[] = [];
  /** Which plant each person would eat now. */
  private readonly offered = new Map<number, number>();
  /** Until when each robot thinks of nothing else to eat, and where it is off to for something, or until when it isn't. */
  private readonly mulls = new Map<number, number>();
  private readonly plans = new Map<number, { g: Grown | null; till: number }>();

  constructor(h: Host, season: Season, wild: Herds, taken: readonly Taken[], only?: readonly string[]) {
    this.host = h;
    this.sown = fixed(sow(h.world, season, h.rnd, takenOn(h, taken), lures(wild), only));
    this.plants = grown(landOf(h.world), this.sown);
    this.odd = ODD[Math.floor(h.rnd() * ODD.length)];
    const pick = (n: number) => this.pick(n);
    const ripe = this.plants.filter(g => g.ripe);
    this.food = ripe.filter(g => g.kind !== PUFFBALL);
    this.balls = new Puffballs(
      h,
      ripe.filter(g => g.kind === PUFFBALL),
      this.gone,
      pick,
    );
    this.beasts = grazing(h, wild, ripe, pick);
  }
  private pick(n: number) {
    if (this.gone.has(n)) return false;
    this.gone.add(n);
    this.foraged = [...this.foraged, n];
    return true;
  }

  // ---- What G is for
  /** The plainest thing to eat within reach, or as much as `more` metres out of it. */
  private nearest(p: Player, more = 0): Grown | null {
    const { x, z } = p.body;
    let best: Grown | null = null;
    let near = Infinity;
    for (const g of this.food) {
      if (Math.abs(g.x - x) > 4 || Math.abs(g.z - z) > 4 || this.gone.has(g.n) || !touches(p, g, more)) continue;
      const d = plainly(p, g);
      if (d < near) {
        near = d;
        best = g;
      }
    }
    return best;
  }
  reach(p: Player) {
    return isFree(p) ? this.nearest(p) : null;
  }
  /** What G is for now, if it is for something to eat, and not more plainly for something else in reach. */
  private meant(p: Player): Grown | null {
    const g = this.reach(p);
    return g && this.host.reached(p).some(o => o !== g && plainly(p, o) < plainly(p, g)) ? null : g;
  }
  press(p: Player) {
    const g = this.meant(p);
    if (g) this.eats(p, g);
    return !!g;
  }
  eats(p: Player, g: Grown) {
    if (!this.pick(g.n)) return;
    const k = g.kind === NAMELESS ? this.odd : plantOf(g.kind).does!;
    const b = jumper(p);
    eat(b, k, g.kind);
    if (k === LUNGS) delete b.breath;
    this.eaters.set(p.id, { k, at: this.host.ticks, plant: g.kind });
    this.tellEaters();
    this.offered.delete(p.id);
    this.host.did(p, 'forage', g.kind);
  }
  private tellEaters() {
    this.toldEaters = [...this.eaters].flatMap(([id, e]) => [id, e.k, e.at, e.plant]);
  }

  // ---- Each tick
  tick() {
    const now = this.host.ticks;
    for (const p of this.host.players) {
      if ((now + p.id) % LOOKS === 0 && !isRobot(p.id)) this.offer(p);
      if (this.eaters.has(p.id) && (!jumper(p).ate || !p.alive)) {
        this.eaters.delete(p.id);
        this.tellEaters();
      }
      if ((now + p.id) % 3 === 0) this.walk(p);
    }
    this.balls.tick();
    this.beasts.tick(this.gone);
  }
  private offer(p: Player) {
    const g = this.meant(p);
    if (g) this.offered.set(p.id, g.n);
    else this.offered.delete(p.id);
  }
  /** What they come upon as they go. Hooves will set off a puffball as well as boots. */
  private walk(p: Player) {
    const mount = p.alive && jumper(p).mount;
    if (!mount && !isFree(p)) return;
    this.balls.tread(p, mount || undefined);
    if (mount || !isRobot(p.id) || this.host.ticks < (this.mulls.get(p.id) ?? 0)) return;
    const g = this.nearest(p, PASSES - plantOf(0).reach);
    if (!g) return;
    this.mulls.set(p.id, this.host.ticks + ticks(MULLS));
    if (this.fancies(p, g)) this.eats(p, g);
  }

  // ---- Robots
  /** What one makes of a plant it could have. */
  private fancies(p: Player, g: Grown): boolean {
    const b = jumper(p);
    const { id, does } = plantOf(g.kind);
    if (b.ate) return false;
    // It doesn't care to run about on fire up on something, and has no use for a light by day.
    const taste = TASTE[id as Id] * (does === GLOW && !b.swim ? 0.7 : 1);
    return this.host.rnd() < taste && !(does === HOT && b.y > 14);
  }
  private rest(p: Player) {
    const [from, to] = FANCY;
    this.plans.set(p.id, { g: null, till: this.host.ticks + ticks(from + this.host.rnd() * (to - from)) });
    return null;
  }
  quest(p: Player): Spot | null {
    const b = jumper(p);
    const plan = this.plans.get(p.id);
    if (!isFree(p) || b.swim) return null;
    if (!plan) return this.rest(p);
    const isOn = this.host.ticks < plan.till;
    if (plan.g) return isOn && !this.gone.has(plan.g.n) && !b.ate ? spot(plan.g) : this.rest(p);
    if (isOn) return null;
    const g = this.fancied(p);
    if (!g) return this.rest(p);
    this.plans.set(p.id, { g, till: this.host.ticks + ticks(TRY) });
    this.mulls.set(p.id, 0);
    return spot(g);
  }
  /** Something it would go out of its way for. */
  private fancied({ body: b }: Player): Grown | null {
    let best: Grown | null = null;
    let near = STROLL;
    for (const g of this.food) {
      const { id, does } = plantOf(g.kind);
      const d = Math.hypot(g.x - b.x, g.z - b.z) + 3 * Math.abs(g.y - b.y);
      if (d >= near || this.gone.has(g.n) || does === LUNGS || !this.host.inside(g.x, g.z, 40)) continue;
      if (this.host.rnd() >= TASTE[id as Id]) continue;
      near = d;
      best = g;
    }
    return best;
  }

  // ---- What paint does to it
  blocks(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number) {
    return this.balls.blocks(ox, oy, oz, dx, dy, dz);
  }
  hit() {
    this.balls.hit();
  }
  painted(_by: number, at: Vec) {
    this.balls.splat(at);
  }
  boom(_by: Player, at: Vec, reach: number) {
    this.balls.splat(at, reach * 0.8);
  }
  veils(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
    return this.balls.veils(ax, ay, az, bx, by, bz);
  }

  out(p: Player) {
    delete jumper(p).ate;
    this.plans.delete(p.id);
    this.offered.delete(p.id);
    if (this.eaters.delete(p.id)) this.tellEaters();
  }
  own(id: number): Mine {
    const n = this.offered.get(id);
    return n === undefined ? {} : { eats: n };
  }
  view(): Told {
    return {
      forage: this.sown,
      foraged: this.foraged,
      puffs: this.balls.told,
      ate: this.toldEaters,
      grazed: this.beasts.told,
    };
  }
}
const spot = ({ x, y, z }: Grown): Spot => ({ x, y, z });
