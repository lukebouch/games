// Robots that play like people: they move with the same physics, see only what is in front of them and not behind a
// wall, and take time to turn, notice and aim. How they do all that is the engine's (engine/robots/). This is what
// there is to do on the island: the ring, things to find, and odd guns. What there is to find is chosen for them by the
// match (finds.ts).
import { isRobot } from '../../../kit/robots.ts';
import type { Body } from '../../../engine/body.ts';
import { IDLE, tidy, type Control } from '../../../engine/control.ts';
import type { Arms } from '../../../engine/robots/aim.ts';
import { middleOf, stillAt, THING_UP, yawAhead } from '../../../engine/robots/bearings.ts';
import type { Feet } from '../../../engine/robots/feet.ts';
import { Fighter } from '../../../engine/robots/fighter.ts';
import { choose, planOf, WAYS, type Plan, type Way } from '../../../engine/robots/plans.ts';
import type { Errand, Kit } from '../../../engine/robots/rover.ts';
import type { Seen } from '../../../engine/robots/scout.ts';
import { apart, spotOf, toward, type Spot } from '../../../engine/robots/spots.ts';
import { eyeOf } from '../../../engine/body.ts';
import { arc, looseOf } from '../fight/guns.ts';
import { FIRE, holding, RELOAD, USE, ZOOM } from '../fight/messages.ts';
import * as G from '../fight/numbers.ts';
import type { Player } from '../fight/players.ts';
import { GRENADES, SENTRIES } from '../fight/thrown.ts';
import { jumper } from '../parts.ts';
import { isUp } from '../rescue/server.ts';
import type { Crew } from './crew.ts';
import { weigh } from './plan.ts';
import { plain } from './sight.ts';

/** Metres round the middle of the island in which robots on sides don't go looking for the other side, or hold a spot. */
const MIDDLE = 25;
const CENTRE = 30;
/** How many metres further off someone who is down seems to whoever may shoot at them, as they can do no harm. */
const HARMLESS = 25;
/** Down, how near a friend they stop crawling, for that one to dry them off. */
const REACHED = 2.5;

const KIT: Kit = {
  fire: FIRE,
  reload: RELOAD,
  use: USE,
  zoom: ZOOM,
  grenade: G.GRENADE,
  sentry: G.SENTRY,
  toss: GRENADES,
  turret: SENTRIES,
};
/** Each gun as robots fight with it, worked out the first time one is met. */
const arms = new Map<G.Gun, Arms>();
function armsOf(gun: G.Gun): Arms {
  const { speed, gravity, best, fan, quiet } = G.specOf(gun);
  const isRocket = gun === G.RPG;
  return {
    scoped: gun === G.SNIPER,
    blast: isRocket ? G.ROCKET_BLAST : 0,
    least: isRocket ? G.ROCKET_PITCH : 0,
    reach: G.reachOf(gun),
    best,
    fan: fan?.wide ?? 0,
    speed,
    gravity,
    quiet: !!quiet,
  };
}

export class Robot extends Fighter<Player, Way> {
  declare protected readonly crew: Crew;
  declare gun: G.Gun;
  /** Whether they were down at the last tick. */
  private isDown = false;
  /** Of those who are down, whom they leave be, as of which time that one went down. */
  private readonly left = new Map<number, { downs: number; spares: boolean }>();
  /** Someone down whom they watch, for whoever comes to help. */
  private bait: Player | null = null;
  constructor(crew: Crew, id: number, team: number) {
    super(crew, KIT, id, team);
  }

  tick(p: Player): Control {
    if (!this.wake(p)) return tidy({ ...IDLE, b: holding(this.gun), yaw: this.hand.yaw });
    const isDown = !!jumper(p).floored;
    if (isDown !== this.isDown) this.takeStock(p, isDown);
    if (this.looking && isDown) this.seekHelp(p);
    else if (this.looking) {
      this.look(p);
      this.seeTo(p);
    }
    const k = this.move(p);
    return tidy({ ...k, b: k.b | holding(this.inHand as G.Item) });
  }
  protected override begin(p: Player) {
    super.begin(p);
    this.gun = this.pick(p);
  }
  protected pick(p: Player): G.Gun {
    return this.crew.gunFor(p);
  }

  protected arms(gun: G.Gun) {
    let known = arms.get(gun);
    if (!known) arms.set(gun, (known = armsOf(gun)));
    return known;
  }
  protected looseAt({ body, weapon }: Player, zoom: boolean) {
    return looseOf(body, weapon.gun, zoom);
  }
  protected plain(p: Player, o: Player) {
    return plain(this.crew.m, p, o);
  }
  protected override get sight() {
    return this.crew.keen() * this.skill.far;
  }
  /** Sentries, and whatever else a match has for them to break. */
  protected override targets(p: Player) {
    const { m } = this.crew;
    return [...m.sentries, ...m.baits(p)];
  }
  protected override inView(p: Player, x: number, y: number, z: number) {
    const b = p.body;
    return super.inView(p, x, y, z) && !this.crew.m.veils(b.x, eyeOf(b), b.z, x, y, z);
  }
  /** Whoever is down can wait. */
  protected override distanceTo(p: Player, { o, d }: Seen<Player>) {
    if (!jumper(o).floored) return d;
    return this.leaves(p, o) ? Infinity : d + HARMLESS;
  }
  /**
   * Whether they leave someone who is down be, which they make up their mind about once each time. The patient then lie
   * in wait there.
   */
  private leaves(p: Player, o: Player) {
    const { dice, temper } = this;
    let mind = this.left.get(o.id);
    if (mind?.downs === o.downs) return mind.spares;
    mind = { downs: o.downs, spares: dice.chance(0.35 + 0.5 * temper.patient) };
    this.left.set(o.id, mind);
    if (mind.spares && !this.errand && dice.chance(temper.patient * (this.scoped(p) ? 1 : 0.7))) {
      this.bait = o;
      this.plan = null;
      this.loiter = 0;
      this.feet?.stop();
    }
    return mind.spares;
  }
  /** What is thrown rather than fired goes up first. */
  protected override bearing(p: Player, o: Body, d: number) {
    const { gun } = p.weapon;
    const lobbed = arc(gun, d, middleOf(o) - eyeOf(p.body));
    if (!lobbed) return super.bearing(p, o, d);
    return { yaw: yawAhead(p.body, o, this.aim.going, lobbed.t * this.skill.lead), pitch: lobbed.pitch };
  }
  protected override bearingOn(p: Player, s: Spot, d: number) {
    const { gun } = p.weapon;
    const lobbed = arc(gun, d, s.y + THING_UP - eyeOf(p.body));
    if (!lobbed) return stillAt(p.body, s, d, this.arms(gun));
    return { yaw: toward(p.body, s), pitch: lobbed.pitch, lobbed: false };
  }

  /** About the island, towards what was heard. */
  protected roam(p: Player, feet: Feet): Control {
    const shaking = this.shakeLoose(feet);
    if (shaking) return shaking;
    if (this.isDown) {
      if (this.errand && feet.idle) feet.goTo(p.body, this.ground.node(this.errand.to));
      return this.walk(p.body, feet);
    }
    this.seekPost(p, feet);
    if (feet.idle) {
      if (this.loiter > 0) {
        this.loiter--;
        return this.stand(p);
      }
      feet.goTo(p.body, this.next(p));
      this.memory.rumour = null;
    }
    return this.walk(p.body, feet);
  }
  /** Standing on purpose. At a spot to hold: which way to watch, and perhaps a sentry to put down facing it. */
  private stand(p: Player): Control {
    const { plan } = this;
    if (!plan || plan.spot < 0 || plan.legs.length) return IDLE;
    plan.face ??= this.lookOut(p, plan);
    this.placeSentry(p, plan, () => !!plan.post || this.dice.chance(0.35 + 0.65 * this.temper.sentries));
    return this.still(p);
  }
  /** Somewhere well inside instead of anywhere the ring will have closed on by the time they could be there. */
  protected keep(p: Player, node: number): number {
    if (node < 0) return node;
    const ground = this.crew.ground!;
    const at = ground.at(node);
    const ring = this.crew.ringSoon(apart(at, p.body) / G.RUN);
    return apart(at, ring) < ring.r - 4 ? node : ground.within(p.body, ring, this.dice.between(0.5, 0.9));
  }
  /** Towards what was heard, or the next step of the plan, or a new plan. */
  protected whither(p: Player): number {
    const { ground, memory } = this;
    if (this.errand) {
      this.loiter = 0;
      return ground.node(this.errand.to);
    }
    if (memory.rumour) return ground.node(memory.rumour);
    let { plan } = this;
    for (let i = 0; i < 2; i++) {
      if (plan?.legs.length) return this.stepOf(plan);
      const goes = plan?.kind === 'mate' && this.crew.m.ticks < plan.end;
      const node = plan && goes ? this.follow(p, plan) : -1;
      if (node >= 0) return node;
      plan = this.plan = this.think(p);
    }
    return ground.somewhere(p.body);
  }
  /**
   * A new plan, by who they are and how things are going: what they like, what got them splatted, and what their
   * teammates are already doing.
   */
  private think(p: Player): Plan<Way> {
    const { crew, dice, memory } = this;
    const { split: teams } = crew.m;
    const mates = crew.mates(p);
    const { taken, held } = this.survey(mates);
    const { nest, burnt } = memory;
    const bait = this.baited();
    if (nest) nest.met = true;
    const scoped = this.scoped(p);
    const likes = weigh(this.temper, this.mood, {
      ...{ teams, scoped, sentry: p.sentries > 0, dare: this.daring(), burnt, taken },
      ...{ mate: mates.length > 0, person: mates.some(o => !isRobot(o.id)) },
    });
    // Even someone set in their ways tries something else now and then.
    if (this.plan) likes[this.plan.kind] *= 0.6;
    let kind = choose(WAYS, likes, dice.rnd);
    // Picked off twice from afar by the same one, they go round to them.
    if (nest && !scoped) kind = 'flank';
    if (bait) kind = 'hold';
    const to = bait ?? (nest?.from && kind === 'flank' ? nest.from : this.front(p));
    const plan = planOf<Way>(kind, to, dice.ticks(0.3, 1.5));
    // On sides, not right in the middle of the island.
    this.workOut(p, plan, held, teams ? (x, z) => (Math.hypot(x, z) < CENTRE ? 20 : 0) : undefined);
    return plan;
  }
  /**
   * Where the other side is likely to be: where they were seen or heard lately, else about the middle of the island, or
   * without sides anywhere.
   */
  private front(p: Player): Spot {
    const { crew, dice, ground } = this;
    const { m } = crew;
    const fresh = this.memory.fresh(m.ticks).filter(s => !(m.split && Math.hypot(s.x, s.z) < MIDDLE));
    if (fresh.length && dice.chance(0.8)) return fresh[fresh.length - 1 - Math.floor(dice.rnd() ** 2 * fresh.length)];
    if (!m.split) return ground.at(ground.somewhere(p.body));
    dice.rnd();
    return { x: dice.between(-6, 6), y: 0, z: dice.between(-6, 6) };
  }

  /** Where whoever they watch lies, as long as they do. */
  private baited(): Spot | null {
    const { bait } = this;
    if (bait && bait.alive && jumper(bait).floored) return spotOf(bait.body);
    this.bait = null;
    return null;
  }

  /** They have just gone down, or are up again: either way all they were about is off, but for who did it. */
  private takeStock(p: Player, isDown: boolean) {
    this.isDown = isDown;
    this.foe = this.scrap = this.nade = this.loiter = this.startle = 0;
    this.duck = this.plan = this.errand = this.bait = null;
    this.after(null);
    this.pocket.begin();
    this.feet?.stop();
    if (!isDown) return;
    this.mood.sore = 1;
    this.mood.by = p.by;
  }
  /** Down, they crawl out of the ring's way, or else to the nearest friend who may help. */
  private seekHelp(p: Player) {
    if (!this.crew.ground) return;
    const was = this.errand;
    const far = (o: Player) => apart(o.body, p.body);
    const [friend] = this.crew
      .mates(p)
      .filter(isUp)
      .sort((a, b) => far(a) - far(b));
    this.errand = this.intoRing(p);
    if (!this.errand && friend && far(friend) > REACHED) this.errand = { what: 'help', to: spotOf(friend.body) };
    this.setOff(was);
    if (!this.errand) this.feet?.stop();
  }
  /** Looks to the ring, and then to what there is to find. */
  private seeTo(p: Player) {
    const was = this.errand;
    this.errand = this.crew.ground ? this.intoRing(p) : null;
    if (!this.errand) {
      const to = this.crew.quest(p);
      if (to) this.errand = { what: 'find', to };
    }
    this.setOff(was);
  }
  /**
   * Into the ring before it closes on them. Once on their way they keep on until well in, and a place already chosen
   * does while it is still well inside.
   */
  private intoRing(p: Player): Errand | null {
    const { crew, errand } = this;
    const { ring } = crew.m;
    // Only once it is coming for them, and then no further in than they need: the circles after that are somewhere else.
    const soon = crew.ringSoon(Math.max(0, apart(p.body, ring) - 60) / G.RUN);
    if (apart(p.body, soon) < soon.r - 4) return null;
    if (errand?.what === 'ring' && apart(errand.to, soon) < soon.r * 0.95) return errand;
    const ground = crew.ground!;
    return { what: 'ring', to: ground.at(ground.within(p.body, soon, this.dice.between(0.5, 0.85))) };
  }
}
