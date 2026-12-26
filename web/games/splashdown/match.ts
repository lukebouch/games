// A match of Splashdown on the server: who is in it, the water in the air and what it does to whom, and the ring. What
// else is on the island is one part each (parts.ts), run from here.
import type { GameMatch, ServerContext } from '../../kit/game.ts';
import { mmss } from '../../kit/format.ts';
import { Events } from '../../kit/match/events.ts';
import { endMusic } from '../../kit/match/music.ts';
import { Phases } from '../../kit/match/phase.ts';
import { Seats } from '../../kit/match/seats.ts';
import { leaders, outcome, ranked } from '../../kit/match/standings.ts';
import { clamp, lerp, shuffle, toward } from '../../kit/math.ts';
import { isRobot } from '../../kit/robots.ts';
import { SPECTATOR, TICK } from '../../shared/protocol.ts';
import { fixed } from '../../shared/delta.ts';
import type { MatchStats } from '../../shared/server/match.ts';
import { atGate, carAt, carry } from '../../engine/coaster.ts';
import type { Step } from '../../engine/inbox.ts';
import { guideOf } from '../../engine/nav.ts';
import { murky, sees, type World } from '../../engine/world.ts';
import { inRing, type Ring } from './fight/ring.ts';
import { Marks } from './fight/marks.ts';
import * as Gear from './fight/thrown.ts';
import * as P from './fight/guns.ts';
import * as K from './fight/messages.ts';
import * as G from './fight/numbers.ts';
import {
  FOLLOW,
  MOST_REWIND,
  REWIND,
  ago,
  newPlayer,
  type Bait,
  type Flying,
  type Player,
  type Seen,
} from './fight/players.ts';
import './sound/music.ts';
import { board, heightOver, step, type Jumper } from './drop.ts';
import { arms } from './arms/arms.ts';
import type { Odd } from './arms/guns.ts';
import { soaking, type Soaking } from './soak/server.ts';
import { settle } from './arms/pocket.ts';
import { chests } from './chests/chests.ts';
import { isGilded, marksOf } from './chests/hoard.ts';
import { ashoreIn } from './sea/ashore.ts';
import { diving } from './sea/diving.ts';
import { fleet } from './fleet/fleet.ts';
import { balloons } from './balloons/balloons.ts';
import { pylonsOf } from './rides/lines.ts';
import { rides } from './rides/rides.ts';
import { railway } from './railway/railway.ts';
import { broughtOn } from './railway/step.ts';
import { tools } from './gadgets/tools.ts';
import { wildlife } from './wildlife/wildlife.ts';
import { coming, scoutShore } from './wave/coming.ts';
import { tempest } from './tempest/tempest.ts';
import { postsOf } from './toys/toy.ts';
import { scoutToys, toys } from './toys/toys.ts';
import { band } from './band/server.ts';
import { jumper, plainly, type Host, type Part, type Spot } from './parts.ts';
import { pick as pickSky, skies } from './skies/skies.ts';
import { leavesOf } from './steeds/ground.ts';
import { steeds } from './steeds/steeds.ts';
import { STANDS, flightOver, ticksOf, type Flight } from './flight.ts';
import { KINDS, WORN, deal, gunWith, hideKeys } from './gear.ts';
import { island, isIsland } from './island.ts';
import { LOOT } from './places.ts';
import { closingRing } from './closing.ts';
import { stock } from './stock.ts';
import { drops } from './drops/server.ts';
import { parklife } from './parklife/server.ts';
import { deal as dealTown, parties, withTown } from './visitors/town.ts';
import { visitors } from './visitors/server.ts';
import { deal as dealDress, statesOf } from './dress/deal.ts';
import { withDress } from './dress/world.ts';
import { dress } from './dress/server.ts';
import { DAYS, dayFor } from './twists/days.ts';
import { twist } from './twists/server.ts';
import { DAYS as SKIES } from './skies/days.ts';
import { forage } from './forage/server.ts';
import { hunt, scoutHunt } from './hunt/server.ts';
import { pals } from './pals/server.ts';
import { awards } from './finale/awards.ts';
import { gulls } from './gull/server.ts';
import { folk } from './folk/server.ts';
import { wardrobe, type Wardrobe } from './wardrobe/server.ts';
import { read, type Input } from './wardrobe/wish.ts';
import { Finds } from './finds.ts';
import { Journal } from './journal.ts';
import { Crew } from './robots/crew.ts';
import { Jumps } from './robots/jump.ts';
import { USE_ELSE, USE_FIND, type Chute, type Own, type View } from './protocol.ts';
import * as R from './rules.ts';

/** How many play, robots included, for each Robots setting. */
const CROWDS = [0, 8, 18, 24] as const;
type Fresh<T> = T extends { id: number } ? Omit<T, 'id'> : never;
/**
 * What soaks someone: a ball, or something going off, for which `gun` is what threw it, or undefined for a water
 * balloon.
 */
type Blow = {
  b: number;
  by: number;
  team: number;
  rewind?: number;
  /** A sentry's of theirs fired it. */ sentry?: boolean;
  gun?: G.Gun;
  /** Where it came from, for robots to turn to. */ from: Spot & { sentry?: boolean };
};
/** How far what a gun fires reaches when it goes off, and how many ways it flings water, or nothing if it doesn't. */
const blastOf = (g: G.Gun) => G.specOf(g).blast;
const vec = (x: number, y: number, z: number): K.Vec => [K.mm(x), K.mm(y), K.mm(z)];

/** A world that is this match's alone, for what stands about in it only this time. */
const ownOf = (w: World): World => (w.under ? w : { ...w, under: w });
type Asked = { [H in keyof Part]?: readonly Part[] };

export class Splashdown implements GameMatch<View, Own, Input> {
  readonly seats: Seats<Player>;
  readonly settings: Readonly<R.Settings>;
  readonly world: World;
  /** The island with this match's own things standing about on it, for whatever keeps people out of them. */
  private readonly land: World;
  /** Two sides, or everyone alone, and whether people are all on one of the two. */
  readonly teams: boolean;
  private readonly together: boolean;
  readonly ring: Ring;
  readonly flight: Flight;
  /** How long that takes, in ticks. */
  private readonly long: number;
  /** What is different today: one of DAYS. */
  readonly day: number;
  /** Which of SKIES it is, who is visiting and what is different about the places, for the log. */
  readonly sky: number;
  readonly today: { visitors: string[]; places: string[] };
  /** Its `left` is in ticks. */
  readonly phase = new Phases<K.Phase>('ready', G.ticks(G.COUNTDOWN));
  ticks = 0;
  balls: Flying[] = [];
  nades: Gear.Nade[] = [];
  sentries: Gear.Sentry[] = [];
  readonly finds: Finds;
  /** Canopies on the ground, where each came down. They stay all match. */
  readonly chutes: Chute[] = [];
  result: string | null = null;
  readonly rnd: () => number;
  /** Null without robots. */
  readonly crew: Crew | null;
  /** Asked in this order whenever only one of them can answer. */
  readonly parts: readonly Part[] = [];
  private readonly ctx: ServerContext<R.Settings>;
  /** It started with someone alone and no robots, so there is nobody to be the last one left of. */
  private readonly alone: boolean;
  private readonly song: number;
  private headline = '';
  private won: string[] = [];
  private events = new Events<K.GameEvent>();
  private eventId = 0;
  private ballId = 0;
  private gearId = 0;
  private feed: K.Splat[] = [];
  private newFeed = 0;
  private seen = 0;
  private full = true;
  private readonly marks: Marks;
  readonly diary: Journal;
  private readonly jumps = new Jumps(this);
  /** Which of STANDS each person started from. */
  private readonly stands = new Map<number, number>();
  /** What a press of G would go to for each person, as `Own.use` tells them, looked into every few ticks. */
  private readonly meant = new Map<number, string>();
  /** Ticks since the plane set off, and which one it did at. */
  private aloft = 0;
  private since = 0;
  private readonly town: ReturnType<typeof visitors>;
  private readonly dressed: ReturnType<typeof dress>;
  private readonly clothes: Wardrobe;
  private readonly soak: Soaking;
  /** Whichever part a ball last met. */
  private met: Part | null = null;
  /** How far off anyone can be made out this tick, as a share of how far on a clear day. */
  private sight = 1;
  /** The parts with each hook, for as long as there are `known` parts. */
  private asked: Asked = {};
  private known = 0;

  /** Visitors only come to the island itself. */
  constructor(
    ctx: ServerContext<R.Settings>,
    rnd: () => number = Math.random,
    field: World = island(),
    town = isIsland(field) ? dealTown(rnd) : [],
    how?: number,
  ) {
    this.ctx = ctx;
    this.rnd = rnd;
    const s = (this.settings = { ...ctx.settings });
    const whole = s.minutes * 60;
    // Which sky it is comes first, as what the places are like goes by the season.
    this.sky = pickSky(s.sky, rnd, ctx.music);
    const states = how ?? (isIsland(field) ? dealDress(rnd, SKIES[this.sky]) : 0);
    this.today = { visitors: parties(town).map(p => p.visitor.id), places: statesOf(states).map(s => s.id) };
    this.world = ownOf(withTown(withDress(field, states), town));
    this.ring = closingRing(this.world, whole * (1 - R.QUIET), rnd);

    this.teams = s.party !== R.SOLO;
    this.seats = new Seats(ctx, newPlayer, [], this.teams ? undefined : G.MOST);
    this.seats.addPeople();
    const who = this.seats.people;
    // Settled here for the whole match, whoever comes and goes: friends only make one side if as many robots as that
    // find room on the other.
    this.together = s.party === R.TOGETHER && !(s.fill > 0 && who.length * 2 > G.MOST);
    const order = shuffle([...who.keys()], rnd);
    const first = rnd() < 0.5 ? 0 : 1;
    if (this.teams)
      who.forEach((p, i) => {
        p.team = this.together ? first : (order.indexOf(i) + first) % 2;
      });
    const robots = this.robotsFor(who.length);
    const names = [...G.ROBOTS];
    this.alone = who.length === 1 && !robots;
    for (let i = 0; i < robots; i++) {
      const team = this.teams ? this.smaller() : G.SOLO;
      const p = this.seats.addRobot();
      p.team = team;
      p.bot = names.splice(Math.floor(rnd() * names.length), 1)[0];
    }
    this.crew = robots
      ? new Crew(this, rnd, {
          gunFor: p => this.finds.pick(p),
          quest: p => this.having('heed').reduce<Spot | null>((to, q) => q.heed(p, to), this.finds.quest(p)),
          keen: () =>
            this.sight *
            lerp(R.CALM, 1, clamp((1 - (this.phase.left * TICK) / whole - R.EARLY) / (R.BOLD - R.EARLY), 0, 1)),
        })
      : null;
    for (const p of this.seats.robots) order.push(this.players.indexOf(p));
    for (const i of order) this.enter(this.players[i]);
    this.song = ctx.music.cue('island').seed;

    this.land = { ...this.world };
    this.flight = flightOver(field.w, field.d, rnd);
    this.long = ticksOf(this.flight);
    this.day = dayFor(s.twist, rnd);
    const { swap } = DAYS[this.day];
    this.finds = new Finds(
      this,
      hideKeys(
        stock(deal(LOOT.length, rnd), rnd).map(n => (n && swap ? 1 + KINDS.indexOf(swap(KINDS[n - 1], rnd)) : n)),
        marksOf(this.world, 'chest').filter(isGilded).length,
        rnd,
      ),
    );
    const host = this.host();
    const sky = skies(host, this.sky, whole, ctx.music);
    if (sky.wind) this.flight.wind = sky.wind;
    // The toys find their places first, and what there is to do in the park keeps clear of them.
    const play = toys(host);
    const locals = folk(
      host,
      sky.view().sky,
      play.toys.map(({ x, z, k }) => ({ x, z, r: k.where[0].room + 1 })),
    );
    const tunes = band(host, [
      ...play.toys.map(({ x, z, k }) => ({ x, z, r: k.where[0].room })),
      ...statesOf(states).flatMap(s => s.finds.map(([x, , z]) => ({ x, z, r: 1 }))),
    ]);
    this.world.posts = this.land.posts = [...pylonsOf(this.land), ...postsOf(play.toys), ...locals.posts];
    // The craft are out before the animals to ride, which keep clear of them, but are asked after them.
    const craft = fleet(host);
    const about = play.toys.map(({ x, z, k }) => ({ x, z, room: k.where[0].room }));
    let wild: ReturnType<typeof wildlife>;
    let herd: ReturnType<typeof steeds>, plants: ReturnType<typeof forage>;
    const parts = [
      locals,
      railway(host, DAYS[this.day]),
      (herd = steeds(host)),
      craft,
      rides(host),
      chests(host, DAYS[this.day]),
      drops(host, DAYS[this.day]),
      diving(host),
      tools(host),
      coming(host),
      parklife(host, about),
      (wild = wildlife(host)),
      twist(host, this.day),
      (this.town = visitors(host, town)),
      (this.dressed = dress(host, states)),
      awards(host),
      gulls(host),
      (this.clothes = wardrobe(host)),
      play,
      sky,
      arms(host),
      (plants = forage(host, SKIES[sky.view().sky![0]].season, wild.herds, about)),
      ...tempest(host, sky),
      (this.soak = soaking(host, this.finds.smocks)),
      tunes,
    ];
    // The balloons keep clear of all that, and whoever is in one gets out before anything else is asked.
    const up = balloons(
      host,
      sky.view().sky!,
      [
        ...about,
        ...herd.all.map(({ at: { x, z } }) => ({ x, z, room: 2 })),
        ...plants.plants.map(({ x, z }) => ({ x, z, room: 1.5 })),
        ...tunes.posts.map(({ x, z }) => ({ x, z, room: 1.5 })),
      ],
      wild.legend,
      parties(town).find(p => p.visitor.id === 'balloons')?.ground,
    );
    const kept = [
      ...about,
      ...statesOf(states).flatMap(s => s.finds.map(([x, , z]) => ({ x, z, room: 0 }))),
      ...plants.plants.map(({ x, z }) => ({ x, z, room: 1 })),
      ...wild.herds.herds.flatMap(({ den: d }) => (d ? [{ x: d.x, z: d.z, room: 3 }] : [])),
      ...tunes.posts.map(({ x, z }) => ({ x, z, room: 1.5 })),
      ...up.balloons.map(({ at: { x, z } }) => ({ x, z, room: 4 })),
    ];
    const dug = hunt(host, isIsland(field) ? field : null, kept, locals);
    this.parts = [up, ...parts, dug];
    // The small animals that take to people find room among everything else, and are the last that G is for.
    this.parts = [
      ...this.parts,
      pals(
        host,
        [
          ...kept,
          ...herd.all.map(({ at: { x, z } }) => ({ x, z, room: 2.5 })),
          ...dug.caches.map(
            ({
              view: {
                cross: { x, z },
              },
            }) => ({ x, z, room: 1.5 }),
          ),
          ...dug.clues.map(({ x, z }) => ({ x, z, room: 1 })),
        ],
        wild.herds,
      ),
    ];
    this.marks = new Marks(this.world);
    for (const p of shuffle([...this.players], rnd)) this.takeOff(p);
    this.look();
    this.diary = new Journal(this);
  }

  // ---- who is in it ----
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
  /**
   * How many robots to start with. With people all on one side there are as many on the other, as far as there is room.
   */
  private robotsFor(people: number) {
    if (!this.settings.fill) return 0;
    const want = Math.max(0, CROWDS[this.settings.fill] - people);
    return this.together ? Math.max(want, Math.min(people, G.MOST - people)) : want;
  }
  private smaller() {
    const n = (t: number, on: (p: Player) => boolean) => this.players.filter(p => p.team === t && on(p)).length;
    const soaked = (t: number) => this.players.reduce((n, p) => n + (p.team === t ? p.splats : 0), 0);
    const d = n(0, () => true) - n(1, () => true) || n(0, p => !p.away) - n(1, p => !p.away) || soaked(0) - soaked(1);
    return d < 0 ? G.RED : d > 0 ? G.BLUE : Math.floor(this.rnd() * 2);
  }
  accepting() {
    return this.phase.is('ready') || (this.phase.is('play') && this.phase.left > G.ticks(30));
  }
  join(id: number, color: number) {
    this.full = true;
    let p = this.find(id);
    if (!p) {
      // In the countdown a robot goes, and the newcomer starts afresh on its side. After it they only watch until the
      // next match.
      const late = !this.phase.is('ready');
      const ours = this.ours();
      const seat = late ? undefined : this.seat(ours);
      const team = ours ?? (seat ? seat.team : this.teams ? this.smaller() : G.SOLO);
      if (seat) this.drop(seat);
      p = this.seats.newcomer(id, color);
      p.team = team;
      this.diary.note('join', p, seat);
      if (late) this.eliminate(p, 'late');
    } else if (p.away) this.diary.note('join', p);
    p.inbox.reset();
    p.away = false;
    // A second tab, or coming back in time, takes over as they are.
    if (!p.alive && !p.fate && !this.phase.is('over')) {
      this.enter(p);
      this.takeOff(p);
    }
  }
  /** The side people all play on, when they do: that of whoever is there already, or the smaller. */
  private ours() {
    return this.together ? (this.seats.people.find(p => p.team >= 0)?.team ?? this.smaller()) : undefined;
  }
  /**
   * The robot a newcomer takes over from, if there is no room for them otherwise or they would make the sides uneven.
   * With people together on side `ours`, one of ours if there is one, so the robots' side stays as it is.
   */
  private seat(ours?: number): Player | undefined {
    const n = (t: number, of = this.players) => of.filter(p => p.team === t).length;
    const room = this.players.length < G.MOST;
    const { people, robots } = this.seats;
    if (ours !== undefined) {
      const mine = robots.filter(p => p.team === ours);
      if (room && (n(ours) < n(1 - ours) || !mine.length)) return;
      return ranked(mine.length ? mine : robots, p => -p.splats)[0];
    }
    if (room && !(this.teams && n(0) === n(1))) return;
    return ranked(
      robots,
      ...(this.teams ? [(p: Player) => n(p.team), (p: Player) => -n(p.team, people)] : []),
      p => -p.splats,
    )[0];
  }
  private drop(p: Player) {
    this.seats.drop(p);
    this.sentries = this.sentries.filter(s => s.by !== p.id);
    this.nades = this.nades.filter(n => n.by !== p.id);
  }
  leave(id: number) {
    const p = this.find(id);
    if (!p) return;
    // Their body stands where it is for a while, so leaving is no way out of trouble.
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
    const foes = (this.teams ? new Set(this.players.map(q => q.team)).size : this.players.length) > 1;
    if (this.seats.people.every(p => p.fate) || (!foes && !this.alone)) this.finish();
  }
  watch() {
    this.full = true;
  }
  input(id: number, i: Input) {
    const p = this.find(id);
    if (!p) return;
    if (i.a === 'wear') this.clothes.wish(p, { hat: i.hat ?? -1, canopy: i.canopy ?? -1 });
    else if (!p.away) p.inbox.push(i.k, i.t);
  }

  // ---- into the plane, and out of it ----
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
    const taken = new Set(this.players.filter(q => q !== p && jumper(q).aboard).map(q => this.stands.get(q.id)));
    const n = Math.max(
      0,
      STANDS.findIndex((_, i) => !taken.has(i)),
    );
    const b = jumper(p);
    const h = gunWith(G.PISTOL);
    p.weapon = P.newWeapon(G.PISTOL);
    p.weapon.spare = h.spare;
    p.weapon.bag = [h];
    this.stands.set(p.id, n);
    p.yaw = board(b, this.flight, n);
    const { worn = [], grenades = 0 } = DAYS[this.day];
    for (const k of worn) b[k] = true;
    p.grenades = grenades;
    p.sentries = 0;
    delete b.slots;
    settle(p);
    if (isRobot(p.id)) this.jumps.pick(p);
  }
  /** Where they last came down, as a cannon or a geyser has them do it again. */
  private layChute(p: Player, [x, y, z, yaw]: NonNullable<Jumper['laid']>) {
    const n = this.chutes.findIndex(c => c.by === p.id);
    this.chutes[n < 0 ? this.chutes.length : n] = { by: p.id, p: vec(x, y, z), yaw: K.mm(yaw) };
  }

  // ---- the parts ----
  /** Those with a hook of that name, in their order. */
  having<H extends keyof Part>(hook: H): readonly (Part & Required<Pick<Part, H>>)[] {
    if (this.known !== this.parts.length) {
      this.known = this.parts.length;
      this.asked = {};
    }
    return (this.asked[hook] ??= this.parts.filter(q => q[hook])) as readonly (Part & Required<Pick<Part, H>>)[];
  }
  private look() {
    this.sight = this.having('sight').reduce((far, q) => far * q.sight(), 1);
  }
  private host(): Host {
    const m = (() => this)(); // Inside the getters `this` is the host itself.
    return {
      world: this.land,
      teams: this.teams,
      ring: this.ring,
      rnd: this.rnd,
      find: id => this.find(id),
      get players() {
        return m.players;
      },
      get ticks() {
        return m.ticks;
      },
      get played() {
        return m.phase.is('play') ? m.phase.t * TICK : 0;
      },
      get left() {
        return m.phase.left * TICK;
      },
      get lying() {
        return m.finds.dropped;
      },
      get over() {
        return m.phase.is('over');
      },
      get sight() {
        return m.sight;
      },
      get guide() {
        return m.crew?.guide ?? null;
      },
      inside: (x, z, seconds) => inRing(this.ring, this.phase.left * TICK - seconds, x, z),
      lay: (kind, at, n) => this.finds.lay(kind, at, n),
      wants: (p, f) => this.finds.wants(p, { kind: f.kind, n: f.n ?? this.finds.loaded(f.kind) }),
      disarm: p => this.finds.disarm(p),
      wash: (wet, rough) => {
        this.wash(wet, rough);
        for (const q of this.having('soaked')) q.soaked(rough);
      },
      surge: top => {
        this.world.surge = this.land.surge = top;
      },
      nature: to => {
        Object.assign(this.world, to);
        Object.assign(this.land, to);
      },
      drown: p => this.lose(p, 'sea'),
      hid: (p, from, o) => this.hides(o, p) || this.veils(from.x, from.y, from.z, o.body.x, o.body.y + 1.2, o.body.z),
      finds: () => this.finds.lying(),
      sweep: covered =>
        [...this.finds.lying()]
          .filter(f => covered(...f.p))
          .map(f => {
            f.take();
            return { kind: f.kind, n: f.n, p: f.p };
          }),
      reached: p => [
        ...this.having('reach').flatMap(q => q.reach(p) ?? []),
        ...[...this.finds.takes(p, true)].map(({ p: [x, y, z] }) => ({ x, y, z })),
      ],
      loud: (p, far) => {
        this.crew?.hear(p, far);
      },
      did: (p, what, which) => {
        this.diary.did(p, what, which);
        for (const o of this.having('did')) o.did(p, what, which);
      },
      squirt: (by, x, y, z, yaw, pitch, gun) => {
        this.balls.push(...this.fired(by, P.shot(x, y, z, yaw, pitch, by.id, this.ticks, gun), 0, gun, true));
      },
    };
  }
  /** Everything a press of G could go to, for them, the plainest first: a part, or null for what lies at their feet. */
  private uses(p: Player, k?: K.Control): (Part | null)[] {
    const all: [number, Part | null][] = [];
    for (const q of this.having('reach')) {
      const at = q.reach(p);
      if (at) all.push([plainly(p, at), q]);
    }
    const [find] = this.finds.swaps(p, k);
    if (find) all.push([plainly(p, { x: find.p[0], z: find.p[2] }), null]);
    return all.sort((a, b) => a[0] - b[0]).map(([, q]) => q);
  }
  /** Whether something lies where robots can't get to it, or shouldn't, for what stands about there. */
  beyond(at: readonly [number, number, number]) {
    return this.town.beyond(at) || this.dressed.beyond(at);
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
  private safe(p: Player) {
    const b = jumper(p);
    return !!b.aboard || !!b.air || this.having('safe').some(q => q.safe(p));
  }

  // ---- a tick ----
  tick() {
    this.look();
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
    const steps: Step[] = isRobot(p.id) ? this.robotSteps(p) : p.away ? [{ seq: 0, k: p.inbox.held }] : p.inbox.next();
    if (!steps.length && p.alive && p.body.ride && this.phase.is('play'))
      carry(this.world, p.body, p.body.ride.car, this.ticks);
    for (const { seq, k, t } of steps) {
      if (
        this.ctx.active &&
        seq &&
        !p.bot &&
        (k.side || k.fwd || k.b & (K.FIRE | K.JUMP | K.USE) || k.yaw !== p.yaw || k.pitch !== p.pitch)
      )
        this.ctx.active(p.id);
      if (seq) {
        p.yaw = k.yaw;
        p.pitch = k.pitch;
      }
      if (typeof t === 'number') p.rewind = toward(p.rewind, clamp(this.ticks - t, REWIND, MOST_REWIND), FOLLOW);
      if (!this.phase.is('play')) continue;
      if (p.fate) {
        for (const q of this.having('after')) q.after(p, k);
      }
      if (!p.alive) continue;
      const loading = p.weapon.reload > 0;
      if (this.move(p, k)) shots.push(...this.shoot(p, k, seq));
      if (p.busy) p.busy--;
      if (k.b & K.USE) this.use(p, k);
      if (!loading && p.weapon.reload > 0) this.say({ e: 'reload', by: p.id });
    }
  }
  /** What a robot does this tick. */
  private robotSteps(p: Player): Step[] {
    const b = jumper(p);
    if (b.aboard || b.air) return this.jumps.steps(p);
    for (const q of this.having('steps')) {
      const steps = q.steps(p);
      if (steps) return steps;
    }
    return this.crew!.steps(p);
  }
  /** One control of theirs, in play. True if a ball leaves their gun. */
  protected move(p: Player, k: K.Control): boolean {
    const b = jumper(p);
    const up = !!(b.aboard || b.air);
    const ball = step(this.land, b, p.weapon, k, false, this.ticks);
    if (up && !b.aboard && !b.air && b.laid) {
      p.shield = R.LANDED;
      this.layChute(p, b.laid);
    }
    if (!up && k.b & K.DROP && !this.having('press').some(q => !q.reach && q.press(p))) {
      for (const q of this.uses(p, k)) {
        if (q ? q.press!(p) : this.finds.take(p, k)) break;
      }
    }
    for (const q of this.having('moved')) q.moved(p, k);
    return ball;
  }
  /** Everything that happens but for what people do and the water in the air. */
  private stir() {
    if (!this.aloft++) this.since = this.ticks - 1;
    if (this.ticks % 6 === 0) {
      for (const p of this.players) {
        const b = jumper(p);
        if (p.alive && (b.ground || b.swim) && !b.aboard) {
          this.finds.take(p);
          if (isRobot(p.id)) this.crew!.robot(p).gun = this.finds.pick(p);
        }
      }
    }
    for (const p of this.players) jumper(p).pack = this.finds.packOf(p);
    for (const q of this.having('tick')) q.tick();
    for (const p of this.players) {
      if (p.alive) settle(p);
    }
    // Once everything has moved, so that it is what a press would do now.
    for (const p of this.players) {
      if (!isRobot(p.id) && (this.ticks + p.id) % 3 === 0) {
        const b = jumper(p);
        const [to] = p.alive && !b.aboard && !b.air ? this.uses(p) : [];
        if (to === undefined) this.meant.delete(p.id);
        else this.meant.set(p.id, to ? (to.is ?? USE_ELSE) : USE_FIND);
      }
    }
  }
  private play(shots: Flying[]) {
    for (const p of this.players) {
      if (!p.alive) continue;
      // Gone too long: it is over for them, though nobody splatted them.
      if (p.away && --p.grace < 0) {
        p.alive = false;
        p.streak = 0;
        p.by = 0;
        this.eliminate(p, 'away');
        continue;
      }
      if (!p.away) p.grace = Math.min(G.GRACE, p.grace + G.GRACE_BACK);
      if (this.outside(p)) continue;
      if (p.body.waiting && !p.away && !isRobot(p.id) && atGate(this.world, p.body)) this.seatIn(p);
      p.trail.push({ x: p.body.x, y: p.body.y, z: p.body.z, crouch: p.body.crouch, shield: p.shield > 0 });
      if (p.trail.length > MOST_REWIND + 1) p.trail.shift();
    }
    this.fly();
    this.blow();
    this.guard(shots);
    this.balls.push(...shots);
    for (const p of this.players) {
      if (p.shield) p.shield--;
    }
    const remaining = this.players.filter(p => !p.fate);
    // The clock stays at zero in overtime. Only solo practice ends on time.
    const decided = this.alone ? !this.phase.left : new Set(remaining.map(p => this.sideOf(p))).size <= 1;
    // A robot-only simulation plays to a decision. In a room, stop when the last person is out.
    if (decided || (remaining.every(p => isRobot(p.id)) && this.seats.people.length > 0)) this.finish();
  }
  /** Into the coaster's car that is at its gate, if that is free. */
  private seatIn(p: Player) {
    const cars = this.world.coaster!;
    const gate = cars[0];
    const car = cars.findIndex((c, i) => {
      const at = carAt(c, this.ticks * TICK);
      return (
        Math.abs(at.x - gate.x) < 1 &&
        Math.abs(at.z - gate.z) < 1 &&
        !this.players.some(q => q.alive && q.body.ride?.car === i)
      );
    });
    if (car >= 0) {
      delete p.body.waiting;
      carry(this.world, p.body, car, this.ticks);
    }
  }

  // ---- who is out ----
  /** Counts down someone outside the ring, and takes them out when it runs out. True if it did. */
  private outside(p: Player) {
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
  private lose(p: Player, fate: 'ring' | 'sea') {
    p.alive = false;
    p.streak = 0;
    p.by = 0;
    const out: K.Splat = { by: p.id, on: p.id, ...(fate === 'ring' ? { ring: 1 } : { sea: 1 }) };
    this.tellOut(out);
    this.eliminate(p, fate);
  }
  private tellOut(out: K.Splat) {
    this.feed.push(out);
    this.newFeed++;
    if (this.feed.length > G.FEED_KEPT) this.feed.shift();
    this.say({ e: 'out', ...out });
  }
  /** Out for the rest of the match, leaving what they had where they fell. */
  private eliminate(p: Player, fate: K.Fate) {
    p.fate = fate;
    p.lasted = this.ticks;
    p.outside = 0;
    this.finds.smocks.delete(p.id);
    if (fate === 'late') return;
    this.diary.gone(p);
    const b = jumper(p);
    if ((b.ground || b.swim) && !b.aboard) this.finds.spill(p);
    if (b.air) this.layChute(p, [b.x, b.y - heightOver(this.world, b) + 0.1, b.z, b.air.head]);
    for (const q of this.having('out')) q.out(p);
    delete b.aboard;
    delete b.air;
    for (const kind of WORN) delete b[kind];
  }
  /** Whose side they are on: a team's, or without teams their own. */
  private sideOf(p: Player) {
    return this.teams ? p.team : p.id;
  }
  /** How many each side has still in, with sides. */
  get left(): [red: number, blue: number] {
    const n = (t: number) => this.players.filter(p => p.team === t && !p.fate).length;
    return [n(G.RED), n(G.BLUE)];
  }
  private finish() {
    this.phase.enter('over', G.ticks(G.OVER));
    for (const b of this.balls) this.say({ e: 'gone', b: b.view.b });
    this.balls = [];
    this.nades = [];
    this.sentries = [];
    this.won = this.winners();
    this.headline = outcome(this.won, {
      win: a => `${a} wins at Splashdown!`,
      pair: (a, b) => `${a} and ${b} share the win at Splashdown!`,
      none: 'Nobody is left.',
    });
    this.diary.end(this.headline, this.won);
    endMusic(this.ctx, 'islandEnd', { seed: this.song, fanfare: G.OVER });
  }
  /** Whichever side, or person, lasted longest. */
  private winners(): string[] {
    const on = this.players.filter(p => (isRobot(p.id) || this.seats.person(p.id)) && p.fate !== 'late');
    const last = (side: number) =>
      Math.max(...on.filter(p => this.sideOf(p) === side).map(p => (p.fate ? p.lasted : Infinity)));
    return leaders([...new Set(on.map(p => this.sideOf(p)))], last).map(s =>
      this.teams ? G.TEAM_NAMES[s] : this.nameOf(this.find(s)!),
    );
  }

  // ---- water in the air ----
  private say(e: Fresh<K.GameEvent>) {
    const made = { ...e, id: ++this.eventId } as K.GameEvent;
    this.events.must(made);
    this.diary?.event(made);
  }
  /** Throws or places what is in hand. */
  private use(p: Player, k: K.Control) {
    const item = K.itemOf(k);
    if (p.busy) return;
    if (item === G.GRENADE && p.grenades) {
      const n = Gear.toss(p.body, k, ++this.gearId, p.id);
      this.nades.push(n);
      p.grenades--;
      this.say({ e: 'toss', by: p.id, at: vec(n.x, n.y, n.z) });
    } else if (item === G.SENTRY && p.sentries) {
      const s = Gear.placeFor(this.world, p.body, k.yaw);
      if (
        !s ||
        Gear.crowded(
          s.x,
          s.z,
          this.sentries.filter(o => o.by === p.id || (this.teams && this.find(o.by)!.team === p.team)),
        )
      )
        return;
      const mine = this.sentries.filter(o => o.by === p.id);
      if (mine.length >= G.SENTRY_MOST) this.sentries = this.sentries.filter(o => o !== mine[0]);
      this.sentries.push({
        id: ++this.gearId,
        by: p.id,
        ...s,
        yaw: k.yaw,
        aim: k.yaw,
        pitch: 0,
        cool: G.SENTRY_FIRE,
        hp: G.SENTRY_HP,
      });
      p.sentries--;
      this.say({ e: 'placed', by: p.id, at: vec(s.x, s.y, s.z) });
    } else {
      return;
    }
    p.shield = 0;
    p.busy = G.USE_TICKS;
  }
  private shoot(p: Player, k: K.Control, seq: number): Flying[] {
    const b = P.fire(p.body, p.weapon, k, p.id, seq);
    const quiet = !!b.as?.quiet;
    p.shield = 0;
    p.fired ||= !quiet;
    const balls = this.fired(p, b, seq, p.weapon.gun);
    if (!quiet) this.crew?.hear(p);
    return balls;
  }
  /** Tells everyone of a ball, and gives it with any that fan out with it, whose ids follow on from its own. */
  private fired(p: Player, b: P.Ball, seq: number, gun: G.Gun, sentry = false): Flying[] {
    const all = P.fanned(b, seq);
    const view: K.BallView = {
      b: this.ballId + 1,
      by: p.id,
      seq,
      tick: this.ticks,
      at: vec(b.x, b.y, b.z),
      v: vec(b.vx, b.vy, b.vz),
      gun,
      ...(sentry ? { sentry: 1 as const } : {}),
    };
    this.say({ e: 'shot', ...view });
    return all.map(one => ({
      ...one,
      view: { ...view, b: ++this.ballId },
      team: p.team,
      c: this.colourOf(p),
      rewind: sentry ? REWIND : Math.round(p.rewind),
    }));
  }
  private colourOf(p: Player) {
    return this.teams ? p.team : p.color;
  }
  /**
   * Where someone was `back` ticks ago as `by` was shown them. What carries them is drawn nearer to now than people on
   * foot.
   */
  private shown(by: number, p: Player, back: number): Seen {
    return broughtOn(this.land, this.find(by)?.body, p.body, ago(p, back)!, this.ticks, back);
  }
  /** The first part that a ball meets on its way this tick, 0 to 1 of it, or null. */
  private blocks(...way: [ox: number, oy: number, oz: number, dx: number, dy: number, dz: number]) {
    let near: number | null = null;
    for (const q of this.having('blocks')) {
      const at = q.blocks(...way);
      if (at !== null && (near === null || at < near)) {
        near = at;
        this.met = q;
      }
    }
    return near;
  }
  private fly() {
    const still: Flying[] = [];
    for (const b of this.balls) {
      const ox = b.x;
      const oy = b.y;
      const oz = b.z;
      const { by: whose, gun, sentry } = b.view;
      const by = this.find(whose);
      const bursts = blastOf(gun);
      const from = { x: b.view.at[0], y: b.view.at[1], z: b.view.at[2], sentry: !!sentry };
      // On teams, water goes through its own side, so no teammate soaks up a shot.
      const hit = P.stepBall(
        this.world,
        b,
        this.players
          .filter(p => p.alive && p.id !== whose && !(this.teams && p.team === b.team))
          .map(p => P.targetOf(p.id, this.shown(whose, p, b.rewind))),
      );
      const dx = b.x - ox;
      const dy = b.y - oy;
      const dz = b.z - oz;
      const along = this.blocks(ox, oy, oz, dx, dy, dz);
      for (const q of this.having('graze')) q.graze(ox, oy, oz, dx, dy, dz);
      if (along !== null && !(hit && hit !== 'gone' && hit.on !== null)) {
        const x = ox + dx * along;
        const y = oy + dy * along;
        const z = oz + dz * along;
        const l = Math.hypot(b.vx, b.vy, b.vz) || 1;
        if (bursts) {
          this.rocket(b, x, y, z);
        } else {
          this.say({ e: 'ding', b: b.view.b, by: whose, at: vec(x, y, z), n: vec(-b.vx / l, -b.vy / l, -b.vz / l) });
          if (by) this.met?.hit?.(by, vec(x, y, z));
        }
        continue;
      }
      // A sentry of the other side in the way this tick, before whatever else it met, takes the hit.
      if (by && this.sentries.length) {
        let near = Infinity;
        let on: Gear.Sentry | null = null;
        for (const s of this.sentries) {
          const f = this.against(by, s) ? Gear.strikes(s, ox, oy, oz, dx, dy, dz) : null;
          if (f !== null && f < near) {
            near = f;
            on = s;
          }
        }
        if (on) {
          const x = ox + dx * near;
          const y = oy + dy * near;
          const z = oz + dz * near;
          const l = Math.hypot(dx, dy, dz) || 1;
          if (bursts) {
            this.rocket(b, x, y, z);
            continue;
          }
          this.say({ e: 'ding', b: b.view.b, by: whose, at: vec(x, y, z), n: vec(-dx / l, -dy / l, -dz / l) });
          this.dent(on, whose, 1);
          continue;
        }
      }
      // Robots feel water going past their head, as people do, though it lands far off.
      const end = hit && hit !== 'gone' ? hit : b;
      if (by && !sentry) this.press(by, ox, oy, oz, end);
      this.crew?.pass({ x: ox, y: oy, z: oz }, end, by, from, (b.felt ??= []));
      if (!hit) {
        still.push(b);
        continue;
      }
      const blow = (n: number): Blow => ({ b: n, rewind: b.rewind, by: whose, team: b.team, gun, from });
      // What bursts does so on whatever it meets, or at the end of its flight.
      if (bursts && (hit !== 'gone' || b.t <= 0)) {
        const on = hit !== 'gone' && hit.on !== null ? hit.on : undefined;
        if (hit !== 'gone' && on !== undefined)
          this.strike(blow(b.view.b), this.find(on)!, vec(hit.x, hit.y, hit.z), vec(hit.nx, hit.ny, hit.nz));
        this.rocket(b, b.x, b.y, b.z, on);
        continue;
      }
      if (hit === 'gone') {
        this.say({ e: 'gone', b: b.view.b });
        continue;
      }
      const at = vec(hit.x, hit.y, hit.z);
      const n = vec(hit.nx, hit.ny, hit.nz);
      if (hit.on === null) {
        this.mark({ b: b.view.b, by: whose, c: b.c, at, n, ...(b.as?.leaves ? { gun: gun as Odd } : {}) });
        // Robots notice water landing close by, as people do.
        this.crew?.paint(at, by, from, b.felt);
      } else {
        this.strike({ ...blow(b.view.b), sentry: !!sentry }, this.find(hit.on)!, at, n);
      }
    }
    this.balls = still;
  }
  private mark(paint: K.Paint, quiet = false) {
    for (const q of this.having('painted')) q.painted(paint.by, paint.at, paint.n);
    this.marks.add(paint);
    this.say({ e: 'paint', ...paint, ...(quiet ? { quiet: 1 as const } : {}) });
  }
  /**
   * Water has got to the marks where `wet` says, which come off, and to the sentries where `rough` does, which break.
   */
  private wash(wet: (x: number, y: number, z: number) => boolean, rough: (x: number, y: number, z: number) => boolean) {
    this.marks.wash(wet);
    for (const s of [...this.sentries]) {
      if (rough(s.x, s.y, s.z)) this.dent(s, s.by, s.hp);
    }
  }
  /**
   * Water of `q`'s going from `a` to `e` this tick: whoever on another side it hit or passed close by remembers it for
   * a while.
   */
  private press(q: Player, ax: number, ay: number, az: number, e: Spot) {
    const dx = e.x - ax;
    const dy = e.y - ay;
    const dz = e.z - az;
    const l = dx * dx + dy * dy + dz * dz || 1;
    for (const p of this.players) {
      if (!p.alive || p === q || (this.teams && p.team === q.team)) continue;
      const b = p.body;
      const y = b.y + P.heightOf(b) / 2;
      const f = clamp(((b.x - ax) * dx + (y - ay) * dy + (b.z - az) * dz) / l, 0, 1);
      if (Math.hypot(ax + dx * f - b.x, ay + dy * f - y, az + dz * f - b.z) < G.PRESSED_NEAR + G.HALF)
        p.near.set(q.id, this.ticks);
    }
  }
  private strike(b: Blow, p: Player, at: K.Vec, n: K.Vec) {
    const { rewind = REWIND, by } = b;
    const mate = this.teams && b.team === p.team;
    // A shield that only lag shows still counts, as it looked to whoever fired. What saves them is asked last, as that
    // may use it up.
    const safe = p.shield > 0 || (rewind > REWIND && ago(p, rewind)!.shield) || this.safe(p) || mate || this.spared(p);
    const wet = !safe && this.soak.douse(p, b.gun);
    if (wet) {
      for (const q of this.having('doused')) q.doused(p);
    }
    this.say({
      e: 'hit',
      b: b.b,
      by,
      on: p.id,
      at,
      n,
      ...(safe ? { safe: 1 as const } : wet ? { wet: 1 as const } : {}),
    });
    // Robots feel water that a shield stops too, as people do.
    if (safe || wet) {
      this.crew?.paint(at, this.find(by), b.from);
      return;
    }
    p.alive = false;
    p.streak = 0;
    p.by = by;
    p.near.clear();
    this.eliminate(p, 'splat');
    this.tellOut({ by, on: p.id });
    const q = this.find(by);
    if (!q) return;
    q.splats++;
    // Neither a sentry's nor one that lands while they are out or away is part of a streak.
    if (!b.sentry && q.alive && !q.away) q.streak++;
  }
  /** Whether something of a part's saves them. */
  private spared(p: Player) {
    if (!this.having('spared').some(q => q.spared(p))) return false;
    p.shield = R.SAVED;
    return true;
  }

  // ---- sentries, and what goes off ----
  /** Whether water of `p`'s does a sentry harm: anyone's but its owner's side's. */
  private against(p: Player, s: Gear.Sentry) {
    return s.by !== p.id && !(this.teams && this.find(s.by)?.team === p.team);
  }
  /** A sentry takes `n` hits from `by`, and breaks once it has had all it can take. */
  private dent(s: Gear.Sentry, by: number, n: number) {
    s.hp -= n;
    if (s.hp > 0) return;
    this.sentries = this.sentries.filter(o => o !== s);
    this.say({ e: 'wreck', of: s.by, by, at: vec(s.x, s.y, s.z) });
  }
  private guard(shots: Flying[]) {
    for (const s of this.sentries) {
      const p = this.find(s.by)!;
      const eye = s.y + Gear.SENTRY_EYE;
      const foes = this.players.filter(
        o =>
          o.alive &&
          o !== p &&
          !(this.teams && o.team === p.team) &&
          !o.shield &&
          !this.safe(o) &&
          !murky(this.world, s.x, eye, s.z, o.body.x, P.eyeOf(o.body), o.body.z) &&
          !this.hides(o, p) &&
          !this.veils(s.x, eye, s.z, o.body.x, o.body.y + 1, o.body.z),
      );
      if (
        Gear.stepSentry(
          this.world,
          s,
          foes.map(o => o.body),
        )
      )
        shots.push(
          ...this.fired(
            p,
            P.shot(s.x, eye, s.z, s.aim, s.pitch, s.id, this.ticks, G.RIFLE, G.SENTRY_SPREAD),
            0,
            G.RIFLE,
            true,
          ),
        );
    }
  }
  private blow() {
    const off = this.nades.filter(n => Gear.stepNade(this.world, n));
    this.nades = this.nades.filter(n => !off.includes(n));
    for (const n of off) this.burst(this.find(n.by)!, n, G.BLAST, REWIND);
  }
  /**
   * Something of `p`'s going off at `n`, `reach` metres across, on everyone as they were `rewind` ticks ago. It does
   * `p` no harm, nor `spared`, whom what burst itself already met.
   */
  private burst(p: Player, n: Spot, reach: number, rewind: number, spared?: number, gun?: G.Gun) {
    const at = vec(n.x, n.y, n.z);
    this.say({ e: 'boom', by: p.id, at, ...(gun === G.RPG ? { rocket: 1 as const } : G.isOdd(gun) ? { gun } : {}) });
    for (const h of Gear.sprayed(this.world, n, reach, gun === undefined ? undefined : blastOf(gun)!.marks))
      this.mark(
        { b: ++this.ballId, by: p.id, c: this.colourOf(p), at: vec(h.x, h.y, h.z), n: vec(h.nx, h.ny, h.nz) },
        true,
      );
    // Water balloons are drawn as far behind as everyone else, so lag makes no difference, and what is fired goes off
    // on them as whoever fired it saw them.
    for (const o of this.players) {
      if (o === p || o.id === spared || !o.alive || !o.trail.length) continue;
      const s = this.shown(p.id, o, rewind);
      if (Gear.blasts(this.world, n, P.targetOf(o.id, s), reach))
        this.strike(
          { b: ++this.ballId, by: p.id, team: p.team, rewind, gun, from: n },
          o,
          vec(s.x, s.y + 1, s.z),
          [0, 1, 0],
        );
    }
    for (const s of this.sentries) {
      if (
        this.against(p, s) &&
        Math.hypot(s.x - n.x, s.y + 0.6 - n.y, s.z - n.z) < reach &&
        sees(this.world, n.x, n.y + 0.3, n.z, s.x, s.y + 0.6, s.z)
      )
        this.dent(s, p.id, G.SENTRY_BLAST);
    }
    for (const q of this.having('boom')) q.boom(p, at, reach);
  }
  /** What bursts where it lands doing so, a little back along its way so that it isn't inside what it hit. */
  private rocket(b: Flying, x: number, y: number, z: number, spared?: number) {
    const p = this.find(b.view.by);
    const l = Math.hypot(b.vx, b.vy, b.vz) || 1;
    this.say({ e: 'gone', b: b.view.b });
    if (p)
      this.burst(
        p,
        { x: x - (b.vx / l) * 0.15, y: y - (b.vy / l) * 0.15, z: z - (b.vz / l) * 0.15 },
        blastOf(b.view.gun)!.reach,
        b.rewind,
        spared,
        b.view.gun,
      );
  }

  // ---- what everyone is told ----
  view(): View {
    const aboard: number[] = [];
    const air: number[] = [];
    const gliding: number[] = [];
    const r = (n: number) => Math.round(n * 100) / 100;
    for (const p of this.players) {
      if (p.alive) {
        const b = jumper(p);
        const a = b.air;
        if (b.aboard) {
          const { at } = b.aboard;
          aboard.push(p.id, r(at.x), r(at.y), r(at.z));
        } else if (a) air.push(p.id, r(a.open), r(a.head), r(a.nose), r(a.bank), r(a.left), r(a.right));
        else if (b.glide) gliding.push(p.id);
      }
    }
    const players = this.players.map((p): K.PlayerView => {
      const b = p.body;
      let f = p.away ? K.AWAY : 0;
      if (p.alive)
        f |=
          K.ALIVE |
          (b.crouch ? K.CROUCHED : 0) |
          (p.weapon.reload ? K.RELOADING : 0) |
          (p.shield ? K.SHIELDED : 0) |
          (b.ground ? K.GROUNDED : 0) |
          (b.climb ? K.CLIMBING : 0) |
          (p.fired ? K.FIRING : 0) |
          (b.wade ? K.WADING : 0) |
          K.gunBits(p.weapon.gun);
      const style = p.bot ? this.crew!.style(p) : undefined;
      return {
        id: p.id,
        ...(p.bot ? { bot: p.bot, ...(style ? { style } : {}) } : {}),
        color: p.color,
        team: p.team,
        splats: p.splats,
        ...(p.fate === 'splat' ? { out: 1 as const } : {}),
        f,
        life: p.life,
        ...(p.alive && b.ride ? { car: b.ride.car } : {}),
        ...(p.alive ? { p: [K.mm(b.x), K.mm(b.y), K.mm(b.z), K.mm(p.yaw), K.mm(p.pitch)] as K.PlayerView['p'] } : {}),
      };
    });
    const { ring } = this;
    const fight: K.View = {
      tick: this.ticks,
      clock: this.ctx.music.now(),
      phase: this.phase.name,
      left: K.mm(this.phase.left * TICK),
      players,
      events: [],
      ...(this.teams ? { teams: this.left } : {}),
      ring: { x: K.mm(ring.x), z: K.mm(ring.z), r: K.mm(ring.r), s: K.mm(ring.s), stages: ring.stages },
      ...(this.phase.is('over') ? { won: this.won } : {}),
      ...(this.nades.length ? { nades: this.nades.map(n => ({ id: n.id, by: n.by, p: vec(n.x, n.y, n.z) })) } : {}),
      ...(this.sentries.length
        ? {
            sentries: this.sentries.map(s => ({
              id: s.id,
              by: s.by,
              p: vec(s.x, s.y, s.z),
              yaw: K.mm(s.yaw),
              aim: K.mm(s.aim),
              pitch: K.mm(s.pitch),
              ...(s.hp <= G.SENTRY_WORN ? { end: 1 as const } : {}),
            })),
          }
        : {}),
      // As it was before this view's events, which everyone gets anyway.
      ...(this.full
        ? {
            full: {
              last: this.eventId - this.events.size,
              paint: this.marks.told(),
              balls: this.balls.filter(b => b.view.tick <= this.seen && !b.as?.fan).map(b => b.view),
              feed: this.feed.slice(0, Math.max(0, this.feed.length - this.newFeed)),
            },
          }
        : {}),
    };
    for (const p of this.players) p.fired = false;
    fight.events = this.events.take();
    this.full = false;
    this.newFeed = 0;
    this.marks.tell();
    this.seen = this.ticks;
    return Object.assign(
      {
        ...fight,
        flight: fixed(this.flight),
        aloft: Math.min(this.aloft, this.long + 1200),
        since: this.since,
        aboard,
        air,
        chutes: this.chutes,
        gliding,
        ...this.finds.view(),
      },
      ...this.parts.map(q => q.view()),
    ) as View;
  }
  viewFor(id: number): Own {
    const p = id === SPECTATOR ? undefined : this.find(id);
    const use = this.meant.get(id);
    const fight: K.Own = !p
      ? { ack: 0 }
      : {
          ack: p.inbox.ack,
          kit: { streak: p.streak, grenades: p.grenades, sentries: p.sentries },
          ...(p.alive
            ? {
                me: { ...p.body, ...p.weapon },
                life: p.life,
                shield: p.shield,
                ...(p.outside ? { outside: G.RING_OUT - p.outside } : {}),
              }
            : p.fate
              ? { out: p.fate, by: p.by }
              : {}),
        };
    return Object.assign(
      { ...fight, ...this.finds.gotBy(id), ...(use === undefined ? {} : { use }) },
      ...this.having('own').map(q => q.own(id)),
    );
  }

  // ---- for whoever runs the server ----
  journal() {
    return this.diary.text();
  }
  journalPage(from?: number) {
    return this.diary.page(from);
  }
  monitor(): MatchStats {
    const [red, blue] = this.left;
    return {
      facts: {
        Map: this.world.name,
        Sides: R.SETTINGS.party.options[!this.teams ? R.SOLO : this.together ? R.TOGETHER : R.SIDES][1],
        Surprise: DAYS[this.day].name,
        Weather: SKIES[this.sky].name,
        Phase: this.phase.name,
        'Time left': mmss(this.phase.left * TICK),
        ...(this.teams && { 'Red still in': red, 'Blue still in': blue }),
        'Still in': this.players.filter(p => !p.fate).length,
        Robots: this.seats.robots.length,
      },
      players: this.players.map(p => {
        const b = jumper(p);
        return {
          id: p.id,
          name: this.nameOf(p),
          stats: {
            ...(this.teams && { Team: G.TEAM_NAMES[p.team] }),
            Status: p.away ? 'Away' : !p.alive ? 'Out' : b.aboard ? 'Aboard' : b.air ? 'Parachuting' : 'In play',
            Soaked: p.splats,
            ...(p.alive && { Wetness: `${Math.round(this.soak.of(p.id) * 100)}%` }),
          },
        };
      }),
    };
  }
  /** How wet they are, 0 to 1. */
  wetness(p: Player) {
    return this.soak.of(p.id);
  }
}

export const splashdown = R.GAME.server({
  input: read,
  start: ctx => new Splashdown(ctx),
  wire: K.wire as never,
  prepare: s => {
    const w = island();
    scoutShore(w);
    leavesOf(w);
    scoutToys(w, 1.5);
    scoutHunt(w, 1.5);
    if (s.fill && guideOf(w, 2)) ashoreIn(w);
  },
});
export type { Input };
