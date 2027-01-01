// Every balloon of a match on the server: each is flown or drifts, takes what harm comes to it, and lies down at last.
import { round } from '../../../kit/math.ts';
import { block } from '../../../engine/nav.ts';
import { TICK } from '../../../shared/protocol.ts';
import { REWIND } from '../fight/players.ts';
import { jumper, type Host } from '../parts.ts';
import { dayAt, type Told as Sky } from '../skies/today.ts';
import { nowOf } from '../tempest/sway.ts';
import { Crew, tideOf } from './crew.ts';
import { dealBalloons } from './dealt.ts';
import { fatOf } from './designs.ts';
import { drift } from './drifting.ts';
import { BURNS, VENTS, fly, type Balloon } from './fly.ts';
import { fenceOf } from './fence.ts';
import { Harm, type Bird } from './harm.ts';
import { standsAt, type One } from './one.ts';
import { BASKET, SEATS } from './shape.ts';
import { besideOf, type Aboard } from './step.ts';
import { BURN, DOWN, TIED, VENT, type Fat, type Told } from './told.ts';
import { blown, dealWinds, type Winds } from './wind.ts';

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

/** The sea as it stands this tick. */
type Tide = ReturnType<typeof tideOf>;
type About = {
  /** Whether nothing of the match's own is too near a place that needs so much room round it. */
  clear(x: number, z: number, room: number): boolean;
  /** Where the balloon meet is, if it is there. */ meet?: { x: number; z: number };
  bird?: Bird;
};
const cents = (n: number) => round(n, 100);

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
/** What there is of one for a ball to meet, over its basket: nothing once it lies flat. */
export const clothOf = (c: One): Fat | null => (c.flat > LIES ? null : fatOf(c.design));

export class Flock {
  readonly all: One[];
  readonly crew: Crew;
  readonly harm: Harm;
  private readonly host: Host;
  private readonly sky: Sky['sky'];
  /** The winds as they would be on a still day, how hard it blows now, and so the winds there are. */
  private readonly calm: Winds;
  private hard: number;
  private winds: Winds;
  /** How high each person has been, for whoever has been high enough for it to count. */
  private readonly highest = new Map<number, number>();
  constructor(host: Host, sky: Sky['sky'], { clear, meet, bird }: About) {
    this.host = host;
    this.sky = sky;
    this.calm = dealWinds(host.rnd);
    this.hard = dayAt(sky, Infinity).wind;
    this.winds = blown(this.calm, this.hard);
    this.all = dealBalloons({ world: host.world, clear, meet }, this.winds, host.rnd);
    this.crew = new Crew(host, this.all);
    this.harm = new Harm(host, this.crew, this.all, { sky, bird });
  }
  tick() {
    const { host, all, crew } = this;
    const tide = tideOf(host);
    if (host.ticks % 60 === 0) this.changeWind();
    for (const p of host.players) crew.takeOver(p);
    for (const c of all) this.run(c, tide);
    if (host.ticks % 15 === 0) {
      for (const c of all) this.noteHeights(c);
    }
  }
  private changeWind() {
    const hard = Math.round(dayAt(this.sky, this.host.left).wind * 20) / 20;
    if (hard === this.hard) return;
    this.hard = hard;
    this.winds = blown(this.calm, hard);
    for (const c of this.all) this.crew.put(c, { ...c.at, winds: this.winds });
  }
  private run(c: One, tide: Tide) {
    const { host, crew, harm } = this;
    crew.tidy(c);
    this.move(c, tide);
    if (host.played) c.at = { ...c.at, fence: fenceOf(host.ring, host.left) };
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
  /** Whoever has the burner has flown it already, by their own controls. */
  private move(c: One, tide: Tide) {
    const { host } = this;
    const w = host.world;
    const pilot = c.in.length ? host.find(c.in[0]) : undefined;
    if (pilot) {
      c.at = (jumper(pilot).rail as Aboard).q;
      return;
    }
    const does = c.course ? drift(host, c) : 0;
    const { gas } = c.at;
    c.at = fly(w, c.at, !!(does & BURNS), !!(does & VENTS), { ...nowOf(w), tide });
    // One that drifts never runs out.
    if (c.course) c.at.gas = gas;
  }
  private noteHeights(c: One) {
    for (const id of c.in) {
      const up = this.crew.height(c.at);
      const was = this.highest.get(id) ?? 0;
      if (up <= was) continue;
      this.highest.set(id, up);
      if (was < UP && up >= UP) this.host.did(this.host.find(id)!, 'balloon', c.at.id);
    }
  }

  // ---- What everyone is told
  view(): Told {
    const { all } = this;
    const told: number[] = [];
    for (const c of all) {
      const { at: q, now } = c;
      told.push(c.design, cents(q.x), cents(q.y), cents(q.z), round(now.yaw), round(q.ax), round(q.az));
      told.push(cents(q.heat), cents(q.gas), flagsOf(q), q.holes, cents(c.flat), c.guest);
      this.tellSeats(c, told);
    }
    return { winds: this.winds, balloons: told, torn: all.map(c => c.torn) };
  }
  /** For each who is in it: their id, or 0, and where in it they stand. */
  private tellSeats(c: One, told: number[]) {
    for (let i = 0; i < SEATS; i++) {
      const p = c.in[i] ? this.host.find(c.in[i]) : undefined;
      const at = p && jumper(p).rail;
      if (at?.on === 'balloon') told.push(p!.id, cents(at.r), cents(at.d));
      else told.push(0, 0, 0);
    }
  }
}
