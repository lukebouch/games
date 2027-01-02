// The server's side of the day's surprise, where something goes on by itself.
import { lerp, pick } from '../../../kit/math.ts';
import { mm, type Vec } from '../../../engine/control.ts';
import { aheadOf, circleOf } from '../fight/ring.ts';
import type { Player } from '../fight/players.ts';
import { chartOf } from '../chart.ts';
import { isClear, landing, layout } from '../drops/supply.ts';
import type { Kind } from '../gear.ts';
import { jumper, type Host, type Part, type Spot } from '../parts.ts';
import { DAYS } from './days.ts';
import {
  BALLOONS,
  COMING,
  FLOAT,
  TOUGH,
  balloonAt,
  meetsAny,
  routeOver,
  type Prize,
  type Route,
  type Star,
  type Way,
} from './sky.ts';

export type Told = {
  /** Which of DAYS it is. */ day: number;
  /** On Most Wanted, who is, or 0 for nobody yet. */ wanted?: number;
  /** On Falling Stars, those down and those on their way. */ stars?: Star[];
  /** On Runaway Parade, how many more hits each of BALLOONS takes, and what those that burst let go of. */ parade?: number[];
  prizes?: Prize[];
};

/** `day` is one of DAYS. */
export function twist(h: Host, day: number): Part {
  switch (DAYS[day].goes) {
    case 'wanted':
      return new Wanted(h, day);
    case 'stars':
      return new Stars(h, day);
    case 'parade':
      return new Parade(h, day);
    default:
      return { view: () => ({ day }) };
  }
}

const GOLD: readonly Kind[] = ['goldRifle', 'goldSniper', 'goldMachine', 'goldPistol'];
/** How far off a robot goes from to see what came down, in metres. */
const DRAWN = 130;
/** The nearest of some places to a robot that goes looking: every other one does. */
function nearest(h: Host, p: Player, spots: Iterable<readonly [number, number, number]>): Spot | null {
  if (!(p.id & 1)) return null;
  let best: Spot | null = null;
  let near = DRAWN;
  for (const [x, y, z] of spots) {
    const d = Math.hypot(x - p.body.x, z - p.body.z);
    if (d < near && h.inside(x, z, 20)) {
      near = d;
      best = { x, y, z };
    }
  }
  return best;
}

// ---- Most Wanted
/** How many splats it takes to be wanted at all. */
const NOTORIOUS = 2;
/** How often it is settled anew who is, in ticks. */
const SETTLED = 30;

class Wanted implements Part {
  private readonly host: Host;
  private readonly day: number;
  /** Who is, or 0 for nobody yet. */
  private who = 0;

  constructor(host: Host, day: number) {
    this.host = host;
    this.day = day;
  }

  tick() {
    const h = this.host;
    if (h.ticks % SETTLED) return;
    const best = this.worst();
    if (!best || best.id === this.who) return;
    this.who = best.id;
    // Something to help them last.
    h.lay('smock', [best.body.x, best.body.y, best.body.z]);
  }
  /** Whoever has most splats, and of those with as many whoever is wanted already. */
  private worst(): Player | null {
    let worst: Player | null = null;
    for (const p of this.host.players) {
      if (!p.alive || p.splats < NOTORIOUS) continue;
      if (!worst || p.splats > worst.splats || (p.splats === worst.splats && p.id === this.who)) worst = p;
    }
    return worst;
  }

  out(p: Player) {
    if (p.id !== this.who) return;
    this.who = 0;
    const h = this.host;
    h.lay(
      pick(GOLD, () => h.rnd()),
      [p.body.x, p.body.y, p.body.z],
    );
  }

  quest(p: Player) {
    const h = this.host;
    const w = h.find(this.who);
    if (!w || w === p || (h.teams && w.team === p.team)) return null;
    return nearest(h, p, [[w.body.x, w.body.y, w.body.z]]);
  }

  view() {
    return { day: this.day, wanted: this.who };
  }
}

// ---- Falling Stars
/**
 * Seconds of play before the first star is seen, how long after that each of the others is, how many there are, and how
 * long before the end they stop.
 */
const FIRST = 45;
const BETWEEN = [16, 30] as const;
const STARS = 12;
const LAST = 50;
/** How near one has to land to throw someone, in metres, and how hard: outward and up. */
const NEAR = 7;
const OUTWARD = 9;
const UPWARD = 9;
/** What one brings besides a golden gun: one of each of these. */
const STAR_GEAR: readonly Kind[] = ['jets', 'hook', 'climbers', 'boots', 'radar', 'smock', 'key'];
const REFILLS: readonly Kind[] = ['paint', 'grenades'];

class Stars implements Part {
  private readonly host: Host;
  private readonly day: number;
  private stars: Star[] = [];
  /** When the next one is due, in seconds of play. */
  private next = FIRST;
  /** The ids of what each star brought, by the star's own. */
  private readonly brought = new Map<number, number[]>();

  constructor(host: Host, day: number) {
    this.host = host;
    this.day = day;
  }

  tick() {
    const h = this.host;
    if (h.played >= this.next && this.stars.length < STARS && h.left > LAST) this.launch();
    for (const s of this.stars) {
      if (s.at !== h.ticks) continue;
      this.unload(s);
      this.blast(s);
    }
  }
  /** Another one sets off, to land where the match will be by then. */
  private launch() {
    const h = this.host;
    this.next = h.played + lerp(BETWEEN[0], BETWEEN[1], h.rnd());
    const circle = aheadOf(h.ring, h.left) ?? circleOf(h.ring, h.left);
    const p = landing(h.world, circle, this.stars.slice(-5), () => h.rnd());
    if (p) this.stars = [...this.stars, { id: this.stars.length + 1, p, at: h.ticks + COMING }];
  }
  private unload(s: Star) {
    const h = this.host;
    const rnd = () => h.rnd();
    const spots = layout(s.p);
    const kinds = [pick(GOLD, rnd), pick(STAR_GEAR, rnd), pick(REFILLS, rnd)];
    this.brought.set(
      s.id,
      kinds.map((k, i) => h.lay(k, spots[i])),
    );
  }
  /** Throws whoever is on foot near where it lands. */
  private blast({ p: [x, y, z] }: Star) {
    for (const p of this.host.players) {
      const b = jumper(p);
      const dx = b.x - x;
      const dz = b.z - z;
      const d = Math.hypot(dx, dz);
      if (!p.alive || d > NEAR || Math.abs(b.y - y) > 5) continue;
      if (b.aboard || b.air || b.ride || b.rail || b.drive || b.seat) continue;
      const k = 1 - (0.6 * d) / NEAR;
      b.vx += (dx / (d || 1)) * OUTWARD * k;
      b.vz += (dz / (d || 1)) * OUTWARD * k;
      b.vy = UPWARD * k;
      b.ground = false;
    }
  }

  quest(p: Player) {
    const h = this.host;
    const useful = (s: Star) => h.lying.some(f => this.brought.get(s.id)?.includes(f.id) && h.wants(p, f));
    return nearest(
      h,
      p,
      this.stars.filter(s => s.at < h.ticks && useful(s)).map(s => s.p),
    );
  }

  view() {
    return { day: this.day, stars: this.stars };
  }
}

// ---- Runaway Parade
/** What a balloon lets down besides a golden gun, a smock and paint: one of these. */
const PRIZE_GEAR: readonly Kind[] = ['climbers', 'boots', 'radar', 'sentry', 'jets', 'hook'];
/** For how many ticks after a prize lands robots still go to it. */
const SOUGHT = 300;

class Parade implements Part {
  private readonly host: Host;
  private readonly day: number;
  private readonly route: Route;
  /** How many more hits each of them takes. */
  private readonly hits = BALLOONS.map(() => TOUGH);
  private prizes: Prize[] = [];

  constructor(host: Host, day: number) {
    this.host = host;
    this.day = day;
    this.route = routeOver(host.world);
  }

  tick() {
    for (const q of this.prizes) {
      if (this.host.ticks === q.at + FLOAT) this.unload(q);
    }
  }
  private unload(q: Prize) {
    const h = this.host;
    const rnd = () => h.rnd();
    const spots = layout(q.p);
    const kinds: Kind[] = [pick(GOLD, rnd), 'smock', 'paint', pick(PRIZE_GEAR, rnd)];
    kinds.forEach((k, i) => h.lay(k, spots[i]));
  }

  blocks(...way: Way) {
    return meetsAny(this.route, this.hits, this.host.ticks, ...way);
  }

  hit(_by: Player, [x, y, z]: Vec) {
    let struck = -1;
    let near = 0;
    for (let n = 0; n < this.hits.length; n++) {
      if (!this.hits[n]) continue;
      const b = balloonAt(this.route, n, this.host.ticks);
      const d = Math.hypot(x - b.x, y - b.y, z - b.z);
      if (struck >= 0 && !(d < near)) continue;
      struck = n;
      near = d;
    }
    if (struck >= 0 && !--this.hits[struck]) this.burst(struck);
  }
  /** What is tied under it comes down in the nearest clearing there is room in. */
  private burst(n: number) {
    const { world, ticks } = this.host;
    const b = balloonAt(this.route, n, ticks);
    const free = chartOf(world).clearings.filter(([x, y, z]) => isClear(world, [x, y, z]));
    if (!free.length) return;
    const off = (c: readonly number[]) => Math.hypot(c[0] - b.x, c[2] - b.z);
    const [x, y, z] = free.reduce((a, c) => (off(c) < off(a) ? c : a));
    const from: Vec = [mm(b.x), mm(b.y - 4), mm(b.z)];
    this.prizes = [...this.prizes, { id: n + 1, from, p: [x, y, z], at: ticks }];
  }

  quest(p: Player) {
    const h = this.host;
    return nearest(
      h,
      p,
      this.prizes.filter(q => h.ticks < q.at + FLOAT + SOUGHT).map(q => q.p),
    );
  }

  view() {
    return { day: this.day, parade: [...this.hits], prizes: this.prizes };
  }
}
