import * as G from './rules.ts';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import { atGate, carAt, carry } from './coaster.ts';
import * as Gear from './gear.ts';
import { Flags } from './flags.ts';
import { fieldFor, inRing, ringFor, type Ring } from './ring.ts';
import { Inbox, type Step } from './inbox.ts';
import { peering, shineOf } from './night.ts';
import { Crew } from './crew.ts';
import { guideOf } from './nav.ts';
import { Journal } from './journal.ts';
import { MEMORY, pickSpawn, type Around, type Past } from './spawns.ts';
import { GUARD, RAID } from './maps/defense.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { baseAt, inZone, isLarge, murky, sees, waterOnFace, type Place, type World } from './world.ts';
import { decoNear, gridOf } from './bake.ts';
import { Cover, type Entry } from './cover.ts';
import { splash } from './splat.ts';
import { SPECTATOR, TICK } from '../../shared/protocol.ts';
import type { MatchStats } from '../../shared/server/match.ts';
import './music.ts';
import { read, type Input } from './wire.ts';
import { mmss } from '../../kit/format.ts';
import type { GameMatch, ServerContext } from '../../kit/game.ts';
import { Events } from '../../kit/match/events.ts';
import { endMusic } from '../../kit/match/music.ts';
import type { Mode } from '../../shared/music.ts';
import { Phases } from '../../kit/match/phase.ts';
import { Seats } from '../../kit/match/seats.ts';
import { leaders, outcome, ranked } from '../../kit/match/standings.ts';
import { clamp, shuffle, toward } from '../../kit/math.ts';
import { isRobot } from '../../kit/robots.ts';

/** Milliseconds a tick that a room waiting to start may spend on learning its map. */
const PREPARE = 2;

/** Ticks that others are drawn behind with no lag, so balls are tested against where everyone was at least that long ago. */
export const REWIND = G.ticks(G.BEHIND);
/** Ticks that anyone's lag can make that. */
export const MOST_REWIND = G.ticks(0.25);
/** How far one control can move a player's rewind, in ticks. They say what it should be, so it only follows slowly: what they say with a shot hardly counts for that shot, and one late control doesn't throw the rest out. From least to most takes 3 seconds, as long as the countdown. */
export const FOLLOW = 0.05;

export type Seen = { x: number; y: number; z: number; crouch: boolean; shield: boolean };
const ago = <T>(trail: readonly T[], ticks: number): T | undefined => trail[Math.max(0, trail.length - 1 - ticks)];
export type Player = {
  id: number; color: number; /** A robot's name, or ''. */ bot: string; team: number; splats: number; outs: number;
  /** Ticks held on the hill modes. */
  held: number;
  /** Flags brought home. */
  caps: number;
  alive: boolean; away: boolean;
  life: number; shield: number; back: number; by: number;
  body: P.Body; weapon: P.Weapon; inbox: Inbox;
  yaw: number; pitch: number;
  /** Where they were at the end of the last few ticks of this life, latest last. */
  trail: Seen[];
  /** Ticks between when they saw what they shoot at and when the server gets their controls. Between REWIND, as robots' always is, and MOST_REWIND. */
  rewind: number;
  fired: boolean;
  /** Has fired in this life, which ends the opening choice of gun in Elimination. */
  shot: boolean;
  /** A light of theirs is on, and they are holding up their binoculars. Only at night. */
  peers: boolean;
  /** What their light shows of it in PlayerView.f, and 0 while it is off. */
  shine: number;
  /** Splats since they were last out, which only music and robots go by, and what they carry. Being out costs only the streak. */
  streak: number; grenades: number; sentries: number;
  /** Match points, and the rank they have reached (rules.ts rankOf). Being out costs neither. */
  points: number; rank: number;
  /** Who else's paint hit or went close by them lately, by id, and on which tick: an assist if they are splatted soon after. */
  near: Map<number, number>;
  /** Ticks until they can throw or place again. */
  busy: number;
  /** Ticks that this life can still go on without them. Coming back doesn't put any back. */
  grace: number;
  /** In Elimination: ticks they have been outside the ring, and how they went out for the rest of the match and on which tick, or `''` and -1 while they are still in. */
  outside: number; fate: K.Fate | ''; lasted: number;
};
/** Where something stands, and whose it is. */
export type Bait = { id: number; by: number; x: number; y: number; z: number };
export type Flying = P.Ball & { view: K.BallView; team: number; c: number; /** Its owner's when it was fired, all the way. */ rewind: number; /** Robots it has gone past close enough to feel. */ felt?: number[] };
/** How far what a gun fires paints when it goes off, and how many ways it flings paint, or nothing if it doesn't. */
const blastOf = (g: G.Gun) => g === G.RPG ? { reach: G.ROCKET_BLAST, marks: G.ROCKET_MARKS } : G.specOf(g).blast;
type Fresh<T> = T extends { id: number } ? Omit<T, 'id'> : never;

const make = (id: number, color: number): Player => ({ id, color, bot: '', team: G.SOLO, splats: 0, outs: 0, held: 0, caps: 0, alive: false, away: false, life: 0, shield: 0, back: 0, by: 0, body: P.newBody(0, 0, 0), weapon: P.newWeapon(), inbox: new Inbox(), yaw: 0, pitch: 0, trail: [], rewind: REWIND, fired: false, shot: false, peers: false, shine: 0, streak: 0, grenades: G.START_NADES, sentries: 0, points: 0, rank: 1, near: new Map(), busy: 0, grace: 0, outside: 0, fate: '', lasted: -1 });

/** A map for "Surprise me": any that fits everyone. Without robots, a large map only when nothing else fits, as it would be empty. */
export function surprise(s: G.Settings, people: number, rnd: () => number): number {
  const fits = MAPS.map((m, i) => ({ i, large: isLarge(m.level) })).filter(m => people <= G.mostFor(G.SEATS[m.i], s.mode));
  const some = s.fill ? fits : fits.filter(m => !m.large).length ? fits.filter(m => !m.large) : fits;
  return some[Math.floor(rnd() * some.length)].i;
}

/** What another game played on this engine brings in place of one of Paintball's maps: the field, how many robots and people it takes, with teams or without, and the game's name. */
export type Venue = { name: string; map: number; world: World; crowds: G.Crowds; seats: number; /** What plays during the match and as it ends, each match's own number varying it. */ music: readonly [Mode, Mode]; /** Its own way for Elimination's ring to close. */ ring?: (w: World, rnd: () => number) => Ring };

export class PaintballMatch implements GameMatch<K.View, K.Own, Input> {
  readonly seats: Seats<Player>;
  /** As played, which isn't always as the host chose: `mode` is the one played, and `together` is off if there are too many people for one side. */
  readonly settings: G.Settings;
  readonly map: number;
  private readonly name: string;
  private readonly song: number; private readonly ending: Mode;
  readonly world: World;
  readonly teams: boolean;
  readonly onHill: boolean;
  readonly night: boolean;
  /** In Capture the Flag. */
  readonly flags: Flags | null;
  /** In Elimination, the ring closing in. */
  readonly ring: Ring | null;
  /** Its `left` is in ticks. */
  readonly phase = new Phases<K.Phase>('ready', G.ticks(G.COUNTDOWN));
  ticks = 0;
  balls: Flying[] = [];
  nades: Gear.Nade[] = [];
  sentries: Gear.Sentry[] = [];
  /** Splats, or ticks held, or captures, by team. They outlast whoever earned them. */
  tally: [number, number] = [0, 0];
  hill: K.Hill = { by: null, state: 'empty', holders: [] };
  readonly round?: NonNullable<K.View['round']>;
  private captureTicks = 0;
  result: string | null = null;
  /** The clock has run out and the match goes on, for OVERTIME at most, until `open` says its outcome is settled. */
  overtime = false;
  /** It started with someone alone and no robots, so there is nothing to forfeit. */
  readonly roam: boolean;
  readonly exploring: boolean;
  protected crew: Crew | null = null;
  /** Everything that happens, for working out afterwards how robots played. */
  private diary: Journal | null = null;
  private headline = '';
  private won: string[] = [];
  private events = new Events<K.GameEvent>();
  private eventId = 0; private ballId = 0; private gearId = 0;
  private paint: K.Paint[] = []; private feed: K.Splat[] = [];
  /** Which kept paint still shows, so a joiner isn't sent paint hidden under newer paint. */
  private cover = new Cover<K.Paint>(false); private covers = new Map<K.Paint, Entry<K.Paint>>(); private deco?: ReturnType<typeof decoNear>;
  private newPaint = 0; private newFeed = 0; private seen = 0;
  private full = true;
  private outs: (Past & { tick: number })[] = []; private used: (Past & { tick: number })[] = [];
  protected ctx: ServerContext<G.Settings>;
  protected rnd: () => number;
  /** The most it seats, in the mode played. */
  private readonly most: number;

  constructor(ctx: ServerContext<G.Settings>, world?: World, rnd: () => number = Math.random, venue?: Venue) {
    this.ctx = ctx; this.rnd = rnd;
    this.settings = G.played(ctx.settings);
    const crowd = ctx.players().filter(p => p.connected).length;
    this.map = venue ? venue.map : this.settings.map >= 0 ? this.settings.map : surprise(this.settings, crowd, rnd);
    this.name = venue?.name ?? G.INFO.name;
    this.world = fieldFor(venue?.world ?? world ?? worldOf(this.map), this.settings.mode);
    this.most = venue?.seats ?? G.mostFor(G.SEATS[this.map] ?? G.MOST, this.settings.mode);
    this.ring = G.isElimination(this.settings.mode) ? venue?.ring?.(this.world, rnd) ?? ringFor(this.world, this.settings.minutes, rnd) : null;
    this.exploring = this.settings.mode === G.EXPLORE;
    this.teams = G.isTeams(this.settings.mode);
    if (this.settings.mode === G.ATTACK_DEFEND) {
      this.round = { number: 1, attack: G.RED, capture: 0 };
      this.hill.by = G.BLUE;
    }
    this.onHill = G.isHill(this.settings.mode) || !!this.round;
    this.night = G.isNight(this.settings);
    this.flags = G.isFlag(this.settings.mode) ? new Flags(this.world, h => this.say({ e: 'flag', ...h })) : null;
    this.seats = new Seats(ctx, make, [], this.teams ? undefined : this.most);
    this.seats.addPeople();
    const who = this.seats.people;
    // Settled here for the whole match, whoever comes and goes.
    if (G.crowded(this.settings, who.length, this.most)) this.settings.together = 0;
    const order = shuffle([...who.keys()], rnd);
    const first = rnd() < 0.5 ? 0 : 1;
    const robots = ctx.capacity ? ctx.capacity - who.length : G.robotsFor(this.settings, who.length, venue?.crowds ?? MAPS[this.map]?.level.robots ?? G.CROWDS, this.most);
    this.roam = who.length === 1 && !robots;
    if (this.teams) who.forEach((p, i) => { p.team = G.together(this.settings) ? first : (order.indexOf(i) + first) % 2; });
    const names = [...G.ROBOTS];
    for (let i = 0; i < robots; i++) {
      const team = this.teams ? this.smaller() : G.SOLO, p = this.seats.addRobot();
      p.team = team;
      p.bot = names.splice(Math.floor(rnd() * names.length), 1)[0];
    }
    if (robots) this.crew = new Crew(this, rnd);
    this.diary = new Journal(this, p => this.crew?.about(p));
    for (const p of this.seats.robots) order.push(this.players.indexOf(p));
    for (const i of order) this.spawn(this.players[i]);
    const [tune, ending] = venue?.music ?? ['skirmish', 'skirmishEnd'] as const;
    this.ending = ending; this.song = ctx.music.cue(tune, undefined, venue ? undefined : this.map).seed;
  }

  /** In the order they came. */
  get players() { return this.seats.list; }
  find(id: number) { return this.seats.find(id); }
  private say(e: Fresh<K.GameEvent>) { const made = { ...e, id: ++this.eventId } as K.GameEvent; this.events.must(made); this.diary?.event(made); }
  journal() { return this.diary?.text() ?? null; }
  journalPage(from?: number) { return this.diary?.page(from) ?? null; }

  /** Paintball and Splashdown share the clock, teams and seats. */
  protected scoreboard(facts: MatchStats['facts'], stats: (p: Player) => Record<string, string | number>): MatchStats {
    const [red, blue] = this.teamScores;
    return {
      facts: {
        Map: this.world.name, ...facts, Phase: this.overtime && this.phase.is('play') ? 'overtime' : this.phase.name,
        'Time left': this.exploring && this.phase.is('play') ? 'No limit' : mmss(this.phase.left * TICK),
        ...(this.teams && { Red: red, Blue: blue }), ...(this.ring && { 'Still in': this.players.filter(p => !p.fate).length }), Robots: this.seats.robots.length,
      },
      players: this.players.map(p => ({
        id: p.id, name: p.bot || this.seats.name(p.id), stats: { ...(this.teams && { Team: G.TEAM_NAMES[p.team] }), ...stats(p) },
      })),
    };
  }
  monitor() {
    return this.scoreboard({
      Mode: G.MODE_NAMES[this.settings.mode], ...(this.round && { Round: this.round.number, Attacking: G.TEAM_NAMES[this.round.attack] }),
    }, p => ({
      Status: p.away ? 'Away' : p.alive ? 'Alive' : p.back ? 'Respawning' : 'Out',
      ...(this.flags && { Captures: p.caps }), ...(G.isHill(this.settings.mode) && { 'Hill seconds': this.scoreOf(p) }),
      ...(this.exploring ? { Gun: G.specOf(p.weapon.gun).name } : { Splats: p.splats, Outs: p.outs, Rank: p.rank }),
    }));
  }

  accepting() { return this.phase.is('ready', 'switch') || (this.phase.is('play') && !this.overtime && this.phase.left > G.ticks(30)); }
  join(id: number, color: number) {
    this.full = true;
    let p = this.find(id);
    if (!p) {
      // The robot goes, and the newcomer starts afresh on its side. Once Elimination is under way, or in overtime, there is no starting afresh: they watch until the next match.
      const late = !!this.ring && !this.phase.is('ready') || this.overtime, ours = this.ours(), seat = late ? undefined : this.seat(ours), team = ours ?? (seat ? seat.team : this.teams ? this.smaller() : G.SOLO);
      if (seat) this.drop(seat);
      p = this.seats.newcomer(id, color);
      p.team = team;
      this.start(p);
      this.diary?.note('join', p, seat);
      if (late) this.eliminate(p, 'late');
      else if (this.defending(p) && this.phase.is('play')) this.takeDefense(p, seat);
    } else if (p.away) this.diary?.note('join', p);
    p.inbox.reset();
    p.away = false;
    // A second tab, or coming back in time, takes over as they are. Leaving while out doesn't bring anyone back sooner.
    if (p.alive) this.holders();
    else if (!p.back && !p.fate && !this.phase.is('over', 'switch')) this.spawn(p);
  }
  /** Someone who comes in once the match is under way starts at the lowest rank on their side, or without teams the lowest anyone has, though without what that rank has earned. */
  private start(p: Player) {
    const rank = Math.min(...this.players.filter(q => q !== p && (!this.teams || q.team === p.team)).map(q => q.rank));
    if (rank > 1 && rank !== Infinity) { p.rank = rank; p.points = G.rankStart(rank); }
  }
  /** The side people all play on, when they do: that of whoever is there already, or the smaller. */
  private ours() { return G.together(this.settings) ? this.seats.people.find(p => p.team >= 0)?.team ?? this.smaller() : undefined; }
  /**
   * The robot a newcomer takes over from, if there is no room for them otherwise or they would make the teams uneven.
   * With people together on side `ours`, one of ours if there is one, so the robots' side stays as it is.
   */
  private seat(ours?: number): Player | undefined {
    const n = (t: number, of = this.players) => of.filter(p => p.team === t).length, room = this.players.length < this.most;
    const { people, robots } = this.seats;
    if (ours !== undefined) {
      const mine = robots.filter(p => p.team === ours);
      if (room && (n(ours) < n(1 - ours) || !mine.length)) return;
      return ranked(mine.length ? mine : robots, p => -p.splats)[0];
    }
    if (room && !(this.teams && n(0) === n(1))) return;
    return ranked(robots, ...(this.teams ? [(p: Player) => n(p.team), (p: Player) => -n(p.team, people)] : []), p => -p.splats)[0];
  }
  private drop(p: Player) {
    this.flags?.drop(p);
    this.seats.drop(p);
    this.sentries = this.sentries.filter(s => s.by !== p.id);
    this.nades = this.nades.filter(n => n.by !== p.id);
    if (!this.teams && this.hill.by === p.id) this.hill.by = null;
  }
  private smaller() {
    const n = (t: number, on: (p: Player) => boolean) => this.players.filter(p => p.team === t && on(p)).length;
    const d = n(0, () => true) - n(1, () => true) || n(0, p => !p.away) - n(1, p => !p.away) || this.tally[0] - this.tally[1];
    return d < 0 ? G.RED : d > 0 ? G.BLUE : Math.floor(this.rnd() * 2);
  }
  leave(id: number) {
    const p = this.find(id);
    if (!p) return;
    p.away = true; p.inbox.reset();
    this.diary?.note('leave', p);
    this.flags?.drop(p);
    // Their body stands where it is for a while, so leaving is no way out of trouble.
    if (!this.phase.is('over')) this.holders();
  }
  remove(id: number) {
    const p = this.find(id);
    if (!p) return;
    this.diary?.note('remove', p);
    this.drop(p);
    if (this.phase.is('over')) return;
    if (this.ctx.capacity && !this.overtime && this.seats.people.length) {
      const names = G.ROBOTS.filter(name => !this.players.some(q => q.bot === name));
      const robot = this.seats.addRobot();
      robot.team = p.team;
      robot.bot = names[Math.floor(this.rnd() * names.length)];
      this.crew ??= new Crew(this, this.rnd);
      this.start(robot);
      if (this.defending(robot) && this.phase.is('play')) this.takeDefense(robot, p);
      else if (!this.phase.is('switch')) this.spawn(robot);
      this.full = true;
    }
    this.holders();
    const { people } = this.seats, foes = this.teams ? new Set(this.players.map(q => q.team)).size > 1 : this.players.length > 1;
    if (!people.length || !foes && !this.roam && !this.exploring) this.finish();
  }
  watch() { this.full = true; }

  input(id: number, i: Input) {
    const p = this.find(id);
    if (!p || p.away) return;
    if (i.a === 'rank') { if (this.ctx.admin?.(id)) this.rankAs(i.id, i.n, id); }
    else p.inbox.push(i.k, i.t);
  }

  /** Where they come in. */
  protected startAt(p: Player, around: Around): Place {
    const side = this.round ? this.defending(p) ? GUARD : RAID : p.team;
    return pickSpawn(this.world, side, around, this.rnd);
  }
  protected spawn(p: Player) {
    const on = this.players.filter(q => q.alive && q !== p), mate = (q: Player) => this.teams && q.team === p.team;
    const past = (l: (Past & { tick: number })[]) => l.map(o => ({ ...o, ago: (this.ticks - o.tick) * TICK })).filter(o => o.ago < MEMORY);
    this.outs = past(this.outs); this.used = past(this.used);
    const s = this.startAt(p, { enemies: on.filter(q => !mate(q) && !this.safe(q)).map(q => q.body), friends: on.filter(q => mate(q) || this.safe(q)).map(q => q.body), outs: this.outs, used: this.used });
    this.used.push({ x: s.x, y: s.y, z: s.z, ago: 0, tick: this.ticks });
    p.alive = true; p.life++; p.back = 0; p.shield = this.exploring ? 0 : G.ticks(this.teams ? G.SHIELD : G.SOLO_SHIELD);
    p.body = P.newBody(s.x, s.y, s.z, p.team); p.body.ground = true;
    p.weapon = P.newWeapon(p.weapon.gun); p.shot = false; p.trail = []; p.grace = this.ring ? G.ONE_LIFE_GRACE : G.GRACE; p.near.clear();
    p.yaw = s.yaw; p.pitch = 0;
    this.say({ e: 'back', on: p.id, at: [s.x, s.y, s.z] });
  }

  tick() {
    this.ticks++;
    const up = this.phase.tick(1);
    const shots: Flying[] = [];
    this.crew?.tick();
    for (const p of this.players) this.run(p, shots);
    if (this.phase.is('ready')) { if (up) this.phase.enter('play', this.exploring ? 0 : G.ticks(G.playSeconds(this.settings, this.map))); }
    else if (this.phase.is('play')) this.play(shots, up);
    else if (this.phase.is('switch')) { if (up) this.nextRound(this.round!); }
    else if (up && !this.result) this.result = this.headline;
    this.diary?.tick();
  }
  /** What a robot does this tick. */
  protected robotSteps(p: Player): Step[] { return this.crew!.steps(p); }
  /** One control of theirs, in play. True if a ball leaves their gun. */
  protected move(p: Player, k: K.Control): boolean { return P.stepAndTrigger(this.world, p.body, p.weapon, k, this.settings.elytra === 1, this.ticks, !!this.flags); }
  /** Whether paint that would have splatted them doesn't. Asked only once nothing else stops it, so it may use up whatever saves them. */
  protected spared(_p: Player): boolean { return false; }
  /** Whether a hit that would have got them out has only got them wetter, in a game where it takes more than one. `gun` is what it came from, or undefined for a grenade. */
  protected withstood(_p: Player, _gun: G.Gun | undefined): boolean { return false; }
  /** One control of someone who is out for good. */
  protected after(_p: Player, _k: K.Control) {}
  private run(p: Player, shots: Flying[]) {
    const steps: Step[] = isRobot(p.id) ? this.robotSteps(p) : p.away ? [{ seq: 0, k: p.inbox.held }] : p.inbox.next();
    if (!steps.length && p.alive && p.body.ride && this.phase.is('play')) carry(this.world, p.body, p.body.ride.car, this.ticks);
    for (const { seq, k, t } of steps) {
      if (this.ctx.active && seq && !p.bot && (k.side || k.fwd || k.b & (K.FIRE | K.JUMP | K.USE) || k.yaw !== p.yaw || k.pitch !== p.pitch)) this.ctx.active(p.id);
      if (seq) { p.yaw = k.yaw; p.pitch = k.pitch; }
      if (typeof t === 'number') p.rewind = toward(p.rewind, clamp(this.ticks - t, REWIND, MOST_REWIND), FOLLOW);
      const item = K.itemOf(k);
      if (seq && item < G.GRENADE && P.isGun(item) && p.weapon.gun !== item && this.choosing(p)) p.weapon = P.newWeapon(item);
      if (this.night) { p.shine = shineOf(k.b); p.peers = peering(k.b); }
      if (this.phase.is('play') && p.fate) this.after(p, k);
      if (!this.phase.is('play') || !p.alive) continue;
      const loading = p.weapon.reload > 0;
      if (this.move(p, k)) shots.push(...this.shoot(p, k, seq));
      if (p.busy) p.busy--;
      if (k.b & K.USE) this.use(p, k);
      if (!loading && p.weapon.reload > 0) this.say({ e: 'reload', by: p.id });
    }
  }
  /** Whether they may choose a gun: in the countdown, while out, and in their own base. Without teams, which have no base of their own, while their shield lasts. Elimination has no bases, so there it is the first seconds of play, until they fire. In Explore, in either base. Never while their gun lies where they put it down, which their own base ends. */
  protected choosing(p: Player) { if (p.alive && p.weapon.down) return false; if (this.exploring) return this.phase.is('ready') || this.phase.is('play') && (!p.alive || !!baseAt(this.world, p.body.x, p.body.y, p.body.z)); return this.phase.is('ready') || this.phase.is('play') && (!p.alive || this.home(p) || !this.teams && p.shield > 0 || !!this.ring && !p.shot && this.phase.t < G.ticks(G.OPENING_CHOICE)); }
  /** Standing in their own side's base. */
  private home(p: Player) { const { x, y, z } = p.body; return this.teams && baseAt(this.world, x, y, z)?.side === p.team; }
  /** Whether nothing can hurt them where they are. Where others see them counts as well as where they have got to. */
  protected safe(p: Player, rewind = REWIND) { const { x, y, z } = p.body, t = ago(p.trail, rewind); return !!baseAt(this.world, x, y, z) || !!t && !!baseAt(this.world, t.x, t.y, t.z); }
  /** Throws or places what is in hand. */
  private use(p: Player, k: K.Control) {
    const item = K.itemOf(k), at = (o: { x: number; y: number; z: number }): K.Vec => [K.mm(o.x), K.mm(o.y), K.mm(o.z)];
    if (p.busy) return;
    if (item === G.GRENADE && p.grenades) {
      const n = Gear.toss(p.body, k, ++this.gearId, p.id);
      this.nades.push(n); p.grenades--; p.shield = 0; p.busy = G.USE_TICKS;
      this.say({ e: 'toss', by: p.id, at: at(n) });
    } else if (item === G.SENTRY && p.sentries) {
      const s = Gear.placeFor(this.world, p.body, k.yaw);
      if (!s || Gear.crowded(this.world, p.team, s.x, s.z, this.sentries.filter(o => o.by === p.id || this.teams && this.find(o.by)!.team === p.team))) return;
      const mine = this.sentries.filter(o => o.by === p.id);
      if (mine.length >= G.SENTRY_MOST) this.sentries = this.sentries.filter(o => o !== mine[0]);
      this.sentries.push({ id: ++this.gearId, by: p.id, ...s, yaw: k.yaw, aim: k.yaw, pitch: 0, cool: G.SENTRY_FIRE, hp: G.SENTRY_HP });
      p.sentries--; p.shield = 0; p.busy = G.USE_TICKS;
      this.say({ e: 'placed', by: p.id, at: at(s) });
    }
  }
  private shoot(p: Player, k: K.Control, seq: number): Flying[] {
    const b = P.fire(p.body, p.weapon, k, p.id, seq);
    if (!baseAt(this.world, p.body.x, p.body.y, p.body.z)) p.shield = 0;
    const quiet = !!b.as?.quiet;
    p.shot = true; p.fired ||= !quiet;
    const balls = this.fired(p, b, seq, p.weapon.gun);
    if (!quiet) this.crew?.hear(p);
    return balls;
  }
  /** Tells everyone of a ball, and gives it with any that fan out with it, whose ids follow on from its own. */
  protected fired(p: Player, b: P.Ball, seq: number, gun: G.Gun, sentry = false): Flying[] {
    const all = P.fanned(b, seq), view: K.BallView = { b: this.ballId + 1, by: p.id, seq, tick: this.ticks, at: [K.mm(b.x), K.mm(b.y), K.mm(b.z)], v: [K.mm(b.vx), K.mm(b.vy), K.mm(b.vz)], gun, ...(sentry ? { sentry: 1 as const } : {}) };
    this.say({ e: 'shot', ...view });
    return all.map(one => ({ ...one, view: { ...view, b: ++this.ballId }, team: p.team, c: this.teams ? p.team : p.color, rewind: sentry ? REWIND : Math.round(p.rewind) }));
  }

  private play(shots: Flying[], up: boolean) {
    for (const p of this.players) {
      if (p.back && !--p.back && !p.away) this.spawn(p);
      if (!p.alive) continue;
      // Gone too long: this life is over, though nobody splatted them.
      if (p.away && --p.grace < 0) { p.alive = false; p.streak = 0; p.by = 0; if (this.ring || this.overtime || this.defending(p)) this.eliminate(p, 'away'); else p.back = G.ticks(G.RESPAWN); continue; }
      if (this.ring && !p.away) p.grace = Math.min(G.ONE_LIFE_GRACE, p.grace + G.GRACE_BACK);
      if (this.ring && this.outside(p)) continue;
      if (p.body.waiting && !p.away && !isRobot(p.id) && atGate(this.world, p.body)) {
        const cars = this.world.coaster!, gate = cars[0];
        const car = cars.findIndex((c, i) => {
          const at = carAt(c, this.ticks * TICK);
          return Math.abs(at.x - gate.x) < 1 && Math.abs(at.z - gate.z) < 1 && !this.players.some(q => q.alive && q.body.ride?.car === i);
        });
        if (car >= 0) { delete p.body.waiting; carry(this.world, p.body, car, this.ticks); }
      }
      p.trail.push({ x: p.body.x, y: p.body.y, z: p.body.z, crouch: p.body.crouch, shield: p.shield > 0 });
      if (p.trail.length > MOST_REWIND + 1) p.trail.shift();
    }
    this.fly();
    this.blow();
    this.guard(shots);
    this.balls.push(...shots);
    // Explore is a match with no splats and nothing to win: everyone is on everyone's side.
    if (this.exploring) return;
    for (const p of this.players) if (p.shield && !baseAt(this.world, p.body.x, p.body.y, p.body.z)) p.shield--;
    if (this.round) return this.playRound(this.round, up);
    if (this.onHill) this.hold();
    for (const p of this.flags?.tick(this.players) ?? []) { p.caps++; this.tally[p.team]++; this.earn(p, G.POINTS.cap); }
    // In Elimination time running out only closes the ring, and whoever is left is soon out of it.
    if (this.ring) { if (this.decided()) this.finish(); }
    else if (up && this.overtime || (up || this.overtime) && !this.open()) this.finish();
    else if (up) { this.overtime = true; this.phase.enter('play', G.ticks(G.OVERTIME)); }
  }
  /** Whether the outcome is still in play once the clock has run out: a flag off its stand, the hill contested or held by a side that isn't ahead and has time to be, or the lead shared with more than one side left to break it. */
  private open(): boolean {
    if (this.flags) return this.flags.list.some(f => f.state !== 'home');
    if (!this.onHill) { const top = this.tops(), best = Math.max(...top); return top.filter(n => n === best).length > 1 && this.standing().size > 1; }
    const h = this.hill, by = h.holders[0], left = this.overtime ? this.phase.left : G.ticks(G.OVERTIME);
    if (h.state !== 'held') return h.state === 'contested';
    const rest = Math.max(0, ...(this.teams ? [this.teamScores[1 - by]] : this.players.filter(p => p.id !== by).map(p => this.scoreOf(p))));
    const mine = this.teams ? this.tally[by] : this.find(by)!.held;
    return Math.floor(mine * TICK + 1e-6) <= rest && Math.floor((mine + left) * TICK + 1e-6) >= rest;
  }
  /** Counts down someone outside the ring, and takes them out when it runs out. True if it did. */
  protected outside(p: Player) {
    if (inRing(this.ring!, this.phase.left * TICK, p.body.x, p.body.z)) { p.outside = 0; return false; }
    if (++p.outside < G.RING_OUT) return false;
    this.lose(p, 'ring');
    return true;
  }
  /** Out for the rest of the match with nobody to thank for it. */
  protected lose(p: Player, fate: 'ring' | 'sea') {
    p.alive = false; p.streak = 0; p.by = 0;
    this.flags?.drop(p);
    this.outs.push({ x: p.body.x, y: p.body.y, z: p.body.z, ago: 0, tick: this.ticks });
    const out: K.Splat = { by: p.id, on: p.id, ...(fate === 'ring' ? { ring: 1 } : { sea: 1 }) };
    this.feed.push(out); this.newFeed++;
    if (this.feed.length > G.FEED_KEPT) this.feed.shift();
    this.say({ e: 'out', ...out });
    this.eliminate(p, fate);
  }
  /** How far along a ball's way this tick, 0 to 1, something of this game's own is in it, or null. */
  protected blocks(_ox: number, _oy: number, _oz: number, _dx: number, _dy: number, _dz: number): number | null { return null; }
  /** Where someone was `back` ticks ago as `by` was shown them, for a game that draws what carries them nearer to now than people on foot. */
  protected asShown(_by: number, _p: Player, at: Seen, _back: number): Seen { return at; }
  /** A ball of theirs has stopped on what `blocks` last answered for. Rockets go off there instead. */
  protected struck(_p: Player, _at: K.Vec) {}
  /** Paint of theirs has landed on the map itself, from a ball or thrown out by a grenade or rocket. */
  protected painted(_by: number, _at: K.Vec, _n: K.Vec) {}
  /** A grenade or rocket of theirs has gone off, painting what is within `reach` metres in its sight. */
  protected boomed(_p: Player, _at: K.Vec, _reach: number) {}
  /** Whether something of this game's own, such as smoke, hides one spot from another. */
  veils(_ax: number, _ay: number, _az: number, _bx: number, _by: number, _bz: number): boolean { return false; }
  /** Whether `p` can't make someone out, though nothing stands between them. */
  hides(_o: Player, _p: Player): boolean { return false; }
  /** What of this game's own a robot would break, as it would a sentry. Their ids are below 0, so that none is a sentry's. */
  baits(_p: Player): readonly Bait[] { return []; }
  /** Out for the rest of the match, in Elimination or in overtime. */
  protected eliminate(p: Player, fate: K.Fate) { p.fate = fate; p.lasted = this.ticks; p.back = 0; p.outside = 0; }
  /** A side: a team, or without teams a player. */
  private sideOf(p: Player) { return this.teams ? p.team : p.id; }
  /** Sides with anyone still in. */
  private standing() { return new Set(this.players.filter(p => !p.fate).map(p => this.sideOf(p))); }
  /** Elimination is over when one side is left, or none, or with nobody to play against, when they are out too. */
  private decided() { const n = this.standing().size; return n === 0 || n === 1 && !this.roam; }

  /** Whether paint of `p`'s does a sentry harm: anyone's but its owner's side's. */
  private against(p: Player, s: Gear.Sentry) { const o = this.find(s.by); return !this.exploring && s.by !== p.id && !(this.teams && o && o.team === p.team); }
  /** A sentry takes `n` hits from `by`, and breaks once it has had all it can take. */
  private dent(s: Gear.Sentry, by: number, n: number) {
    s.hp -= n;
    if (s.hp > 0) return;
    this.sentries = this.sentries.filter(o => o !== s);
    this.say({ e: 'wreck', of: s.by, by, at: [K.mm(s.x), K.mm(s.y), K.mm(s.z)] });
  }
  /** Water has got to the paint where `wet` says, which comes off, and to the sentries where `rough` does, which break. For a game with a sea that moves. */
  protected wash(wet: (x: number, y: number, z: number) => boolean, rough: (x: number, y: number, z: number) => boolean) {
    this.unmark(this.paint.filter(p => wet(...p.at)));
    for (const s of [...this.sentries]) if (rough(s.x, s.y, s.z)) this.dent(s, s.by, s.hp);
  }
  private foes(p: Player, o: Player) { return !this.exploring && o.alive && o !== p && !(this.teams && o.team === p.team); }
  private guard(shots: Flying[]) {
    for (const s of this.sentries) {
      const p = this.find(s.by)!;
      if (!Gear.stepSentry(this.world, s, this.players.filter(o => this.foes(p, o) && !o.shield && !this.safe(o) && !murky(this.world, s.x, s.y + Gear.SENTRY_EYE, s.z, o.body.x, P.eyeOf(o.body), o.body.z) && !this.hides(o, p) && !this.veils(s.x, s.y + Gear.SENTRY_EYE, s.z, o.body.x, o.body.y + 1, o.body.z)).map(o => o.body))) continue;
      shots.push(...this.fired(p, P.shot(s.x, s.y + Gear.SENTRY_EYE, s.z, s.aim, s.pitch, s.id, this.ticks, G.RIFLE, G.SENTRY_SPREAD), 0, G.RIFLE, true));
    }
  }
  private blow() {
    const off = this.nades.filter(n => Gear.stepNade(this.world, n));
    this.nades = this.nades.filter(n => !off.includes(n));
    for (const n of off) this.burst(this.find(n.by)!, n, G.BLAST, REWIND);
  }
  /** A grenade or rocket of `p`'s going off at `n`, `reach` metres across, on everyone as they were `rewind` ticks ago. It does `p` no harm, nor `spared`, whom the rocket itself already met. */
  private burst(p: Player, n: { x: number; y: number; z: number }, reach: number, rewind: number, spared?: number, gun?: G.Gun) {
    const at: K.Vec = [K.mm(n.x), K.mm(n.y), K.mm(n.z)];
    this.say({ e: 'boom', by: p.id, at, ...(gun === G.RPG ? { rocket: 1 as const } : G.isBrought(gun) ? { gun } : {}) });
    for (const h of Gear.sprayed(this.world, n, reach, gun === undefined ? undefined : blastOf(gun)!.marks)) this.mark({ b: ++this.ballId, by: p.id, c: this.teams ? p.team : p.color, at: [K.mm(h.x), K.mm(h.y), K.mm(h.z)], n: [K.mm(h.nx), K.mm(h.ny), K.mm(h.nz)] }, true);
    // Grenades are drawn as far behind as everyone else, so lag makes no difference, and a rocket goes off on them as whoever fired it saw them.
    for (const o of this.players) {
      const at = ago(o.trail, rewind), s = at && this.asShown(p.id, o, at, rewind);
      if (s && o !== p && o.id !== spared && o.alive && !baseAt(this.world, n.x, n.y, n.z) && Gear.blasts(this.world, n, P.targetOf(o.id, s), reach)) this.strike({ b: ++this.ballId, by: p.id, team: p.team, rewind, gun, from: n }, o, [K.mm(s.x), K.mm(s.y + 1), K.mm(s.z)], [0, 1, 0]);
    }
    for (const s of this.sentries) if (this.against(p, s) && Math.hypot(s.x - n.x, s.y + 0.6 - n.y, s.z - n.z) < reach && sees(this.world, n.x, n.y + 0.3, n.z, s.x, s.y + 0.6, s.z)) this.dent(s, p.id, G.SENTRY_BLAST);
    this.boomed(p, at, reach);
  }
  /** A rocket, or whatever else goes off, doing so where it stopped, a little back along its way so that it isn't inside what it hit. */
  private rocket(b: Flying, x: number, y: number, z: number, spared?: number) {
    const p = this.find(b.view.by);
    this.say({ e: 'gone', b: b.view.b });
    if (!p) return;
    const l = Math.hypot(b.vx, b.vy, b.vz) || 1;
    this.burst(p, { x: x - b.vx / l * 0.15, y: y - b.vy / l * 0.15, z: z - b.vz / l * 0.15 }, blastOf(b.view.gun)!.reach, b.rewind, spared, b.view.gun);
  }
  private unmark(marks: readonly K.Paint[]) {
    if (!marks.length) return;
    const gone = new Set(marks), fresh = this.paint.length - this.newPaint;
    this.newPaint -= this.paint.slice(fresh).filter(p => gone.has(p)).length;
    this.paint = this.paint.filter(p => !gone.has(p));
    for (const p of marks) { const entry = this.covers.get(p); if (entry) this.cover.drop(entry); this.covers.delete(p); }
  }
  /** Works out what paint lands on, which is otherwise done when the first does. */
  protected primed() { gridOf(this.world); this.deco ??= decoNear(this.world); }
  private mark(paint: K.Paint, quiet = false) {
    this.painted(paint.by, paint.at, paint.n);
    // A water hit still reaches everyone now, but has no mark for someone joining later.
    if (waterOnFace(this.world, paint.at, paint.n) === undefined) {
      this.paint.push(paint); this.newPaint++;
      // Flecks are too small to hide anything, and stay until their turn to go.
      const { tiles, drips } = paint.gun ? { tiles: [], drips: [0, 0] } : splash(this.world, this.deco ??= decoNear(this.world), paint.b, paint.at, paint.n);
      const { entry, buried } = paint.gun ? { entry: null, buried: [] } : this.cover.add(paint, { tiles, at: paint.at, n: paint.n, seed: paint.b, drips });
      if (entry) this.covers.set(paint, entry);
      this.unmark(buried);
      if (this.paint.length > G.PAINT_KEPT) { const p = this.paint.shift()!, entry = this.covers.get(p); if (entry) this.cover.drop(entry); this.covers.delete(p); }
    }
    this.say({ e: 'paint', ...paint, ...(quiet ? { quiet: 1 as const } : {}) });
  }
  private fly() {
    const still: Flying[] = [];
    for (const b of this.balls) {
      // A trail is only of this life, so there is nowhere earlier to be hit. On teams, paint goes through its own side, so no teammate soaks up a shot.
      const targets = this.players.filter(p => p.alive && p.id !== b.view.by && !(this.teams && p.team === b.team)).map(p => P.targetOf(p.id, this.asShown(b.view.by, p, ago(p.trail, b.rewind)!, b.rewind)));
      const ox = b.x, oy = b.y, oz = b.z, hit = P.stepBall(this.world, b, targets);
      const along = this.blocks(ox, oy, oz, b.x - ox, b.y - oy, b.z - oz);
      if (along !== null && !(hit && hit !== 'gone' && hit.on !== null)) {
        const x = ox + (b.x - ox) * along, y = oy + (b.y - oy) * along, z = oz + (b.z - oz) * along, l = Math.hypot(b.vx, b.vy, b.vz) || 1;
        if (blastOf(b.view.gun)) this.rocket(b, x, y, z);
        else {
          const by = this.find(b.view.by), at: K.Vec = [K.mm(x), K.mm(y), K.mm(z)];
          this.say({ e: 'ding', b: b.view.b, by: b.view.by, at, n: [K.mm(-b.vx / l), K.mm(-b.vy / l), K.mm(-b.vz / l)] });
          if (by) this.struck(by, at);
        }
        continue;
      }
      // A sentry of the other side in the way this tick, before whatever else it met, takes the hit.
      if (this.sentries.length) {
        const by = this.find(b.view.by), dx = b.x - ox, dy = b.y - oy, dz = b.z - oz;
        let near = Infinity, on: Gear.Sentry | null = null;
        for (const s of this.sentries) { const f = by && this.against(by, s) ? Gear.strikes(s, ox, oy, oz, dx, dy, dz) : null; if (f !== null && f < near) { near = f; on = s; } }
        if (on) {
          const l = Math.hypot(dx, dy, dz) || 1, at: K.Vec = [K.mm(ox + dx * near), K.mm(oy + dy * near), K.mm(oz + dz * near)];
          if (blastOf(b.view.gun)) { this.rocket(b, ox + dx * near, oy + dy * near, oz + dz * near); continue; }
          this.say({ e: 'ding', b: b.view.b, by: b.view.by, at, n: [K.mm(-dx / l), K.mm(-dy / l), K.mm(-dz / l)] });
          this.dent(on, b.view.by, 1);
          continue;
        }
      }
      // Robots feel paint going past their head, as people do, though it lands far off.
      const end = hit && hit !== 'gone' ? hit : b;
      if (!b.view.sentry) this.press(b.view.by, ox, oy, oz, end);
      if (this.crew) { const from = b.view.at; this.crew.pass({ x: ox, y: oy, z: oz }, end, this.find(b.view.by), { x: from[0], y: from[1], z: from[2], sentry: !!b.view.sentry }, b.felt ??= []); }
      if (!hit) { still.push(b); continue; }
      // A rocket goes off on whatever it meets, or at the end of its flight, though not at the edge of a base.
      if (blastOf(b.view.gun) && (hit !== 'gone' || b.t <= 0)) {
        if (hit !== 'gone' && hit.on !== null) this.strike({ b: b.view.b, rewind: b.rewind, by: b.view.by, team: b.team, gun: b.view.gun, from: { x: b.view.at[0], y: b.view.at[1], z: b.view.at[2] } }, this.find(hit.on)!, [K.mm(hit.x), K.mm(hit.y), K.mm(hit.z)], [K.mm(hit.nx), K.mm(hit.ny), K.mm(hit.nz)]);
        this.rocket(b, b.x, b.y, b.z, hit !== 'gone' && hit.on !== null ? hit.on : undefined);
        continue;
      }
      if (hit === 'gone') { this.say({ e: 'gone', b: b.view.b }); continue; }
      const at: K.Vec = [K.mm(hit.x), K.mm(hit.y), K.mm(hit.z)], n: K.Vec = [K.mm(hit.nx), K.mm(hit.ny), K.mm(hit.nz)];
      if (hit.on === null) {
        const paint: K.Paint = { b: b.view.b, by: b.view.by, c: b.c, at, n, ...(b.as?.leaves ? { gun: b.view.gun as G.Brought } : {}) };
        this.mark(paint);
        // Robots notice paint landing close by, as people do.
        this.crew?.paint(at, this.find(b.view.by), { x: b.view.at[0], y: b.view.at[1], z: b.view.at[2], sentry: !!b.view.sentry }, b.felt);
      } else this.strike({ b: b.view.b, rewind: b.rewind, by: b.view.by, team: b.team, gun: b.view.gun, sentry: !!b.view.sentry, from: { x: b.view.at[0], y: b.view.at[1], z: b.view.at[2], sentry: !!b.view.sentry } }, this.find(hit.on)!, at, n);
    }
    this.balls = still;
  }
  private strike(b: { b: number; by: number; team: number; rewind?: number; sentry?: boolean; gun?: G.Gun; /** Where it came from, for robots to turn to. */ from: { x: number; y: number; z: number; sentry?: boolean } }, p: Player, at: K.Vec, n: K.Vec) {
    const { rewind = REWIND } = b;
    // A shield that only lag shows still counts, as it looked to whoever fired.
    const mate = this.exploring || this.teams && b.team === p.team, safe = p.shield > 0 || rewind > REWIND && ago(p.trail, rewind)!.shield || this.safe(p, rewind) || mate || this.spared(p);
    const by = b.by, wet = !safe && this.withstood(p, b.gun);
    this.say({ e: 'hit', b: b.b, by, on: p.id, at, n, ...(safe ? { safe: 1 as const } : wet ? { wet: 1 as const } : {}) });
    // Robots feel paint that a shield stops too, as people do.
    if (safe || wet) { this.crew?.paint(at, this.find(by), b.from); return; }
    p.alive = false; p.outs++; p.streak = 0; p.by = by;
    const helped = [...p.near].filter(([id, t]) => id !== by && this.ticks - t <= G.ticks(G.ASSIST)).map(([id]) => id);
    p.near.clear();
    if (this.ring || this.overtime || this.defending(p)) this.eliminate(p, 'splat'); else p.back = G.ticks(G.RESPAWN);
    this.flags?.drop(p);
    this.outs.push({ x: p.body.x, y: p.body.y, z: p.body.z, ago: 0, tick: this.ticks });
    this.feed.push({ by, on: p.id }); this.newFeed++;
    if (this.feed.length > G.FEED_KEPT) this.feed.shift();
    this.say({ e: 'out', by, on: p.id });
    if (!mate) {
      const q = this.find(by);
      if (q) q.splats++;
      // A sentry's splats only score, or sentries would earn more sentries. None that lands while they are out or away is part of a streak.
      if (q && !b.sentry) { if (q.alive && !q.away) q.streak++; this.earn(q, G.POINTS.splat); }
      for (const id of helped) { const o = this.find(id); if (o && !(this.teams && o.team === p.team)) this.earn(o, G.POINTS.assist); }
      if (this.teams && !this.onHill && !this.flags) this.tally[b.team]++;
    }
  }

  /** Match points for what someone did, faster for those behind, and what they earn. */
  protected earn(p: Player, n: number) {
    if (this.phase.is('over')) return;
    const was = p.points;
    p.points += n * (this.behind(p) ? G.CATCH_UP : 1);
    p.rank = G.rankOf(p.points);
    const got = G.rewards(was, p.points);
    p.grenades += got.grenades; p.sentries += got.sentries;
  }
  /** An admin, `by`, puts someone at rank `n`, at the points it starts at, which earns them nothing. */
  protected rankAs(id: number, n: number, by: number) {
    const p = this.find(id);
    if (!p || p.rank === n && p.points === G.rankStart(n)) return;
    p.rank = n; p.points = G.rankStart(n);
    this.diary?.ranked(p, n, by);
  }
  /** On teams, their side is behind on score. Without, they have less than half the leader's points. */
  private behind(p: Player) {
    if (this.teams) { const s = this.teamScores; return s[p.team] < s[1 - p.team]; }
    return p.points * 2 < Math.max(...this.players.map(o => o.points));
  }
  /** Paint of `by`'s going from `a` to `e` this tick: whoever on another side it hit or passed close by remembers it, for an assist. */
  private press(by: number, ax: number, ay: number, az: number, e: { x: number; y: number; z: number }) {
    const q = this.find(by);
    if (!q) return;
    const dx = e.x - ax, dy = e.y - ay, dz = e.z - az, l = dx * dx + dy * dy + dz * dz || 1;
    for (const p of this.players) {
      if (!p.alive || p === q || this.teams && p.team === q.team) continue;
      const b = p.body, y = b.y + P.heightOf(b) / 2, f = clamp(((b.x - ax) * dx + (y - ay) * dy + (b.z - az) * dz) / l, 0, 1);
      if (Math.hypot(ax + dx * f - b.x, ay + dy * f - y, az + dz * f - b.z) < G.ASSIST_NEAR + G.HALF) p.near.set(by, this.ticks);
    }
  }

  /** Who is on the hill now. */
  private holders() {
    if (!this.onHill) return;
    const on = this.players.filter(p => p.alive && !p.away && inZone(this.world.zone, p.body.x, p.body.y, p.body.z));
    this.hill.holders = [...new Set(on.map(p => this.teams ? p.team : p.id))].sort((a, b) => a - b);
    this.hill.state = !this.hill.holders.length ? 'empty' : this.hill.holders.length > 1 ? 'contested' : 'held';
    return on;
  }
  private defending(p: Player) { return !!this.round && p.team !== this.round.attack; }

  // Replacing a defender transfers the life in progress, including position and protection.
  // A new seat or an already splatted defender must wait until the next round.
  private takeDefense(p: Player, seat?: Player) {
    if (!seat?.alive || seat.team !== p.team) return this.eliminate(p, 'late');
    p.alive = true; p.life++; p.grace = G.GRACE;
    p.body = seat.body; p.weapon = seat.weapon; p.yaw = seat.yaw; p.pitch = seat.pitch;
    p.shield = seat.shield; p.trail = seat.trail;
  }

  private playRound(round: NonNullable<K.View['round']>, up: boolean) {
    this.holders();
    const h = this.hill, attack = round.attack;
    const capturing = h.state === 'held' && h.holders[0] === attack;
    this.captureTicks = capturing ? this.captureTicks + 1 : 0;
    round.capture = this.captureTicks * TICK;
    h.by = capturing ? attack : 1 - attack;
    // A capture or last splat on the buzzer counts. An empty practice side isn't a wipe.
    const wiped = this.players.some(p => this.defending(p)) && !this.players.some(p => this.defending(p) && p.alive);
    const taken = wiped || this.captureTicks >= G.ticks(G.CAPTURE_SECONDS);
    if (!taken && !up) return;
    const winner = taken ? attack : 1 - attack;
    round.result = { winner, reason: wiped ? 'wipe' : taken ? 'capture' : 'time' };
    this.tally[winner]++;
    this.diary?.round();
    if (this.tally[winner] === G.ROUNDS_TO_WIN) return this.finish();

    // Leave everyone where the round ended until the result has been shown.
    this.phase.enter('switch', G.ticks(G.ROUND_BREAK));
    for (const b of this.balls) this.say({ e: 'gone', b: b.view.b });
    this.balls = []; this.nades = [];
  }

  private nextRound(round: NonNullable<K.View['round']>) {
    delete round.result;
    round.number++;
    round.attack = 1 - round.attack;
    round.capture = this.captureTicks = 0;
    this.hill = { by: 1 - round.attack, holders: [], state: 'empty' };
    // A deployed sentry would now be inside the other side's spawn. Pack it back up.
    for (const s of this.sentries) {
      const owner = this.find(s.by);
      if (owner) owner.sentries++;
    }
    this.sentries = [];
    this.outs = []; this.used = [];
    this.phase.enter('ready', G.ticks(G.COUNTDOWN));
    for (const p of this.players) {
      p.alive = false; p.fate = ''; p.lasted = -1; p.back = p.by = p.busy = p.streak = 0;
    }
    for (const p of this.players) {
      if (!p.away) this.spawn(p);
      else if (this.defending(p)) this.eliminate(p, 'away');
    }
  }

  private hold() {
    const on = this.holders()!, h = this.hill;
    if (h.state !== 'held') return;
    if (h.by !== h.holders[0]) { h.by = h.holders[0]; this.say({ e: 'hill', by: h.by }); }
    for (const p of on) { p.held++; this.earn(p, G.POINTS.held * TICK); }
    if (this.teams) this.tally[h.by]++;
  }


  scoreOf(p: Player) { return this.onHill && !this.round ? Math.floor(p.held * TICK + 1e-6) : this.flags ? p.caps : p.splats; }
  get teamScores(): [number, number] {
    // In Elimination, how many each side has still in.
    if (this.ring) return [G.RED, G.BLUE].map(t => this.players.filter(p => p.team === t && !p.fate).length) as [number, number];
    return this.onHill && !this.round ? this.tally.map(n => Math.floor(n * TICK + 1e-6)) as [number, number] : [...this.tally]; }
  private tops() { return this.teams ? this.teamScores : this.players.map(p => this.scoreOf(p)); }
  private finish() {
    this.phase.enter('over', G.ticks(G.OVER));
    for (const b of this.balls) this.say({ e: 'gone', b: b.view.b });
    this.balls = []; this.nades = []; this.sentries = [];
    const won = this.won = this.exploring ? [] : this.winners();
    this.headline = outcome(won, { win: a => `${a} wins at ${this.name}!`, pair: (a, b) => `${a} and ${b} share the win at ${this.name}!`, none: 'Nobody is left.' });
    this.diary?.end(this.headline, won);
    endMusic(this.ctx, this.ending, { seed: this.song, fanfare: G.OVER });
  }
  /** By score, unless only one side is still here. In Elimination, whoever lasted longest. */
  private winners(): string[] {
    const on = this.players.filter(p => isRobot(p.id) || this.seats.person(p.id)), score = this.teamScores;
    if (this.ring) {
      const on = this.players.filter(p => (isRobot(p.id) || this.seats.person(p.id)) && p.fate !== 'late');
      const last = (side: number) => Math.max(...on.filter(p => this.sideOf(p) === side).map(p => p.fate ? p.lasted : Infinity));
      const sides = leaders([...new Set(on.map(p => this.sideOf(p)))], last);
      return sides.map(s => this.teams ? G.TEAM_NAMES[s] : (p => p.bot || this.seats.name(p.id))(this.find(s)!));
    }
    return this.teams ? leaders([G.RED, G.BLUE].filter(t => on.some(p => p.team === t)), t => score[t]).map(t => G.TEAM_NAMES[t])
      : leaders(on, p => this.scoreOf(p)).map(p => p.bot || this.seats.name(p.id));
  }

  view(): K.View {
    const players = this.players.map((p): K.PlayerView => {
      const b = p.body;
      let f = p.away ? K.AWAY : 0;
      if (p.back) f |= K.RESPAWNING;
      if (p.alive) f |= K.ALIVE | (b.crouch ? K.CROUCHED : 0) | (p.weapon.reload ? K.RELOADING : 0) | (p.shield ? K.SHIELDED : 0) | (b.ground ? K.GROUNDED : 0) | (b.climb ? K.CLIMBING : 0) | (p.fired ? K.FIRING : 0) | (b.wade ? K.WADING : 0) | K.gunBits(p.weapon.gun) | (p.weapon.down ? K.UNARMED : 0) | p.shine | (p.peers ? K.PEERING : 0);
      return { id: p.id, ...(p.bot ? { bot: this.ctx.capacity ? p.bot + ' (robot)' : p.bot, ...(this.crew?.style(p) ? { style: this.crew.style(p) } : {}) } : {}), color: p.color, team: p.team, score: this.scoreOf(p), splats: p.splats, outs: p.outs, f, life: p.life, ...(p.rank > 1 ? { rank: p.rank } : {}), ...(p.alive && b.ride ? { car: b.ride.car } : {}), ...(p.alive ? { p: [K.mm(b.x), K.mm(b.y), K.mm(b.z), K.mm(p.yaw), K.mm(p.pitch)] as K.PlayerView['p'] } : {}) };
    });
    const view: K.View = { tick: this.ticks, clock: this.ctx.music.now(), phase: this.phase.name, left: K.mm(this.phase.left * TICK), map: this.map, mode: this.settings.mode, players, events: [] };
    if (this.teams) view.teams = this.teamScores;
    if (this.overtime && this.phase.is('play')) view.overtime = 1;
    if (this.ring) view.ring = { x: K.mm(this.ring.x), z: K.mm(this.ring.z), r: K.mm(this.ring.r), s: K.mm(this.ring.s), ...(this.ring.stages ? { stages: this.ring.stages } : {}) };
    if (this.phase.is('over')) view.won = this.won;
    if (this.nades.length) view.nades = this.nades.map(n => ({ id: n.id, by: n.by, p: [K.mm(n.x), K.mm(n.y), K.mm(n.z)] }));
    if (this.sentries.length) view.sentries = this.sentries.map(s => ({ id: s.id, by: s.by, p: [K.mm(s.x), K.mm(s.y), K.mm(s.z)], yaw: K.mm(s.yaw), aim: K.mm(s.aim), pitch: K.mm(s.pitch), ...(s.hp <= G.SENTRY_WORN ? { end: 1 as const } : {}) }));
    if (this.round) view.round = { ...this.round };
    if (this.onHill) view.hill = { ...this.hill };
    if (this.flags) view.flags = this.flags.list.map(f => ({ state: f.state, p: [K.mm(f.x), K.mm(f.y), K.mm(f.z)], ...(f.by ? { by: f.by } : {}), ...(f.state === 'dropped' ? { left: K.mm(f.left * TICK) } : {}) })) as K.View['flags'];
    // A gun lies where it was put down only while its owner is in.
    const guns = this.flags ? this.players.filter(p => p.alive && p.weapon.down).map(p => ({ by: p.id, gun: p.weapon.gun, p: p.weapon.down!.map(K.mm) as K.Vec })) : [];
    if (guns.length) view.guns = guns;
    // As it was before this view's events, which everyone gets anyway.
    if (this.full) view.full = {
      last: this.eventId - this.events.size,
      paint: this.paint.slice(0, Math.max(0, this.paint.length - this.newPaint)),
      balls: this.balls.filter(b => b.view.tick <= this.seen && !b.as?.fan).map(b => b.view),
      feed: this.feed.slice(0, Math.max(0, this.feed.length - this.newFeed)),
    };
    for (const p of this.players) p.fired = false;
    view.events = this.events.take(); this.full = false; this.newPaint = this.newFeed = 0; this.seen = this.ticks;
    return view;
  }
  viewFor(id: number): K.Own {
    const p = id === SPECTATOR ? undefined : this.find(id);
    if (!p) return { ack: 0 };
    const kit = { streak: p.streak, grenades: p.grenades, sentries: p.sentries }, rank = { n: p.rank, points: Math.floor(p.points + 1e-6) };
    if (p.alive) return { ack: p.inbox.ack, kit, rank, me: { ...p.body, ...p.weapon }, life: p.life, shield: p.shield, ...(this.choosing(p) ? { pick: 1 as const } : {}), ...(p.outside ? { outside: G.RING_OUT - p.outside } : {}) };
    if (p.fate) return { ack: p.inbox.ack, kit, rank, out: p.fate, by: p.by };
    return { ack: p.inbox.ack, kit, rank, ...(p.back ? { back: p.back, by: p.by, gun: p.weapon.gun } : {}) };
  }
}

/** While the room waits to start, robots learn the map chosen a little at a time, so they needn't stand about once it does. A surprise map isn't known yet. */
const prepare = (s: G.Settings) => { const t = G.played(s); if (t.map >= 0 && t.fill > 0) guideOf(fieldFor(worldOf(t.map), t.mode), PREPARE); };
// Draw every option once before reshuffling, without repeating at the boundary.
function rotation(choices: number[], rnd: () => number) {
  let deck: number[] = [], last: number;
  return () => {
    if (!deck.length) {
      deck = shuffle(choices, rnd);
      if (deck.at(-1) === last) deck.unshift(deck.pop()!);
    }
    return last = deck.pop()!;
  };
}

export const paintball = {
  ...G.GAME.server({ input: read, start: ctx => new PaintballMatch(ctx), wire: K.wire, prepare }),
  playlist(rnd = Math.random) {
    const map = rotation(G.MAP_NAMES.map((_, i) => i).filter(i => !G.LARGE.includes(i)), rnd);
    const mode = rotation([G.TEAM_BATTLE, G.CAPTURE_HILL, G.CAPTURE_FLAG], rnd);
    return {
      capacity: 8,
      next() {
        const settings = { ...G.defaults(), map: map(), mode: mode(), teams: 1, together: 0, minutes: 5, time: 0, skill: 1, elytra: 0 };
        const label = G.SETTINGS.mode.options.find(([value]) => value === settings.mode)![1];
        return { settings, label: `${label} · ${G.MAP_NAMES[settings.map]}` };
      },
    };
  },
};
