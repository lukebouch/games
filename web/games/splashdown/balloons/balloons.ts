// The server's side of the balloons: where each one is and who is in it, everything that happens to one, those that
// drift about by themselves, and robots that take one.
import type { Player } from '../fight/players.ts';
import { REWIND } from '../fight/players.ts';
import { mm } from '../fight/messages.ts';
import { block } from '../../../engine/nav.ts';
import type { World } from '../../../engine/world.ts';
import { round } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { bulky } from '../fleet/fleet.ts';
import { BASKET_AT } from '../fleet/drive.ts';
import { AGAINST, jumper, type Host, type Part } from '../parts.ts';
import { dayAt, type Told as Sky } from '../skies/today.ts';
import { nowOf } from '../tempest/sway.ts';
import { aeronauts } from './aeronauts.ts';
import { Crew, tideOf } from './crew.ts';
import { dealBalloons } from './dealt.ts';
import { fatOf } from './designs.ts';
import { drift } from './drifting.ts';
import { BURNS, VENTS, fly, type Balloon } from './fly.ts';
import { Harm, type Bird } from './harm.ts';
import { standsAt, type One } from './one.ts';
import { BASKET, SEATS } from './shape.ts';
import { besideOf, type Aboard } from './step.ts';
import { BURN, DOWN, TIED, VENT, last, met, type Fat, type Told } from './told.ts';
import { blown, dealWinds, type Winds } from './wind.ts';

export type { Bird } from './harm.ts';
export type { One } from './one.ts';
/** Seconds one stands there with no gas, or too many holes, before the air goes out of it, and that this takes. */
const SPENT = 4;
const FALLS = 7;
const RIDDLED = 20;
/** How far gone flat it is that nothing meets its cloth any more. */
const LIES = 0.15;
/** How near the middle of a robot may come to the side of one that stands there. */
const ROUND = 0.36;
/** How high over the ground somebody has to have been up in one for it to count, in metres. */
export const UP = 40;
/**
 * Every balloon of the match being played in a world, and a way to push one along or put holes in it, for whatever else
 * goes about in it.
 */
export const balloonsOf = new WeakMap<
  World,
  {
    all(): readonly Balloon[];
    push(id: number, vx: number, vy: number, vz: number): void;
    tear(id: number, holes: number): void;
  }
>();
type Place = { x: number; z: number };
const cents = (n: number) => round(n, 100);

/** Whether anything of a match's own is too near a place that needs so much room round it. */
function clearing(w: World, there: readonly (Place & { room: number })[]) {
  const taken = [
    ...there,
    ...(w.posts ?? []).map(({ x, z, r }) => ({ x, z, room: r })),
    ...(w.marks ?? [])
      .filter(m => m.is !== 'balloon')
      .map(({ x, z, kind }) => ({ x, z, room: kind === 'craft' ? 3 : 1 })),
  ];
  return (x: number, z: number, room: number) =>
    taken.every(o => (o.x - x) ** 2 + (o.z - z) ** 2 > (o.room + room) ** 2);
}
/** Has robots walk round one while it stands somewhere, and lets them through again when it has gone. */
function keepClear(host: Host, c: One) {
  const { x, y, z, down } = c.at;
  if (c.kept && (!down || (c.kept.x - x) ** 2 + (c.kept.z - z) ** 2 > 0.04)) {
    c.kept.free();
    delete c.kept;
  }
  if (!down || c.kept || !host.guide) return;
  const r = BASKET.half * 1.3 + ROUND;
  const inIt = (px: number, py: number, pz: number) => py < y + 1.2 && py + 1.8 > y && besideOf(c.at, px, pz) < ROUND;
  c.kept = { x, z, free: block(host.guide, x - r, z - r, x + r, z + r, inIt) };
}
/** Nothing left to fly with: the air goes out of it. */
function goFlat(c: One) {
  const { down, tied, gas, holes } = c.at;
  const done = down && !tied && (gas <= 0 || (holes > RIDDLED && !c.in.length));
  c.spent = done ? c.spent + 1 : 0;
  if (c.flat || c.spent > SPENT / TICK) c.flat = Math.min(1, c.flat + TICK / FALLS);
}
const flagsOf = (q: Balloon) =>
  (q.on & BURNS ? BURN : 0) | (q.on & VENTS ? VENT : 0) | (q.tied ? TIED : 0) | (q.down ? DOWN : 0);
const clothOf = (c: One): Fat | null => (c.flat > LIES ? null : fatOf(c.design));

/**
 * `there` is whatever else has been put about the island for this match, and how much room it takes, and `meet` is
 * where the balloon meet is, if it is there.
 */
export function balloons(
  host: Host,
  sky: Sky['sky'],
  there: readonly (Place & { room: number })[],
  bird?: Bird,
  meet?: Place,
): Part & { balloons: readonly One[] } {
  const w = host.world;
  const calm = dealWinds(host.rnd);
  let hard = dayAt(sky, Infinity).wind;
  let winds: Winds = blown(calm, hard);
  const all = dealBalloons({ world: w, clear: clearing(w, there), meet }, winds, host.rnd);
  const crew = new Crew(host, all);
  const harm = new Harm(host, crew, all, { sky, bird });
  const robots = aeronauts(host, () => all, crew);
  /** How high each has been, for whoever has been high enough for it to count. */
  const highest = new Map<number, number>();
  /** Every basket, for whoever walks or drives into one. */
  const bulk = () =>
    all.flatMap(({ at: q, now }) => [BASKET_AT, mm(q.x), mm(q.y), mm(q.z), mm(now.yaw), mm(q.vx), mm(q.vz)]);
  let baskets = bulk();
  bulky.set(w, () => baskets);
  balloonsOf.set(w, {
    all: () => all.map(c => c.at),
    push(id, vx, vy, vz) {
      const c = all[id];
      crew.put(c, { ...c.at, vx, vy, vz, tied: false, down: false });
    },
    tear: (id, holes) => harm.rip(all[id], holes),
  });

  function changeWind() {
    const blows = Math.round(dayAt(sky, host.left).wind * 20) / 20;
    if (blows === hard) return;
    hard = blows;
    winds = blown(calm, hard);
    for (const c of all) crew.put(c, { ...c.at, winds });
  }
  /** Whoever has the burner has flown it already, by their own controls. */
  function move(c: One, tide: ReturnType<typeof tideOf>) {
    const pilot = c.in.length ? host.find(c.in[0]) : undefined;
    if (pilot) {
      c.at = (jumper(pilot).rail as Aboard).q;
      return;
    }
    const does = c.course ? drift(host, c) : 0;
    const { gas } = c.at;
    c.at = fly(w, c.at, !!(does & BURNS), !!(does & VENTS), { ...nowOf(w), tide });
    if (c.course) c.at.gas = gas;
  }
  function run(c: One, tide: ReturnType<typeof tideOf>) {
    crew.tidy(c);
    move(c, tide);
    harm.outOfTwister(c);
    harm.suffer(c);
    crew.seatAll(c);
    c.waits = c.in.length && c.at.down ? c.waits + 1 : 0;
    c.now = standsAt(c.at);
    c.trail.push(c.now);
    if (c.trail.length > REWIND + 1) c.trail.shift();
    keepClear(host, c);
    goFlat(c);
  }
  function noteHeights(c: One) {
    for (const id of c.in) {
      const up = crew.height(c.at);
      const was = highest.get(id) ?? 0;
      if (up <= was) continue;
      highest.set(id, up);
      if (was < UP && up >= UP) host.did(host.find(id)!, 'balloon', c.at.id);
    }
  }
  /** For each who is in it: their id, or 0, and where in it they stand. */
  function seats(c: One, told: number[]) {
    for (let i = 0; i < SEATS; i++) {
      const p = c.in[i] ? host.find(c.in[i]) : undefined;
      const at = p && jumper(p).rail;
      if (at?.on === 'balloon') told.push(p!.id, cents(at.r), cents(at.d));
      else told.push(0, 0, 0);
    }
  }

  return {
    is: 'balloon',
    balloons: all,
    press(p) {
      if (crew.of(p)) {
        crew.getOut(p);
        return true;
      }
      const c = crew.handy(p);
      if (!c) return false;
      crew.letIn(p, c);
      return true;
    },
    reach(p) {
      const { x, y, z } = p.body;
      if (crew.of(p)) return p.body;
      const c = crew.handy(p)?.at;
      if (!c) return null;
      const share = Math.max(AGAINST, besideOf(c, x, z)) / (Math.sqrt((c.x - x) ** 2 + (c.z - z) ** 2) || 1);
      return { x: x + (c.x - x) * share, y, z: z + (c.z - z) * share };
    },
    out(p: Player) {
      const c = crew.gone(p.id);
      const b = jumper(p);
      if (c && b.rail?.on === 'balloon') delete b.rail;
      robots.out(p);
    },
    heed: robots.heed,
    quest: robots.quest,
    /** Robots in a balloon shoot at whoever is about as they would on foot, and `robots` sees to the burner for them. */
    tick() {
      const tide = tideOf(host);
      if (host.ticks % 60 === 0) changeWind();
      for (const p of host.players) crew.takeOver(p);
      for (const c of all) run(c, tide);
      if (host.ticks % 15 === 0) all.forEach(noteHeights);
      robots.tick();
      baskets = bulk();
    },
    blocks(...way) {
      return met(
        all.map(c => [c.trail[0] ?? c.now, clothOf(c)] as const),
        ...way,
      );
    },
    hit(by) {
      const c = all[last.n];
      if (c && last.cell >= 0) harm.tear(c, by.id, last.cell);
    },
    boom(by, at, reach) {
      for (const c of all) harm.blast(c, by.id, at, reach);
    },
    baits: p => robots.baits(p),
    view() {
      const told: number[] = [];
      for (const c of all) {
        const { at: q, now } = c;
        told.push(c.design, cents(q.x), cents(q.y), cents(q.z), round(now.yaw), round(q.ax), round(q.az));
        told.push(cents(q.heat), cents(q.gas), flagsOf(q), q.holes, cents(c.flat), c.guest);
        seats(c, told);
      }
      return { winds, balloons: told, torn: all.map(c => c.torn) } satisfies Told;
    },
  };
}
