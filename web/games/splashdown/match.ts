// A match of Splashdown on the server: who is in it, their controls, and how it goes from the plane to the last side
// left. The water in the air is in barrage.ts, and what else is on the island is one part each (parts.ts), set out in
// opening.ts and run from here.
import { carry } from '../../engine/coaster.ts';
import type { Step } from '../../engine/inbox.ts';
import type { Blow } from '../../engine/match/barrage.ts';
import { board as boardCoaster } from '../../engine/match/boarding.ts';
import { isStirring, leaveTrail, look, stepsOf } from '../../engine/match/fighters.ts';
import { dealSides, lastSides, placeNewcomer, seatRobots, smallerSide, type Sides } from '../../engine/match/sides.ts';
import { sent } from '../../engine/match/states.ts';
import { Telling, type Fresh } from '../../engine/match/telling.ts';
import { guideOf } from '../../engine/nav.ts';
import type { World } from '../../engine/world.ts';
import type { GameMatch, ServerContext } from '../../kit/game.ts';
import { endMusic } from '../../kit/match/music.ts';
import { Phases } from '../../kit/match/phase.ts';
import { Seats } from '../../kit/match/seats.ts';
import { outcome, placeOf } from '../../kit/match/standings.ts';
import { clamp, lerp, shuffle } from '../../kit/math.ts';
import { isRobot } from '../../kit/robots.ts';
import { SPECTATOR, TICK } from '../../shared/protocol.ts';
import { settle } from './arms/pocket.ts';
import { Barrage } from './barrage.ts';
import { isGilded, marksOf } from './chests/hoard.ts';
import { closingRing } from './closing.ts';
import { deal as dealDress, statesOf } from './dress/deal.ts';
import { withDress } from './dress/world.ts';
import { board, heightOver, step, type Jumper } from './drop.ts';
import * as P from './fight/guns.ts';
import * as K from './fight/messages.ts';
import * as G from './fight/numbers.ts';
import { REWIND, ago, newPlayer, type Bait, type Flying, type Player } from './fight/players.ts';
import { inRing, type Ring } from './fight/ring.ts';
import { Finds } from './finds.ts';
import { STANDS, flightOver, ticksOf, type Flight } from './flight.ts';
import { KINDS, WORN, deal, gunWith, hideKeys } from './gear.ts';
import { hostOf } from './host.ts';
import { scoutHunt } from './hunt/server.ts';
import { island, isIsland, isPlayable } from './island.ts';
import { Journal } from './journal.ts';
import { openIsland, type Opened } from './opening.ts';
import { pals } from './pals/server.ts';
import { isCarried, unaided } from './jumper.ts';
import { type Host, jumper, plainly, type Part, type Spot } from './parts.ts';
import { chartOf } from './chart.ts';
import { USE_ELSE, USE_FIND, type Chute, type Own, type View } from './protocol.ts';
import { Crew } from './robots/crew.ts';
import { Jumps } from './robots/jump.ts';
import { Falls } from './rescue/falls.ts';
import { kept } from './rescue/step.ts';
import * as R from './rules.ts';
import { ashoreIn } from './sea/ashore.ts';
import { DAYS as SKIES } from './skies/days.ts';
import { pick as pickSky } from './skies/skies.ts';
import './sound/music.ts';
import { leavesOf } from './steeds/ground.ts';
import { stock } from './stock.ts';
import { scoutToys } from './toys/toys.ts';
import { DAYS, dayFor } from './twists/days.ts';
import { fightOf, flightView, ownFight, statsOf } from './view.ts';
import { deal as dealTown, parties, withTown } from './visitors/town.ts';
import { read, type Input } from './wardrobe/wish.ts';
import { scoutShore } from './wave/coming.ts';

/** How many play, robots included, for each Robots setting. */
const CROWDS = [0, 8, 18, 24] as const;
/** The buttons that say someone is there. */
const ACTIVE = K.FIRE | K.JUMP | K.USE;
/** Ticks after it has left that browsers are told how long ago the plane set off. */
const AFTER = 1200;

/** A world that is this match's alone, for what stands about in it only this time. */
const ownOf = (w: World): World => (w.under ? w : { ...w, under: w });
/** What there is to find at each of LOOT this time. `day` is one of DAYS, which may swap some of it. */
function findsFor(w: World, day: number, rnd: () => number) {
  const { swap } = DAYS[day];
  const chart = chartOf(w);
  const loot = stock(deal(chart.loot.length, rnd), rnd, chart);
  const swapped = loot.map(n => (n && swap ? 1 + KINDS.indexOf(swap(KINDS[n - 1], rnd)) : n));
  return hideKeys(swapped, marksOf(w, 'chest').filter(isGilded).length, rnd);
}
type Having<H extends keyof Part> = Part & Required<Pick<Part, H>>;

export class Splashdown implements GameMatch<View, Own, Input> {
  readonly seats: Seats<Player>;
  readonly settings: Readonly<R.Settings>;
  readonly world: World;
  /** The island with this match's own things standing about on it, for whatever keeps people out of them. */
  readonly land: World;
  /** Two sides, or everyone alone. */
  readonly teams: boolean;
  /** Whoever is soaked through joins the side that did it, rather than going out. */
  readonly infests: boolean;
  readonly ring: Ring;
  readonly flight: Flight;
  /** What is different today: one of DAYS. */
  readonly day: number;
  /** Which of SKIES it is. */
  readonly sky: number;
  /** Who is visiting and what is different about the places, for the log. */
  readonly today: { visitors: string[]; places: string[] };
  /** Its `left` is in ticks. */
  readonly phase = new Phases<K.Phase>('ready', G.ticks(G.COUNTDOWN));
  ticks = 0;
  readonly barrage: Barrage;
  readonly finds: Finds;
  /** Canopies on the ground, where each came down. They stay all match. */
  readonly chutes: Chute[] = [];
  result: string | null = null;
  won: string[] = [];
  readonly rnd: () => number;
  /** Null without robots. */
  readonly crew: Crew | null;
  /** Asked in this order whenever only one of them can answer. */
  readonly parts: readonly Part[] = [];
  readonly diary: Journal;
  /** How far off anyone can be made out this tick, as a share of how far on a clear day. */
  sight = 1;
  private readonly ctx: ServerContext<R.Settings>;
  private readonly sides: Sides;
  /** It started with someone alone and no robots, so there is nobody to be the last one left of. */
  private readonly alone: boolean;
  private readonly opened: Opened;
  readonly falls: Falls;
  private readonly telling = new Telling<K.GameEvent, K.Splat>(G.FEED_KEPT);
  private headline = '';
  private readonly song: number;
  private readonly jumps = new Jumps(this);
  /** Which of STANDS each person started from. */
  private readonly stands = new Map<number, number>();
  /** What is plainest to press G or Q for, for each person, as `Own.use` tells them, looked into every few ticks. */
  private readonly meant = new Map<number, string>();
  /** Ticks since the plane set off, which one it did at, and how long it is in the air. */
  private flying = 0;
  private since = 0;
  private readonly long: number;
  /** The parts with each hook, for as long as there are `known` parts. */
  private asked: { [H in keyof Part]?: readonly Part[] } = {};
  private known = 0;

  /** Visitors only come to the island itself. `how` is what is different about its places. */
  constructor(
    ctx: ServerContext<R.Settings>,
    rnd: () => number = Math.random,
    field: World = island(ctx.settings.map),
    town = isIsland(field) ? dealTown(rnd) : [],
    how?: number,
  ) {
    this.ctx = ctx;
    this.rnd = rnd;
    const settings = (this.settings = { ...ctx.settings });
    const whole = settings.minutes * 60;
    // Which sky it is comes first, as what the places are like goes by the season.
    this.sky = pickSky(settings.sky, rnd, ctx.music);
    const states = how ?? (isIsland(field) ? dealDress(rnd, SKIES[this.sky]) : 0);
    this.today = { visitors: parties(town).map(p => p.visitor.id), places: statesOf(states).map(s => s.id) };
    this.world = ownOf(withTown(withDress(field, states), town));
    this.ring = closingRing(this.world, whole * (1 - R.QUIET), rnd);
    this.barrage = new Barrage(this);

    this.teams = settings.party !== R.SOLO;
    this.infests = R.infests(settings);
    this.seats = new Seats(ctx, newPlayer, [], this.teams ? undefined : G.MOST);
    this.seats.addPeople();
    const { people } = this.seats;
    // Settled here for the whole match, whoever comes and goes: friends only make one side if as many robots as that
    // find room on the other.
    const together = settings.party === R.TOGETHER && !(settings.fill > 0 && people.length * 2 > G.MOST);
    this.sides = { teams: this.teams, together, most: G.MOST };
    const order = dealSides(people, this.sides, rnd);
    const robots = this.robotsFor(people.length);
    this.alone = people.length === 1 && !robots;
    seatRobots(this.seats, robots, { names: G.ROBOTS, sideOf: () => (this.teams ? this.smaller() : G.SOLO), rnd });
    this.crew = robots ? this.hire(whole) : null;
    for (const p of this.seats.robots) order.push(this.players.indexOf(p));
    for (const i of order) this.enter(this.players[i]);
    this.song = ctx.music.cue('island').seed;

    this.land = { ...this.world };
    this.flight = flightOver(field.w, field.d, rnd);
    this.long = ticksOf(this.flight);
    this.day = dayFor(settings.twist, rnd);
    this.finds = new Finds(this, findsFor(this.world, this.day, rnd));
    const host = this.host();
    this.opened = openIsland(host, {
      island: isPlayable(field) ? field : null,
      world: this.world,
      flight: this.flight,
      states,
      town,
      day: this.day,
      sky: this.sky,
      seconds: whole,
      room: ctx.music,
      smocks: this.finds.smocks,
    });
    this.falls = new Falls(this, this.opened);
    this.parts = this.opened.parts;
    // The small animals that take to people find room among everything else, and are the last that G is for.
    this.parts = [...this.parts, pals(host, this.opened.taken, this.opened.herds)];
    this.marks.prepare();
    for (const p of shuffle([...this.players], rnd)) this.takeOff(p);
    this.lookOut();
    this.diary = new Journal(this);
  }
  /** The robots' crew. `whole` is how many seconds the match lasts. */
  private hire(whole: number) {
    return new Crew(this, this.rnd, {
      gunFor: p => this.finds.pick(p),
      quest: p => {
        const to = this.opened.help.calls(p) ?? this.finds.quest(p);
        return this.having('heed').reduce<Spot | null>((to, q) => q.heed(p, to), to);
      },
      keen: () => {
        const gone = 1 - (this.phase.left * TICK) / whole;
        return this.sight * lerp(R.CALM, 1, clamp((gone - R.EARLY) / (R.BOLD - R.EARLY), 0, 1));
      },
    });
  }

  // ---- What there is to see of it
  /** In the order they came. */
  get players() {
    return this.seats.list;
  }
  find(id: number) {
    return this.seats.find(id);
  }
  /** What they are called. */
  nameOf(p: Player) {
    return p.bot || this.seats.name(p.id);
  }
  get balls() {
    return this.barrage.balls;
  }
  get nades() {
    return this.barrage.nades;
  }
  get sentries() {
    return this.barrage.sentries.list;
  }
  get marks() {
    return this.barrage.marks;
  }
  /** Leaves a mark on the island, and tells everyone of it. */
  mark(paint: K.Paint) {
    this.barrage.mark(paint);
  }
  /** What the parts of the island may do in this match. */
  host(): Host {
    return hostOf(this);
  }
  /** People are all on one of the two sides. */
  get together() {
    return this.sides.together;
  }
  /** Whose side they are on: a team's, or without teams their own. */
  private sideOf(p: Player) {
    return this.teams ? p.team : p.id;
  }
  /** How many each side has still in, with sides. */
  get left(): [red: number, blue: number] {
    const isIn = (team: number) => this.players.filter(p => p.team === team && !p.fate).length;
    return [isIn(G.RED), isIn(G.BLUE)];
  }
  /** Ticks since the plane set off, up to a while after it has gone, and the one it did at. */
  get aloft() {
    return { aloft: Math.min(this.flying, this.long + AFTER), since: this.since };
  }
  /** How wet they are, 0 to 1. */
  wetness(p: Player) {
    return this.opened.soak.of(p.id);
  }
  say(e: Fresh<K.GameEvent>) {
    const made = this.telling.say(e);
    this.diary?.event(made);
  }

  // ---- Who is in it
  /**
   * How many robots to start with. With people all on one side there are as many on the other, as far as there is room.
   */
  private robotsFor(people: number) {
    if (!this.settings.fill) return 0;
    const want = Math.max(0, CROWDS[this.settings.fill] - people);
    return this.together ? Math.max(want, Math.min(people, G.MOST - people)) : want;
  }
  private smaller() {
    const soaked = (team: number) => this.players.reduce((n, p) => n + (p.team === team ? p.splats : 0), 0);
    return smallerSide(this.players, soaked, this.rnd);
  }
  accepting() {
    return this.phase.is('ready') || (this.phase.is('play') && this.phase.left > G.ticks(30));
  }
  join(id: number, color: number) {
    this.watch();
    let p = this.find(id);
    if (!p) p = this.welcome(id, color);
    else if (p.away) this.diary.note('join', p);
    p.inbox.reset();
    p.away = false;
    // A second tab, or coming back in time, takes over as they are.
    if (!p.alive && !p.fate && !p.down && !this.phase.is('over')) {
      this.enter(p);
      this.takeOff(p);
    }
  }
  /**
   * In the countdown a robot goes, and the newcomer starts afresh on its side. After it they only watch until the next
   * match.
   */
  private welcome(id: number, color: number): Player {
    const late = !this.phase.is('ready');
    const { team, seat } = placeNewcomer(this.seats, this.sides, { late, smaller: () => this.smaller() });
    if (seat) this.drop(seat);
    const p = this.seats.newcomer(id, color);
    p.team = team;
    this.diary.note('join', p, seat);
    if (late) this.eliminate(p, 'late');
    return p;
  }
  private drop(p: Player) {
    this.opened.calls.out(p);
    this.seats.drop(p);
    this.barrage.drop(p.id);
  }
  leave(id: number) {
    const p = this.find(id);
    if (!p) return;
    // Their body stands where it is for a while, so leaving is no way out of trouble.
    this.opened.calls.out(p);
    p.away = true;
    p.inbox.reset();
    this.diary.note('leave', p);
  }
  remove(id: number) {
    const p = this.find(id);
    if (!p) return;
    this.diary.note('remove', p);
    this.drop(p);
    if (this.phase.is('over')) return;
    const hasFoes = new Set(this.players.map(q => this.sideOf(q))).size > 1;
    if (this.seats.people.every(q => q.fate) || (!hasFoes && !this.alone)) this.finish();
  }
  watch() {
    this.telling.full = true;
  }
  input(id: number, i: Input) {
    const p = this.find(id);
    if (!p) return;
    if (i.a === 'wear') this.opened.clothes.wish(p, { hat: i.hat ?? -1, canopy: i.canopy ?? -1 });
    else if (i.a === 'run' && !p.away) p.inbox.push(i.k, i.t);
    else if (i.a === 'mark' && this.phase.is('play')) this.opened.calls.onMap(p, i);
  }

  // ---- Into the plane, and out of it
  private enter(p: Player) {
    p.alive = true;
    p.life++;
    p.grace = G.GRACE;
    p.body = P.newBody(0, 0, 0, p.team);
    p.body.ground = true;
    this.say({ e: 'back', on: p.id, at: [0, 0, 0] });
  }
  /** Into the first free stand, with only a pistol, not much water, and whatever the day gives everyone. */
  private takeOff(p: Player) {
    const others = this.players.filter(q => q !== p && jumper(q).aboard);
    const taken = new Set(others.map(q => this.stands.get(q.id)));
    const stand = Math.max(
      0,
      STANDS.findIndex((_, i) => !taken.has(i)),
    );
    this.stands.set(p.id, stand);
    const b = jumper(p);
    p.yaw = board(b, this.flight, stand);
    this.equip(p);
    if (isRobot(p.id)) this.jumps.pick(p);
  }
  /** Only a pistol, not much water, and whatever the day gives everyone. */
  private equip(p: Player) {
    const b = jumper(p);
    const pistol = gunWith(G.PISTOL);
    p.weapon = P.newWeapon(G.PISTOL);
    p.weapon.spare = pistol.spare;
    p.weapon.bag = [pistol];
    const { worn = [], grenades = 0 } = DAYS[this.day];
    for (const kind of worn) b[kind] = true;
    p.grenades = grenades;
    p.sentries = 0;
    delete b.slots;
    settle(p);
  }
  /** Where they last came down, as a cannon or a geyser has them do it again. */
  private layChute(p: Player, [x, y, z, yaw]: NonNullable<Jumper['laid']>) {
    const n = this.chutes.findIndex(c => c.by === p.id);
    this.chutes[n < 0 ? this.chutes.length : n] = { by: p.id, p: sent({ x, y, z }), yaw: K.mm(yaw) };
  }

  // ---- The parts
  /** Those with a hook of that name, in their order. */
  having<H extends keyof Part>(hook: H): readonly Having<H>[] {
    if (this.known !== this.parts.length) {
      this.known = this.parts.length;
      this.asked = {};
    }
    return (this.asked[hook] ??= this.parts.filter(q => q[hook])) as readonly Having<H>[];
  }
  private lookOut() {
    this.sight = this.having('sight').reduce((far, q) => far * q.sight(), 1);
  }
  /**
   * Everything there is for them to press G for, the plainest first: a part, or null for what lies at their feet, which
   * is for Q.
   */
  private uses(p: Player): (Part | null)[] {
    const all: [number, Part | null][] = [];
    for (const q of this.having('reach')) {
      const at = q.reach(p);
      if (at) all.push([plainly(p, at), q]);
    }
    const [find] = this.finds.swaps(p);
    if (find) all.push([plainly(p, { x: find.p[0], z: find.p[2] }), null]);
    return all.sort((a, b) => a[0] - b[0]).map(([, q]) => q);
  }
  /** Whether something lies where robots can't get to it, or shouldn't, for what stands about there. */
  beyond(at: readonly [number, number, number]) {
    return this.opened.guests.beyond(at) || this.opened.dressed.beyond(at);
  }
  /** Whether something of a part's, such as smoke, hides one spot from another. */
  veils(...way: [ax: number, ay: number, az: number, bx: number, by: number, bz: number]) {
    return this.having('veils').some(q => q.veils(...way));
  }
  /** Whether `p` can't make someone out, though nothing stands between them. */
  hides(o: Player, p: Player) {
    return this.having('hides').some(q => q.hides(o, p));
  }
  /** What a robot would break, as it would a sentry. Their ids are below 0, so that none is a sentry's. */
  baits(p: Player): readonly Bait[] {
    return this.having('baits').flatMap(q => q.baits(p));
  }
  /** Nobody is splatted on the way down, nor where a part keeps them safe. */
  safe(p: Player) {
    const b = jumper(p);
    return !!b.aboard || !!b.air || this.having('safe').some(q => q.safe(p));
  }

  // ---- A tick
  tick() {
    this.lookOut();
    this.ticks++;
    const up = this.phase.tick(1);
    const shots: Flying[] = [];
    this.crew?.tick();
    for (const p of this.players) this.run(p, shots);
    if (this.phase.is('ready')) {
      if (up) this.phase.enter('play', G.ticks(this.settings.minutes * 60));
    } else if (this.phase.is('play')) this.play(shots);
    else if (up) this.result ??= this.headline;
    if (this.phase.is('play')) this.stir();
    this.diary.tick();
  }
  private run(p: Player, shots: Flying[]) {
    const steps = isRobot(p.id) ? this.robotSteps(p) : stepsOf(p);
    if (!steps.length && p.alive && p.body.ride && this.phase.is('play'))
      carry(this.world, p.body, p.body.ride.car, this.ticks);
    for (const step of steps) this.step(p, step, shots);
  }
  /** What a robot does this tick. */
  private robotSteps(p: Player): Step[] {
    const b = jumper(p);
    if (b.aboard || b.air) return this.jumps.steps(p);
    if (b.floored && unaided(b) && !b.swim) return this.crew!.steps(p);
    for (const q of this.having('steps')) {
      const steps = q.steps(p);
      if (steps) return steps;
    }
    return this.crew!.steps(p);
  }
  /** One control of theirs. What it fires goes in `shots`. */
  private step(p: Player, step: Step, shots: Flying[]) {
    const { seq } = step;
    if (this.ctx.active && seq && !p.bot && isStirring(p, step, ACTIVE)) this.ctx.active(p.id);
    look(p, step, this.ticks, REWIND);
    if (!this.phase.is('play')) return;
    if (p.fate) for (const q of this.having('after')) q.after(p, step.k);
    if (!p.alive) return;
    this.opened.help.asks(p, step.k);
    const k = kept(jumper(p), step.k);
    const wasLoading = p.weapon.reload > 0;
    if (this.move(p, step.k)) shots.push(...this.shoot(p, k, seq));
    if (p.busy) p.busy--;
    if (k.b & K.USE) this.use(p, k);
    if (!wasLoading && p.weapon.reload > 0) this.say({ e: 'reload', by: p.id });
  }
  /** Moves them as one control says, in play. True if a ball leaves their gun. */
  protected move(p: Player, asked: K.Control): boolean {
    const b = jumper(p);
    const k = kept(b, asked);
    const wasUp = !!(b.aboard || b.air);
    const isFiring = step(this.land, b, p.weapon, asked, false, this.ticks);
    if (wasUp && !b.aboard && !b.air && b.laid) {
      p.shield = R.LANDED;
      this.layChute(p, b.laid);
    }
    if (!wasUp && k.b & K.DROP) this.press(p);
    if (!wasUp && k.b & K.TOSS && !isCarried(b) && !this.finds.take(p, k)) this.finds.toss(p, k);
    for (const q of this.having('moved')) q.moved(p, k);
    return isFiring;
  }
  /** They have pressed G, which goes to the first part that takes it. */
  private press(p: Player) {
    if (this.having('press').some(q => !q.reach && q.press(p))) return;
    this.uses(p).some(q => q?.press!(p));
  }
  /** Throws or places what is in hand. */
  private use(p: Player, k: K.Control) {
    if (p.busy) return;
    const item = K.itemOf(k);
    if (item === G.GRENADE && p.grenades) this.barrage.throwNade(p, k);
    else if (item === G.SENTRY && p.sentries) this.barrage.putSentry(p, k);
  }
  private shoot(p: Player, k: K.Control, seq: number): Flying[] {
    const ball = P.fire(p.body, p.weapon, k, p.id, seq);
    const isQuiet = !!ball.as?.quiet;
    p.shield = 0;
    p.fired ||= !isQuiet;
    const balls = this.barrage.fired(p, ball, seq, p.weapon.gun);
    if (!isQuiet) this.crew?.hear(p);
    return balls;
  }

  private play(shots: Flying[]) {
    for (const p of this.players) this.live(p);
    this.barrage.tick(shots);
    for (const p of this.players) if (p.shield) p.shield--;
    this.falls.abandon();
    const remaining = this.players.filter(p => !p.fate);
    // The clock stays at zero in overtime. Only solo practice ends on time.
    // An infestation could go back and forth for ever, so there the bigger side wins once time is up.
    const isUp = this.alone || (this.infests && this.left[0] !== this.left[1]);
    const isDecided =
      (isUp && !this.phase.left) || (!this.alone && new Set(remaining.map(p => this.sideOf(p))).size <= 1);
    // Robots alone play to a decision. In a room, it stops when the last person is out.
    const isUnwatched = this.seats.people.length > 0 && remaining.every(p => isRobot(p.id));
    if (isDecided || isUnwatched) this.finish();
  }
  private live(p: Player) {
    if (p.down && !--p.down) this.getUp(p);
    if (!p.alive) return;
    // Gone too long: it is over for them, though nobody splatted them.
    if (p.away && --p.grace < 0) {
      this.fall(p, 0);
      this.eliminate(p, 'away');
      return;
    }
    if (!p.away) p.grace = Math.min(G.GRACE, p.grace + G.GRACE_BACK);
    if (this.isLost(p)) return;
    boardCoaster(this.world, p, this.players, this.ticks);
    leaveTrail(p);
  }
  /** Everything that happens but for what people do and the water in the air. */
  private stir() {
    if (!this.flying++) this.since = this.ticks - 1;
    if (this.ticks % 6 === 0) for (const p of this.players) this.pickUp(p);
    for (const p of this.players) jumper(p).pack = this.finds.packOf(p);
    for (const q of this.having('tick')) q.tick();
    for (const p of this.players) if (p.alive) settle(p);
    // Once everything has moved, so that it is what a press would do now.
    for (const p of this.players) if (!isRobot(p.id) && (this.ticks + p.id) % 3 === 0) this.lookAtUse(p);
  }
  private pickUp(p: Player) {
    const b = jumper(p);
    if (!p.alive || !(b.ground || b.swim) || b.aboard || b.floored) return;
    this.finds.take(p);
    if (isRobot(p.id)) this.crew!.robot(p).gun = this.finds.pick(p);
  }
  private lookAtUse(p: Player) {
    const b = jumper(p);
    const [to] = p.alive && !b.aboard && !b.air && !b.floored ? this.uses(p) : [];
    if (to === undefined) this.meant.delete(p.id);
    else this.meant.set(p.id, to ? (to.is ?? USE_ELSE) : USE_FIND);
  }

  // ---- Who is out
  /** They go down where they are, on account of `by`, or of nobody. */
  private fall(p: Player, by: number) {
    p.alive = false;
    p.streak = 0;
    p.by = by;
  }
  private tellOut(out: K.Splat) {
    this.telling.list(out);
    this.say({ e: 'out', ...out });
  }
  /** Counts down someone outside the ring, and takes them out when it runs out. True if it did. */
  private isLost(p: Player) {
    if (jumper(p).aboard) return false;
    if (inRing(this.ring, this.phase.left * TICK, p.body.x, p.body.z)) {
      p.outside = 0;
      return false;
    }
    if (++p.outside < G.RING_OUT) return false;
    this.lose(p, 'ring');
    return true;
  }
  /** Out with nobody to thank for it. */
  lose(p: Player, fate: 'ring' | 'sea') {
    this.putOut(p, 0, fate, { by: p.id, on: p.id, ...(fate === 'ring' ? { ring: 1 } : { sea: 1 }) });
  }
  /** Out by `by`, or 0 for nobody, of which everyone hears `out`. */
  putOut(p: Player, by: number, fate: K.Fate, out: K.Splat) {
    this.fall(p, by);
    this.tellOut(out);
    this.eliminate(p, fate);
  }
  /** Someone goes down, or is up again. */
  tell(e: 'down' | 'up', by: number, on: number) {
    this.telling.list({ by, on, [e]: 1 });
    this.say({ e, by, on });
  }
  /** Out for the rest of the match, leaving what they had where they fell. */
  private eliminate(p: Player, fate: K.Fate) {
    p.fate = fate;
    p.lasted = this.ticks;
    p.outside = 0;
    this.finds.smocks.delete(p.id);
    if (fate === 'late') return;
    this.diary.gone(p);
    this.letGo(p);
  }
  /** What they had is left where they fell, and nothing carries them any more. */
  private letGo(p: Player) {
    const b = jumper(p);
    if ((b.ground || b.swim) && !b.aboard) this.finds.spill(p);
    if (b.air) this.layChute(p, [b.x, b.y - heightOver(this.world, b) + 0.1, b.z, b.air.head]);
    for (const q of this.having('out')) q.out(p);
    delete b.aboard;
    delete b.air;
    delete b.floored;
    for (const kind of WORN) delete b[kind];
  }
  /** Soaked through in an infestation: from now on they are on `team`, and lie there a moment before they get up. */
  private turn(p: Player, team: number, by: Player | undefined) {
    // Robots of the side they leave hear of it, as they would of anyone going out.
    if (by && isRobot(p.id)) this.crew?.warn(p, by);
    this.diary.gone(p, team);
    this.finds.smocks.delete(p.id);
    p.outside = 0;
    p.turned++;
    p.down = R.LIES;
    this.letGo(p);
    p.team = team;
    if (isRobot(p.id)) this.crew!.robot(p).team = team;
  }
  /** Back in where they fell, on their new side, with what everyone starts with. */
  private getUp(p: Player) {
    const { x, y, z, crouch } = p.body;
    p.alive = true;
    p.life++;
    p.busy = 0;
    p.trail = [];
    p.shield = R.LANDED;
    p.body = P.newBody(x, y, z, p.team);
    // Wherever they had to crouch, they still do.
    p.body.crouch = crouch;
    this.equip(p);
    for (const q of this.having('up')) q.up(p);
    this.say({ e: 'back', on: p.id, at: sent(p.body) });
  }
  /** Water of someone's has hit `p`. */
  strike(blow: Blow<G.Gun>, p: Player, at: K.Vec, n: K.Vec) {
    const { rewind = REWIND, by } = blow;
    const isMate = this.teams && blow.team === p.team;
    // A shield that only lag shows still counts, as it looked to whoever fired. What saves them is asked last, as that
    // may use it up.
    const isShielded = p.shield > 0 || (rewind > REWIND && ago(p, rewind)!.shield);
    const safe = isShielded || this.safe(p) || isMate || this.isSpared(p);
    const wet = !safe && this.opened.soak.douse(p, blow.gun);
    if (wet) for (const q of this.having('doused')) q.doused(p);
    this.say({
      e: 'hit',
      b: blow.b,
      by,
      on: p.id,
      at,
      n,
      ...(safe ? { safe: 1 as const } : {}),
      ...(wet ? { wet: 1 as const } : {}),
    });
    // Robots feel water that a shield stops too, as people do.
    if (safe || wet) {
      this.crew?.paint(at, this.find(by), blow.from);
      return;
    }
    const q = this.find(by);
    // Whoever was down already has been counted.
    const counts = !jumper(p).floored;
    if (counts && !this.infests) p.downs++;
    if (!this.falls.floors(p, by)) {
      this.fall(p, by);
      p.near.clear();
      if (this.infests) this.turn(p, blow.team, q);
      else this.eliminate(p, 'splat');
      this.tellOut({ by, on: p.id });
    }
    if (!q || !counts) return;
    q.splats++;
    // Neither a sentry's nor one that lands while they are out or away is part of a streak.
    if (!blow.sentry && q.alive && !q.away) q.streak++;
  }
  /** Whether something of a part's saves them. */
  private isSpared(p: Player) {
    if (!this.having('spared').some(q => q.spared(p))) return false;
    p.shield = R.SAVED;
    return true;
  }
  private finish() {
    this.phase.enter('over', G.ticks(G.OVER));
    this.barrage.clear();
    this.barrage.sentries.list = [];
    this.won = this.winners();
    this.headline = this.robotsWon()
      ? 'The robots win at Splashdown!'
      : outcome(this.won, {
          win: a => `${a} wins at Splashdown!`,
          pair: (a, b) => `${a} and ${b} share the win at Splashdown!`,
          none: 'Nobody is left.',
        });
    this.diary.end(this.headline, this.won);
    endMusic(this.ctx, 'islandEnd', { seed: this.song, fanfare: G.OVER });
  }
  /** Without sides, several were still in when the last person went out. */
  private robotsWon() {
    return !this.teams && this.won.length > 1 && this.players.some(p => !p.fate);
  }
  /** Where they came by how long they lasted, from 1. Whoever came too late to play is behind all who did. */
  placeOf(p: Player) {
    const stood = ({ fate, lasted }: Player) => {
      if (!fate) return Infinity;
      return fate === 'late' ? -1 : lasted;
    };
    return placeOf(this.players, p, stood);
  }
  /**
   * Whichever side, or person, lasted longest. With both sides still in, as when only robots are left or an infestation
   * runs out of time, the one with more.
   */
  private winners(): string[] {
    const here = this.players.filter(p => (isRobot(p.id) || this.seats.person(p.id)) && p.fate !== 'late');
    const left = (side: number) => (this.teams ? here.filter(p => p.team === side && !p.fate).length : 0);
    return lastSides(here, p => this.sideOf(p), left).map(side =>
      this.teams ? G.TEAM_NAMES[side] : this.nameOf(this.find(side)!),
    );
  }

  // ---- What is told of it
  view(): View {
    const { telling, barrage } = this;
    const fight = fightOf(this, this.ctx.music.now());
    const flight = flightView(this);
    if (telling.full) fight.full = telling.before(this.marks, barrage.balls);
    for (const p of this.players) p.fired = false;
    fight.events = telling.take(this.ticks);
    this.marks.tell();
    return Object.assign({ ...fight, ...flight, ...this.finds.view() }, ...this.parts.map(q => q.view())) as View;
  }
  viewFor(id: number): Own {
    const p = id === SPECTATOR ? undefined : this.find(id);
    const use = this.meant.get(id);
    return Object.assign(
      { ...(p ? ownFight(p) : { ack: 0 }), ...this.finds.gotBy(id), ...(use === undefined ? {} : { use }) },
      ...this.having('own').map(q => q.own(id)),
    );
  }
  journal() {
    return this.diary.text();
  }
  journalPage(from?: number) {
    return this.diary.page(from);
  }
  /** For whoever runs the server. */
  monitor() {
    return statsOf(this);
  }
}

export const splashdown = R.GAME.server({
  input: read,
  start: ctx => new Splashdown(ctx),
  wire: K.wire as never,
  prepare: s => {
    const w = island(s.map);
    scoutShore(w);
    leavesOf(w);
    scoutToys(w, 1.5);
    scoutHunt(w, 1.5);
    if (s.fill && guideOf(w, 2)) ashoreIn(w);
  },
});
export type { Input };
