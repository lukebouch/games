// A robot between fights: what it is about, the ways it goes for that, and what it makes of what it hears. Each has a
// temper of its own (temper.ts), leaning to a style such as Rusher or Marksman that a match deals out like cards, and a
// hand that turns like a person's (hand.ts), so no two play alike.
// A game's own robot carries this on. What there is to do in its matches, such as a flag to fetch, is for it to add.
import { angle as spin } from '../../kit/math.ts';
import { isRobot } from '../../kit/robots.ts';
import { eyeOf, type Body } from '../body.ts';
import { CROUCH, IDLE, JUMP, type Control } from '../control.ts';
import { Hand } from '../hand.ts';
import { nodeAt } from '../nav.ts';
import { ticks } from '../numbers.ts';
import type { NadeSpec, SentrySpec } from '../thrown.ts';
import { sees } from '../world.ts';
import type { Arms } from './aim.ts';
import type { Crew } from './crew.ts';
import { Dice } from './dice.ts';
import { Feet, Progress } from './feet.ts';
import { Gaze } from './gaze.ts';
import { Memory } from './memory.ts';
import { LOOK, Noticing, VIEW } from './noticing.ts';
import { flank, outlook, perch, post } from './places.ts';
import { nearestMate, planOf, type Plan, type Way } from './plans.ts';
import type { Someone } from './someone.ts';
import { apart, spotOf, toward, type Spot } from './spots.ts';
import { Strafe } from './strafe.ts';
import { daring, Mood, SKILLS, skillOf, temperOf, type Skill, type Temper } from './temper.ts';
import { Pocketed } from './throwing.ts';

/** The longest they hold one spot, in seconds. */
export const HOLD = 24;
/** Metres within which a gun heard is worth going to see about; further off they only look that way. */
const NEARBY = 24;
/** Metres within which a teammate's shout is worth going to help. */
const HELP = 35;
/** Metres within which whoever is to close in on someone alone does. */
const HUNT = 40;
/** Seconds between two things heard that they make anything of, and between thoughts about where to put a sentry. */
const DEAF = 3;
const MULL = 10;

/** The bits of a control, and the things to hold and how they go, as a match has them. */
export type Kit = {
  fire: number;
  reload: number;
  use: number;
  zoom: number;
  grenade: number;
  sentry: number;
  toss: NadeSpec;
  turret: SentrySpec;
};
/** Business that won't wait, as somewhere to run, and what it is. */
export type Errand = { what: string; to: Spot };

export abstract class Rover<P extends Someone, Kind extends string> {
  readonly id: number;
  /** Their side, which some games have them change. */
  team: number;
  readonly temper: Temper;
  /** The match's skill as this one has it. */
  readonly skill: Skill;
  readonly mood = new Mood();
  feet: Feet | null = null;
  seq = 0;
  /** Who they are fighting, or 0. */
  foe = 0;
  /** What they are about between fights. */
  plan: Plan<Kind | Way> | null = null;
  /** The gun they mean to have in hand. */
  gun = 0;
  protected readonly crew: Crew<P, Rover<P, Kind>>;
  protected readonly kit: Kit;
  protected readonly dice: Dice;
  protected readonly hand: Hand;
  protected readonly gaze: Gaze;
  protected readonly memory = new Memory<Kind | Way>();
  protected readonly noticing = new Noticing();
  protected readonly strafe: Strafe;
  protected readonly pocket: Pocketed;
  protected readonly progress = new Progress();
  protected errand: Errand | null = null;
  /** Ticks left of standing where they are on purpose. */
  protected loiter = 0;
  /** Ticks left of shaking themselves loose. */
  protected shake = 0;
  /** When they may next make something of what they hear, and think again about where to put a sentry. */
  private heard = 0;
  protected mull = 0;

  constructor(crew: Crew<P, Rover<P, Kind>>, kit: Kit, id: number, team: number) {
    this.crew = crew;
    this.kit = kit;
    this.id = id;
    this.team = team;
    const t = (this.temper = temperOf(crew.rnd, crew.deal()));
    t.knack = crew.even(team, t.knack);
    const s = (this.skill = skillOf(crew.skill, t));
    this.dice = new Dice(crew.rnd);
    // Snappier with a quicker head, and steadier ones overshoot less.
    this.hand = new Hand(s.turn, (9 + 9 * t.quick) * Math.sqrt(s.turn / SKILLS[1].turn), 0.45 + 0.4 * t.steady);
    this.gaze = new Gaze(this.hand, t, this.dice);
    this.strafe = new Strafe(s, t, this.dice);
    this.pocket = new Pocketed(this.hand, this.dice);
  }

  abstract tick(p: P): Control;
  abstract hit(p: P, by: P, from: Spot): void;
  /** What a gun in this match is like to fight with. */
  protected abstract arms(gun: number): Arms;
  /** Where to go when nothing more pressing calls. */
  protected abstract whither(p: P): number;
  /** Somewhere safe to go instead of a place that won't be by the time they could be there. */
  protected abstract keep(p: P, node: number): number;

  /** The map. They only ask once they have learnt it. */
  protected get ground() {
    return this.crew.ground!;
  }
  /** Whether this tick is one for the costly business of looking round, which robots take turns at. */
  protected get looking() {
    return (this.crew.m.ticks + this.id * 5) % LOOK === 0;
  }
  /** Standing still on purpose: holding a spot, or a look round. */
  get waiting() {
    return this.loiter > 0 && !!this.feet?.idle;
  }
  /** How ready they are to push just now. */
  daring() {
    return daring(this.temper, this.mood);
  }
  protected scoped(p: P) {
    return this.arms(p.weapon.gun).scoped;
  }
  /** Somewhere the other side was just now. */
  protected note(s: Spot) {
    this.memory.note(s, this.crew.m.ticks);
    this.crew.traffic?.add(this.team, s.x, s.z);
  }

  /** Someone of the other side is heard, about there. */
  hear(p: P, at: Spot) {
    const now = this.crew.m.ticks;
    if (this.foe || now <= this.heard) return;
    this.heard = now + ticks(DEAF);
    this.note(at);
    if (this.errand) return;
    const { dice, memory, temper: t } = this;
    const guess = { x: at.x + dice.between(-3, 3), y: at.y, z: at.z + dice.between(-3, 3) };
    memory.watch = guess;
    // Rather than go and look, the patient stay to watch for whoever it was, and with a scope nearly everyone does.
    if (this.watches(p, guess, this.scoped(p) ? 0.9 : 0.3 + 0.6 * t.patient)) return;
    if (apart(at, p.body) <= NEARBY) this.goSee(guess);
    // Further off, they look that way if they weren't already, but don't go.
    else if (Math.abs(spin(toward(p.body, at) - this.hand.yaw)) >= VIEW)
      this.gaze.turnTo(toward(p.body, guess), dice.ticks(0.6, 1));
  }
  /**
   * A teammate shouting where someone is. Holding a spot they turn to watch that way; otherwise the daring and the
   * sociable go to help, and the rest at least look. `hunts` is that this one is to close in on them.
   */
  told(p: P, at: Spot, hunts = false) {
    this.note(at);
    const now = this.crew.m.ticks;
    if (this.foe || this.errand || this.ordered || this.memory.trace || now <= this.heard) return;
    this.heard = now + ticks(DEAF);
    const { dice, memory, temper: t } = this;
    // Expecting someone there, they see them sooner.
    memory.watch = { x: at.x, y: at.y + 1.2, z: at.z };
    if (this.watches(p, at, 0.4 + 0.5 * t.patient)) return;
    const far = apart(at, p.body);
    const helps = far < HELP && !this.scoped(p);
    if (hunts && far < HUNT && this.mayHunt) this.goSee(spotOf(at));
    else if (helps && dice.chance(0.2 + 0.35 * this.daring() + 0.35 * t.company)) this.goSee(spotOf(at));
    else this.gaze.turnTo(toward(p.body, at), dice.ticks(0.5, 0.9));
  }
  /** Doing as somebody told them to, whatever they hear. */
  protected get ordered() {
    return false;
  }
  /** Whether nothing keeps them where they are when they are to close in on someone. */
  protected get mayHunt() {
    return true;
  }
  /** Holding a spot, they may turn to watch that way, with a probability of `likely`. */
  private watches(p: P, at: Spot, likely: number) {
    const { plan } = this;
    if (!plan || plan.face === null || !this.waiting || !this.dice.chance(likely)) return false;
    plan.face = toward(p.body, at);
    this.gaze.rescan();
    return true;
  }
  private goSee(at: Spot) {
    this.memory.rumour = at;
    this.loiter = 0;
    this.feet?.stop();
  }

  /** Along the way ahead, or null when not going anywhere. */
  protected heading(b: Body, feet: Feet): number | null {
    for (let i = 0; i < 6 && i < feet.ways.length; i++)
      if (apart(feet.ways[i], b) > 1.2) return toward(b, feet.ways[i]);
    return feet.ways.length || this.shake ? this.hand.yaw : null;
  }
  /** Off in any direction for a moment. `wedged` is in something they may have to jump out of, too. */
  private push(feet: Feet, wedged = false) {
    feet.stop();
    this.memory.rumour = null;
    this.loiter = 0;
    this.shake = wedged ? 38 : 30;
    this.strafe.side = this.dice.between(-1, 1);
    this.gaze.face(this.hand.yaw + this.dice.between(-Math.PI, Math.PI));
  }
  /** A tick of shaking themselves loose, or null once they are. */
  protected shakeLoose(feet: Feet): Control | null {
    if (this.shake > 0) {
      this.shake--;
      this.progress.rest();
      return { ...IDLE, b: this.shake > 30 ? JUMP : 0, side: this.strafe.side, fwd: 1 };
    }
    if (feet.lost) {
      feet.lost = false;
      this.push(feet);
    }
    return null;
  }
  /** A tick along the way they are on. Waiting too long for one, or getting nowhere, they try somewhere else. */
  protected walk(b: Body, feet: Feet): Control {
    if (this.progress.waitsTooLong(feet)) this.push(feet);
    if (this.progress.isStuck(b, feet)) this.push(feet, true);
    return feet.ways.length ? feet.control(b, this.hand.yaw) : IDLE;
  }

  /** Where to go next, and by then still safe. */
  protected next(p: P) {
    return this.keep(p, this.whither(p));
  }
  /** The next place a plan goes, to hold there if it is the last. */
  protected stepOf(plan: Plan) {
    const node = plan.legs.shift()!;
    if (!plan.legs.length) this.loiter = plan.stay;
    return node;
  }
  /**
   * Off at once on something new that won't wait, and again when it has got away from where they were headed, without
   * stopping to think which way. `was` is what they were off on before.
   */
  protected setOff(was: Errand | null) {
    const { errand, feet } = this;
    if (!errand) return;
    if (!was || was.what !== errand.what || apart(was.to, errand.to) > 6) {
      if (feet && this.crew.ground) feet.redirect(this.ground.node(errand.to));
      this.loiter = 0;
      this.memory.rumour = null;
    } else if (!feet?.idle) errand.to = was.to;
  }

  /**
   * A sentry in hand is worth going somewhere for at once, wherever they were going, but not every moment when there is
   * nowhere it is allowed.
   */
  protected seekPost(p: P, feet: Feet) {
    const now = this.crew.m.ticks;
    if (!p.sentries || this.errand || this.plan?.post || now <= this.mull) return;
    this.mull = now + ticks(MULL);
    const plan = this.postPlan(p);
    if (!plan) return;
    this.plan = plan;
    this.loiter = 0;
    feet.redirect(this.keep(p, this.stepOf(plan)));
  }
  /** A plan to put a sentry down where it does most good, maybe watching one of `must`, or null. */
  protected postPlan(p: P, must: readonly Spot[] = []): Plan<Kind | Way> | null {
    const { crew, ground, kit } = this;
    const { traffic } = crew;
    if (!traffic || !ground) return null;
    const busy = (x: number, z: number) => traffic.at(p.team, x, z);
    const may = (x: number, z: number) => !crew.crowded(p, x, z);
    const at = post(ground.guide, p.body, { busy, must, may, sentry: kit.turret }, this.dice);
    if (!at) return null;
    const plan = planOf<Kind | Way>('hold', ground.at(at.node), this.dice.ticks(1.5, 3));
    return { ...plan, legs: [at.node], spot: at.node, face: at.yaw, post: true };
  }
  /** The way they watch from the spot they hold: where it looks out best, towards what it is about. */
  protected lookOut(p: P, plan: Plan) {
    const { x, z } = p.body;
    const reach = this.scoped(p) ? 45 : 30;
    return outlook(this.crew.m.world, x, eyeOf(p.body), z, toward(p.body, plan.to), reach);
  }
  /**
   * At a spot they hold, `may` put a sentry down facing the way they watch, once for each plan. False if there is no
   * room for one. Where it would go shows before it is put down, so they turn a little either way to find room, keeping
   * what it watches in its arc.
   */
  protected placeSentry(p: P, plan: Plan, may: () => boolean) {
    if (!p.sentries || plan.placed || this.pocket.item !== null) return true;
    plan.placed = true;
    const yaw = [0, 0.2, -0.2, 0.33, -0.33].map(off => plan.face! + off).find(way => this.crew.room(p, way));
    if (yaw === undefined) return false;
    if (may()) this.pocket.take(this.kit.sentry, { yaw, pitch: -0.15 }, this.dice.ticks(0.3, 0.6));
    return true;
  }
  /** Still at a spot, crouched if they are the sort. */
  protected still(p: P): Control {
    const { patient } = this.temper;
    return { ...IDLE, b: patient > 0.55 || (this.scoped(p) && patient > 0.3) ? CROUCH : 0 };
  }

  /** What teammates are about already, and the spots they hold. */
  protected survey(mates: readonly P[]) {
    const taken: Partial<Record<Kind | Way, number>> = {};
    const held: Spot[] = [];
    for (const o of mates) {
      const plan = isRobot(o.id) ? this.crew.robot(o).plan : null;
      if (!plan) continue;
      taken[plan.kind] = (taken[plan.kind] ?? 0) + 1;
      if (plan.spot >= 0) held.push(this.ground.at(plan.spot));
    }
    return { taken, held };
  }
  /** How long they hold a spot, in ticks. */
  protected holdFor(p: P) {
    const long = this.dice.between(3, 9) * (0.5 + this.temper.patient) * (this.scoped(p) ? 1.4 : 1);
    return ticks(Math.min(HOLD, long));
  }
  /**
   * Works out the ways of playing that suit any match. `held` are spots taken already, and `worse` how much worse a
   * place is to hold for where on the field it is.
   */
  protected workOut(p: P, plan: Plan, held: readonly Spot[], worse?: (x: number, z: number) => number) {
    const { dice, ground, temper: t } = this;
    const b = p.body;
    const now = this.crew.m.ticks;
    if (plan.kind === 'push') plan.legs = [ground.node(plan.to)];
    else if (plan.kind === 'flank') {
      const via = flank(ground.guide, b, plan.to, dice.chance(0.5) ? 1 : -1, dice.rnd);
      plan.legs = via >= 0 ? [via, ground.node(plan.to)] : [ground.node(plan.to)];
    } else if (plan.kind === 'hold') {
      plan.spot = this.spotToHold(p, plan.to, held, worse);
      plan.legs = [plan.spot];
      plan.stay = this.holdFor(p);
    } else if (plan.kind === 'mate') {
      plan.mate = nearestMate(b, this.crew.mates(p));
      plan.end = now + dice.ticks(10, 25);
    } else {
      plan.legs = [ground.somewhere(b)];
      plan.stay = dice.chance(0.3 + 0.3 * t.patient) ? dice.ticks(0.3, 1.2) : 0;
    }
  }
  /** Out of sight of whoever got them last from afar, if a few tries find such a spot. */
  private spotToHold(p: P, front: Spot, held: readonly Spot[], worse?: (x: number, z: number) => number) {
    const { ground, memory, dice } = this;
    const { sniper } = memory;
    const want = { front, temper: this.temper, scoped: this.scoped(p), avoid: [...memory.deaths, ...held], worse };
    let spot = -1;
    for (let i = 0; i < 3; i++) {
      spot = perch(ground.guide, p.body, want, dice.rnd);
      if (!sniper) break;
      const { x, y, z } = ground.at(spot);
      if (!sees(this.crew.m.world, sniper.x, sniper.y + 1.6, sniper.z, x, y + 1.2, z)) break;
    }
    return spot;
  }
  /** A few steps behind the teammate they go with and to one side, watching the way that one isn't. -1 without one. */
  protected follow(p: P, plan: Plan): number {
    const o = this.crew.m.find(plan.mate);
    if (!o?.alive) return -1;
    plan.face = o.yaw - Math.sign(this.flankSide) * 0.9;
    return this.beside(p, o, o.yaw, 3);
  }
  /** Metres to the side of a teammate they keep. */
  protected get flankSide() {
    return this.id % 2 ? 2 : -2;
  }
  /**
   * A place `back` metres behind a teammate facing `yaw`, and to their own side. They stop with them, but keep up while
   * they are on the move.
   */
  protected beside(p: P, o: P, yaw: number, back: number) {
    const { ground, flankSide: side } = this;
    const { nav, good } = ground.guide;
    const { x, y, z, vx, vz } = o.body;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const node = nodeAt(nav, x + sin * back + cos * side, y, z + cos * back - sin * side, 2);
    const to = node >= 0 && good[node] ? node : ground.node(o.body);
    const stops = Math.hypot(vx, vz) < 1 && Math.hypot(nav.x(to) - p.body.x, nav.z(to) - p.body.z) < 3;
    this.loiter = stops ? this.dice.ticks(0.3, 1.2) : 0;
    return to;
  }
}
