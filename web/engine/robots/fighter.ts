// A robot in a fight, and just after one: aiming, dodging, hiding, throwing things, backing out, and going after
// whoever got away. Who a robot is decides how it does each.
// A game's own robot carries this on. `move` is the heart of a tick: whatever is most pressing decides what they do.
import { angle as spin, clamp } from '../../kit/math.ts';
import { isRobot } from '../../kit/robots.ts';
import { eyeOf, type Body } from '../body.ts';
import { CROUCH, IDLE, JUMP, type Control } from '../control.ts';
import { ticks } from '../numbers.ts';
import type { Sentry } from '../thrown.ts';
import type { Bearing } from './aim.ts';
import { lobbedAt, stillAt, straightAt } from './bearings.ts';
import { Feet } from './feet.ts';
import { isFloor } from './ground.ts';
import type { Trace } from './memory.ts';
import { LOOK } from './noticing.ts';
import { HOLD } from './rover.ts';
import { Scout } from './scout.ts';
import type { Someone } from './someone.ts';
import { across, apart, spotOf, toward, type Spot } from './spots.ts';
import { CLOSE } from './strafe.ts';

/** Seconds after losing someone that they may still keep paint going where they were. */
const PIN = 1.8;
/** Metres within which someone is too near to be holding anything but a gun, and too near for a scope. */
const TOO_NEAR = 12;
/** The share of how far a gun's balls carry within which they fire it. */
const SURE = 0.9;

/** Which part of a tick decided their last move. */
export type Doing = 'flinch' | 'use' | 'fight' | 'wreck' | 'wander' | 'fly';

export abstract class Fighter<P extends Someone, Kind extends string> extends Scout<P, Kind> {
  doing: Doing = 'wander';
  private out = -1;
  /** How many they had put out when this life began. */
  private had = 0;
  /** Ticks they keep running on after spotting someone, before stopping to fight. */
  private carry = 0;
  /** Ticks left of keeping paint going where someone just went out of sight. */
  private pin = 0;
  private reloading = false;
  /** When they last told their teammates about each foe. */
  private readonly called = new Map<number, number>();

  /** The gun to come in with, or to have next: `by` is who just put them out. */
  protected abstract pick(p: P, by: P | undefined): number;
  /** How far a ball may stray once they have stood as they do for a while. */
  protected abstract looseAt(p: P, zoom: boolean): number;
  /** A tick about the field with nobody to fight, on their feet. */
  protected abstract roam(p: P, feet: Feet): Control;

  // What a game's own robot may do otherwise.
  /** How much easier they go on someone, from 0 to 1. */
  protected easeOn(_foe: P) {
    return 0;
  }
  /** What they are about matters more than their own life: they take on anyone, and don't back off or hide. */
  protected get brave() {
    return false;
  }
  override daring() {
    const dare = super.daring();
    return this.brave ? Math.max(0.9, dare) : dare;
  }
  /** Where to keep going in a fight with someone `d` metres off, shooting on the run. */
  protected goal(_p: P, _d: number): Spot | null {
    return this.errand?.to ?? null;
  }
  /** Whether they are free to go after someone who got away. */
  protected get hunts() {
    return true;
  }
  /** Where they are is worth holding through a reload, rather than back out and give it up. */
  protected standsFast(_p: P) {
    return false;
  }
  /** How likely a look round is to be behind them. */
  protected behind(_p: P) {
    return 0.1 + 0.2 * this.temper.jumpy;
  }
  /** Which way to point the gun at someone `d` metres off, or at something that stands still. */
  protected bearing({ body: b, weapon }: P, o: Body, d: number): Bearing {
    const arms = this.arms(weapon.gun);
    const { lead } = this.skill;
    const lobbed = arms.least ? lobbedAt(b, o, this.aim.going, lead, arms) : null;
    return lobbed ?? straightAt(b, o, d, this.aim.going, lead, arms);
  }
  protected bearingOn({ body, weapon }: P, s: Spot, d: number) {
    return stillAt(body, s, d, this.arms(weapon.gun));
  }
  /** What their part in the match is, for `facts`. */
  protected part(): { role?: string; with?: number } {
    return {};
  }

  /**
   * What they are about, for the match's journal. `mind` is what they decided, and a change to it is worth a line; the
   * rest is how they feel and what they think they know, which changes all the time.
   */
  facts() {
    const { errand, memory, mood, plan, pocket } = this;
    const { rumour, trace } = memory;
    return {
      mind: {
        doing: this.doing,
        plan: plan?.kind ?? null,
        foe: this.foe || null,
        errand: errand?.what ?? null,
        ...this.part(),
        ...(plan && { to: placeOf(plan.to), holding: this.waiting }),
        ...(this.doing === 'flinch' && { flee: this.flee }),
        ...(this.scrap && { sentry: this.scrap }),
        ...(pocket.item !== null && { item: pocket.item }),
        ...(this.duck && { ducking: true }),
      },
      feel: {
        daring: cents(super.daring()),
        shaken: cents(mood.shaken),
        sore: cents(mood.sore),
        hot: cents(mood.hot),
        tilt: cents(mood.tilt),
        ...(trace && { chasing: { id: trace.id, at: placeOf(trace), sure: cents(trace.sure), felt: !!trace.felt } }),
        ...(rumour && { rumour: placeOf(rumour) }),
        ...(this.many && { seen: this.many }),
        ...(this.nest && { sentry: true }),
      },
    };
  }

  /** Before anything else each tick: a life that begins or ends. False if there is nothing to do in this one. */
  protected wake(p: P) {
    const { m, ground } = this.crew;
    if (p.life !== this.life) this.begin(p);
    if (!p.alive && this.out !== p.life) this.fall(p);
    if (!m.phase.is('play') || !p.alive) return false;
    if (!this.feet && ground) this.feet = new Feet(ground.guide.nav);
    this.mood.tick();
    this.mood.hot = Math.min(1, p.streak / 3);
    return true;
  }
  /** A new life. `fell` is that the last one ended by being put out. */
  protected begin(p: P, fell = this.life >= 1) {
    const { memory, mood } = this;
    const by = this.life >= 1 ? this.crew.m.find(p.by) : undefined;
    if (fell) {
      mood.sore = 1;
      mood.by = p.by;
    }
    mood.shaken = 0;
    this.life = p.life;
    this.had = p.splats;
    this.hand.reset(p.yaw);
    this.strafe.begin();
    this.gaze.begin();
    this.aim.begin();
    this.pocket.begin();
    this.progress.start(p.body);
    this.after(null);
    this.noticing.clear();
    memory.rumour = memory.lost = null;
    memory.shy.id = 0;
    this.carry = this.pin = this.shake = this.loiter = this.startle = 0;
    this.foe = this.many = this.nade = this.scrap = 0;
    this.duck = this.plan = this.nest = this.errand = null;
    this.reloading = false;
    this.feet?.stop();
    // While out they watched whoever put them out, so they know where that one is.
    if (by?.alive && by !== p) this.note(by.body);
  }
  /** Put out: who did it and from where, and their teammates hear of it. */
  private fall(p: P) {
    const { crew, memory, mood } = this;
    const b = p.body;
    const by = p.by && p.by !== p.id ? crew.m.find(p.by) : undefined;
    const from = by ? spotOf(by.body) : null;
    this.out = p.life;
    memory.died({ ...spotOf(b), kind: this.plan?.kind ?? null, by: by?.id ?? 0, from, far: from ? apart(from, b) : 0 });
    if (by && crew.m.teams && by.team !== p.team) crew.warn(p, by);
    mood.out(this.temper, p.splats - this.had);
    if (p.by && p.by !== p.id) memory.blame(p.by);
    this.gun = this.pick(p, by);
  }

  /** What is in hand: something to throw or put down, or their gun. */
  protected get inHand() {
    return this.pocket.item ?? this.gun;
  }
  /** What they do this tick, by whatever is most pressing. */
  protected move(p: P): Control {
    const { hand, pocket } = this;
    const foe = this.foe ? this.crew.m.find(this.foe) : undefined;
    const was = hand.yaw;
    // Someone close in a fight is no time to be holding anything but the gun.
    if (foe?.alive && pocket.item !== null && !pocket.isUsed) {
      if (pocket.item === this.kit.sentry || apart(foe.body, p.body) < TOO_NEAR)
        pocket.putAway(this.dice.ticks(0.2, 0.45));
    }
    pocket.tick();
    const k = this.decide(p, foe?.alive ? foe : null);
    // What they meant to do with their feet still holds while they turn.
    const turned = spin(hand.yaw - was);
    const sin = Math.sin(turned);
    const cos = Math.cos(turned);
    return {
      b: k.b,
      side: k.side * cos + k.fwd * sin,
      fwd: k.fwd * cos - k.side * sin,
      yaw: hand.yaw,
      pitch: hand.pitch,
    };
  }
  private decide(p: P, foe: P | null): Control {
    if (this.startle > 0) {
      this.doing = 'flinch';
      return this.flinch(p);
    }
    let k: Control | null = null;
    if (this.pocket.item !== null) {
      this.doing = 'use';
      k = this.use(p);
    } else if (foe) {
      this.doing = 'fight';
      k = this.fight(p, foe);
    } else if (this.scrap) {
      this.doing = 'wreck';
      k = this.wreck(p);
    }
    if (k) {
      this.progress.reset(p.body);
      return k;
    }
    this.foe = 0;
    this.doing = 'wander';
    return this.wander(p);
  }
  private use(p: P): Control {
    const { crew, kit, pocket } = this;
    const may = (item: number, yaw: number) => item !== kit.sentry || crew.room(p, yaw);
    return pocket.use(crew.m.ticks, p.busy > 0, may) ? { ...IDLE, b: kit.use } : IDLE;
  }

  /**
   * The moment after paint from nowhere: a duck or a jump, a twitch of the hand. Then round to face it, or off to
   * cover.
   */
  private flinch(p: P): Control {
    const { feet, memory, temper: t } = this;
    const { trace } = memory;
    this.gaze.flinch();
    if (--this.startle > 0) {
      if (t.jumpy > 0.65) return { ...IDLE, b: CROUCH };
      return { ...IDLE, b: t.jumpy > 0.45 && this.startle === 1 ? JUMP : 0 };
    }
    if (!trace) return IDLE;
    // Behind something, or failing that just away.
    if (this.flee && feet) this.flee = this.retreat(p, feet, trace, trace.y + 0.4, 5);
    if (!this.flee) trace.hold = this.dice.ticks(0.8, 2);
    return IDLE;
  }
  /** Off behind something that hides them from an eye `eye` high at `from`, or just `far` metres away from there. */
  private retreat(p: P, feet: Feet, from: Spot, eye: number, far: number) {
    const { ground } = this;
    const b = p.body;
    const away = ground.away(b, toward(from, b), far);
    const cover = ground.cover(b, { x: from.x, y: eye, z: from.z });
    if (cover < 0 && away < 0) return false;
    feet.goTo(b, cover >= 0 ? cover : away);
    return true;
  }

  protected engage(p: P, foe: P) {
    const { dice, feet, plan, temper: t } = this;
    const b = p.body;
    const known = this.takeOn(p, foe, this.easeOn(foe));
    this.pin = 0;
    this.note(foe.body);
    this.call(p, foe);
    // Holding a spot, they go back to it after.
    if (plan && plan.spot >= 0 && !plan.legs.length && this.loiter > 0) {
      plan.legs = [plan.spot];
      plan.stay = Math.min(this.loiter, ticks(HOLD / 2));
    }
    this.loiter = 0;
    if (this.duck || !feet) return;
    const moving = feet.ways.length > 0 && Math.hypot(b.vx, b.vz) > 2;
    const isSeen = Math.abs(spin(foe.yaw - toward(foe.body, b))) < 0.5;
    this.carry = 0;
    // Caught in the open from afar by someone looking their way, the careful make for cover. The rest run on a few
    // steps before they stop to fight, as people do, rather than stop dead.
    const caught = !known && isSeen && apart(foe.body, b) > CLOSE && !this.errand && !this.brave;
    if (caught && dice.chance(0.45 * (1 - this.daring()) * (0.4 + t.patient))) {
      feet.stop();
      this.hide(p, foe, 0);
    } else if (moving && !this.errand) this.carry = dice.ticks(0.15, 0.45, 0.6 + t.restless);
    else feet.stop();
  }
  /** Tells teammates in earshot where someone is, now and then rather than every moment. */
  private call(p: P, foe: P) {
    const { m } = this.crew;
    if (!m.teams || m.ticks - (this.called.get(foe.id) ?? -Infinity) < ticks(4)) return;
    this.called.set(foe.id, m.ticks);
    this.crew.call(p, foe, this.many === 1);
  }
  /**
   * Out of sight: they think on where someone was going, sometimes wrongly, and first watch the spot for a moment,
   * longer if patient.
   */
  protected lose(p: P, foe: P) {
    const { aim, dice, memory, temper: t } = this;
    const { going } = aim;
    const { x, y, z } = foe.body;
    const now = this.crew.m.ticks;
    const wrong = dice.chance(0.3 - 0.12 * t.knack) ? -1 : 1;
    memory.lost = { id: foe.id, seen: aim.seen, at: now };
    aim.gone = 0;
    this.noticing.remember(foe.id);
    this.note(foe.body);
    const wait = this.duck ? 0 : ticks(dice.between(0.4, 1.6) * (0.5 + t.patient) * (1.4 - this.daring()));
    const hold = Math.max(this.boom - now, wait);
    const at = { x, y: y + 1.2, z, vx: going.x * wrong, vz: going.z * wrong };
    this.after({ id: foe.id, ...at, at: now, sure: 1, hold, chased: false });
    if (!this.duck) this.feet?.stop();
    // The trigger-happy keep some paint going where they went, to keep their head down.
    const pins = !this.duck && !this.scoped(p) && p.weapon.ammo > 4;
    this.pin = pins && dice.chance(0.1 + 0.6 * t.spray * (0.4 + t.bold)) ? dice.ticks(0.4, 1.1) : 0;
    // Just round a corner is where a grenade goes, and if that is too far, once they have gone after them a way.
    if (!p.grenades || this.pocket.item !== null || this.duck || !dice.chance(0.15 + 0.7 * t.grenades)) return;
    const round = { x: x + going.x * 0.4, y, z: z + going.z * 0.4 };
    if (!this.toss(p, round) && this.isPastThrow(p.body, round)) this.nade = ticks(4);
  }
  /**
   * Walks away from a fight they don't fancy: behind something or just away, and not to take it up again for a few
   * seconds unless pressed.
   */
  private decline(p: P, foe: P) {
    const { memory, feet } = this;
    const { x, y, z } = foe.body;
    const now = this.crew.m.ticks;
    memory.shy = { id: foe.id, until: now + this.dice.ticks(2.5, 5) };
    this.foe = 0;
    this.aim.drop();
    this.flee = true;
    this.duck = null;
    this.note(foe.body);
    this.after({ id: foe.id, x, y: y + 1.2, z, vx: 0, vz: 0, at: now, sure: 0.7, hold: 0, chased: true });
    if (feet && !this.retreat(p, feet, foe.body, eyeOf(foe.body), 7)) feet.stop();
  }

  private fight(p: P, foe: P): Control {
    const { aim, dice, pocket, strafe, temper: t } = this;
    const b = p.body;
    const o = foe.body;
    const { weapon } = p;
    const arms = this.arms(weapon.gun);
    const { scoped } = arms;
    const d = apart(o, b);
    const person = !isRobot(foe.id);
    const dry = !weapon.ammo && weapon.spare === 0;
    aim.follow(o);
    aim.bring(this.bearing(p, o, d), person);
    aim.wander(b, d, { scoped, person, ease: this.easeOn(foe) }, this.mood);
    const isFar = d > arms.reach * SURE;
    if (this.looking && !this.duck && (this.backsOut(p, foe, d, { dry, isFar }) || this.throwsAt(p, foe, d)))
      return IDLE;
    // About to shoot from afar, the steady stop (and always with a scope), crouch if they like, and look down the gun;
    // the rest shoot on the move and miss more.
    const ready = aim.seen > aim.react && !aim.hesitate && !weapon.reload && !dry;
    const can = ready && !foe.shield && !pocket.isSwapping;
    const aiming = can && !isFar && aim.rest < ticks(0.3) && strafe.planted;
    const k = this.footwork(p, foe, d, aiming);
    const off = aim.move(d, person);
    const zoom = aiming && (scoped || (d > 18 && t.patient > 0.4));
    let buttons = zoom ? this.kit.zoom : 0;
    if (can && aim.rest > 0) aim.rest--;
    else if (
      can &&
      this.isSettled(p, zoom) &&
      aim.isOn(off, d, arms) &&
      !isFarOff(d, arms.reach) &&
      this.plain(p, foe)
    ) {
      buttons |= this.kit.fire;
      // Patient, careful ones now and then get behind something between bursts, to come back out.
      const isDone = aim.pull(!weapon.cool, arms);
      if (isDone && !this.duck && dice.chance(0.25 * t.patient * (1 - this.daring()))) this.hide(p, foe, 0);
    }
    // Some top up in a lull; others fire until it runs dry.
    if (aim.rest > 0 && t.tidy > 0.6 && weapon.ammo <= (scoped ? 2 : 5)) buttons |= this.kit.reload;
    return { ...k, b: k.b | buttons };
  }
  /** Planted, they wait for the aim to settle; never in the air, unless very eager. */
  private isSettled(p: P, zoom: boolean) {
    if (this.strafe.planted && p.weapon.loose > this.looseAt(p, zoom) * 1.2 + 1e-4) return false;
    if (!p.body.ground && this.temper.eager <= 0.8) return false;
    return !this.scoped(p) || this.aim.tracked > 0.2;
  }
  /** Gets out of a fight they would lose, or in which they are too far off to shoot back. */
  private backsOut(p: P, foe: P, d: number, { dry, isFar }: { dry: boolean; isFar: boolean }) {
    const { aim, dice } = this;
    const loses = aim.seen > ticks(0.5) ? this.oddsAgainst(p, foe, d, dry) : 0;
    if (loses > 0.3 && !this.brave && dice.chance((loses - 0.8 * this.daring()) * 0.15)) this.decline(p, foe);
    // Too far off to shoot back, the less daring get out of it; the rest close in at a run.
    else if (isFar && !this.errand && this.daring() < 0.5 && aim.seen > aim.react) this.decline(p, foe);
    else return false;
    return true;
  }
  /** Reloading, out of paint, outnumbered, with a scope and someone close, or against someone who keeps winning. */
  private oddsAgainst(p: P, foe: P, d: number, dry: boolean) {
    const owed = Math.min(3, this.memory.owed(foe.id));
    const by = this.crew.mates(p).filter(o => apart(o.body, p.body) < 12).length;
    return (
      (p.weapon.reload ? 0.3 : 0) +
      (dry ? 1.5 : 0) +
      Math.max(0, this.many - 1 - by) * 0.3 +
      (this.scoped(p) && d < 10 ? 0.5 : 0) +
      (owed >= 2 ? 0.15 * owed * (1 - this.temper.bold) : 0)
    );
  }
  /** Someone just behind something, or a fight that drags on, at a good distance for it: a grenade. */
  private throwsAt(p: P, foe: P, d: number) {
    const { aim } = this;
    if (!p.grenades || (!aim.gone && aim.seen <= ticks(2)) || d <= this.kit.toss.blast + 2) return false;
    if (this.isPastThrow(p.body, foe.body)) return false;
    return this.dice.chance(0.1 + 0.4 * this.temper.grenades) && this.toss(p, foe.body);
  }
  /** Behind something close that the foe can't see, then back out to where they were. */
  private hide(p: P, foe: P, wait: number) {
    if (!this.feet) return;
    const { x, z } = foe.body;
    const node = this.ground.cover(p.body, { x, y: eyeOf(foe.body), z });
    if (node < 0) return;
    const long = wait + this.dice.between(0.3, 1.2) * (0.5 + this.temper.patient);
    this.duck = { from: spotOf(p.body), until: this.crew.m.ticks + ticks(long) };
    this.feet.goTo(p.body, node);
  }

  /** How they move in a fight, which depends on who they are and how it is going. */
  private footwork(p: P, foe: P, d: number, aiming: boolean): Control {
    const { aim, feet, hand, strafe, temper: t } = this;
    const { m } = this.crew;
    const b = p.body;
    const scoped = this.scoped(p);
    // Running on a step or two after spotting someone.
    if (this.carry > 0 && !this.duck) {
      if (aim.hesitate > 0) aim.hesitate--;
      if (--this.carry > 0 && feet?.ways.length) return feet.control(b, hand.yaw);
      this.carry = 0;
      feet?.stop();
    }
    if (aim.hesitate > 0) {
      aim.hesitate--;
      return IDLE;
    }
    const run = this.goal(p, d);
    if (run && feet) {
      this.duck = null;
      if (feet.idle && apart(run, b) > 1) feet.goTo(b, this.ground.node(run));
      if (feet.ways.length) return feet.control(b, hand.yaw);
    }
    if (this.standsFast(p)) return { ...IDLE, b: CROUCH };
    this.takeCover(p, foe);
    if (this.duck && feet?.ways.length) return feet.control(b, hand.yaw);
    if (this.duck) return { ...IDLE, b: t.patient > 0.5 ? CROUCH : 0 };
    const { cool, reload } = p.weapon;
    const how = { scoped, cool, reloading: reload > 0, shaken: this.mood.shaken, hurried: this.brave };
    strafe.think(b, m.world, { foe: foe.body, d, ...how });
    // Planted to shoot, still; between shots they move.
    if (aiming && !(scoped && d < TOO_NEAR)) return strafe.stand();
    let { side } = strafe;
    let fwd = this.stride(p, foe, d);
    if (m.ticks < this.boom) fwd = Math.min(fwd, 0);
    // Not shoulder to shoulder with a teammate.
    const by = this.crew.mates(p).find(o => apart(o.body, b) < 1.5);
    if (by) side = clamp(side - Math.sign(across(b, hand.yaw, by.body) || 1) * 0.6, -1, 1);
    return strafe.step(b, hand.yaw, m.ticks, { side, fwd }, (x, z) => isFloor(m.world, b, x, z));
  }
  /** Reloading, the less daring get behind something, until that is done and it is time to come back out. */
  private takeCover(p: P, foe: P) {
    const { reload } = p.weapon;
    if (reload && !this.reloading && !this.duck && this.dice.chance(0.3 + 0.65 * (1 - this.daring())))
      this.hide(p, foe, reload / 60);
    this.reloading = reload > 0;
    if (!this.duck || this.crew.m.ticks <= this.duck.until || reload) return;
    this.duck = null;
    this.feet?.stop();
  }
  /** Ahead to where they like to fight from, onto someone who is reloading, or back, from -1 to 1. */
  private stride(p: P, foe: P, d: number) {
    const { range } = this.temper;
    const { scoped, best, reach } = this.arms(p.weapon.gun);
    if (scoped) return d < TOO_NEAR ? -0.7 : 0;
    const dare = this.daring();
    const like = best || 10 + 16 * range;
    if (dare > 0.55 && foe.weapon.reload > 0) return 0.8;
    if (best > 14 && d < best / 2) return -0.7;
    if (isFarOff(d, reach)) return 1;
    if (d > like + 4) return 0.6;
    return d < 3 + 4 * (1 - dare) ? -0.6 : 0;
  }

  /**
   * Breaking a sentry: from outside where it can shoot them if they can, so first out of its reach or its arc, still
   * facing it; then still, and paint on it. Null once they give up on it, as it is broken, out of sight a while or too
   * far.
   */
  private wreck(p: P): Control | null {
    const { hand, kit } = this;
    const { m } = this.crew;
    const { weapon, body: b } = p;
    const thing = this.targets(p).find(s => s.id === this.scrap);
    const d = thing ? apart(thing, b) : Infinity;
    if (!thing || m.ticks - this.scrapSeen > ticks(2) || d > this.arms(weapon.gun).reach * 0.85) {
      this.scrap = 0;
      return null;
    }
    const { yaw, pitch, lobbed } = this.bearingOn(p, thing, d);
    hand.move(yaw, pitch);
    const sentry = m.sentries.find(s => s.id === this.scrap);
    const back = this.outOfArc(p, sentry, d);
    if (back) return back;
    let buttons = weapon.ammo === 0 && !weapon.reload ? kit.reload : 0;
    const wide = lobbed ? 0.02 : 0;
    const on =
      Math.abs(spin(yaw - hand.yaw)) < Math.max(0.01 + wide, Math.atan2(0.3, d)) &&
      Math.abs(pitch - hand.pitch) < Math.max(0.015 + wide, Math.atan2(0.4, d));
    if (on && !weapon.reload && !this.pocket.isSwapping && weapon.ammo > 0 && b.ground) buttons |= kit.fire;
    return { ...IDLE, b: buttons | (this.temper.patient > 0.5 ? CROUCH : 0) };
  }
  /** In a sentry's arc and near enough to be shot: back out of it, sideways and away, still facing it. */
  private outOfArc(p: P, s: Sentry | undefined, d: number): Control | null {
    const { feet, ground } = this;
    const { arc, range } = this.kit.turret;
    const b = p.body;
    const inArc = !!s && Math.abs(spin(s.yaw - toward(s, b))) < arc * 1.6;
    if (!s || !inArc || d >= range + 2 || !feet || !ground) {
      feet?.stop();
      return null;
    }
    const yaw = s.yaw + (this.id % 2 ? 1 : -1) * arc * 3;
    const far = range + 5;
    if (feet.idle) feet.goTo(b, ground.node({ x: s.x - Math.sin(yaw) * far, y: b.y, z: s.z - Math.cos(yaw) * far }));
    return feet.ways.length ? feet.control(b, this.hand.yaw) : null;
  }

  /** No foe in sight: after someone lost, towards something heard, or about the field, looking about as they go. */
  private wander(p: P): Control {
    const { dice, feet, kit, memory, temper: t } = this;
    const { trace } = memory;
    const { weapon } = p;
    // With something to see to, someone lost is no reason to stop. Paint from nowhere they look towards as they go, to
    // see who it is and shoot back on the run.
    const shot = this.busy && trace?.felt && this.crew.m.ticks - trace.at < ticks(1.5) ? trace : null;
    if (this.busy) {
      if (!shot) this.after(null);
      this.duck = null;
    }
    const isLow = weapon.ammo < Math.round(((3 + 15 * t.tidy) * weapon.hopper) / 20) && !weapon.reload;
    const buttons = isLow ? kit.reload : 0;
    // A sentry that shot at them: whoever put it there is likely near it.
    if (this.nest && p.grenades && dice.chance(0.3 + 0.7 * t.grenades)) this.toss(p, this.nest);
    this.nest = null;
    const chasing = !this.busy && memory.trace && feet ? this.pursue(p, feet, memory.trace, buttons) : null;
    if (chasing) return chasing;
    const k = this.goAbout(p, shot);
    return { ...k, b: k.b | buttons };
  }
  /** About the field, looking at whoever just shot them if there is someone. */
  protected goAbout(p: P, shot: Spot | null): Control {
    const { feet, gaze, hand } = this;
    if (!feet) {
      hand.move(hand.yaw, 0, 0, 0, 0.5);
      return IDLE;
    }
    const k = this.roam(p, feet);
    if (shot) gaze.at(p.body, shot, 0.9);
    else this.lookAbout(p, this.heading(p.body, feet));
    return k;
  }
  private lookAbout(p: P, way: number | null) {
    const { noticing, memory } = this;
    this.gaze.wander(p.body, this.crew.m.world, this.ground.guide.nav, {
      peer: noticing.peer,
      way,
      rumour: memory.rumour,
      face: this.waiting ? (this.plan?.face ?? null) : null,
      behind: this.behind(p),
      shaking: this.shake > 0,
    });
  }
  /** After someone lost, as long as they are sure enough of where that one went. Null once there is no more to it. */
  private pursue(p: P, feet: Feet, trace: Trace, buttons: number): Control | null {
    const { dice, temper: t } = this;
    const b = p.body;
    const now = this.crew.m.ticks;
    // Less and less sure, and then forgotten.
    trace.sure -= 1 / ticks(4 + 8 * t.patient);
    const age = Math.min(1.2, (now - trace.at) / 60);
    const guess = { x: trace.x + trace.vx * age, y: trace.y, z: trace.z + trace.vz * age };
    if (trace.sure <= 0) this.after(null);
    else if (trace.hold > 0) return this.holdOn(p, trace, buttons);
    else if (this.duck) return this.comeOut(p, feet, trace, buttons);
    else if (feet.idle && !this.flee && !trace.chased && this.hunts && this.daring() > 0.3 && !this.scoped(p)) {
      trace.chased = true;
      feet.goTo(b, this.ground.node(guess));
    } else if (feet.idle && (this.flee || !trace.chased)) {
      this.flee = false;
      trace.chased = true;
      trace.hold = dice.ticks(0.4, 1.2);
    } else if (feet.idle) this.after(null);
    return this.memory.trace && feet.ways.length ? this.closeIn(p, feet, guess, buttons) : null;
  }
  /** Watching where someone went, and maybe keeping paint going there, to keep their head down. */
  private holdOn(p: P, trace: Trace, buttons: number): Control {
    const { hand, kit } = this;
    const { weapon, body: b } = p;
    let fires = false;
    trace.hold--;
    this.gaze.at(b, trace, 1);
    // Only just after losing them: paint saved up and sent later where they were long ago is wasted, and gives them
    // away.
    if (this.crew.m.ticks - trace.at > ticks(PIN)) this.pin = 0;
    if (this.pin > 0 && !trace.felt) {
      this.pin--;
      // Only once the gun is on the spot, and never with a teammate there.
      const on = Math.abs(spin(toward(b, trace) - hand.yaw)) < 0.06;
      const isFree = on && !this.crew.mates(p).some(o => apart(o.body, trace) < 3);
      fires = isFree && !weapon.reload && !this.pocket.isSwapping && weapon.ammo > 2;
    }
    if (fires) return { ...IDLE, b: buttons | kit.fire };
    return { ...IDLE, b: buttons | (this.temper.patient > 0.6 ? CROUCH : 0) };
  }
  /** Back out to where they ducked from, looking where the foe was. */
  private comeOut(p: P, feet: Feet, trace: Trace, buttons: number): Control {
    const { from, until } = this.duck!;
    if (feet.idle && this.crew.m.ticks > until && !p.weapon.reload) {
      this.duck = null;
      feet.goTo(p.body, this.ground.node(from));
    }
    const k = feet.ways.length ? feet.control(p.body, this.hand.yaw) : IDLE;
    this.gaze.at(p.body, trace, 1);
    return { ...k, b: k.b | buttons };
  }
  /** On the way to where they think someone went. */
  private closeIn(p: P, feet: Feet, guess: Spot, buttons: number): Control {
    const { hand } = this;
    const b = p.body;
    const d = apart(guess, b);
    if (this.nade > 0 && --this.nade % LOOK === 0 && p.grenades && this.pocket.item === null) {
      if (!this.isPastThrow(b, guess) && this.toss(p, guess)) {
        this.nade = 0;
        return IDLE;
      }
    }
    let k = feet.control(b, hand.yaw);
    // Close to where they went, the careful slow down to come round on them with the gun up, rather than walk out in
    // the open.
    const care = this.temper.patient + (1 - this.daring()) - 0.7;
    if (!this.flee && care > 0 && d < 8) {
      const slow = clamp(1 - care, 0.4, 1);
      k = { ...k, side: k.side * slow, fwd: k.fwd * slow };
    }
    // Looking where they think the foe is, unless that would mean walking backwards into things, or they are running
    // for it.
    const way = this.heading(b, feet) ?? hand.yaw;
    if (Math.abs(spin(toward(b, guess) - way)) < 1.6 && !this.flee) this.gaze.at(b, guess, 0.8);
    else this.lookAbout(p, way);
    return { ...k, b: k.b | buttons };
  }
}

const isFarOff = (d: number, reach: number) => d > reach * SURE;
const cents = (n: number) => Math.round(n * 100) / 100;
const placeOf = ({ x, y, z }: Spot) => [cents(x), cents(y), cents(z)];
