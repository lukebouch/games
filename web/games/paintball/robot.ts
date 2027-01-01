// Robots that play like people: they move with the same physics, see only what is in front of them and not behind a
// wall, and take time to turn, notice and aim. How they do all that is the engine's (engine/robots/). This is what
// there is to do in these matches: the hill, the flags, the ring and a round's point, the guns there are, and the dark.
// What a side's robots share is in crew.ts, and their raid in raid.ts.
import { angle, clamp } from '../../kit/math.ts';
import { isRobot } from '../../kit/robots.ts';
import type { Body } from '../../engine/body.ts';
import { IDLE, tidy, type Control } from '../../engine/control.ts';
import type { Arms } from '../../engine/robots/aim.ts';
import { nodeAt } from '../../engine/nav.ts';
import type { Feet } from '../../engine/robots/feet.ts';
import { Fighter } from '../../engine/robots/fighter.ts';
import { flank } from '../../engine/robots/places.ts';
import { choose, planOf, type Plan as AnyPlan } from '../../engine/robots/plans.ts';
import type { Kit } from '../../engine/robots/rover.ts';
import { amid, type Seen } from '../../engine/robots/scout.ts';
import { apart, spotOf, toward, type Spot } from '../../engine/robots/spots.ts';
import { inZone } from '../../engine/world.ts';
import { touches } from './brush.ts';
import type { Crew } from './crew.ts';
import { Wings } from './flying.ts';
import { GRENADES, SENTRIES } from './gear.ts';
import type { Player } from './match.ts';
import { defenseAt } from './maps/defense.ts';
import type { Assignment } from './orders.ts';
import { camp, KINDS, open, overlook, trespass, weigh, type Kind } from './plan.ts';
import { looseOf } from './physics.ts';
import { bright, FIRE, holding, LIGHT, RELOAD, MELEE, USE, ZOOM } from './protocol.ts';
import { rescueFor } from './freeze.ts';
import { flagErrand, Muster, type Role } from './raid.ts';
import * as G from './rules.ts';
import { plain, visible } from './sight.ts';

export { SKILLS } from '../../engine/robots/temper.ts';
export { HOLD } from '../../engine/robots/rover.ts';

/** Metres round the other side's way in that robots keep out of in a battle between sides. */
const SPAWN = 25;
/**
 * Outs past splats that a person can be down before robots go easier on them, and how many more until they are as easy
 * as they get.
 */
const DOWN = 4;
const DOWN_MOST = 10;
/**
 * How much easier robots go on a person who keeps being splatted, from 0 to 1: one having a bad match gets a little
 * longer to see them coming.
 */
export const easeOn = (o: Player) => (isRobot(o.id) ? 0 : clamp((o.outs - o.splats - DOWN) / DOWN_MOST, 0, 1));
/** Half of how wide they see at night through the Sniper's scope. */
const NARROW = 0.16;
/** How long they keep to a plan with no end of its own, in seconds. */
const LONG = [20, 45] as const;
/** What they stay a while for once they are there, of all that won't wait. */
const STAYS: ReadonlySet<string> = new Set(['wait', 'cover', 'contest']);
/** Metres off that a raid may start to go round by the quieter way. */
const ROUND = 40;

/** How likely each skill is to use the brush on someone who gets within so many metres, and how near it does so. */
const SLAPS = [0.12, 0.45, 0.7];
const NEAR = 4;
const SLAP = 1.6;

export type Plan = AnyPlan<Kind>;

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
/** Each gun, as robots fight with it. */
const ARMS: readonly Arms[] = G.GUNS.map(({ speed, gravity }, i) => {
  const gun = i as G.Gun;
  return {
    scoped: gun === G.SNIPER,
    blast: 0,
    least: 0,
    reach: G.reachOf(gun),
    best: 0,
    fan: 0,
    speed,
    gravity,
    quiet: false,
  };
});

export class Robot extends Fighter<Player, Kind> {
  declare protected readonly crew: Crew;
  declare gun: G.Gun;
  /** Their part in their side's raid, from the crew, or null to do as they like. */
  role: Role | null = null;
  /** What a person told them to do, once they have had time to take that in. */
  private job: Assignment | null = null;
  /** In a round, where they came in, as the door or window they are to cover, and which way to look. */
  private opening: (Spot & { yaw: number }) | null = null;
  private readonly muster = new Muster();
  private readonly wings: Wings;
  /** Whether they would have their flashlight on, and ticks until they think again about that. */
  private torch = false;
  private dwell = 0;
  /** Whether they mean to use the brush on the foe who is near, once that is decided. */
  private slaps: boolean | null = null;
  constructor(crew: Crew, id: number, team: number) {
    super(crew, KIT, id, team);
    this.wings = new Wings(crew.m, this.hand, this.dice, this.temper.restless);
  }

  tick(p: Player): Control {
    const { m } = this.crew;
    if (!this.wake(p)) return tidy({ ...IDLE, b: holding(this.gun), yaw: this.hand.yaw });
    if (!m.exploring && this.looking) this.look(p);
    this.seeToPoint();
    if (this.looking) {
      if (m.teams) this.takeUp(p);
      if (m.flags || m.ring || m.freezeTag) this.seeTo(p);
    }
    const fights = !!m.find(this.foe)?.alive;
    const k = this.move(p);
    if (m.freezeTag && !this.job && m.players.some(o => o.ice?.by === p.id)) {
      k.side = 0;
      k.fwd = 0;
    }
    return tidy({
      ...k,
      b:
        k.b |
        holding(this.inHand as G.Item) |
        this.light(fights) |
        (this.crew.m.settings.melee === 1 ? this.slap(p) : this.slosh(p)),
    });
  }
  /** Their bucket, at whoever they are fighting right in front of them. */
  private slosh(p: Player) {
    const { m } = this.crew;
    const foe = this.doing === 'fight' && !p.weapon.slosh ? m.find(this.foe) : undefined;
    if (!foe?.alive || foe.shield || apart(foe.body, p.body) > G.SLOSH_NEAR) return 0;
    if (Math.abs(foe.body.y - p.body.y) > 1.5) return 0;
    const isFacing = Math.abs(angle(toward(p.body, foe.body) - this.hand.yaw)) < 0.35;
    return isFacing && this.dice.chance(G.SLOSH_ODDS[m.settings.skill]) ? MELEE : 0;
  }
  /** A swipe of the brush at a foe right in front of them, for those who think of it. */
  private slap(p: Player) {
    const { aim, crew, hand, pocket } = this;
    const { m } = crew;
    const foe = m.find(this.foe);
    if (!foe?.alive || apart(foe.body, p.body) > NEAR) {
      this.slaps = null;
      return 0;
    }
    this.slaps ??= this.dice.chance(SLAPS[m.settings.skill]);
    const isReady = aim.seen > aim.react && !aim.hesitate && !p.weapon.swing && pocket.item === null;
    if (!this.slaps || !isReady || foe.shield) return 0;
    return touches(m.world, p.body, hand, foe.body, SLAP) ? MELEE : 0;
  }
  /** At night, a light in a fight, and to see who is there when someone is half seen, heard or just lost. */
  private light(fights: boolean) {
    if (!this.crew.m.night) return 0;
    // Otherwise only now and then, as a light is seen from far off.
    if (--this.dwell <= 0) {
      this.dwell = this.dice.ticks(3, 8);
      this.torch = this.dice.chance(0.45 - 0.35 * this.temper.patient);
    }
    // With the Sniper the scope does for a fight, or holding a spot.
    if (this.gun === G.SNIPER && (fights || this.waiting)) return 0;
    const seeks = !!(this.memory.trace || this.noticing.peer || this.memory.rumour);
    // Going for the flag or with whoever is, or holding a spot, they keep dark, so as not to be seen coming or waiting.
    const shines = fights || seeks || (this.torch && !this.brave && !this.waiting);
    return shines ? LIGHT | bright(G.LEVEL) : 0;
  }

  protected override begin(p: Player) {
    const { m } = this.crew;
    const { round } = m;
    const by = this.life >= 1 ? m.find(p.by) : undefined;
    // Keep the opening post across lives. Reinforcements enter away from the point.
    if (!round || p.team === round.attack) this.opening = null;
    else if (m.phase.is('ready')) this.opening = { ...spotOf(p.body), yaw: p.yaw };
    else this.opening ??= { ...m.world.zone, yaw: p.yaw };
    this.job = null;
    // A new round also starts a life, without a splatter.
    super.begin(p, this.life >= 1 && !(round && m.phase.is('ready')));
    this.role = null;
    this.muster.begin();
    this.wings.fold();
    // Later lives choose while out, since only a base lets them change once they are back.
    if (p.life <= 1) this.gun = this.pick(p, by);
  }
  /**
   * The Sniper for those who like it, more on open maps, and more after being picked off from afar. The Pistol for the
   * bold and restless, who would rather be quick, less on open maps, and the Machine Gun for the patient who like to
   * spray, who don't mind being slow.
   */
  protected pick(p: Player, by: Player | undefined): G.Gun {
    const { crew, dice, temper: t } = this;
    if (crew.arms) return crew.arms(p);
    const last = this.memory.deaths.at(-1);
    const isOpen = crew.guide ? open(crew.guide) : 0.5;
    const far = !!by && !!last && (by.weapon.gun === G.SNIPER || apart(by.body, last) > 30);
    const snipes = clamp(1.6 * (t.range - 0.6), 0, 0.5) * (0.4 + 0.6 * isOpen) + (far ? 0.15 * t.range : 0);
    if (dice.chance(snipes)) return G.SNIPER;
    if (dice.chance(clamp(0.4 * (t.bold + t.restless) - 0.25, 0, 0.4) * clamp(1.3 - isOpen, 0.3, 1))) return G.PISTOL;
    return dice.rnd() < clamp(0.5 * (t.spray + t.patient) - 0.3, 0, 0.3) ? G.MACHINE : G.RIFLE;
  }

  protected arms(gun: number) {
    return ARMS[gun];
  }
  protected looseAt({ body, weapon }: Player, zoom: boolean) {
    return looseOf(body, weapon.gun, zoom);
  }
  protected plain(p: Player, o: Player) {
    return plain(this.crew.m, p, o);
  }
  /** At night the Sniper's scope sees in the dark: holding a spot they look through it, and at whoever they are on. */
  protected override isLit(p: Player, o: Player, off: number, far: number) {
    if (p.weapon.gun === G.SNIPER && off < NARROW && (this.waiting || this.foe === o.id)) return true;
    return apart(o.body, p.body) < visible(this.crew.m, p, o, far);
  }
  protected override easeOn(foe: Player) {
    return easeOn(foe);
  }
  protected override part() {
    const { role } = this;
    return role ? { role: role.kind, ...(role.with && { with: role.with }) } : {};
  }
  /**
   * Going for the flag, or with whoever has it or is going for it: they take on anyone, and don't back off or hide, as
   * the raid matters more than their own life.
   */
  protected override get brave() {
    return this.role?.kind === 'escort' || this.role?.kind === 'lead';
  }
  /** With a flag to see to, or going for one. */
  protected override get busy() {
    return !!this.errand || this.role?.kind === 'lead';
  }
  protected override get ordered() {
    return !!this.job;
  }
  protected override get mayHunt() {
    return !this.opening && !this.role && this.plan?.kind !== 'hold';
  }
  /** On a point the other side is taking. */
  protected override standsFast({ body: { x, y, z } }: Player) {
    return this.errand?.what === 'contest' && inZone(this.crew.m.world.zone, x, y, z);
  }
  protected override get hunts() {
    return (!this.role || this.role.kind === 'guard') && !this.crew.m.onHill;
  }
  /** Often with the flag, as whoever wants it back comes from behind. */
  protected override behind(p: Player) {
    return this.crew.m.flags?.held(p) ? 0.5 : super.behind(p);
  }
  /** Who they are keeping alive, if anyone. */
  private ward(): Player | undefined {
    if (this.job && isWith(this.job)) return this.job.by;
    return this.role?.kind === 'escort' ? this.crew.m.find(this.role.with) : undefined;
  }

  protected override distanceTo(p: Player, { o, d, aimed, facing }: Seen<Player>) {
    const { flags } = this.crew.m;
    // Going for the flag, they don't give themselves away firing at anyone far off who isn't onto them: the flag is the
    // point, not a fight.
    if (this.role?.kind === 'lead' && !flags?.held(p) && d > 25 && !aimed && facing > 0.5) return Infinity;
    const ward = this.ward();
    const threatens = ward?.alive && apart(o.body, ward.body) < 20;
    return d - (threatens ? 8 : 0) - (flags?.list[p.team].by === o.id ? 40 : 0);
  }
  /** A knot of them on the hill is what a grenade is for, too. */
  protected override breakUp(p: Player, seen: readonly Player[]) {
    const { onHill, world } = this.crew.m;
    const isOn = ({ x, y, z }: Body) => inZone(world.zone, x, y, z);
    const crowd = onHill ? seen.filter(o => isOn(o.body)) : [];
    const may = crowd.length >= 2 && p.grenades && this.pocket.item === null && !isOn(p.body);
    if (may && this.dice.chance(0.1 + 0.4 * this.temper.grenades)) this.toss(p, amid(crowd, crowd.at(-1)!.body.y));
    else super.breakUp(p, seen);
  }
  /**
   * With a part in a raid, on to the flag, at anyone not close, or after whoever they go with once that one is getting
   * away, rather than be left behind.
   */
  protected override goal(p: Player, d: number): Spot | null {
    if (this.errand) return this.errand.to;
    const { role, plan } = this;
    const { flags } = this.crew.m;
    if (role?.kind === 'lead' && d > 8 && flags) {
      // The way round they chose, not straight through whoever is in the way.
      const via = plan?.kind === 'raid' ? plan.via : undefined;
      return via && apart(via, p.body) > 10 ? via : flags.list[1 - p.team];
    }
    const ward = this.ward();
    return ward?.alive && apart(ward.body, p.body) > 12 ? ward.body : null;
  }

  protected override goAbout(p: Player, shot: Spot | null): Control {
    const { feet, wings } = this;
    if (!feet || shot || !(wings.isOut || this.takesOff(p, feet))) return super.goAbout(p, shot);
    this.doing = 'fly';
    this.progress.reset(p.body);
    const clear = () => !this.pocket.isSwapping && !this.crew.mates(p).some(o => apart(o.body, p.body) < 3);
    const k = wings.fly(p.body, clear);
    if (k) return k;
    // Down again, they walk on from there.
    this.doing = 'wander';
    feet.again(p.body);
    return IDLE;
  }
  private takesOff(p: Player, feet: Feet) {
    const to = feet.ways.at(-1);
    return !!to && feet.wanted < 0 && this.shake <= 0 && this.wings.takesOff(p, to);
  }

  /** About the field, towards what was heard, or to the hill. */
  protected roam(p: Player, feet: Feet): Control {
    const b = p.body;
    const shaking = this.shakeLoose(feet);
    if (shaking) return shaking;
    if (this.waitsForRaid(p)) {
      if (feet.ways.length) feet.stop();
      this.progress.rest();
      return this.stand(p);
    }
    if (!this.crew.m.onHill && !this.job) this.seekPost(p, feet);
    if (feet.idle) {
      if (this.loiter > 0) {
        this.loiter--;
        return this.stand(p);
      }
      feet.goTo(b, this.next(p));
      this.memory.rumour = null;
    }
    this.keepUp(p, feet);
    return this.walk(b, feet);
  }
  /**
   * Going with someone who has got well away from where they were making for, after them again at once, on the move.
   */
  private keepUp(p: Player, feet: Feet) {
    const ward = this.ward();
    const to = feet.ways.at(-1);
    if (!ward?.alive || this.plan?.kind !== 'mate' || !to || feet.wanted >= 0) return;
    if (apart(ward.body, p.body) > 15 && apart(ward.body, to) > 10) feet.redirect(this.follow(p, this.plan));
  }
  /** Leading a raid, whether to wait where they are for those going with them to catch up. */
  private waitsForRaid(p: Player): boolean {
    const { crew, muster } = this;
    const { flags } = crew.m;
    if (this.role?.kind !== 'lead' || !flags || flags.held(p) || this.errand) {
      muster.rest();
      return false;
    }
    const flag = flags.list[1 - p.team];
    const party = crew.mates(p).filter(o => isRobot(o.id) && crew.robot(o).role?.with === p.id);
    if (!muster.waits(p.body, { home: flags.stands[p.team], flag }, party)) return false;
    if (this.plan) this.plan.face = toward(p.body, flag);
    return true;
  }
  /** Standing on purpose. At a spot to hold: which way to watch, and perhaps a sentry to put down facing it. */
  private stand(p: Player): Control {
    const { plan } = this;
    const { onHill, world } = this.crew.m;
    if (!plan || plan.spot < 0 || plan.legs.length) return IDLE;
    plan.face ??= plan.kind === 'watch' ? toward(p.body, world.zone) : this.lookOut(p, plan);
    const may = () => onHill || !!plan.post || this.dice.chance(0.35 + 0.65 * this.temper.sentries);
    // No room for one at all, on the hill modes they look for another spot.
    if (!this.placeSentry(p, plan, may) && onHill) this.loiter = 0;
    return this.still(p);
  }

  /**
   * In Elimination, somewhere well inside instead of anywhere the ring will have closed on by the time they could be
   * there, or the way in from there goes out of it.
   */
  protected keep(p: Player, node: number): number {
    const { crew } = this;
    const { ground } = crew;
    if (!crew.m.ring || node < 0) return node;
    const safe = crew.safeOut(apart(ground!.at(node), p.body) / G.RUN);
    if (ground!.outward(node) < safe - 4) return node;
    if (this.plan?.spot === node) this.plan.spot = -1;
    return ground!.inward(p.body, safe * this.dice.between(0.3, 0.6));
  }
  /** Towards what was heard, or the next step of the plan, or a new plan. */
  protected whither(p: Player): number {
    const { crew, errand, memory } = this;
    const ground = crew.ground!;
    const { m } = crew;
    if (errand) {
      this.loiter = STAYS.has(errand.what) ? G.ticks(1) : 0;
      return ground.node(errand.to);
    }
    if (memory.rumour && !this.opening && !this.job) return ground.node(memory.rumour);
    let { plan } = this;
    // On the hill modes a sentry in hand is worth a rethink, to somewhere looking onto the hill, but not every moment
    // when there is nowhere it is allowed.
    if (!this.job && p.sentries && !plan?.post && m.ticks > this.mull && m.onHill) {
      this.mull = m.ticks + G.ticks(10);
      if (plan && plan.spot < 0) plan = null;
    }
    for (let i = 0; i < 2; i++) {
      if (plan?.legs.length) return this.stepOf(plan);
      const node = plan && m.ticks < plan.end ? this.goOn(p, plan) : -1;
      if (node >= 0) return node;
      plan = this.plan = this.think(p);
    }
    return ground.somewhere(p.body);
  }
  /** Where a plan without an end of its own goes next, or -1. */
  private goOn(p: Player, plan: Plan) {
    const { m, ground } = this.crew;
    if (plan.kind === 'hill') {
      this.loiter = this.dice.ticks(1, 3);
      return ground!.hill();
    }
    if (plan.kind === 'raid') return ground!.node(m.flags!.list[1 - p.team]);
    return plan.kind === 'mate' ? this.follow(p, plan) : -1;
  }
  /**
   * Not for whoever is going for the flag or keeping alive whoever has it. In Capture the Flag a sentry may watch their
   * own flag, which the other side has to come to.
   */
  protected override postPlan(p: Player) {
    const { flags } = this.crew.m;
    const { role } = this;
    const ward = this.ward();
    if (role?.kind === 'lead' || (ward && flags?.held(ward))) return null;
    return super.postPlan(p, flags && (!role || role.kind === 'guard') ? [flags.stands[p.team]] : []);
  }

  /**
   * A new plan, by who they are and how things are going: what they like, what got them splatted, and what their
   * teammates are already doing.
   */
  private think(p: Player): Plan {
    const { crew, dice, job, memory, opening } = this;
    if (job) return this.planJob(p, job);
    const { m } = crew;
    const mates = crew.mates(p);
    const { taken, held } = this.survey(mates);
    // Picked off twice from afar by the same one, they go round to them.
    const { nest } = memory;
    const kind = this.kindOf(p, mates, taken, !!nest);
    if (nest) nest.met = true;
    // Keep the assigned door or window covered. A generic hill overlook would send the whole garrison outside, looking
    // back into an empty building.
    if (opening) {
      const spot = crew.ground!.node(opening);
      return { ...planOf<Kind>('watch', opening, G.ticks(6)), legs: [spot], spot, face: opening.yaw };
    }
    const to = this.aimOf(p, kind, nest?.from);
    const plan = planOf<Kind>(kind, to, dice.ticks(0.3, 1.5));
    const via = kind === 'flank' && m.round?.attack === p.team && defenseAt(m.world.name)?.flank?.(p.body);
    if (via) plan.legs = [this.ground.node(via), this.ground.node(to)];
    else if (kind === 'watch') this.planWatch(p, plan);
    else if (kind === 'raid') this.planRaid(p, plan);
    else if (kind === 'guard') this.planGuard(p, plan);
    else if (kind === 'hill') plan.end = m.ticks + dice.ticks(...LONG);
    else {
      const isBattle = m.teams && !m.onHill && !m.flags;
      const sides = isBattle && { home: camp(m.world, p.team), away: camp(m.world, 1 - p.team) };
      this.workOut(p, plan, held, sides ? trespass(sides) : undefined);
      if (this.role?.kind === 'escort') {
        plan.mate = this.role.with;
        plan.end = m.ticks + G.ticks(120);
      }
    }
    return plan;
  }
  /** Where a plan is headed. `nest` is where whoever keeps picking them off is. */
  private aimOf(p: Player, kind: Kind, nest: Spot | null | undefined): Spot {
    const { m } = this.crew;
    if (kind === 'flank' && m.onHill) return m.world.zone;
    return kind === 'flank' && nest ? nest : this.front(p);
  }
  /** What a person told them to do, each of those told at a place of its own. */
  private planJob(p: Player, { order, target, by, yaw, slot, end }: Assignment): Plan {
    const ground = this.crew.ground!;
    const plan = { ...planOf<Kind>('mate', target, G.ticks(1)), end, mate: by.id };
    if (order === 'Follow me' || order === 'Help me') return plan;
    plan.kind = order === 'Attack here' ? 'push' : 'hold';
    const off = (slot % 2 ? 1 : -1) * Math.ceil(slot / 2) * 2;
    const { nav, good } = ground.guide;
    const beside = slot ? nodeAt(nav, target.x + off * Math.cos(yaw), target.y, target.z - off * Math.sin(yaw), 1) : -1;
    plan.spot = beside >= 0 && good[beside] ? beside : ground.node(target);
    plan.legs = [plan.spot];
    plan.face = yaw + slot * 0.65;
    // The second attacker takes a side route, though not again on arrival.
    const isOnIt = this.plan?.end === end;
    const via = plan.kind === 'push' && slot && !isOnIt ? flank(ground.guide, p.body, target, 1, this.dice.rnd) : -1;
    if (via >= 0) plan.legs.unshift(via);
    return plan;
  }
  /** What to be about, of all there is. */
  private kindOf(p: Player, mates: Player[], taken: Partial<Record<Kind, number>>, isPickedOff: boolean): Kind {
    const { m } = this.crew;
    const scoped = this.scoped(p);
    const now = {
      ...{ teams: m.teams, hill: m.onHill, flags: !!m.flags, scoped, sentry: p.sentries > 0, taken },
      ...{ dare: this.daring(), mate: mates.length > 0, person: mates.some(o => !isRobot(o.id)) },
      burnt: this.memory.burnt,
    };
    const likes = weigh(this.temper, this.mood, now);
    const isBattle = m.settings.mode === G.TEAM_BATTLE && mates.length >= 2;
    // Fill gaps after the opening without drafting the first robot to think again every time.
    if (isBattle) {
      if (!taken.push) likes.push *= 1.6;
      if (!taken.flank) likes.flank *= 1.6;
      if (!taken.hold && this.isAhead(p)) likes.hold *= 2;
    }
    // Even someone set in their ways tries something else now and then.
    if (this.plan) likes[this.plan.kind] *= 0.6;
    const liked = choose(KINDS, likes, this.dice.rnd);
    const needed = m.teams && m.onHill ? this.neededOnHill(p, mates.length + 1, taken) : null;
    if (needed) return needed;
    const isOpening = isBattle && !this.plan && !this.memory.deaths.length;
    const part = isOpening ? this.openingPart(p, taken) : null;
    if (part) return part;
    // A sentry on the hill modes is for covering the hill.
    if (p.sentries && m.onHill && m.ticks >= this.mull - G.ticks(10)) return 'watch';
    // A part in their side's raid comes first.
    if (this.role) return { lead: 'raid', escort: 'mate', guard: 'guard' }[this.role.kind] as Kind;
    return isPickedOff && !scoped && !m.onHill && !m.flags ? 'flank' : liked;
  }
  private isAhead({ team }: Player) {
    const { tally } = this.crew.m;
    return tally[team] > tally[1 - team];
  }
  /** What a side of `size` has too few at in a match for the hill: on it, over it, or going round to it. */
  private neededOnHill(p: Player, size: number, taken: Partial<Record<Kind, number>>): Kind | null {
    const { hill, phase, round, tally } = this.crew.m;
    const isOurs = hill.by === p.team && !round;
    const isUrgent = phase.left < G.ticks(25) || tally[p.team] < tally[1 - p.team];
    const share = isUrgent ? 0.65 : 0.45;
    if ((taken.hill ?? 0) < Math.ceil(size * (isOurs ? 0.25 : share))) return 'hill';
    if (isOurs) return taken.watch ? null : 'watch';
    return !taken.flank && size >= 3 && !isUrgent ? 'flank' : null;
  }
  /** At the start of a battle between sides, whichever part nobody has taken yet. */
  private openingPart(p: Player, taken: Partial<Record<Kind, number>>): Kind | null {
    if (!taken.push) return 'push';
    if (!taken.flank) return 'flank';
    return !taken.hold && this.isAhead(p) ? 'hold' : null;
  }
  private planWatch(p: Player, plan: Plan) {
    const { crew, dice } = this;
    const may = p.sentries > 0 ? (x: number, z: number) => !crew.crowded(p, x, z) : null;
    plan.spot = overlook(crew.guide!, may, dice.rnd);
    if (plan.spot >= 0) {
      plan.legs = [plan.spot];
      plan.stay = this.holdFor(p);
    } else {
      plan.kind = 'hill';
      plan.end = crew.m.ticks + dice.ticks(...LONG);
    }
  }
  private planRaid(p: Player, plan: Plan) {
    const { crew, dice } = this;
    const ground = crew.ground!;
    const flag = crew.m.flags!.list[1 - p.team];
    // The long way round as often as straight there.
    let via = dice.chance(0.5) ? flank(ground.guide, p.body, flag, dice.chance(0.5) ? 1 : -1, dice.rnd) : -1;
    if (this.role?.kind === 'lead' && crew.traffic && apart(flag, p.body) > ROUND) via = this.quietWay(p, flag);
    plan.end = crew.m.ticks + dice.ticks(...LONG);
    plan.legs = via >= 0 ? [via, ground.node(flag)] : [ground.node(flag)];
    plan.stay = 0;
    if (via >= 0) plan.via = ground.at(via);
  }
  /**
   * Leading a raid, whichever way their side has lately seen the fewest of the other side, as a fight on the way there
   * is the end of it. A place to go round by, or -1 for straight there.
   */
  private quietWay(p: Player, to: Spot) {
    const { crew, dice } = this;
    const ground = crew.ground!;
    const b = p.body;
    const busy = (s: { x: number; z: number }) => crew.traffic!.near(p.team, s.x, s.z, 24) * dice.between(0.8, 1.25);
    // Straight through the middle is where everyone meets, so only if it is clearly the quieter way.
    let least = busy({ x: (b.x + to.x) / 2, z: (b.z + to.z) / 2 }) * 1.5 + 3;
    let via = -1;
    for (const side of [1, -1]) {
      const node = flank(ground.guide, b, to, side, dice.rnd);
      if (node < 0 || node === via) continue;
      const much = busy(ground.at(node));
      if (much >= least) continue;
      least = much;
      via = node;
    }
    return via;
  }
  private planGuard(p: Player, plan: Plan) {
    const { crew, dice } = this;
    const { m, ground } = crew;
    const stand = m.flags!.stands[p.team];
    const a = dice.between(0, 6.283);
    const d = dice.between(3, 9);
    plan.spot = ground!.node({ x: stand.x + Math.cos(a) * d, y: stand.y, z: stand.z + Math.sin(a) * d });
    plan.legs = [plan.spot];
    plan.stay = this.holdFor(p);
    plan.to = camp(m.world, 1 - p.team);
  }

  /** Takes up whatever a person or the crew now has them do, dropping what they were about for it. */
  private takeUp(p: Player) {
    const { crew, plan } = this;
    const was = this.role;
    const told = crew.orders.current(crew, p);
    const job = told && told.start <= crew.m.ticks ? told : null;
    const role = job ? null : crew.role(p);
    if (job !== this.job) {
      this.job = job;
      this.role = role;
      this.plan = this.memory.rumour = null;
      this.loiter = 0;
      this.feet?.stop();
      return;
    }
    if (role?.kind === was?.kind && role?.with === was?.with) return;
    this.role = role;
    if (!plan) return;
    // Going with someone else now, they carry on as they were, only with them.
    if (role && role.kind === was?.kind) {
      if (plan.kind === 'mate') plan.mate = role.with;
      return;
    }
    // Something else to do: they think what while still on the move, rather than stop where they are.
    this.plan = null;
    this.loiter = 0;
    if (!this.foe && !this.errand && this.feet && crew.ground) this.feet.redirect(this.next(p));
  }
  /** Defending in a round, back onto the point while it is being taken. */
  private seeToPoint() {
    const { hill, round, world } = this.crew.m;
    if (!this.opening || !round) return;
    const was = this.errand;
    // One of them stepping onto it stops it being taken. They keep at it until the attackers are off it, rather than
    // turn back at once.
    const contests = !!round.capture || (hill.state === 'contested' && !!was);
    if (contests === !!was) return;
    this.errand = contests ? { what: 'contest', to: world.zone } : null;
    this.setOff(was);
    if (contests) return;
    this.feet?.stop();
    this.loiter = 0;
  }
  /** Looks to the ring, frozen teammates or the flags. */
  private seeTo(p: Player) {
    const { crew } = this;
    const { m } = crew;
    const was = this.errand;
    this.errand = m.ring && crew.ground ? this.intoRing(p) : null;
    if (m.freezeTag && !this.job) {
      const ice = rescueFor(m, p);
      if (ice) this.errand = { what: 'thaw', to: ice };
    }
    // Told to do something else, only a flag they have themselves matters.
    const isFree = !this.job || m.flags?.list[1 - p.team].by === p.id;
    if (!this.errand && m.flags && isFree) {
      const me = { role: this.role, plan: this.plan, ward: this.ward() };
      this.errand = flagErrand(p, me, crew.mates(p), m, o => crew.robot(o).role);
    }
    this.setOff(was);
  }
  /**
   * In Elimination, into the ring before it closes on them: once it will reach them or the way in from where they are
   * soon, to somewhere well inside where it will be by then. Once on their way they keep on until well in, and a place
   * already chosen does while it is still well inside.
   */
  private intoRing(p: Player) {
    const { crew, errand } = this;
    const ground = crew.ground!;
    const soon = crew.safeOut();
    const isOn = errand?.what === 'ring';
    if (ground.outward(p.body) < (isOn ? soon * 0.75 - 4 : soon - 4)) return null;
    if (isOn && ground.outward(errand.to) < soon * 0.7) return errand;
    return { what: 'ring', to: ground.at(ground.inward(p.body, soon * this.dice.between(0.2, 0.5))) };
  }

  /**
   * Where the other side is likely to be: where they were seen or heard lately, else their side of the field, or the
   * hill. In a battle between sides, never their way in, as camping there is no game.
   */
  private front(p: Player): Spot {
    const { crew, dice } = this;
    const { m } = crew;
    const them = m.teams && !m.onHill && !m.flags ? camp(m.world, 1 - p.team) : null;
    const fresh = this.memory.fresh(m.ticks).filter(s => !(them && apart(s, them) < SPAWN));
    if (fresh.length && dice.chance(0.8))
      return shortOf(them, fresh[fresh.length - 1 - Math.floor(dice.rnd() ** 2 * fresh.length)]);
    if (m.onHill) return m.world.zone;
    // Where the flag is now, not the flag itself, which goes about with whoever has it.
    if (m.flags) return spotOf(m.flags.list[1 - p.team]);
    if (!them) return crew.ground!.at(crew.ground!.somewhere(p.body));
    const f = dice.between(0.35, 0.75);
    return shortOf(them, { x: them.x * f + dice.between(-6, 6), y: 0, z: them.z * f + dice.between(-6, 6) });
  }
  /**
   * Escorting, a little ahead of the way they are going, even while they look back to fire, and to one side, watching
   * outwards.
   */
  protected override follow(p: Player, plan: Plan): number {
    const { crew, role } = this;
    const { flags } = crew.m;
    const o = crew.m.find(plan.mate);
    if (!o?.alive || role?.kind !== 'escort' || role.with !== o.id) return super.follow(p, plan);
    const { x, y, z, vx, vz } = o.body;
    // Far from someone bringing a flag home, they make for the way home ahead of them, to meet them on it, rather than
    // trail behind.
    if (flags?.held(o) && apart(o.body, p.body) > 15) {
      const home = flags.stands[o.team];
      const k = Math.min(1, 20 / Math.max(apart(home, o.body), 1));
      this.loiter = 0;
      plan.face = toward(p.body, o.body);
      return crew.ground!.node({ x: x + (home.x - x) * k, y, z: z + (home.z - z) * k });
    }
    const way = Math.hypot(vx, vz) > 1 ? Math.atan2(-vx, -vz) : o.yaw;
    plan.face = way - Math.sign(this.flankSide) * 0.6;
    return this.beside(p, o, way, -3.5);
  }
}
/** Told to go with whoever told them. */
const isWith = ({ order }: Assignment) => order === 'Follow me' || order === 'Help me';
/** Somewhere no nearer the other side's way in than SPAWN, back towards the middle if need be. */
function shortOf(them: Spot | null, s: Spot): Spot {
  if (!them) return s;
  const l = Math.hypot(them.x, them.z);
  if (apart(s, them) >= SPAWN || l < SPAWN) return s;
  return { x: them.x * (1 - SPAWN / l), y: s.y, z: them.z * (1 - SPAWN / l) };
}
