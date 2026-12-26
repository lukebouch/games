// Robots that play like people: they move with the same physics, see only what is in front of them and not behind a
// wall, and take time to turn, notice and aim.
// Each has a temper of its own (temper.ts), leaning to a style such as Rusher or Marksman that a match deals out like
// cards, and a hand that turns like one (hand.ts), so no two play alike.
// What they are about between fights is a plan (plan.ts) chosen in `think()` and walked through in `next()`. Who they
// go after is weighed in `look()`, and grenades and sentries go through `act`. Who a robot is: `temper`, `mood` and
// `daring()`.
// What they can make out is in sight.ts, and what a side's robots share in crew.ts. What there is to find is chosen for
// them by the match (finds.ts).
import * as G from '../fight/numbers.ts';
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import { eyeOf } from '../../../engine/body.ts';
import { type Body } from '../fight/guns.ts';
import { nodeAt, Walker, type Way } from '../../../engine/nav.ts';
import { lieAt, sees } from '../../../engine/world.ts';
import { Hand, bell } from '../../../engine/hand.ts';
import { choose, clears, flank, lob, outlook, perch, post, weigh, type Kind } from './plan.ts';
import { daring, Mood, SKILLS, skillOf, temperOf, type Skill, type Temper } from './temper.ts';
import { circleOf } from '../fight/ring.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Player } from '../fight/players.ts';
import { angle as spin, clamp } from '../../../kit/math.ts';
import { isRobot } from '../../../kit/robots.ts';
import { across, edge, plain, type Spot, toward } from './sight.ts';
import type { Crew } from './crew.ts';

export { SKILLS };
/** Half of how wide they see, and how far someone running is heard. */
const VIEW = 1;
const STEPS = 8;
/** Metres within which a gun heard is worth going to see about; further off they only look that way. */
const NEARBY = 24;
/** Metres within which they don't stop to shoot. */
const CLOSE = 10;
/** Through a scope far things are nearer: seen from further off, and sooner. */
const SCOPE = 1.6;
/**
 * Metres at which someone takes half as long again to notice as close up, and beyond which someone not firing is very
 * much slower to make out still.
 * They can see and fight far off, but whoever gives themselves away there is who they see: someone firing, more than
 * someone just about.
 */
const SPOT = 30;
const QUIET = 40;
/**
 * How much further off the flash of a Sniper going off is seen, and how far off a splat is from a Sniper's nest worth
 * going round to.
 */
const FLASH = 2;
const NEST = 40;
/** Metres round the middle of the island in which robots on sides don't go looking for the other side. */
const MIDDLE = 25;
/** Metres past which, without a scope, someone is a speck and the aim wanders more and more. */
const SPECK = 22;
/**
 * Metres past which even through the Sniper's scope the aim on a person wanders more and more, so that being picked off
 * from beyond where they could see it coming is rare.
 */
const SNIPE = 45;
/** Ticks between looks round, as seeing is the costly part. */
const LOOK = 6;
/**
 * Seconds someone out of sight is still the one they are on, as a moment behind a post or a flicker at the edge of
 * sight is no reason to give up, and seconds in which they come back to them as they were.
 */
const GRACE = 0.4;
const AGAIN = 1;
/** Seconds after losing someone that they may still keep paint going where they were. */
const PIN = 1.8;
/**
 * About as far as a grenade goes, in metres, and the furthest off someone can be for one thrown that far to catch them.
 */
const REACH = (G.TOSS * G.TOSS) / G.NADE_GRAVITY;
const LOB = REACH + 6;
/** Seconds ahead that robots keep out of the ring's way. */
export const SOON = 20;
/** The longest they hold one spot, in seconds. */
export const HOLD = 24;
/**
 * What they are about between fights: places to go in turn, then a spot to hold for `stay` ticks looking `face`, or
 * until `end` for the open-ended ones.
 */
export type Plan = {
  kind: Kind;
  legs: number[];
  spot: number;
  stay: number;
  face: number | null;
  end: number;
  mate: number;
  to: Spot;
  placed: boolean;
  /** Gone there to put a sentry down. */ post?: boolean;
};
/**
 * Something to throw or put down: where to look, ticks to get it in hand, ticks spent lining up, and when it was used.
 */
type Act = { item: G.Item; yaw: number; pitch: number; t: number; wait: number; done: number };
/** Someone seen and lost, or only felt: where, which way they seemed to be going, and how sure of it they still are. */
type Trace = Spot & {
  id: number;
  vx: number;
  vz: number;
  at: number;
  sure: number;
  hold: number;
  chased: boolean;
  felt?: boolean;
};

/** Finds ways a bit at a time, in turn with the rest of the crew. */
class Feet extends Walker {
  /** Being looked for. */
  wanted = -1;
  lost = false;
  override goTo(_: Body, node: number) {
    this.wanted = node;
    this.goal = -1;
    this.ways = [];
    return node >= 0;
  }
  stop() {
    this.wanted = this.goal = -1;
    this.ways = [];
  }
  /**
   * Somewhere else to go, walking on the way they were going until the way there is found, rather than stopping to
   * think.
   */
  redirect(node: number) {
    this.wanted = node;
    this.goal = -1;
    return node >= 0;
  }
  found(b: Body, node: number, ways: Way[] | null) {
    if (this.wanted !== node) return;
    this.wanted = -1;
    this.lost = !ways;
    this.set(b, node, ways);
  }
  get idle() {
    return this.wanted < 0 && !this.ways.length;
  }
}

export class Robot {
  readonly id: number;
  readonly team: number;
  readonly temper: Temper;
  /** The match's skill as this one has it. */
  readonly skill: Skill;
  readonly mood = new Mood();
  feet: Feet | null = null;
  seq = 0;
  /** Who they are fighting, or 0. */
  foe = 0;
  /** What they are about between fights. */
  plan: Plan | null = null;
  /** The gun they took for this life. */
  gun: G.Gun = G.RIFLE;
  private c: Crew;
  private hand: Hand;
  private life = -1;
  // Noticing: how far along they are with each person in view, and the slowness of this encounter.
  private aware = new Map<number, { a: number; roll: number }>();
  /** Someone half noticed, to look at. */
  private peer: Spot | null = null;
  /** Where they expect someone, so anyone there is seen sooner. */
  private watch: Spot | null = null;
  private trace: Trace | null = null;
  // The fight: ticks since they saw this foe, before they may fire, and frozen; which way they think the foe is going;
  // where the aim was going and how fast.
  private seen = 0;
  private react = 0;
  private hesitate = 0;
  /**
   * Balls still to put beside a person just taken on rather than on them, and how many metres to which side: paint
   * landing close is their warning.
   */
  private warn = 0;
  private wide = 0;
  private ev = { x: 0, z: 0 };
  private ty = 0;
  private tp = 0;
  private tvy = 0;
  private tvp = 0;
  private burst = 0;
  private rest = 0;
  /** Ticks the one they are on has been out of sight, and who they last lost and how long they had been on them. */
  private gone = 0;
  private lost: { id: number; seen: number; at: number } | null = null;
  // Footwork: a strafe that lasts `seg` ticks, crouched or not, maybe with a hop. Ducking is going behind something and
  // coming back out to `from`.
  private side = 0;
  private seg = 0;
  private low = false;
  private hop = false;
  private plant = false;
  private stoop = true;
  private duck: { from: Spot; until: number } | null = null;
  private reloading = false;
  /** Ticks of surprise after paint from nowhere, and whether they will run from it. */
  private startle = 0;
  private flee = false;
  // Looking about between fights.
  private glance = 0;
  private glanceYaw = 0;
  private nextGlance = 0;
  private scan = 0;
  private lookPitch = 0;
  private heard = 0;
  private rumour: Spot | null = null;
  // Where they were a while ago, to tell when they are stuck.
  private was: Spot = { x: 0, y: 0, z: 0 };
  private still = 0;
  private shake = 0;
  private loiter = 0;
  private waited = 0;
  /** Where they were splatted lately and what they were about, and where they last saw or heard the other side. */
  private deaths: (Spot & { kind: Kind | null; by: number; from: Spot | null; far: number; met?: boolean })[] = [];
  private intel: (Spot & { at: number })[] = [];
  private out = -1;
  private act: Act | null = null;
  /** Ticks left of meaning to throw a grenade after whoever they are after, once near enough. */
  private nade = 0;
  /** When a grenade of their own goes off, before which they keep back from it. */
  private boom = 0;
  /** Ticks until the gun is back up after putting something away. */
  private swap = 0;
  /** A fight walked away from, not to be taken up again soon unless pressed. */
  private shy = { id: 0, until: 0 };
  /** Foes in sight at the last look. */
  private many = 0;
  /** A sentry that shot at them. */
  private nest: Spot | null = null;
  /** Business that won't wait, such as something to pick up or the ring, as somewhere to run, and what it is. */
  private errand: { what: string; to: Spot } | null = null;
  /** When they may next think again about where to put a sentry. */
  private mull = 0;
  /** How often each of the other side has splatted them this match: someone to be wary of, or out for. */
  private grudge = new Map<number, number>();
  /** Their splats when this life began. */
  private had = 0;
  /** Ticks they keep running on after spotting someone, before stopping to fight. */
  private carry = 0;
  /** The strafe and step they are actually making, eased towards what they mean, and the tick they last did. */
  private sx = 0;
  private sz = 0;
  private strafed = -1;
  /** A corner ahead to keep an eye on while on the move, and ticks until they look for another. */
  private corner: number | null = null;
  private cornerAt = 0;
  /** Ticks left of keeping paint going where someone just went out of sight. */
  private pin = 0;
  /** When they last told their teammates about each foe. */
  private called = new Map<number, number>();
  /** Which part of `tick` decided their last move: a flinch, something in hand, a fight, or between fights. */
  doing: 'flinch' | 'use' | 'fight' | 'wreck' | 'wander' = 'wander';
  /** A sentry of the other side they are out to break, by id, or 0, and when they last saw it. */
  private scrap = 0;
  private scrapSeen = 0;
  constructor(c: Crew, id: number, team: number) {
    this.c = c;
    this.id = id;
    this.team = team;
    const t = (this.temper = temperOf(c.rnd, c.deal()));
    t.knack = c.even(team, t.knack);
    const s = (this.skill = skillOf(c.skill, t));
    // Snappier with a quicker head, and steadier ones overshoot less.
    this.hand = new Hand(s.turn, (9 + 9 * t.quick) * Math.sqrt(s.turn / SKILLS[1].turn), 0.45 + 0.4 * t.steady);
  }
  /**
   * What they are about, for the match's journal (journal.ts). `mind` is what they decided, and a change to it is worth
   * a line;
   * the rest is how they feel and what they think they know, which changes all the time.
   */
  facts() {
    const r = (n: number) => Math.round(n * 100) / 100;
    const pl = this.plan;
    const tr = this.trace;
    const act = this.act;
    return {
      mind: {
        doing: this.doing,
        plan: pl?.kind ?? null,
        foe: this.foe || null,
        errand: this.errand?.what ?? null,
        ...(pl && { to: [r(pl.to.x), r(pl.to.y), r(pl.to.z)], holding: this.waiting }),
        ...(this.doing === 'flinch' && { flee: this.flee }),
        ...(this.scrap && { sentry: this.scrap }),
        ...(act && { item: act.item }),
        ...(this.duck && { ducking: true }),
      },
      feel: {
        daring: r(daring(this.temper, this.mood)),
        shaken: r(this.mood.shaken),
        sore: r(this.mood.sore),
        hot: r(this.mood.hot),
        tilt: r(this.mood.tilt),
        ...(tr && { chasing: { id: tr.id, at: [r(tr.x), r(tr.y), r(tr.z)], sure: r(tr.sure), felt: !!tr.felt } }),
        ...(this.rumour && { rumour: [r(this.rumour.x), r(this.rumour.y), r(this.rumour.z)] }),
        ...(this.many && { seen: this.many }),
        ...(this.nest && { sentry: true }),
      },
    };
  }
  /** How ready they are to push just now. */
  daring() {
    return daring(this.temper, this.mood);
  }
  private r(a: number, b: number) {
    return a + this.c.rnd() * (b - a);
  }
  private chance(p: number) {
    return this.c.rnd() < p;
  }
  /** Standing still on purpose: holding a spot, or a look round. */
  get waiting() {
    return this.loiter > 0 && !!this.feet?.idle;
  }
  private begin(p: Player) {
    const by = this.life >= 1 ? this.c.m.find(p.by) : undefined;
    if (this.life >= 1) {
      this.mood.sore = 1;
      this.mood.by = p.by;
    }
    this.life = p.life;
    this.hand.reset(p.yaw);
    this.mood.shaken = 0;
    this.had = p.splats;
    this.carry = this.pin = 0;
    this.sx = this.sz = 0;
    this.corner = null;
    this.foe =
      this.seen =
      this.burst =
      this.rest =
      this.still =
      this.shake =
      this.loiter =
      this.startle =
      this.swap =
      this.many =
      this.shy.id =
      this.gone =
      this.nade =
      this.waited =
      this.scrap =
        0;
    this.last(null);
    this.rumour = this.peer = this.duck = this.act = this.plan = this.nest = this.errand = this.lost = null;
    this.reloading = false;
    this.was = { ...p.body };
    this.aware.clear();
    this.feet?.stop();
    // While out they watched whoever splatted them, so they know where that one is.
    if (by?.alive && by !== p) this.note(by.body);
    this.gun = this.c.gunFor(p);
  }
  private last(t: Trace | null) {
    if (t?.id !== this.trace?.id) this.nade = 0;
    this.trace = t;
    this.watch = t;
  }
  /** Somewhere the other side was just now. */
  private note(s: Spot) {
    this.intel.push({ x: s.x, y: s.y, z: s.z, at: this.c.m.ticks });
    if (this.intel.length > 6) this.intel.shift();
    this.c.traffic?.add(this.team, s.x, s.z);
  }
  hear(p: Player, o: Spot) {
    if (this.foe || this.c.m.ticks <= this.heard) return;
    this.heard = this.c.m.ticks + G.ticks(3);
    this.note(o);
    if (this.errand) return;
    const guess = (this.watch = { x: o.x + this.r(-3, 3), y: o.y, z: o.z + this.r(-3, 3) });
    const pl = this.plan;
    // Holding a spot, the patient turn to watch for whoever it was rather than go and look, and with the Sniper nearly
    // everyone does.
    if (
      pl &&
      pl.face !== null &&
      this.waiting &&
      this.chance(p.weapon.gun === G.SNIPER ? 0.9 : 0.3 + 0.6 * this.temper.patient)
    ) {
      pl.face = toward(p.body, guess);
      this.scan = 0;
      return;
    }
    // Further off, they look that way if they weren't already, but don't go.
    if (Math.hypot(o.x - p.body.x, o.z - p.body.z) > NEARBY) {
      if (Math.abs(spin(toward(p.body, o) - this.hand.yaw)) < VIEW) return;
      this.glance = G.ticks(this.r(0.6, 1));
      this.glanceYaw = toward(p.body, guess);
      this.lookPitch = 0;
      this.nextGlance = this.glance + G.ticks(1);
      return;
    }
    this.rumour = guess;
    this.loiter = 0;
    this.feet?.stop();
  }
  /**
   * A teammate shouting where someone is. Holding a spot they turn to watch that way; otherwise the daring and the
   * sociable go to help, and the rest at least look.
   */
  told(p: Player, s: Spot) {
    this.note(s);
    if (this.foe || this.errand || this.trace || this.c.m.ticks <= this.heard) return;
    this.heard = this.c.m.ticks + G.ticks(3);
    const t = this.temper;
    const pl = this.plan;
    const b = p.body;
    const d = Math.hypot(s.x - b.x, s.z - b.z);
    // Expecting someone there, they see them sooner.
    this.watch = { x: s.x, y: s.y + 1.2, z: s.z };
    if (pl && pl.face !== null && this.waiting && this.chance(0.4 + 0.5 * t.patient)) {
      pl.face = toward(b, s);
      this.scan = 0;
      return;
    }
    if (d < 35 && p.weapon.gun !== G.SNIPER && this.chance(0.2 + 0.35 * this.daring() + 0.35 * t.company)) {
      this.rumour = { x: s.x, y: s.y, z: s.z };
      this.loiter = 0;
      this.feet?.stop();
    } else {
      this.glance = G.ticks(this.r(0.5, 0.9));
      this.glanceYaw = toward(b, s);
      this.lookPitch = 0;
      this.nextGlance = this.glance + G.ticks(1);
    }
  }
  /**
   * Paint landing close or stopped by a shield, perhaps from nowhere, from a player's gun or sentry or grenade at
   * `from`. They flinch, guess where it came from, and then turn to fight or run for it.
   */
  hit(p: Player, by: Player, from: Spot & { sentry?: boolean } = by.body) {
    const t = this.temper;
    const h = this.hand;
    const rnd = this.c.rnd;
    this.mood.shaken = Math.min(1, this.mood.shaken + 0.4 + 0.4 * t.jumpy);
    h.ex += bell(rnd) * 0.12 * (0.5 + t.jumpy);
    h.ey += bell(rnd) * 0.08 * (0.5 + t.jumpy);
    // Busy with someone, only the jumpy look away.
    if (this.foe === by.id || (this.foe && !this.chance(t.jumpy * 0.6))) return;
    this.foe = 0;
    this.startle = G.ticks(this.r(0.12, 0.3) * (1.6 - t.quick));
    this.glanceYaw = h.yaw + bell(rnd) * 0.4 * (0.4 + t.jumpy);
    this.lookPitch = h.pitch + bell(rnd) * 0.2 * (0.4 + t.jumpy);
    if (from.sentry) {
      this.nest = { x: from.x, y: from.y, z: from.z };
      // They know where that came from: the sentry to break, rather than whoever put it there.
      const s = this.c.m.sentries.find(o => Math.hypot(o.x - from.x, o.z - from.z) < 1.5);
      if (s) {
        this.scrap = s.id;
        this.scrapSeen = this.c.m.ticks;
        this.flee = false;
        this.feet?.stop();
        return;
      }
    }
    const a = toward(p.body, from) + bell(rnd) * (0.9 - 0.6 * t.quick);
    const d = Math.hypot(p.body.x - from.x, p.body.z - from.z) * this.r(0.6, 1.3);
    this.last({
      id: by.id,
      x: p.body.x - Math.sin(a) * d,
      y: from.y + 0.2,
      z: p.body.z - Math.cos(a) * d,
      vx: 0,
      vz: 0,
      at: this.c.m.ticks,
      sure: 0.8,
      hold: 0,
      chased: false,
      felt: true,
    });
    this.note(this.trace!);
    this.flee = this.daring() < this.r(0.2, 0.7);
    // With something to see to, they keep going, only looking that way.
    if (!this.errand) this.feet?.stop();
  }
  /** How far off they could see someone: further through a scope, and further still the flash of a Sniper going off. */
  private far(p: Player, o: Player) {
    return (
      this.c.keen() *
      this.skill.far *
      (p.weapon.gun === G.SNIPER ? SCOPE : 1) *
      (o.weapon.gun === G.SNIPER && o.weapon.cool > 0 ? FLASH : 1)
    );
  }
  private spots(p: Player, o: Player) {
    const b = p.body;
    const dx = o.body.x - b.x;
    const dz = o.body.z - b.z;
    const d = Math.hypot(dx, dz);
    const far = this.far(p, o);
    const off = Math.abs(spin(Math.atan2(-dx, -dz) - this.hand.yaw));
    return d < far && (d < 2 || off < VIEW) && plain(this.c.m, p, o);
  }
  /**
   * Who they see, and how far along they are with noticing each. Slower at the edge of sight and far off, for someone
   * still or crouched; quicker close, in the middle, for someone moving or firing, or where they were expecting
   * someone.
   */
  private look(p: Player) {
    const m = this.c.m;
    const s = this.skill;
    const t = this.temper;
    const b = p.body;
    const was = this.foe;
    const far = this.c.keen() * s.far * (p.weapon.gun === G.SNIPER ? SCOPE : 1);
    let best: Player | null = null;
    let score = Infinity;
    let most = 0.3;
    let many = 0;
    let kept = false;
    const seen: Spot[] = [];
    this.peer = null;
    for (const o of m.players) {
      if (o === p || !o.alive || (m.teams && o.team === p.team)) continue;
      const w = this.aware.get(o.id);
      if (!this.spots(p, o)) {
        if (w && (w.a -= 0.25) <= 0) this.aware.delete(o.id);
        // Someone running close by is heard, whoever can't be seen. Creeping, crouched, isn't.
        const q = o.body;
        if (
          !was &&
          q.ground &&
          !q.crouch &&
          Math.hypot(q.vx, q.vz) > G.RUN * 0.6 &&
          Math.hypot(q.x - b.x, q.y - b.y, q.z - b.z) < STEPS
        )
          this.hear(p, q);
        continue;
      }
      const q = o.body;
      const d = Math.hypot(q.x - b.x, q.z - b.z);
      const fired = o.weapon.cool > 0 && !G.specOf(o.weapon.gun).quiet;
      const owed = this.grudge.get(o.id) ?? 0;
      if (o.id !== was) {
        const off = Math.abs(spin(toward(b, q) - this.hand.yaw)) / VIEW;
        const near = this.watch && Math.hypot(q.x - this.watch.x, q.z - this.watch.z) < 5;
        const dd = (d * this.skill.far) / this.far(p, o);
        const roll = w?.roll ?? this.r(0.7, 1.45);
        const time =
          s.notice *
          roll *
          (0.45 + 0.9 * off * off) *
          (0.55 + (0.9 * dd) / SPOT) *
          (fired || dd < QUIET ? 1 : 1 + ((dd - QUIET) / 12) ** 2) *
          (Math.hypot(q.vx, q.vz) > 1 ? 0.8 : 1.35) *
          (q.crouch ? 1.25 : 1) *
          (fired ? 0.55 : 1) *
          (near ? 0.5 : 1) *
          (d < 6 ? 0.6 : 1) *
          (owed >= 2 ? 0.75 : 1);
        const a = Math.min(1, (w?.a ?? 0) + LOOK / 60 / time);
        this.aware.set(o.id, { a, roll });
        if (a < 1) {
          if (a > most) {
            most = a;
            this.peer = { x: q.x, y: q.y + 1.2, z: q.z };
          }
          continue;
        }
      }
      many++;
      seen.push(q);
      if (o.id === was) kept = true;
      // The one they are on, unless another is more pressing: nearer, shooting at them, reloading, looking the other
      // way, or whoever splatted them last.
      const facing = Math.abs(spin(o.yaw - toward(q, b)));
      const aimed = fired && facing < 0.3;
      if (o.id === this.shy.id && m.ticks < this.shy.until && d > 7 && !aimed) continue;
      const sc =
        d -
        (o.id === was ? 4 + 6 * t.patient : 0) -
        (aimed ? 5 : 0) -
        (o.weapon.reload ? 3 + 5 * t.bold : 0) -
        (facing > 2 ? 2 + 4 * t.bold : 0) -
        (o.id === this.mood.by ? 3 + 8 * this.mood.sore : 0) -
        (owed >= 2 ? 1 + 4 * t.bold : 0);
      if (sc < score) {
        score = sc;
        best = o;
      }
    }
    this.many = many;
    // A knot of them is what a grenade is for.
    if (seen.length >= 2 && p.grenades && !this.act) {
      let knot: Spot[] = [];
      for (const a of seen) {
        const l = seen.filter(q => Math.hypot(q.x - a.x, q.z - a.z) < 4);
        if (l.length > knot.length) knot = l;
      }
      if (knot.length >= 2 && this.chance(0.1 + 0.4 * t.grenades))
        this.toss(p, {
          x: knot.reduce((v, q) => v + q.x, 0) / knot.length,
          y: knot[0].y,
          z: knot.reduce((v, q) => v + q.z, 0) / knot.length,
        });
    }
    if (kept) this.gone = 0;
    this.spy(p);
    // Gone for a moment, out of sight but not far off, they stay on them, aiming where they went, unless someone else
    // is in plain view.
    const o = was && !kept ? m.find(was) : undefined;
    if (
      o?.alive &&
      !best &&
      Math.hypot(o.body.x - b.x, o.body.z - b.z) < far * 1.15 &&
      (this.gone += LOOK) < G.ticks(GRACE)
    )
      return;
    if (best) {
      if (best.id !== was) this.engage(p, best);
    } else if (was) {
      this.foe = 0;
      if (o?.alive) this.lose(p, o);
    }
  }
  /**
   * Any sentry of the other side, or whatever else the game has for them to break, in sight and in reach of their gun:
   * the nearest is one to break, once nobody is about to fight. Not with something to see to, unless already after it.
   */
  private spy(p: Player) {
    const m = this.c.m;
    const b = p.body;
    const eye = eyeOf(b);
    const reach = Math.min(this.skill.far, G.reachOf(p.weapon.gun) * 0.85);
    let near = Infinity;
    let id = 0;
    for (const s of [...m.sentries, ...m.baits(p)]) {
      const o = m.find(s.by);
      const d = Math.hypot(s.x - b.x, s.z - b.z);
      if (s.by === p.id || (m.teams && o?.team === p.team) || d >= reach || d >= near) continue;
      if (
        (d > 3 && Math.abs(spin(Math.atan2(b.x - s.x, b.z - s.z) - this.hand.yaw)) > VIEW) ||
        !sees(m.world, b.x, eye, b.z, s.x, s.y + 0.6, s.z) ||
        m.veils(b.x, eye, b.z, s.x, s.y + 0.6, s.z)
      )
        continue;
      near = d;
      id = s.id;
    }
    if (id && id === this.scrap) this.scrapSeen = m.ticks;
    else if (id && !this.scrap && !this.errand) {
      this.scrap = id;
      this.scrapSeen = m.ticks;
    }
  }
  /**
   * Breaking a sentry: from outside where it can shoot them if they can, so first out of its reach or its arc, still
   * facing it; then still, and paint on it.
   * Given up once it is broken, out of sight a while, or there is someone to fight.
   */
  private wreck(p: Player): K.Control | null {
    const m = this.c.m;
    const turret = m.sentries.find(o => o.id === this.scrap);
    const s = turret ?? m.baits(p).find(o => o.id === this.scrap);
    const b = p.body;
    const h = this.hand;
    const f = this.feet;
    if (!s || m.ticks - this.scrapSeen > G.ticks(2)) {
      this.scrap = 0;
      return null;
    }
    const d = Math.hypot(s.x - b.x, s.z - b.z);
    const gun = G.specOf(p.weapon.gun);
    if (d > G.reachOf(p.weapon.gun) * 0.85) {
      this.scrap = 0;
      return null;
    }
    const arc = P.arc(p.weapon.gun, d, s.y + 0.6 - eyeOf(b));
    const fly = d / gun.speed;
    const at = p.weapon.gun === G.RPG ? P.lob(s.x - b.x, s.y - eyeOf(b), s.z - b.z) : null;
    const ty = at ? at.yaw : toward(b, s);
    const tp = at
      ? at.pitch
      : arc
        ? arc.pitch
        : Math.atan2(s.y + 0.6 - eyeOf(b) + (gun.gravity * fly * fly) / 2, Math.max(0.5, d));
    h.move(ty, tp);
    // In its arc and near enough to be shot: back out of it, sideways and away, still facing it.
    const facing = !!turret && Math.abs(spin(turret.yaw - Math.atan2(s.x - b.x, s.z - b.z))) < G.SENTRY_ARC * 1.6;
    if (facing && d < G.SENTRY_RANGE + 2 && f && this.c.guide) {
      const side = this.id % 2 ? 1 : -1;
      const a = turret.yaw + side * G.SENTRY_ARC * 3;
      const r = G.SENTRY_RANGE + 5;
      if (f.idle) f.goTo(b, this.c.node({ x: s.x - Math.sin(a) * r, y: b.y, z: s.z - Math.cos(a) * r }));
      if (f.ways.length) return f.control(b, h.yaw);
    } else {
      f?.stop();
    }
    let buttons = p.weapon.ammo === 0 && !p.weapon.reload ? K.RELOAD : 0;
    const wide = at ? 0.02 : 0;
    const on =
      Math.abs(spin(ty - h.yaw)) < Math.max(0.01 + wide, Math.atan2(0.3, d)) &&
      Math.abs(tp - h.pitch) < Math.max(0.015 + wide, Math.atan2(0.4, d));
    if (on && !p.weapon.reload && !this.swap && p.weapon.ammo > 0 && b.ground) buttons |= K.FIRE;
    return { ...K.IDLE, b: buttons | (this.temper.patient > 0.5 ? K.CROUCH : 0) };
  }
  /** Where to look to lob a rocket onto someone's feet as they will be when it comes down, `lead` of the way there. */
  private lobAt(b: Body, o: Body, lead: number) {
    const eye = eyeOf(b);
    let at = P.lob(o.x - b.x, o.y - eye, o.z - b.z);
    if (!at) return null;
    // Twice is near enough: how long it flies hardly changes for where they are by then.
    for (let i = 0; i < 2; i++) {
      const { speed, gravity } = G.specOf(G.RPG);
      const vy: number = Math.sin(at.pitch) * speed;
      const t: number = ((vy + Math.sqrt(Math.max(0, vy * vy + 2 * gravity * (eye - o.y)))) / gravity) * lead;
      at = P.lob(o.x + this.ev.x * t - b.x, o.y - eye, o.z + this.ev.z * t - b.z) ?? at;
    }
    return at;
  }
  private engage(p: Player, o: Player) {
    const t = this.temper;
    const s = this.skill;
    const b = p.body;
    const tr = this.trace;
    const m = this.c.m;
    // Lost a moment ago and back, they carry on where they were, aim and all.
    const back = this.lost?.id === o.id && m.ticks - this.lost.at < G.ticks(AGAIN) ? this.lost : null;
    this.foe = o.id;
    this.gone = 0;
    this.lost = null;
    if (!back) {
      this.burst = this.seg = 0;
      this.warn = 0;
    }
    // Someone just lost and seen again is no surprise: they carry on much as they were. Someone who just shot them is
    // half expected.
    const known = tr?.id === o.id && this.c.m.ticks - tr.at < G.ticks(2);
    if (known && !tr.felt) {
      this.seen = Math.max(G.ticks(0.3), back?.seen ?? 0);
      this.react = this.hesitate = 0;
    } else {
      this.seen = 0;
      // A person needs a moment to react to being seen too, so they wait about as long again as noticing took before
      // firing at one.
      // Longer for one having a bad match, who gets another warning ball too.
      const person = !isRobot(o.id);
      this.react = known ? 0 : G.ticks(s.notice * (person ? this.r(0.5, 1) : this.r(0.1, 0.4)));
      // And the first ball or two at a person go close by, not on them: paint landing near is the warning a person gets
      // that they have been seen.
      this.warn = person && !known ? 1 + (this.chance(0.5) ? 1 : 0) : 0;
      this.wide = (this.chance(0.5) ? 1 : -1) * this.r(1, 1.8);
      this.hesitate = !known && this.chance(0.1 + 0.45 * t.jumpy * (1 - t.bold)) ? G.ticks(this.r(0.1, 0.45)) : 0;
      // They don't yet know which way someone is going.
      this.ev = { x: o.body.vx * this.r(0, 0.6), z: o.body.vz * this.r(0, 0.6) };
      if (Math.hypot(o.body.x - b.x, o.body.z - b.z) < 6)
        this.mood.shaken = Math.min(1, this.mood.shaken + 0.3 * t.jumpy);
    }
    this.last(null);
    this.rumour = this.peer = null;
    this.startle = 0;
    this.pin = 0;
    this.note(o.body);
    this.call(p, o);
    // Holding a spot, they go back to it after.
    const pl = this.plan;
    if (pl && pl.spot >= 0 && !pl.legs.length && this.loiter > 0) {
      pl.legs = [pl.spot];
      pl.stay = Math.min(this.loiter, G.ticks(HOLD / 2));
    }
    this.loiter = 0;
    if (this.duck || !this.feet) return;
    // Caught in the open from afar by someone looking their way, the careful make for cover. The rest run on a few
    // steps before they stop to fight, as people do, rather than stop dead.
    const d = Math.hypot(o.body.x - b.x, o.body.z - b.z);
    const moving = this.feet.ways.length > 0 && Math.hypot(b.vx, b.vz) > 2;
    const seen = Math.abs(spin(o.yaw - toward(o.body, b))) < 0.5;
    this.carry = 0;
    if (!known && seen && d > CLOSE && !this.errand && this.chance(0.45 * (1 - this.daring()) * (0.4 + t.patient))) {
      this.feet.stop();
      this.hide(p, o, 0);
    } else if (moving && !this.errand) this.carry = G.ticks(this.r(0.15, 0.45) * (0.6 + t.restless));
    else this.feet.stop();
  }
  /** Tells teammates in earshot where someone is, now and then rather than every moment. */
  private call(p: Player, o: Player) {
    const m = this.c.m;
    const at = this.called.get(o.id) ?? -Infinity;
    if (!m.teams || m.ticks - at < G.ticks(4)) return;
    this.called.set(o.id, m.ticks);
    this.c.call(p, o);
  }
  /**
   * Out of sight: they think on where someone was going, sometimes wrongly, and first watch the spot for a moment,
   * longer if patient.
   */
  private lose(p: Player, o: Player) {
    const t = this.temper;
    const wrong = this.chance(0.3 - 0.12 * t.knack) ? -1 : 1;
    this.lost = { id: o.id, seen: this.seen, at: this.c.m.ticks };
    this.gone = 0;
    this.aware.set(o.id, { a: 1, roll: 1 });
    this.note(o.body);
    this.last({
      id: o.id,
      x: o.body.x,
      y: o.body.y + 1.2,
      z: o.body.z,
      vx: this.ev.x * wrong,
      vz: this.ev.z * wrong,
      at: this.c.m.ticks,
      sure: 1,
      chased: false,
      hold: Math.max(
        this.boom - this.c.m.ticks,
        this.duck ? 0 : G.ticks(this.r(0.4, 1.6) * (0.5 + t.patient) * (1.4 - this.daring())),
      ),
    });
    if (!this.duck) this.feet?.stop();
    // The trigger-happy keep some paint going where they went, to keep their head down.
    this.pin =
      !this.duck && p.weapon.gun !== G.SNIPER && p.weapon.ammo > 4 && this.chance(0.1 + 0.6 * t.spray * (0.4 + t.bold))
        ? G.ticks(this.r(0.4, 1.1))
        : 0;
    // Just round a corner is where a grenade goes, and if that is too far, once they have gone after them a way.
    const at = { x: o.body.x + this.ev.x * 0.4, y: o.body.y, z: o.body.z + this.ev.z * 0.4 };
    if (
      p.grenades &&
      !this.act &&
      !this.duck &&
      this.chance(0.15 + 0.7 * t.grenades) &&
      !this.toss(p, at) &&
      Math.hypot(at.x - p.body.x, at.z - p.body.z) > LOB
    )
      this.nade = G.ticks(4);
  }
  /**
   * Walks away from a fight they don't fancy: behind something or just away, and not to take it up again for a few
   * seconds unless pressed.
   */
  private decline(p: Player, o: Player) {
    const { c } = this;
    const b = p.body;
    const q = o.body;
    this.shy = { id: o.id, until: c.m.ticks + G.ticks(this.r(2.5, 5)) };
    this.foe = this.burst = 0;
    this.flee = true;
    this.duck = null;
    this.note(q);
    this.last({
      id: o.id,
      x: q.x,
      y: q.y + 1.2,
      z: q.z,
      vx: 0,
      vz: 0,
      at: c.m.ticks,
      sure: 0.7,
      hold: 0,
      chased: true,
    });
    if (!this.feet) return;
    const a = toward(q, b);
    const g = c.guide!;
    const away = nodeAt(g.nav, b.x - Math.sin(a) * 7, b.y, b.z - Math.cos(a) * 7);
    const n = c.cover(p, { x: q.x, y: eyeOf(q), z: q.z });
    if (n >= 0 || (away >= 0 && g.good[away])) this.feet.goTo(b, n >= 0 ? n : away);
    else this.feet.stop();
  }
  /**
   * Gets a grenade out to lob at a spot, if it is in reach and none of their own are near it, judging the throw by eye:
   * often short, sometimes long.
   */
  private toss(p: Player, at: Spot) {
    const { c } = this;
    const m = c.m;
    const b = p.body;
    const t = this.temper;
    const eye = eyeOf(b);
    const d = Math.hypot(at.x - b.x, at.z - b.z);
    if (d > LOB) return false;
    // Short of it to roll on in, or over whatever hides it, by however far looks right.
    const over = !sees(m.world, b.x, eye, b.z, at.x, at.y + 0.5, at.z);
    const far =
      d * clamp((over ? 1.05 : 0.8) + bell(c.rnd) * 0.14 * (1.3 - 0.4 * t.knack - 0.4 * t.grenades), 0.5, 1.3);
    const yaw = toward(b, at) + bell(c.rnd) * 0.05;
    // Too far to reach, they throw it as far as they can, but never where it would catch them or one of their own.
    for (const f of [far, far * 0.93, far * 0.86]) {
      for (const high of [false, true]) {
        if (f < G.BLAST + 1) return false;
        const lx = b.x - Math.sin(yaw) * f;
        const lz = b.z - Math.cos(yaw) * f;
        if (c.mates(p).some(o => Math.hypot(o.body.x - lx, o.body.z - lz) < G.BLAST)) break;
        const pitch = lob(f, at.y + 0.3 - eye, high);
        if (pitch === null || !clears(m.world, b.x, eye, b.z, yaw, pitch, f)) continue;
        this.act = { item: G.GRENADE, yaw, pitch, t: G.ticks(this.r(0.2, 0.5)), wait: 0, done: 0 };
        // They wait for it to go off before going after anyone there.
        this.boom = m.ticks + this.act.t + G.ticks(0.6) + G.FUSE;
        if (this.trace) this.trace.hold = Math.max(this.trace.hold, this.boom - m.ticks);
        return true;
      }
    }
    return false;
  }
  /** With something in hand: line up, use it, and a moment later the gun is back up. */
  private use(p: Player): K.Control {
    const a = this.act!;
    const h = this.hand;
    const m = this.c.m;
    if (a.done) {
      h.move(h.yaw, h.pitch, 0, 0, 0.5);
      if (m.ticks >= a.done) {
        this.act = null;
        this.swap = G.ticks(0.15);
      }
      return K.IDLE;
    }
    h.move(a.yaw, a.pitch, 0, 0, 0.9);
    if (a.t > 0) {
      a.t--;
      return K.IDLE;
    }
    if (++a.wait > G.ticks(2)) {
      this.act = null;
      return K.IDLE;
    }
    if (Math.abs(spin(a.yaw - h.yaw)) + Math.abs(a.pitch - h.pitch) > 0.04 || p.busy) return K.IDLE;
    // Refused there, they give up on it rather than press again.
    if (a.item === G.SENTRY && !this.c.room(p, h.yaw)) {
      this.act = null;
      return K.IDLE;
    }
    a.done = m.ticks + G.ticks(this.r(0.25, 0.6));
    return { ...K.IDLE, b: K.USE };
  }

  tick(p: Player): K.Control {
    const { c } = this;
    const m = c.m;
    const h = this.hand;
    const b = p.body;
    if (p.life !== this.life) this.begin(p);
    if (!p.alive && this.out !== p.life) {
      // Who did it and from where, and their teammates hear of it.
      const by = p.by && p.by !== p.id ? m.find(p.by) : undefined;
      const from = by ? { x: by.body.x, y: by.body.y, z: by.body.z } : null;
      this.out = p.life;
      this.deaths.push({
        x: b.x,
        y: b.y,
        z: b.z,
        kind: this.plan?.kind ?? null,
        by: by?.id ?? 0,
        from,
        far: from ? Math.hypot(from.x - b.x, from.z - b.z) : 0,
      });
      if (this.deaths.length > 4) this.deaths.shift();
      if (by && m.teams && by.team !== p.team) c.warn(p, by);
      this.mood.out(this.temper, p.splats - this.had);
      if (p.by && p.by !== p.id) this.grudge.set(p.by, (this.grudge.get(p.by) ?? 0) + 1);
      this.gun = this.c.gunFor(p);
    }
    if (!m.phase.is('play') || !p.alive) return K.tidy({ ...K.IDLE, b: K.holding(this.gun), yaw: h.yaw });
    if (!this.feet && c.guide) this.feet = new Feet(c.guide.nav);
    this.mood.tick();
    this.mood.hot = Math.min(1, p.streak / 3);
    if ((m.ticks + this.id * 5) % LOOK === 0) this.look(p);
    if ((m.ticks + this.id * 5) % LOOK === 0) {
      const was = this.errand;
      this.errand = null;
      if (c.guide) this.squeeze(p, was);
      if (!this.errand) {
        const to = c.quest(p);
        if (to) this.errand = { what: 'find', to };
      }
      this.off(was);
    }
    const foe = this.foe ? m.find(this.foe) : undefined;
    const was = h.yaw;
    // Someone close in a fight is no time to be holding anything but the gun.
    const a0 = this.act;
    if (a0 && foe?.alive && !a0.done && (a0.item === G.SENTRY || Math.hypot(foe.body.x - b.x, foe.body.z - b.z) < 12)) {
      this.act = null;
      this.swap = G.ticks(this.r(0.2, 0.45));
    }
    if (this.swap > 0) this.swap--;
    let k: K.Control;
    this.doing =
      this.startle > 0 ? 'flinch' : this.act ? 'use' : foe?.alive ? 'fight' : this.scrap ? 'wreck' : 'wander';
    let w: K.Control | null = null;
    if (this.startle > 0) k = this.flinch(p);
    else if (this.act) {
      k = this.use(p);
      this.still = 0;
      this.was = { ...b };
    } else if (foe?.alive) {
      k = this.fight(p, foe);
      this.still = 0;
      this.was = { ...b };
    } else if (this.scrap && (w = this.wreck(p))) {
      k = w;
      this.still = 0;
      this.was = { ...b };
    } else {
      this.foe = 0;
      if (this.doing === 'wreck') this.doing = 'wander';
      k = this.wander(p);
    }
    // What they meant to do with their feet still holds while they turn.
    const a = spin(h.yaw - was);
    const { side, fwd } = k;
    const hand = this.act ? this.act.item : this.gun;
    return K.tidy({
      b: (k.b & ~K.ITEM) | K.holding(hand),
      side: side * Math.cos(a) + fwd * Math.sin(a),
      fwd: fwd * Math.cos(a) - side * Math.sin(a),
      yaw: h.yaw,
      pitch: h.pitch,
    });
  }
  /**
   * The moment after paint from nowhere: a duck or a jump, a twitch of the hand. Then round to face it, or off to
   * cover.
   */
  private flinch(p: Player): K.Control {
    const t = this.temper;
    const tr = this.trace;
    this.hand.move(this.glanceYaw, this.lookPitch);
    if (--this.startle > 0)
      return { ...K.IDLE, b: t.jumpy > 0.65 ? K.CROUCH : t.jumpy > 0.45 && this.startle === 1 ? K.JUMP : 0 };
    if (tr && this.flee && this.feet) {
      // Behind something, or failing that just away.
      const b = p.body;
      const a = toward(tr, b);
      const g = this.c.guide!;
      const away = nodeAt(g.nav, b.x - Math.sin(a) * 5, b.y, b.z - Math.cos(a) * 5);
      const n = this.c.cover(p, { ...tr, y: tr.y + 0.4 });
      if (n >= 0 || (away >= 0 && g.good[away])) this.feet.goTo(b, n >= 0 ? n : away);
      else this.flee = false;
    }
    if (tr && !this.flee) tr.hold = G.ticks(this.r(0.8, 2));
    return K.IDLE;
  }

  private fight(p: Player, foe: Player): K.Control {
    const { c } = this;
    const m = c.m;
    const s = this.skill;
    const t = this.temper;
    const h = this.hand;
    const b = p.body;
    const o = foe.body;
    if (!this.gone) this.seen++;
    // Which way they think someone is going takes a moment to catch up when that changes.
    const catchUp = 1 / G.ticks(0.15 - 0.08 * t.quick - 0.03 * t.knack);
    this.ev.x += (o.vx - this.ev.x) * catchUp;
    this.ev.z += (o.vz - this.ev.z) * catchUp;
    // Each gun its own lead and drop.
    const gun = G.specOf(p.weapon.gun);
    const sn = p.weapon.gun === G.SNIPER;
    const rpg = p.weapon.gun === G.RPG;
    /** Nothing left to shoot, where paint runs out. */ const dry = !p.weapon.ammo && p.weapon.spare === 0;
    const dx = o.x - b.x;
    const dz = o.z - b.z;
    const d = Math.hypot(dx, dz);
    const up = o.crouch ? 0.7 : 1.05;
    const arc = P.arc(p.weapon.gun, d, o.y + up - eyeOf(b));
    const fly = arc ? arc.t : Math.hypot(d, o.y - b.y) / gun.speed;
    const lead = fly * s.lead;
    let ty = Math.atan2(-(dx + this.ev.x * lead), -(dz + this.ev.z * lead));
    let tp = Math.atan2(o.y + up - eyeOf(b) + (gun.gravity * fly * fly) / 2, Math.max(0.5, d));
    // What is thrown rather than fired goes up first.
    if (arc) tp = arc.pitch;
    // A rocket is lobbed onto their feet, where they will be once it comes down.
    if (rpg) {
      const at = this.lobAt(b, o, s.lead);
      if (at) {
        ty = at.yaw;
        tp = at.pitch;
      }
    }
    // A person can't see where a robot's eyes are, only where its gun goes, so on one the aim comes on more as theirs
    // would.
    const person = !isRobot(foe.id);
    if (this.seen === 1) {
      this.tvy = this.tvp = 0;
      // The first shots are usually off, often past where they meant, and walked on after.
      h.ex += (Math.sign(spin(ty - h.yaw)) || 1) * s.wild * this.r(0.3, 1.8) * (1.3 - t.steady);
      h.ey += s.wild * this.r(-0.6, 0.6);
      // Having looked their way while making them out is having a look, not the gun on them: from there it still has to
      // be brought on.
      if (person && Math.abs(spin(ty - h.yaw)) < 0.15) {
        h.ex += (this.chance(0.5) ? 1 : -1) * this.r(0.15, 0.35);
        h.ey += this.r(-0.08, 0.08);
      }
    } else {
      this.tvy += (spin(ty - this.ty) * 60 - this.tvy) * 0.3;
      this.tvp += ((tp - this.tp) * 60 - this.tvp) * 0.3;
    }
    this.ty = ty;
    this.tp = tp;
    // Better the longer they have been on someone; worse on the move, just turned, or shaken, or on a person having a
    // bad match.
    // Far off, without a scope, more still: someone a long way off is a speck to anyone. With one, a person far off
    // still is.
    const tracked = Math.min(1, this.seen / G.ticks(0.8 + 1.6 * (1 - t.steady)));
    const speed = Math.hypot(b.vx, b.vz) / G.RUN;
    const speck = sn ? (person ? 1 + (Math.max(0, d - SNIPE) / 30) ** 2 : 1) : 1 + (Math.max(0, d - SPECK) / 16) ** 2;
    h.drift(
      s.wild *
        (sn ? 0.25 : 0.42) *
        speck *
        (1.5 - 0.9 * tracked) *
        (1 + 0.8 * speed * (1.2 - t.steady)) *
        (1 + 1.2 * this.mood.shaken + 0.5 * this.mood.tilt) *
        (1 + 0.6 * h.busy),
      0.25 + 0.5 * t.steady,
      c.rnd,
    );
    // A fight they would lose, they may walk away from: reloading, out of paint, outnumbered, or a Sniper with someone
    // close.
    if ((m.ticks + this.id * 5) % LOOK === 0 && !this.duck && this.seen > G.ticks(0.5)) {
      const mates = m.teams
        ? m.players.filter(
            q => q !== p && q.alive && q.team === p.team && Math.hypot(q.body.x - b.x, q.body.z - b.z) < 12,
          ).length
        : 0;
      // Someone who keeps splatting them, the less bold would rather not face.
      const owed = Math.min(3, this.grudge.get(foe.id) ?? 0);
      const bad =
        (p.weapon.reload ? 0.3 : 0) +
        (dry ? 1.5 : 0) +
        Math.max(0, this.many - 1 - mates) * 0.3 +
        (sn && d < 10 ? 0.5 : 0) +
        (owed >= 2 ? 0.15 * owed * (1 - t.bold) : 0);
      if (bad > 0.3 && this.chance((bad - 0.8 * this.daring()) * 0.15)) {
        this.decline(p, foe);
        return K.IDLE;
      }
    }
    // Too far off to shoot back, the less daring get out of it; the rest close in at a run.
    const short = d > G.reachOf(p.weapon.gun) * 0.9;
    if (
      short &&
      (m.ticks + this.id * 5) % LOOK === 0 &&
      !this.duck &&
      !this.errand &&
      this.daring() < 0.5 &&
      this.seen > this.react
    ) {
      this.decline(p, foe);
      return K.IDLE;
    }
    // Someone just behind something, or a fight that drags on, at a good distance for it: a grenade.
    if (
      (m.ticks + this.id * 5) % LOOK === 0 &&
      p.grenades &&
      !this.duck &&
      (this.gone || this.seen > G.ticks(2)) &&
      d > G.BLAST + 2 &&
      d < LOB &&
      this.chance(0.1 + 0.4 * t.grenades) &&
      this.toss(p, o)
    )
      return K.IDLE;
    // About to shoot from afar, the steady stop (and the Sniper always does), crouch if they like, and look down the
    // gun; the rest shoot on the move and miss more.
    const can = this.seen > this.react && !this.hesitate && !p.weapon.reload && !dry && !foe.shield && !this.swap;
    const aiming = can && !short && this.rest < G.ticks(0.3) && this.plant;
    const k = this.footwork(p, foe, d, sn, aiming);
    const follow = (person ? tracked * tracked : tracked) * (0.7 + 0.3 * t.steady);
    const miss = this.warn ? Math.atan2(this.wide, Math.max(1, d)) : 0;
    h.move(ty + miss + h.ex, tp + h.ey, this.tvy * follow, this.tvp * follow);
    const zoom = aiming && (sn || (d > 18 && t.patient > 0.4));
    let buttons = zoom ? K.ZOOM : 0;
    if (can) {
      if (this.rest > 0) {
        this.rest--;
      } else {
        // On, as far as they can tell: tappers wait for it, sprayers don't, and the eager go as it swings on. A Sniper
        // shot is a considered one, still and settled.
        const ey = spin(ty + miss + h.ex - h.yaw);
        const ep = tp + h.ey - h.pitch;
        const on = rpg
          ? clamp(Math.atan2(G.ROCKET_BLAST * 0.4, d), 0.02, 0.2)
          : sn
            ? clamp(Math.atan2(0.25, d), 0.008, 0.05) + (ey * h.vy > 0 ? t.eager * 0.015 : 0)
            : clamp(Math.atan2(0.45, d) * (1 + 2.5 * t.spray) + (gun.fan?.wide ?? 0) * 0.5, 0.025, 0.16) +
              (ey * h.vy > 0 ? t.eager * 0.06 : 0);
        // Planted, they wait for the aim to settle; never in the air, unless very eager.
        const settled = !this.plant || p.weapon.loose <= P.looseOf(b, p.weapon.gun, zoom) * 1.2 + 1e-4;
        const landed = b.ground || t.eager > 0.8;
        const ready = settled && landed && (!sn || tracked > 0.2);
        if (
          ready &&
          Math.abs(ey) < on &&
          Math.abs(ep) < on * 1.3 &&
          d < G.reachOf(p.weapon.gun) * 0.9 &&
          plain(m, p, foe)
        ) {
          if (!this.burst) this.burst = sn || rpg ? 1 : Math.round(this.r(...s.burst));
          buttons |= K.FIRE;
          if (!p.weapon.cool && this.warn) this.warn--;
          if (!p.weapon.cool && !--this.burst) {
            this.rest = sn ? G.ticks(this.r(0.1, 0.7) * (1.5 - t.patient)) : G.ticks(this.r(...s.rest));
            // Patient, careful ones now and then get behind something between bursts, to come back out.
            if (!this.duck && this.chance(0.25 * t.patient * (1 - this.daring()))) this.hide(p, foe, 0);
          }
        }
      }
    }
    // Some top up in a lull; others fire until it runs dry.
    if (this.rest > 0 && t.tidy > 0.6 && p.weapon.ammo <= (sn ? 2 : 5)) buttons |= K.RELOAD;
    return { ...k, b: k.b | buttons };
  }
  /** Behind something close that the foe can't see, then back out to where they were. */
  private hide(p: Player, foe: Player, wait: number) {
    const n = this.feet ? this.c.cover(p, { x: foe.body.x, y: eyeOf(foe.body), z: foe.body.z }) : -1;
    if (n < 0) return;
    this.duck = {
      from: { ...p.body },
      until: this.c.m.ticks + G.ticks(wait + this.r(0.3, 1.2) * (0.5 + this.temper.patient)),
    };
    this.feet!.goTo(p.body, n);
  }
  /** How they move in a fight, which depends on who they are and how it is going. */
  private footwork(p: Player, foe: Player, d: number, sn: boolean, aiming: boolean): K.Control {
    const { c } = this;
    const t = this.temper;
    const s = this.skill;
    const b = p.body;
    const h = this.hand;
    const dare = this.daring();
    const f = this.feet;
    // Running on a step or two after spotting someone.
    if (this.carry > 0 && !this.duck) {
      if (this.hesitate > 0) this.hesitate--;
      if (--this.carry > 0 && f?.ways.length) return f.control(b, h.yaw);
      this.carry = 0;
      f?.stop();
    }
    if (this.hesitate > 0) {
      this.hesitate--;
      return K.IDLE;
    }
    // With something to see to, they shoot on the run.
    const run = this.errand?.to;
    if (run && f) {
      this.duck = null;
      if (f.idle && Math.hypot(run.x - b.x, run.z - b.z) > 1) f.goTo(b, c.node(run));
      if (f.ways.length) return f.control(b, h.yaw);
    }
    // Reloading, the less daring get behind something.
    const reload = p.weapon.reload > 0;
    if (reload && !this.reloading && !this.duck && this.chance(0.3 + 0.65 * (1 - dare)))
      this.hide(p, foe, p.weapon.reload / 60);
    this.reloading = reload;
    if (this.duck && c.m.ticks > this.duck.until && !reload) {
      this.duck = null;
      this.feet?.stop();
    }
    if (this.duck && this.feet?.ways.length) return this.feet.control(b, h.yaw);
    if (this.duck) return { ...K.IDLE, b: t.patient > 0.5 ? K.CROUCH : 0 };
    // A strafe of their own rhythm: the restless change it often, often back the other way; the patient crouch to
    // shoot; and now and then a hop.
    if (--this.seg <= 0) {
      this.seg = G.ticks(this.r(0.25, 1.3) * (1.5 - t.restless));
      const dodge = clamp(s.dodge + 0.3 * this.mood.shaken, 0, 1);
      this.side = this.chance(dodge)
        ? (this.side && this.chance(0.3 + 0.5 * t.restless) ? -Math.sign(this.side) : this.chance(0.5) ? -1 : 1) *
          this.r(0.5, 1)
        : 0;
      this.low =
        !reload && this.chance((this.side ? 0.1 : 0.3) + 0.4 * t.patient * (d > 12 ? 1 : 0.4) - 0.3 * t.restless);
      this.hop = this.chance(0.12 * t.restless * (0.5 + t.bold));
      // Whether they stop to shoot this time: from afar the steady nearly always do, the restless seldom.
      this.plant = sn || (d > CLOSE && this.chance(0.2 + 0.8 * t.steady * (1 - 0.6 * t.restless)));
      // With the Sniper: still to shoot, maybe low, and only a step aside while it cycles.
      if (sn) {
        this.side = p.weapon.cool > 0 && this.chance(dodge * 0.6) ? this.side || (this.chance(0.5) ? -1 : 1) : 0;
        this.low = this.chance(0.25 + 0.6 * t.patient);
        this.hop = false;
      }
      // Crouching only where they would still see over whatever is in front of them.
      const o = foe.body;
      this.stoop =
        !(this.low || t.patient > 0.5) ||
        sees(c.m.world, b.x, eyeOf({ y: b.y, crouch: true }), b.z, o.x, o.y + (o.crouch ? 0.6 : 0.9), o.z);
      if (!this.stoop) this.low = false;
    }
    // Planted to shoot, still; between shots they move.
    if (aiming && !(sn && d < 12)) return { ...K.IDLE, b: (this.low || t.patient > 0.5) && this.stoop ? K.CROUCH : 0 };
    // To where they like to fight from, onto someone who is reloading, and back for a Sniper with anyone close.
    const like = G.specOf(p.weapon.gun).best || (sn ? 24 + 12 * t.range : 10 + 16 * t.range);
    const push = !sn && dare > 0.55 && foe.weapon.reload > 0;
    const back = sn && d < 12;
    let side = this.side;
    let fwd = push
      ? 0.8
      : back || (like > 14 && d < like / 2 && !sn && G.isOdd(p.weapon.gun))
        ? -0.7
        : d > G.reachOf(p.weapon.gun) * 0.9 && !sn
          ? 1
          : d > like + 4 && !sn
            ? 0.6
            : d < 3 + 4 * (1 - dare)
              ? -0.6
              : 0;
    if (c.m.ticks < this.boom) fwd = Math.min(fwd, 0);
    // Not shoulder to shoulder with a teammate.
    const by = c.mates(p).find(o => Math.hypot(o.body.x - b.x, o.body.z - b.z) < 1.5);
    if (by) side = clamp(side - Math.sign(across(b, h.yaw, by.body) || 1) * 0.6, -1, 1);
    const sin = Math.sin(h.yaw);
    const cos = Math.cos(h.yaw);
    // Never off an edge.
    if (!this.c.floor(b, cos * side - sin * fwd, -sin * side - cos * fwd)) {
      this.side = side = -side;
      fwd = 0;
      if (!this.c.floor(b, cos * side, -sin * side)) side = 0;
    }
    let buttons = this.low ? K.CROUCH : 0;
    if (this.hop && b.ground) {
      buttons |= K.JUMP;
      this.hop = false;
    }
    // Feet don't change direction at once: from however they were going, they ease into the new strafe, the restless
    // quicker.
    const now = c.m.ticks;
    if (this.strafed !== now - 1) {
      this.sx = clamp((b.vx * cos - b.vz * sin) / G.RUN, -1, 1);
      this.sz = clamp((-b.vx * sin - b.vz * cos) / G.RUN, -1, 1);
    }
    this.strafed = now;
    const ease = 1 / G.ticks(0.16 - 0.08 * t.restless);
    this.sx += (side - this.sx) * ease;
    this.sz += (fwd - this.sz) * ease;
    if (!this.c.floor(b, cos * this.sx - sin * this.sz, -sin * this.sx - cos * this.sz)) {
      this.sx = side;
      this.sz = fwd;
    }
    return { ...K.IDLE, b: buttons, side: this.sx, fwd: this.sz };
  }

  /** No foe in sight: after someone lost, towards something heard, or about the field, looking about as they go. */
  private wander(p: Player): K.Control {
    // With something to see to, someone lost is no reason to stop. Paint from nowhere they look towards as they go, to
    // see who it is and shoot back on the run.
    const { c } = this;
    const busy = !!this.errand;
    const shot = busy && this.trace?.felt && c.m.ticks - this.trace.at < G.ticks(1.5) ? this.trace : null;
    if (busy) {
      if (!shot) this.last(null);
      this.duck = null;
    }
    const t = this.temper;
    const h = this.hand;
    const b = p.body;
    const f = this.feet;
    const tr = busy ? null : this.trace;
    let buttons = 0;
    let k: K.Control = K.IDLE;
    if (p.weapon.ammo < Math.round(((3 + 15 * t.tidy) * p.weapon.hopper) / 20) && !p.weapon.reload) buttons |= K.RELOAD;
    // A sentry that shot at them: whoever put it there is likely near it.
    if (this.nest && p.grenades && this.chance(0.3 + 0.7 * t.grenades)) this.toss(p, this.nest);
    this.nest = null;
    if (tr && f) {
      // Less and less sure, and then forgotten.
      tr.sure -= 1 / G.ticks(4 + 8 * t.patient);
      const age = Math.min(1.2, (c.m.ticks - tr.at) / 60);
      const guess = { x: tr.x + tr.vx * age, y: tr.y, z: tr.z + tr.vz * age };
      if (tr.sure <= 0) this.last(null);
      else if (tr.hold > 0) {
        tr.hold--;
        this.aimAt(p, tr, 1);
        // Only just after losing them: paint saved up and sent later where they were long ago is wasted, and gives them
        // away.
        if (c.m.ticks - tr.at > G.ticks(PIN)) this.pin = 0;
        if (this.pin > 0 && !tr.felt) {
          this.pin--;
          // Only once the gun is on the spot, and never with a teammate there.
          const on = Math.abs(spin(toward(b, tr) - h.yaw)) < 0.06;
          const mate = c.mates(p).some(o => Math.hypot(o.body.x - tr.x, o.body.z - tr.z) < 3);
          if (on && !mate && !p.weapon.reload && !this.swap && p.weapon.ammo > 2) buttons |= K.FIRE;
        }
        return { ...K.IDLE, b: buttons | (t.patient > 0.6 && !(buttons & K.FIRE) ? K.CROUCH : 0) };
      } else if (this.duck) {
        // Back out to where they ducked from, looking where the foe was.
        if (f.idle && c.m.ticks > this.duck.until && !p.weapon.reload) {
          const back = this.duck.from;
          this.duck = null;
          f.goTo(b, c.node(back));
        }
        k = f.ways.length ? f.control(b, h.yaw) : K.IDLE;
        this.aimAt(p, tr, 1);
        return { ...k, b: k.b | buttons };
      } else if (f.idle && !this.flee && !tr.chased && this.daring() > 0.3 && p.weapon.gun !== G.SNIPER) {
        tr.chased = true;
        f.goTo(b, c.node(guess));
      } else if (f.idle && (this.flee || !tr.chased)) {
        this.flee = false;
        tr.chased = true;
        tr.hold = G.ticks(this.r(0.4, 1.2));
      } else if (f.idle) this.last(null);
      if (this.trace && f.ways.length) {
        if (
          this.nade > 0 &&
          --this.nade % LOOK === 0 &&
          p.grenades &&
          !this.act &&
          Math.hypot(guess.x - b.x, guess.z - b.z) < LOB &&
          this.toss(p, guess)
        ) {
          this.nade = 0;
          return K.IDLE;
        }
        k = f.control(b, h.yaw);
        // Close to where they went, the careful slow down to come round on them with the gun up, rather than walk out
        // in the open.
        const dare = this.daring();
        const care = t.patient + (1 - dare) - 0.7;
        if (!this.flee && care > 0 && Math.hypot(guess.x - b.x, guess.z - b.z) < 8) {
          const slow = clamp(1 - care, 0.4, 1);
          k = { ...k, side: k.side * slow, fwd: k.fwd * slow };
        }
        // Looking where they think the foe is, unless that would mean walking backwards into things, or they are
        // running for it.
        const way = this.heading(p, f) ?? h.yaw;
        if (Math.abs(spin(toward(b, guess) - way)) < 1.6 && !this.flee) this.aimAt(p, guess, 0.8);
        else this.gaze(p, f, way);
        return { ...k, b: k.b | buttons };
      }
    }
    if (f) {
      k = this.roam(p, f);
      if (shot) this.aimAt(p, shot, 0.9);
      else this.gaze(p, f, this.heading(p, f));
    } else {
      h.move(h.yaw, 0, 0, 0, 0.5);
    }
    return { ...k, b: k.b | buttons };
  }
  private aimAt(p: Player, s: Spot, ease: number) {
    const b = p.body;
    this.hand.move(
      toward(b, s),
      Math.atan2(s.y - eyeOf(b), Math.max(0.5, Math.hypot(s.x - b.x, s.z - b.z))),
      0,
      0,
      ease,
    );
  }
  /**
   * Where their head points between fights: mostly along the way, with a look down side passages and behind now and
   * then, round about when stopped, and at anything half seen.
   */
  private gaze(p: Player, f: Feet, way: number | null) {
    const { c } = this;
    const t = this.temper;
    const h = this.hand;
    const b = p.body;
    if (this.peer) return this.aimAt(p, this.peer, 0.8);
    if (this.glance > 0) {
      this.glance--;
      return h.move(this.glanceYaw, this.lookPitch, 0, 0, 0.6);
    }
    if (--this.nextGlance <= 0) {
      this.nextGlance = G.ticks(this.r(2, 5) * (1.4 - 0.5 * t.restless - 0.4 * t.jumpy));
      this.glance = G.ticks(this.r(0.25, 0.6));
      this.lookPitch = this.r(-0.12, 0.06);
      const base = way ?? h.yaw;
      if (this.rumour) this.glanceYaw = toward(b, this.rumour);
      // Behind them now and then.
      else if (this.chance(0.1 + 0.2 * t.jumpy)) {
        this.glanceYaw = base + Math.PI + this.r(-0.5, 0.5);
      } else {
        // A side passage if there is one: somewhere to stand a few steps off that can be seen from here.
        const turn = this.r(1, 1.6) * (this.chance(0.5) ? 1 : -1);
        const g = c.guide!.nav;
        this.glanceYaw = base + this.r(-0.6, 0.6);
        for (const a of [base + turn, base - turn]) {
          const x = b.x - Math.sin(a) * 5;
          const z = b.z - Math.cos(a) * 5;
          const n = nodeAt(g, x, b.y, z, 1);
          if (
            n >= 0 &&
            Math.abs(g.y[n] - b.y) < 1 &&
            sees(c.m.world, b.x, eyeOf(b), b.z, g.x[n], g.y[n] + 1.2, g.z[n])
          ) {
            this.glanceYaw = a;
            break;
          }
        }
      }
      return;
    }
    if (way !== null && !this.shake) {
      // On the move, an eye on the corners ahead, where someone could step out.
      if (--this.cornerAt <= 0) {
        this.cornerAt = G.ticks(this.r(0.4, 0.9));
        this.corner = edge(c.m.world, b.x, eyeOf(b), b.z, way);
      }
      const look = this.corner !== null && Math.abs(spin(this.corner - way)) < 0.9 ? this.corner : way;
      return h.move(look, this.lookPitch * 0.5, 0, 0, 0.8);
    }
    // Stopped: a look one way, then another, or holding a spot, about the way they are watching, and down from up high.
    const face = this.waiting ? (this.plan?.face ?? null) : null;
    if (--this.scan <= 0) {
      this.scan = G.ticks(this.r(0.6, 1.6) * (face === null ? 1 : 1 + t.patient));
      this.glanceYaw = face === null ? h.yaw + this.r(-1.4, 1.4) : face + this.r(-0.6, 0.6) * (1.3 - t.patient);
      this.lookPitch =
        face !== null && b.y - lieAt(c.m.world, b.x, b.z) > 1.3 ? this.r(-0.3, -0.05) : this.r(-0.12, 0.06);
      this.glance = this.scan;
    }
    h.move(h.yaw, this.lookPitch, 0, 0, 0.5);
  }
  /** About the island, towards what was heard. */
  private roam(p: Player, f: Feet): K.Control {
    const b = p.body;
    if (this.shake > 0) {
      this.shake--;
      this.still = 0;
      return { ...K.IDLE, b: this.shake > 30 ? K.JUMP : 0, side: this.side, fwd: 1 };
    }
    if (f.lost) {
      f.lost = false;
      this.push(f);
    }
    // A sentry found is worth going somewhere for at once, wherever they were going (but not every moment when there is
    // nowhere it is allowed).
    const m = this.c.m;
    if (p.sentries && !this.errand && !this.plan?.post && m.ticks > this.mull) {
      this.mull = m.ticks + G.ticks(10);
      const at = this.site(p);
      if (at) {
        this.plan = at;
        this.loiter = 0;
        f.redirect(this.keep(p, this.go(at)));
      }
    }
    if (f.idle) {
      if (this.loiter > 0) {
        this.loiter--;
        return this.stand(p);
      }
      f.goTo(b, this.next(p));
      this.rumour = null;
    }
    // Waiting too long for a way there, somewhere else.
    if (f.wanted >= 0) {
      if (++this.waited > G.ticks(3)) {
        this.waited = 0;
        this.push(f);
      }
    } else {
      this.waited = 0;
    }
    // Not getting anywhere for a while means somewhere else, and at worst a push in any direction.
    if (f.ways.length && ++this.still > G.ticks(2.5)) {
      const went = Math.hypot(b.x - this.was.x, b.y - this.was.y, b.z - this.was.z);
      this.was = { ...b };
      this.still = 0;
      if (went < 0.8) this.push(f, true);
    }
    return f.ways.length ? f.control(b, this.hand.yaw) : K.IDLE;
  }
  /** Standing on purpose. At a spot to hold: which way to watch, and perhaps a sentry to put down facing it. */
  private stand(p: Player): K.Control {
    const pl = this.plan;
    const t = this.temper;
    const sn = p.weapon.gun === G.SNIPER;
    if (!pl || pl.spot < 0 || pl.legs.length) return K.IDLE;
    if (pl.face === null)
      pl.face = outlook(this.c.m.world, p.body.x, eyeOf(p.body), p.body.z, toward(p.body, pl.to), sn ? 45 : 30);
    if (p.sentries && !pl.placed && !this.act) {
      // Where it would go shows before it is put down, so they turn a little either way to find room, keeping what it
      // watches in its arc.
      pl.placed = true;
      const yaw = [0, 0.2, -0.2, 0.33, -0.33].map(o => pl.face! + o).find(y => this.c.room(p, y));
      if (yaw !== undefined && (pl.post || this.chance(0.35 + 0.65 * t.sentries)))
        this.act = { item: G.SENTRY, yaw, pitch: -0.15, t: G.ticks(this.r(0.3, 0.6)), wait: 0, done: 0 };
    }
    return { ...K.IDLE, b: t.patient > 0.55 || (sn && t.patient > 0.3) ? K.CROUCH : 0 };
  }
  /**
   * Where to go when nothing more pressing calls: towards what was heard, or the next step of the plan, or a new plan.
   */
  private next(p: Player): number {
    return this.keep(p, this.whither(p));
  }
  /** Somewhere well inside instead of anywhere the ring will have closed on by the time they could be there. */
  private keep(p: Player, i: number): number {
    const c = this.c;
    const q = c.m.ring;
    if (i < 0) return i;
    const n = c.guide!.nav;
    const b = p.body;
    const trip = Math.hypot(n.x[i] - b.x, n.z[i] - b.z) / G.RUN;
    const o = circleOf(q, c.m.phase.left * TICK - SOON - trip);
    return Math.hypot(n.x[i] - o.x, n.z[i] - o.z) < o.r - 4 ? i : c.within(b, o, this.r(0.5, 0.9));
  }
  private whither(p: Player): number {
    const { c } = this;
    const m = c.m;
    if (this.errand) {
      this.loiter = 0;
      return c.node(this.errand.to);
    }
    if (this.rumour) return c.node(this.rumour);
    let pl = this.plan;
    for (let i = 0; i < 2; i++) {
      if (pl?.legs.length) {
        const n = pl.legs.shift()!;
        if (!pl.legs.length) this.loiter = pl.stay;
        return n;
      }
      if (pl && m.ticks < pl.end) {
        const n = pl.kind === 'mate' ? this.follow(p, pl) : -1;
        if (n >= 0) return n;
      }
      pl = this.plan = this.think(p);
    }
    return c.somewhere(p.body);
  }
  /** The first step of a plan just made. */
  private go(pl: Plan) {
    const n = pl.legs.shift()!;
    if (!pl.legs.length) this.loiter = pl.stay;
    return n;
  }
  /** A plan to put a sentry down where it does most good (plan.ts post), or null. */
  private site(p: Player): Plan | null {
    const { c } = this;
    const tr = c.traffic;
    if (!tr || !c.guide) return null;
    const at = post(
      c.guide,
      p.body,
      (x, z) => tr.at(p.team, x, z),
      (x, z) => !c.crowded(p, x, z),
      c.rnd,
    );
    if (!at) return null;
    return {
      kind: 'hold',
      legs: [at.node],
      spot: at.node,
      stay: G.ticks(this.r(1.5, 3)),
      face: at.yaw,
      end: 0,
      mate: 0,
      to: c.at(at.node),
      placed: false,
      post: true,
    };
  }
  /**
   * A new plan, by who they are and how things are going: what they like, what got them splatted, and what their
   * teammates are already doing.
   */
  private think(p: Player): Plan {
    const { c } = this;
    const m = c.m;
    const t = this.temper;
    const b = p.body;
    const sn = p.weapon.gun === G.SNIPER;
    const d = this.deaths;
    const n = d.length;
    const mates = c.mates(p);
    const taken: Partial<Record<Kind, number>> = {};
    const held: Spot[] = [];
    for (const o of mates) {
      const q = isRobot(o.id) ? c.robot(o).plan : null;
      if (q) {
        taken[q.kind] = (taken[q.kind] ?? 0) + 1;
        if (q.spot >= 0) held.push(c.at(q.spot));
      }
    }
    const burnt = n >= 2 && Math.hypot(d[n - 1].x - d[n - 2].x, d[n - 1].z - d[n - 2].z) < 10 ? d[n - 1].kind : null;
    // Picked off twice from afar by the same one, they go round to them; and anywhere to hold is out of sight of
    // whoever got them last from afar.
    const nest =
      n >= 2 &&
      d[n - 1].by &&
      d[n - 1].by === d[n - 2].by &&
      d[n - 1].far > NEST &&
      d[n - 2].far > NEST &&
      !d[n - 1].met
        ? d[n - 1]
        : null;
    const eye = n && d[n - 1].far > NEST ? d[n - 1].from : null;
    if (nest) nest.met = true;
    const w = weigh(t, this.mood, {
      teams: m.teams,
      sniper: sn,
      sentry: p.sentries > 0,
      dare: this.daring(),
      mate: mates.length > 0,
      person: mates.some(o => !isRobot(o.id)),
      burnt,
      taken,
    });
    // Even someone set in their ways tries something else now and then.
    if (this.plan) w[this.plan.kind] *= 0.6;
    let kind = choose(w, c.rnd);
    if (nest && !sn) kind = 'flank';
    const to = nest?.from && kind === 'flank' ? nest.from : this.front(p);
    const pl: Plan = {
      kind,
      legs: [],
      spot: -1,
      stay: G.ticks(this.r(0.3, 1.5)),
      face: null,
      end: 0,
      mate: 0,
      to,
      placed: false,
    };
    const hold = () => G.ticks(Math.min(HOLD, this.r(3, 9) * (0.5 + t.patient) * (sn ? 1.4 : 1)));
    if (kind === 'push') pl.legs = [c.node(to)];
    else if (kind === 'flank') {
      const via = flank(c.guide!, b, to, this.chance(0.5) ? 1 : -1, c.rnd);
      pl.legs = via >= 0 ? [via, c.node(to)] : [c.node(to)];
    } else if (kind === 'hold') {
      for (let i = 0; i < 3; i++) {
        pl.spot = perch(c.guide!, b, to, t, sn, [...d, ...held], c.rnd, m.teams);
        if (!eye || !sees(m.world, eye.x, eye.y + 1.6, eye.z, c.at(pl.spot).x, c.at(pl.spot).y + 1.2, c.at(pl.spot).z))
          break;
      }
      pl.legs = [pl.spot];
      pl.stay = hold();
    } else if (kind === 'mate') {
      // The nearest, and a person well before a robot.
      let near = Infinity;
      for (const o of mates) {
        const dd = Math.hypot(o.body.x - b.x, o.body.z - b.z) * (isRobot(o.id) ? 1 : 0.2);
        if (dd < near) {
          near = dd;
          pl.mate = o.id;
        }
      }
      pl.end = m.ticks + G.ticks(this.r(10, 25));
    } else {
      pl.legs = [c.somewhere(b)];
      pl.stay = this.chance(0.3 + 0.3 * t.patient) ? G.ticks(this.r(0.3, 1.2)) : 0;
    }
    return pl;
  }
  /**
   * Into the ring before it closes on them. Once on their way they keep on until well in, and a place already chosen
   * does while it is still well inside.
   */
  private squeeze(p: Player, was: { what: string; to: Spot } | null) {
    // Only once it is coming for them, and then no further in than they need: the circles after that are somewhere
    // else.
    const c = this.c;
    const m = c.m;
    const q = m.ring;
    const b = p.body;
    const left = m.phase.left * TICK;
    const o = circleOf(q, left - SOON - Math.max(0, Math.hypot(b.x - q.x, b.z - q.z) - 60) / G.RUN);
    const out = (s: Spot) => Math.hypot(s.x - o.x, s.z - o.z);
    if (out(b) < o.r - 4) return;
    this.errand =
      was?.what === 'ring' && out(was.to) < o.r * 0.95
        ? was
        : { what: 'ring', to: c.at(c.within(b, o, this.r(0.5, 0.85))) };
  }
  private off(was: { what: string; to: Spot } | null) {
    const e = this.errand;
    // Off at once on something new, and again when whoever they are after has got away from where they were headed,
    // without stopping to think which way.
    if (e && (!was || was.what !== e.what || Math.hypot(was.to.x - e.to.x, was.to.z - e.to.z) > 6)) {
      if (this.feet && this.c.guide) this.feet.redirect(this.c.node(e.to));
      this.loiter = 0;
      this.rumour = null;
    } else if (e && was && !this.feet?.idle) e.to = was.to;
  }
  /**
   * Where the other side is likely to be: where they were seen or heard lately, else about the middle of the island, or
   * without sides anywhere.
   */
  private front(p: Player): Spot {
    const { c } = this;
    const m = c.m;
    const fresh = this.intel.filter(s => m.ticks - s.at < G.ticks(25) && !(m.teams && Math.hypot(s.x, s.z) < MIDDLE));
    if (fresh.length && this.chance(0.8)) return fresh[fresh.length - 1 - Math.floor(c.rnd() ** 2 * fresh.length)];
    if (m.teams) {
      c.rnd();
      return { x: this.r(-6, 6), y: 0, z: this.r(-6, 6) };
    }
    return c.at(c.somewhere(p.body));
  }
  /** A few steps behind a teammate and to one side, watching the way they aren't. */
  private follow(p: Player, pl: Plan): number {
    const { c } = this;
    const o = c.m.find(pl.mate);
    if (!o?.alive) return -1;
    const q = o.body;
    const s = this.id % 2 ? 2 : -2;
    const n = c.guide!.nav;
    const a = o.yaw;
    const i = nodeAt(n, q.x + Math.sin(a) * 3 + Math.cos(a) * s, q.y, q.z + Math.cos(a) * 3 - Math.sin(a) * s, 2);
    pl.face = a - Math.sign(s) * 0.9;
    // They stop with them, but keep up while they are on the move.
    const to = i >= 0 && c.guide!.good[i] ? i : c.node(q);
    const b = p.body;
    this.loiter =
      Math.hypot(q.vx, q.vz) < 1 && Math.hypot(n.x[to] - b.x, n.z[to] - b.z) < 3 ? G.ticks(this.r(0.3, 1.2)) : 0;
    return to;
  }
  /** Off in any direction for a moment. `wedged` is in something they may have to jump out of, too. */
  private push(f: Feet, wedged = false) {
    f.stop();
    this.rumour = null;
    this.loiter = 0;
    this.shake = wedged ? 38 : 30;
    this.side = this.r(-1, 1);
    this.glanceYaw = this.hand.yaw + this.r(-Math.PI, Math.PI);
  }
  /** Along the way ahead, or null when not going anywhere. */
  private heading(p: Player, f: Feet): number | null {
    const b = p.body;
    for (const w of f.ways.slice(0, 6)) {
      if (Math.hypot(w.x - b.x, w.z - b.z) > 1.2) return toward(b, w);
    }
    return f.ways.length || this.shake ? this.hand.yaw : null;
  }
}
