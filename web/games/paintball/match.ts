// A match on the server: who is in it, their controls, their lives, and how it goes from the countdown to the end.
// What flies about is in barrage.ts, points and winning in score.ts, and the hill in hill.ts.
import { carry } from '../../engine/coaster.ts';
import type { Step } from '../../engine/inbox.ts';
import { board } from '../../engine/match/boarding.ts';
import { eyeOf } from '../../engine/body.ts';
import { ago, isStirring, leaveTrail, look, stepsOf } from '../../engine/match/fighters.ts';
import { dealSides, placeNewcomer, seatRobots, smallerSide, type Sides } from '../../engine/match/sides.ts';
import { Pings } from '../../engine/match/pings.ts';
import { sent } from '../../engine/match/states.ts';
import { Telling, type Fresh } from '../../engine/match/telling.ts';
import { guideOf } from '../../engine/nav.ts';
import { baseAt, type World } from '../../engine/world.ts';
import type { GameMatch, ServerContext } from '../../kit/game.ts';
import { endMusic } from '../../kit/match/music.ts';
import { Phases } from '../../kit/match/phase.ts';
import { Seats } from '../../kit/match/seats.ts';
import { outcome } from '../../kit/match/standings.ts';
import { isRobot } from '../../kit/robots.ts';
import { SPECTATOR, TICK } from '../../shared/protocol.ts';
import { Barrage, type Flying, type Hit } from './barrage.ts';
import { isBehind } from './brush.ts';
import { Crew } from './crew.ts';
import { Flags } from './flags.ts';
import { Hill } from './hill.ts';
import { Journal } from './journal.ts';
import { MAPS, worldOf } from './maps/index.ts';
import './music.ts';
import { peering, shineOf } from './night.ts';
import { beside, freeze, thaw } from './freeze.ts';
import { fire, isGun, lands, newBody, newWeapon, shooterOf, stepAndTrigger, swingOf } from './physics.ts';
import { newPlayer, REWIND, type Player } from './players.ts';
import { playlist, surprise } from './playlist.ts';
import { fieldFor, inRing, ringFor, type Ring } from './ring.ts';
import * as K from './protocol.ts';
import * as G from './rules.ts';
import { Score } from './score.ts';
import { Spawner } from './spawner.ts';
import { ownOf, statsOf, viewOf } from './view.ts';
import { read, type Input } from './wire.ts';

export { FOLLOW, MOST_REWIND, type Seen } from '../../engine/match/fighters.ts';
export type { Flying } from './barrage.ts';
export { HELD, REWIND, type Player } from './players.ts';
export { surprise } from './playlist.ts';

/** Milliseconds a tick that a room waiting to start may spend on learning its map. */
const PREPARE = 2;
/** The buttons that say someone is there. */
const ACTIVE = K.FIRE | K.JUMP | K.USE | K.MELEE;

/** Someone removed, on which tick and in which round. */
type Gone = { p: Player; at: number; round: number | undefined };

export class PaintballMatch implements GameMatch<K.View, K.Own, Input> {
  readonly seats: Seats<Player>;
  /**
   * As played, which isn't always as the host chose: `mode` is the one played, and `together` is off if there are too
   * many people for one side.
   */
  readonly settings: G.Settings;
  readonly map: number;
  readonly world: World;
  readonly teams: boolean;
  readonly onHill: boolean;
  readonly night: boolean;
  readonly exploring: boolean;
  /** In Capture the Flag. */
  readonly flags: Flags | null;
  /** In Elimination, the ring closing in. */
  readonly ring: Ring | null;
  /** It started with someone alone and no robots, so there is nothing to forfeit. */
  readonly roam: boolean;
  /** Its `left` is in ticks. */
  readonly phase = new Phases<K.Phase>('ready', G.ticks(G.COUNTDOWN));
  ticks = 0;
  /** The clock has run out and the match goes on, for OVERTIME at most, until its outcome is settled. */
  overtime = false;
  /** Splats, or ticks held, or captures, by team. They outlast whoever earned them. */
  tally: [number, number] = [0, 0];
  result: string | null = null;
  won: string[] = [];
  readonly barrage: Barrage;
  readonly score = new Score(this);
  /** Null until there are robots. */
  crew: Crew | null = null;
  private readonly pings = new Pings();
  private readonly hillFight: Hill;
  private readonly spawner: Spawner;
  /** Everything that happens, for working out afterwards how robots played. */
  private diary: Journal | null = null;
  readonly telling = new Telling<K.GameEvent, K.Splat>(G.FEED_KEPT);
  /** Swipes that land this tick. */
  private swipes: { p: Player; k: K.Control }[] = [];
  /** People removed, by the id they had, in case they come back. */
  private readonly gone = new Map<number, Gone>();
  private headline = '';
  private readonly song: number;
  private readonly sides: Sides;
  private readonly ctx: ServerContext<G.Settings>;
  private readonly rnd: () => number;

  constructor(ctx: ServerContext<G.Settings>, world?: World, rnd: () => number = Math.random) {
    this.ctx = ctx;
    this.rnd = rnd;
    const settings = (this.settings = G.played(ctx.settings));
    const { mode } = settings;
    const crowd = ctx.players().filter(p => p.connected).length;
    this.map = settings.map >= 0 ? settings.map : surprise(settings, crowd, rnd);
    this.world = fieldFor(world ?? worldOf(this.map), mode);
    this.ring = G.isElimination(mode) ? ringFor(this.world, settings.minutes, rnd) : null;
    this.exploring = mode === G.EXPLORE;
    this.teams = G.isTeams(mode);
    this.hillFight = new Hill(this, mode === G.ATTACK_DEFEND);
    this.onHill = G.isHill(mode) || !!this.round;
    this.night = G.isNight(settings);
    this.flags = G.isFlag(mode) ? new Flags(this.world, h => this.say({ e: 'flag', ...h })) : null;
    this.barrage = new Barrage(this);
    this.spawner = new Spawner(this, rnd);

    const most = G.mostFor(G.SEATS[this.map] ?? G.MOST, mode);
    this.seats = new Seats(ctx, newPlayer, [], this.teams ? undefined : most);
    this.seats.addPeople();
    const { people } = this.seats;
    // Settled here for the whole match, whoever comes and goes.
    if (G.crowded(settings, people.length, most)) settings.together = 0;
    this.sides = { teams: this.teams, together: G.together(settings), most };
    const order = dealSides(people, this.sides, rnd);
    const robots = ctx.capacity
      ? ctx.capacity - people.length
      : G.robotsFor(settings, people.length, MAPS[this.map]?.level.robots ?? G.CROWDS, most);
    this.roam = people.length === 1 && !robots;
    seatRobots(this.seats, robots, { names: G.ROBOTS, sideOf: () => (this.teams ? this.smaller() : G.SOLO), rnd });
    if (robots) this.crew = new Crew(this, rnd);
    this.diary = new Journal(this, p => this.crew?.about(p));
    for (const p of this.seats.robots) order.push(this.players.indexOf(p));
    for (const i of order) this.spawn(this.players[i]);
    this.song = ctx.music.cue('skirmish', undefined, this.map).seed;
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
  get freezeTag() {
    return this.settings.mode === G.FREEZE_TAG;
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
  get hill() {
    return this.hillFight.state;
  }
  get round() {
    return this.hillFight.round;
  }
  scoreOf(p: Player) {
    return this.score.of(p);
  }
  get teamScores() {
    return this.score.ofTeams;
  }
  /** A side: a team, or without teams a player. */
  sideOf(p: Player) {
    return this.teams ? p.team : p.id;
  }
  defending(p: Player) {
    return !!this.round && p.team !== this.round.attack;
  }
  /** Ticks until they come back. A defender's wait goes by their whole side, teammates already waiting included. */
  private wait(p: Player) {
    if (!this.defending(p)) return G.ticks(G.RESPAWN);
    return G.ticks(G.defenseRespawn(this.players.filter(q => q.team === p.team).length));
  }
  /** Whether nothing can hurt them where they are. Where others see them counts as well as where they have got to. */
  safe(p: Player, rewind = REWIND) {
    const was = ago(p, rewind);
    return this.inBase(p.body) || (!!was && this.inBase(was));
  }
  private inBase({ x, y, z }: { x: number; y: number; z: number }) {
    return !!baseAt(this.world, x, y, z);
  }
  say(e: Fresh<K.GameEvent>) {
    this.diary?.event(this.telling.say(e));
  }

  // ---- Who is in it
  accepting() {
    if (this.phase.is('ready', 'switch')) return true;
    return this.phase.is('play') && !this.overtime && this.phase.left > G.ticks(30);
  }
  join(id: number, color: number, was?: number) {
    this.watch();
    let p = this.find(id);
    if (!p) p = this.welcome(id, color, was);
    else if (p.away) this.diary?.note('join', p);
    p.inbox.reset();
    p.away = false;
    // A second tab, or coming back in time, takes over as they are. Leaving while out doesn't bring anyone back sooner.
    if (p.alive) this.hillFight.look();
    else if (!p.back && !p.fate && !this.phase.is('over', 'switch')) this.spawn(p);
  }
  /**
   * The robot goes, and the newcomer starts afresh on its side. Once Elimination is under way, or in overtime, there is
   * no starting afresh: they watch until the next match. Someone who `was` in it before, and removed, goes on from there
   * on the side they were on.
   */
  private welcome(id: number, color: number, was = 0): Player {
    const before = this.gone.get(was);
    this.gone.delete(was);
    const late = (!!this.ring && !this.phase.is('ready')) || this.overtime;
    const { team, seat } = placeNewcomer(this.seats, this.sides, {
      late,
      smaller: () => this.smaller(),
      side: before?.p.team,
    });
    if (seat) this.drop(seat);
    const p = this.seats.newcomer(id, color);
    p.team = team;
    if (before) this.resume(p, before);
    else this.score.start(p);
    this.diary?.note('join', p, seat, was);
    if (late && !p.fate) this.eliminate(p, 'late');
    return p;
  }
  /** Gives someone back what they had when they were removed: all they earned, and within a round their lives left. */
  private resume(p: Player, { p: old, at, round }: Gone) {
    const { splats, outs, held, caps, saves, points, rank, grenades, sentries } = old;
    Object.assign(p, { splats, outs, held, caps, saves, points, rank, grenades, sentries });
    p.weapon = newWeapon(old.weapon.gun);
    if (round !== this.round?.number) return;
    const { respawns, fate, lasted, by } = old;
    Object.assign(p, { respawns, fate, lasted, by });
    p.back = Math.max(0, old.back - (this.ticks - at));
    if (old.ice && p.back) p.ice = { ...old.ice, warm: 0, by: undefined };
  }
  private smaller() {
    return smallerSide(this.players, team => this.tally[team], this.rnd);
  }
  private drop(p: Player) {
    this.pings.forget(p);
    this.flags?.drop(p);
    this.seats.drop(p);
    this.barrage.drop(p.id);
    if (!this.teams) this.hillFight.forsake(p.id);
  }
  leave(id: number) {
    const p = this.find(id);
    if (!p) return;
    this.pings.forget(p);
    p.away = true;
    p.inbox.reset();
    this.diary?.note('leave', p);
    this.flags?.drop(p);
    // Their body stands where it is for a while, so leaving is no way out of trouble.
    if (!this.phase.is('over')) this.hillFight.look();
  }
  remove(id: number) {
    const p = this.find(id);
    if (!p) return;
    this.diary?.note('remove', p);
    // Leaving costs a life, as being away too long does, so nobody leaves to save one.
    if (p.alive && this.phase.is('play')) this.end(p, 'away');
    this.gone.set(id, { p, at: this.ticks, round: this.round?.number });
    this.drop(p);
    if (this.phase.is('over')) return;
    const { people } = this.seats;
    if (this.ctx.capacity && !this.overtime && people.length) this.replace(p);
    this.hillFight.look();
    const hasFoes = new Set(this.players.map(q => this.sideOf(q))).size > 1;
    if (!people.length || (!hasFoes && !this.roam && !this.exploring)) this.finish();
  }
  /** A robot comes in for someone who has gone. */
  private replace(p: Player) {
    const names = G.ROBOTS.filter(name => !this.players.some(q => q.bot === name));
    const robot = this.seats.addRobot();
    robot.team = p.team;
    robot.bot = names[Math.floor(this.rnd() * names.length)];
    this.crew ??= new Crew(this, this.rnd);
    this.score.start(robot);
    if (!this.phase.is('switch')) this.spawn(robot);
    this.watch();
  }
  watch() {
    this.telling.full = true;
  }
  input(id: number, i: Input) {
    const p = this.find(id);
    if (!p || p.away) return;
    if (i.a === 'run') p.inbox.push(i.k, i.t);
    else if (i.a === 'order') this.crew?.orders.issue(this.crew, p, i.order);
    else if (this.ctx.admin?.(id)) {
      const who = this.find(i.id);
      if (who && this.score.rankAs(who, i.n)) this.diary?.ranked(who, i.n, id);
    }
  }

  private spawn(p: Player, by?: Player) {
    const { x, y, z, yaw } = (by && beside(this, by)) ?? this.spawner.place(p);
    p.alive = true;
    p.life++;
    if (this.defending(p)) p.respawns ??= G.DEFENDER_LIVES - 1;
    p.back = 0;
    p.shield = this.exploring || this.defending(p) ? 0 : G.ticks(this.teams ? G.SHIELD : G.SOLO_SHIELD);
    p.body = newBody(x, y, z, p.team);
    p.body.ground = true;
    p.weapon = newWeapon(p.weapon.gun);
    p.shot = false;
    p.trail = [];
    p.grace = this.ring ? G.ONE_LIFE_GRACE : G.GRACE;
    p.near.clear();
    p.yaw = yaw;
    p.pitch = 0;
    this.say({ e: 'back', on: p.id, at: [x, y, z] });
  }

  // ---- A tick
  tick() {
    this.ticks++;
    const up = this.phase.tick(1);
    const shots: Flying[] = [];
    this.crew?.tick();
    for (const p of this.players) this.run(p, shots);
    if (this.phase.is('ready')) {
      if (up) this.phase.enter('play', this.playTicks);
    } else if (this.phase.is('play')) this.play(shots, up);
    else if (this.phase.is('switch')) {
      if (up) this.nextRound(this.round!);
    } else if (up && !this.result) this.result = this.headline;
    this.diary?.tick();
  }
  private get playTicks() {
    if (this.round) return this.hillFight.clock;
    return this.exploring ? 0 : G.ticks(G.playSeconds(this.settings));
  }
  private run(p: Player, shots: Flying[]) {
    const steps: Step[] = isRobot(p.id) ? this.crew!.steps(p) : stepsOf(p);
    if (!steps.length && p.alive && p.body.ride && this.phase.is('play'))
      carry(this.world, p.body, p.body.ride.car, this.ticks);
    for (const step of steps) this.step(p, step, shots);
  }
  /** One control of theirs. What it fires goes in `shots`. */
  private step(p: Player, step: Step, shots: Flying[]) {
    const { seq, k } = step;
    if (this.ctx.active && seq && !p.bot && isStirring(p, step, ACTIVE)) this.ctx.active(p.id);
    look(p, step, this.ticks, REWIND);
    const item = K.itemOf(k);
    if (seq && isGun(item) && p.weapon.gun !== item && this.isChoosing(p))
      p.weapon = { ...newWeapon(item), slosh: p.weapon.slosh };
    if (this.night) {
      p.shine = shineOf(k.b);
      p.peers = peering(k.b);
    }
    if (!this.phase.is('play') || !p.alive) return;
    if (this.teams && seq && k.b & K.PING) this.pings.mark(this.world, p, this.ticks);
    const { swing } = p.weapon;
    const wasLoading = p.weapon.reload > 0;
    if (
      stepAndTrigger(
        this.world,
        p.body,
        p.weapon,
        k,
        this.settings.elytra === 1,
        this.ticks,
        !!this.flags,
        this.settings.melee === 1,
      )
    )
      shots.push(...this.shoot(p, k, seq));
    if (p.weapon.swing > swing) this.windUp(p);
    if (lands(p.weapon)) this.swipes.push({ p, k });
    if (p.busy) p.busy--;
    if (k.b & K.USE) this.use(p, k);
    if (!wasLoading && p.weapon.reload > 0) this.say({ e: 'reload', by: p.id });
  }
  /**
   * Whether they may choose a gun: in the countdown, while out, and in their own base. Without teams, which have no
   * base of their own, while their shield lasts. Elimination has no bases, so there it is the first seconds of play,
   * until they fire. In Explore, in either base. Never while their gun lies where they put it down, which their own
   * base ends.
   */
  private isChoosing(p: Player) {
    if (p.alive && p.weapon.down) return false;
    if (this.phase.is('ready')) return true;
    if (!this.phase.is('play')) return false;
    if (!p.alive) return true;
    const { x, y, z } = p.body;
    const base = baseAt(this.world, x, y, z);
    if (this.exploring) return !!base;
    if (this.teams ? base?.side === p.team : p.shield > 0) return true;
    return !!this.ring && !p.shot && this.phase.t < G.ticks(G.OPENING_CHOICE);
  }
  /** Throws or places what is in hand. */
  private use(p: Player, k: K.Control) {
    if (p.busy || p.weapon.swing || swingOf(p.weapon) >= 0) return;
    const item = K.itemOf(k);
    if (item === G.GRENADE && p.grenades) this.barrage.throwNade(p, k);
    else if (item === G.SENTRY && p.sentries) this.barrage.putSentry(p, k);
  }
  /** They start a swipe of their brush, which gives up what a shot does, though nobody hears it from afar. */
  private windUp(p: Player) {
    if (!this.inBase(p.body)) p.shield = 0;
    p.shot = true;
    this.say({ e: 'swipe', by: p.id, at: sent({ ...p.body, y: eyeOf(p.body) }) });
  }
  /** Swipes land all at once, so that two people can get each other. */
  private slap() {
    const slaps = this.swipes.filter(({ p }) => p.alive).map(({ p, k }) => this.barrage.swipe(p, k));
    this.swipes = [];
    for (const s of slaps) if (s?.on.alive) this.strike(s.blow, s.on, s.at, s.n);
  }
  private shoot(p: Player, k: K.Control, seq: number): Flying[] {
    const from = shooterOf(p.weapon);
    const ball = fire(p.body, p.weapon, k, p.id, seq);
    if (!this.inBase(p.body)) p.shield = 0;
    p.shot = true;
    const balls = this.barrage.fired(p, ball, seq, from);
    // A slosh has no flash or bang to give them away.
    if (from === G.BUCKET) return balls;
    p.fired = true;
    this.crew?.hear(p);
    return balls;
  }

  private play(shots: Flying[], up: boolean) {
    for (const p of this.players) this.live(p);
    this.slap();
    this.barrage.tick(shots);
    // Explore is a match with no splats and nothing to win: everyone is on everyone's side.
    if (this.exploring) return;
    for (const p of this.players) {
      if (p.shield && !this.inBase(p.body)) p.shield--;
    }
    if (this.round) {
      this.playRound(this.round, up);
      return;
    }
    if (this.freezeTag)
      thaw(this, (p, by) => {
        if (by) {
          by.saves++;
          this.score.earn(by, G.POINTS.save);
        }
        this.spawn(p, by);
        if (by) this.say({ e: 'thaw', by: by.id, on: p.id });
      });
    if (this.onHill) this.hillFight.hold();
    for (const p of this.flags?.tick(this.players) ?? []) {
      p.caps++;
      this.tally[p.team]++;
      this.score.earn(p, G.POINTS.cap);
    }
    this.checkEnd(up);
  }
  private checkEnd(up: boolean) {
    // In Elimination time running out only closes the ring, and whoever is left is soon out of it.
    if (this.ring) {
      if (this.score.isDecided) this.finish();
      return;
    }
    if (!up && !this.overtime) return;
    if ((up && this.overtime) || !this.score.isOpen) this.finish();
    else if (up) {
      this.overtime = true;
      this.phase.enter('play', G.ticks(G.OVERTIME));
    }
  }
  /** A tick of someone's life, or of waiting for the next. */
  private live(p: Player) {
    if (p.ice) return;
    if (p.back && !--p.back && !p.away) this.spawn(p);
    if (!p.alive) return;
    // Gone too long: this life is over, though nobody splatted them.
    if (p.away && --p.grace < 0) {
      p.by = 0;
      this.end(p, 'away');
      return;
    }
    if (this.ring) {
      if (!p.away) p.grace = Math.min(G.ONE_LIFE_GRACE, p.grace + G.GRACE_BACK);
      if (this.isLost(p, this.ring)) return;
    }
    board(this.world, p, this.players, this.ticks);
    leaveTrail(p);
  }

  // ---- Who is out
  /** This life of theirs is over, and in Elimination or overtime their match. */
  private end(p: Player, fate: K.Fate) {
    p.alive = false;
    p.streak = 0;
    if (this.freezeTag && fate === 'splat') {
      p.ice = freeze(this.world, p, this.ticks);
      p.back = G.ticks(G.FROZEN);
      return;
    }
    if (this.ring || this.overtime || p.respawns === 0) return this.eliminate(p, fate);
    if (p.respawns !== undefined) p.respawns--;
    p.back = this.wait(p);
  }
  private eliminate(p: Player, fate: K.Fate) {
    p.fate = fate;
    p.lasted = this.ticks;
    p.back = 0;
    p.outside = 0;
  }
  /** They go down where they are, and everyone hears of it. */
  private fall(p: Player, out: K.Splat) {
    this.flags?.drop(p);
    this.spawner.out(p.body);
    this.telling.list(out);
    this.say({ e: 'out', ...out });
  }
  /** Counts down someone outside the ring, and takes them out when it runs out. True if it did. */
  private isLost(p: Player, ring: Ring) {
    if (inRing(ring, this.phase.left * TICK, p.body.x, p.body.z)) {
      p.outside = 0;
      return false;
    }
    if (++p.outside < G.RING_OUT) return false;
    p.by = 0;
    this.end(p, 'ring');
    this.fall(p, { by: p.id, on: p.id, ring: 1 });
    return true;
  }
  /** Paint of someone's has hit `p`. */
  strike(blow: Hit, p: Player, at: K.Vec, n: K.Vec) {
    const { rewind = REWIND, by } = blow;
    const isFriendly = this.exploring || (this.teams && blow.team === p.team);
    // A shield that only lag shows still counts, as it looked to whoever fired.
    const isShielded = p.shield > 0 || (rewind > REWIND && ago(p, rewind)!.shield);
    const safe = isShielded || isFriendly || this.safe(p, rewind);
    const brush = blow.brush ? { brush: 1 as const } : {};
    this.say({ e: 'hit', b: blow.b, by, on: p.id, at, n, ...(safe ? { safe: 1 as const } : {}), ...brush });
    // Robots feel paint that a shield stops too, as people do.
    if (safe) {
      this.crew?.paint(at, this.find(by), blow.from);
      return;
    }
    p.outs++;
    p.by = by;
    const helpers = [...p.near].filter(([id, t]) => id !== by && this.ticks - t <= G.ticks(G.ASSIST)).map(([id]) => id);
    p.near.clear();
    const behind = !!blow.brush && isBehind(p.body, p.yaw, blow.from);
    this.end(p, 'splat');
    this.fall(p, { by, on: p.id, ...brush, ...(behind ? { behind: 1 as const } : {}) });
    this.credit(blow, helpers, behind);
  }
  /** Points for whoever splatted someone, more if it was from `behind` with a brush, and for those who `helped`. */
  private credit({ by, team, sentry }: Hit, helped: readonly number[], behind: boolean) {
    const q = this.find(by);
    if (q) q.splats++;
    // A sentry's splats only score, or sentries would earn more sentries. None that lands while they are out or away
    // is part of a streak.
    if (q && !sentry) {
      if (q.alive && !q.away) q.streak++;
      this.score.earn(q, G.POINTS.splat + (behind ? G.POINTS.behind : 0));
    }
    for (const id of helped) {
      const helper = this.find(id);
      if (helper && !(this.teams && helper.team !== team)) this.score.earn(helper, G.POINTS.assist);
    }
    if (this.teams && !this.onHill && !this.flags && !this.freezeTag) this.tally[team]++;
  }

  // ---- Rounds, and the end
  private playRound(round: K.Round, up: boolean) {
    if (!this.hillFight.fight(round, up)) return;
    this.diary?.round();
    if (this.hillFight.isWon) {
      this.finish();
      return;
    }
    // Leave everyone where the round ended until the result has been shown.
    this.pings.clear();
    this.phase.enter('switch', G.ticks(G.ROUND_BREAK));
    this.barrage.clear();
  }
  private nextRound(round: K.Round) {
    this.hillFight.turn(round);
    // A deployed sentry would now be inside the other side's spawn. Pack it back up.
    for (const s of this.sentries) {
      const owner = this.find(s.by);
      if (owner) owner.sentries++;
    }
    this.barrage.sentries.list = [];
    this.spawner.forget();
    this.phase.enter('ready', G.ticks(G.COUNTDOWN));
    for (const p of this.players) {
      p.alive = false;
      p.fate = '';
      p.respawns = undefined;
      p.lasted = -1;
      p.back = p.by = p.busy = p.streak = 0;
    }
    for (const p of this.players) {
      if (!p.away) this.spawn(p);
    }
  }
  private finish() {
    this.phase.enter('over', G.ticks(G.OVER));
    this.barrage.clear();
    this.barrage.sentries.list = [];
    this.won = this.exploring ? [] : this.score.winners();
    this.headline = outcome(this.won, {
      win: a => `${a} wins at ${G.INFO.name}!`,
      pair: (a, b) => `${a} and ${b} share the win at ${G.INFO.name}!`,
      none: 'Nobody is left.',
    });
    this.diary?.end(this.headline, this.won);
    endMusic(this.ctx, 'skirmishEnd', { seed: this.song, fanfare: G.OVER });
  }

  // ---- What is told of it
  view(): K.View {
    const { telling, barrage } = this;
    const view = viewOf(this, this.ctx.music.now(), this.ctx.capacity ? ' (robot)' : '');
    if (telling.full) view.full = telling.before(barrage.marks, barrage.balls);
    for (const p of this.players) p.fired = false;
    view.events = telling.take(this.ticks);
    barrage.marks.tell();
    return view;
  }
  viewFor(id: number): K.Own {
    const p = id === SPECTATOR ? undefined : this.find(id);
    if (!p) return { ack: 0 };
    const own = ownOf(p, p.alive && this.isChoosing(p));
    const ping = this.teams && this.phase.is('play') && this.pings.for(p, this.ticks);
    if (ping) own.ping = ping;
    return p.alive ? { reply: this.crew?.orders.reply(p, this.ticks), ...own } : own;
  }
  journal() {
    return this.diary?.text() ?? null;
  }
  journalPage(from?: number) {
    return this.diary?.page(from) ?? null;
  }
  /** For admins. */
  monitor() {
    return statsOf(this);
  }
}

/**
 * While the room waits to start, robots learn the map chosen a little at a time, so they needn't stand about once it
 * does. A surprise map isn't known yet.
 */
const prepare = (s: G.Settings) => {
  const { map, mode, fill } = G.played(s);
  if (map >= 0 && fill > 0) guideOf(fieldFor(worldOf(map), mode), PREPARE);
};
export const paintball = {
  ...G.GAME.server({ input: read, start: ctx => new PaintballMatch(ctx), wire: K.wire, prepare }),
  playlist,
};
