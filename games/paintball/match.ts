import * as G from './rules.ts';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import * as Gear from './gear.ts';
import { Copter } from './copter.ts';
import { Flags } from './flags.ts';
import { fieldFor, inRing, ringFor, type Ring } from './ring.ts';
import { Inbox, type Step } from './inbox.ts';
import { peering, shineOf } from './night.ts';
import { Crew } from './robot.ts';
import { MEMORY, pickSpawn, type Past } from './spawns.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { baseAt, inCenter, inZone, isLarge, type World } from './world.ts';
import { SPECTATOR, TICK } from '../../shared/protocol.ts';
import './music.ts';
import { read, type Input } from './wire.ts';
import type { GameMatch, ServerContext } from '../../kit/game.ts';
import { Events } from '../../kit/match/events.ts';
import { Phases } from '../../kit/match/phase.ts';
import { Seats } from '../../kit/match/seats.ts';
import { leaders, outcome, ranked } from '../../kit/match/standings.ts';
import { clamp, shuffle, toward } from '../../kit/math.ts';
import { isRobot } from '../../kit/robots.ts';

/** Ticks that others are drawn behind with no lag, so balls are tested against where everyone was at least that long ago. */
export const REWIND = G.ticks(G.BEHIND);
/** Ticks that anyone's lag can make that. */
export const MOST_REWIND = G.ticks(0.25);
/** How far one control can move a player's rewind, in ticks. They say what it should be, so it only follows slowly: what they say with a shot hardly counts for that shot, and one late control doesn't throw the rest out. From least to most takes 3 seconds, as long as the countdown. */
export const FOLLOW = 0.05;

type Spot = { x: number; y: number; z: number; crouch: boolean; fly: boolean; shield: boolean };
const ago = <T>(trail: readonly T[], ticks: number): T | undefined => trail[Math.max(0, trail.length - 1 - ticks)];
export type Player = {
  id: number; color: number; /** A robot's name, or ''. */ bot: string; team: number; splats: number; outs: number;
  /** Which of OUTFIT_NAMES they wear: their own choice, or a robot's by its id. */
  outfit: number;
  /** Ticks held on the hill modes. */
  held: number;
  /** Flags brought home. */
  caps: number;
  alive: boolean; away: boolean;
  life: number; shield: number; back: number; by: number;
  body: P.Body; marker: P.Marker; inbox: Inbox;
  yaw: number; pitch: number;
  /** Where they were at the end of the last few ticks of this life, latest last. */
  trail: Spot[];
  /** Ticks between when they saw what they shoot at and when the server gets their controls. Between REWIND, as robots' always is, and MOST_REWIND. */
  rewind: number;
  fired: boolean;
  /** A light of theirs is on, and they are holding up their binoculars. Only at night. */
  peers: boolean;
  /** What their light shows of it in PlayerView.f, and 0 while it is off. */
  shine: number;
  /** Splats since they were last out, and what those have earned. Being out costs only the streak. */
  streak: number; grenades: number; sentries: number;
  /** Ticks until they can throw or place again. */
  busy: number;
  /** Controls for which they have held the button to get in or out of the helicopter, or -1 until they let go. */
  hold: number;
  /** Hasn't left their base or fired in this life, so they may still choose another gun. With teams, being back in their base lets them as well. */
  fresh: boolean;
  /** Where they came in at a forward spawn, and the ticks they may still change guns there. */
  came: { x: number; z: number; left: number } | null;
  /** In Capture the Hill: they went out while their side could come in forward, so they wait longer and may. */
  late: boolean;
  /** Ticks that this life can still go on without them. Coming back doesn't put any back. */
  grace: number;
  /** In Elimination: ticks they have been outside the ring, and how they went out for the rest of the match and on which tick, or `''` and -1 while they are still in. */
  outside: number; fate: K.Fate | ''; lasted: number;
  /** Ticks they may still spend in a base (rules.ts BASE_STAY), and whether one has put them out and none lets them in yet. */
  stay: number; barred: boolean;
  /** Has moved or fired in this match. Until then no base counts them, so nobody is put out while their browser loads or they read the menu. */
  moved: boolean;
};
type Flying = P.Ball & { view: K.BallView; team: number; c: number; /** Its owner's when it was fired, all the way. */ rewind: number };
type Fresh<T> = T extends { id: number } ? Omit<T, 'id'> : never;

const make = (id: number, color: number): Player => ({ id, color, bot: '', team: G.SOLO, outfit: 0, splats: 0, outs: 0, held: 0, caps: 0, alive: false, away: false, life: 0, shield: 0, back: 0, by: 0, body: P.newBody(0, 0, 0), marker: P.newMarker(), inbox: new Inbox(), yaw: 0, pitch: 0, trail: [], rewind: REWIND, fired: false, peers: false, shine: 0, streak: 0, grenades: 0, sentries: 0, busy: 0, hold: 0, fresh: false, came: null, late: false, grace: 0, outside: 0, fate: '', lasted: -1, stay: G.BASE_STAY, barred: false, moved: false });

/** A map for "Surprise me": any that fits everyone. Without robots, a large map only when nothing else fits, as it would be empty. */
export function surprise(s: G.Settings, people: number, rnd: () => number): number {
  const fits = MAPS.map((m, i) => ({ i, large: isLarge(m.level) })).filter(m => people <= G.mostFor(m.large, s.mode));
  const some = s.fill ? fits : fits.filter(m => !m.large).length ? fits.filter(m => !m.large) : fits;
  return some[Math.floor(rnd() * some.length)].i;
}

export class PaintballMatch implements GameMatch<K.View, K.Own, Input> {
  readonly seats: Seats<Player>;
  readonly settings: G.Settings;
  readonly map: number;
  readonly world: World;
  readonly teams: boolean;
  readonly onHill: boolean;
  readonly night: boolean;
  /** In Capture the Flag. */
  readonly flags: Flags | null;
  /** In Elimination, the ring closing in. */
  readonly ring: Ring | null;
  /** The one helicopter, on teams if the host has it on and the map has a pad. */
  readonly copter: Copter | null;
  /** Its `left` is in ticks. */
  readonly phase = new Phases<K.Phase>('ready', G.ticks(G.COUNTDOWN));
  ticks = 0;
  balls: Flying[] = [];
  nades: Gear.Nade[] = [];
  sentries: Gear.Sentry[] = [];
  /** Splats, or ticks held, or captures, by team. They outlast whoever earned them. */
  tally: [number, number] = [0, 0];
  hill: K.Hill = { by: null, state: 'empty', holders: [] };
  /** Who holds the center, where forward respawns are played. */
  center: K.Center | null = null;
  /** The side taking it, and for how many ticks so far. */
  private taker = -1; private taking = 0;
  result: string | null = null;
  /** The clock has run out and the match goes on, for OVERTIME at most, until `open` says its outcome is settled. */
  overtime = false;
  /** It started with someone alone and no robots, so there is nothing to forfeit. */
  readonly roam: boolean;
  private crew: Crew | null = null;
  private headline = '';
  private won: string[] = [];
  private events = new Events<K.GameEvent>();
  private eventId = 0; private ballId = 0; private gearId = 0;
  private paint: K.Paint[] = []; private feed: K.Splat[] = [];
  private newPaint = 0; private newFeed = 0; private seen = 0;
  private full = true;
  private outs: (Past & { tick: number })[] = []; private used: (Past & { tick: number })[] = [];
  private ctx: ServerContext<G.Settings>;
  private rnd: () => number;

  constructor(ctx: ServerContext<G.Settings>, world?: World, rnd: () => number = Math.random) {
    this.ctx = ctx; this.rnd = rnd;
    this.settings = ctx.settings;
    const crowd = ctx.players().filter(p => p.connected).length;
    this.map = this.settings.map >= 0 ? this.settings.map : surprise(this.settings, crowd, rnd);
    this.world = fieldFor(world ?? worldOf(this.map), this.settings.mode);
    this.ring = G.isElimination(this.settings.mode) ? ringFor(this.world, this.settings.minutes, rnd) : null;
    this.teams = G.isTeams(this.settings.mode);
    this.onHill = G.isHill(this.settings.mode);
    this.night = G.isNight(this.settings);
    this.flags = G.isFlag(this.settings.mode) ? new Flags(this.world, h => this.say({ e: 'flag', ...h })) : null;
    this.copter = G.hasCopter(this.settings) && this.world.pads.length ? new Copter(this.world, (did, by) => this.say({ e: 'copter', did, by })) : null;
    if (G.hasForward(this.settings.mode, isLarge(this.world)) && this.world.forward.length) this.center = { by: null };
    this.seats = new Seats(ctx, make);
    this.seats.addPeople();
    const who = this.seats.people, order = shuffle([...who.keys()], rnd);
    const first = rnd() < 0.5 ? 0 : 1;
    const robots = G.robotsFor(this.settings, who.length, MAPS[this.map]?.level.robots ?? G.CROWDS, isLarge(this.world));
    this.roam = who.length === 1 && !robots;
    if (this.teams) who.forEach((p, i) => { p.team = (order.indexOf(i) + first) % 2; });
    const names = [...G.ROBOTS];
    for (let i = 0; i < robots; i++) {
      const team = this.teams ? this.smaller() : G.SOLO, p = this.seats.addRobot();
      p.team = team; p.outfit = G.robotOutfit(p.id);
      p.bot = names.splice(Math.floor(rnd() * names.length), 1)[0];
    }
    if (robots) this.crew = new Crew(this, rnd);
    for (const p of this.seats.robots) order.push(this.players.indexOf(p));
    for (const i of order) this.spawn(this.players[i]);
    ctx.music.cue('skirmish', undefined, this.map);
  }

  /** In the order they came. */
  get players() { return this.seats.list; }
  find(id: number) { return this.seats.find(id); }
  private say(e: Fresh<K.GameEvent>) { this.events.must({ ...e, id: ++this.eventId } as K.GameEvent); }

  join(id: number, color: number) {
    this.full = true;
    let p = this.find(id);
    if (!p) {
      // The robot goes, and the newcomer starts afresh on its side. Once Elimination is under way, or in overtime, there is no starting afresh: they watch until the next match.
      const late = !!this.ring && !this.phase.is('ready') || this.overtime, seat = late ? undefined : this.seat(), team = seat ? seat.team : this.teams ? this.smaller() : G.SOLO;
      if (seat) this.drop(seat);
      p = this.seats.newcomer(id, color);
      p.team = team;
      if (late) this.eliminate(p, 'late');
    }
    p.inbox.reset();
    p.away = false;
    // A second tab, or coming back in time, takes over as they are. Leaving while out doesn't bring anyone back sooner.
    if (p.alive) this.holders();
    else if (!p.back && !p.fate && !this.phase.is('over')) this.spawn(p);
  }
  /** The robot a newcomer takes over from, if there is no room for them otherwise or they would make the teams uneven. */
  private seat(): Player | undefined {
    const n = (t: number, of = this.players) => of.filter(p => p.team === t).length, even = this.teams && n(0) === n(1);
    if (this.players.length < G.mostFor(isLarge(this.world), this.settings.mode) && !even) return;
    const { people, robots } = this.seats;
    return ranked(robots, ...(this.teams ? [(p: Player) => n(p.team), (p: Player) => -n(p.team, people)] : []), p => -p.splats)[0];
  }
  private drop(p: Player) {
    this.flags?.drop(p); this.copter?.leave(p);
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
    this.flags?.drop(p); this.copter?.leave(p); p.hold = 0;
    // Their body stands where it is for a while, so leaving is no way out of trouble.
    if (!this.phase.is('over')) this.holders();
  }
  remove(id: number) {
    const p = this.find(id);
    if (!p) return;
    this.drop(p);
    if (this.phase.is('over')) return;
    this.holders();
    const { people } = this.seats, foes = this.teams ? new Set(this.players.map(q => q.team)).size > 1 : this.players.length > 1;
    if (!people.length || !foes && !this.roam) this.finish();
  }
  watch() { this.full = true; }

  input(id: number, i: Input) {
    const p = this.find(id);
    if (p && !p.away) p.inbox.push(i.k, i.t);
  }

  private spawn(p: Player) {
    const on = this.players.filter(q => q.alive && q !== p), mate = (q: Player) => this.teams && q.team === p.team;
    const past = (l: (Past & { tick: number })[]) => l.map(o => ({ ...o, ago: (this.ticks - o.tick) * TICK })).filter(o => o.ago < MEMORY);
    this.outs = past(this.outs); this.used = past(this.used);
    const s = pickSpawn(this.world, p.team, { enemies: on.filter(q => !mate(q) && !this.safe(q)).map(q => q.body), friends: on.filter(q => mate(q) || this.safe(q)).map(q => q.body), outs: this.outs, used: this.used }, this.rnd, this.ahead(p.team) && (!this.onHill || p.late));
    const forward = this.world.forward.includes(s as World['forward'][number]);
    this.used.push({ x: s.x, y: s.y, z: s.z, ago: 0, tick: this.ticks });
    p.alive = true; p.life++; p.back = 0; p.shield = G.ticks(this.teams ? G.SHIELD : G.SOLO_SHIELD);
    p.body = P.newBody(s.x, s.y, s.z, p.team); p.body.ground = true;
    p.marker = P.newMarker(p.marker.gun); p.trail = []; p.late = false; p.fresh = true; p.came = forward ? { x: s.x, z: s.z, left: G.FORWARD_PICK } : null; p.hold = 0; p.grace = G.GRACE;
    p.yaw = s.yaw; p.pitch = 0;
    this.say({ e: 'back', on: p.id, at: [s.x, s.y, s.z] });
  }

  tick() {
    this.ticks++;
    const up = this.phase.tick(1);
    const shots: Flying[] = [];
    this.crew?.tick();
    for (const p of this.players) this.run(p, shots);
    if (this.phase.is('ready')) { if (up) this.phase.enter('play', G.ticks(this.settings.minutes * 60)); }
    else if (this.phase.is('play')) this.play(shots, up);
    else if (up && !this.result) this.result = this.headline;
  }
  private run(p: Player, shots: Flying[]) {
    const steps: Step[] = isRobot(p.id) ? this.crew!.steps(p) : p.away ? [{ seq: 0, k: p.inbox.held }] : p.inbox.next();
    for (const { seq, k, t } of steps) {
      if (seq) { p.yaw = k.yaw; p.pitch = k.pitch; if (!isRobot(p.id)) p.outfit = K.outfitOf(k); }
      if (typeof t === 'number') p.rewind = toward(p.rewind, clamp(this.ticks - t, REWIND, MOST_REWIND), FOLLOW);
      if (seq && !p.moved && (k.fwd || k.side || k.b & (K.JUMP | K.CROUCH | K.FIRE | K.USE | K.ACT))) p.moved = true;
      const item = K.itemOf(k);
      if (seq && P.isGun(item) && p.marker.gun !== item && this.choosing(p)) p.marker = P.newMarker(item);
      if (this.night) { p.shine = shineOf(k.b); p.peers = peering(k.b); }
      if (!this.phase.is('play') || !p.alive) continue;
      P.step(this.world, p.body, k, p.marker.gun);
      // Made-up controls say nothing of what is held.
      if (seq && !isRobot(p.id) && this.copter?.act(p, !!(k.b & K.ACT))) { this.flags?.drop(p); this.holders(); }
      const loading = p.marker.reload > 0;
      if (P.trigger(p.marker, k, p.body)) shots.push(this.shoot(p, k, seq));
      if (p.busy) p.busy--;
      if (k.b & K.USE) this.use(p, k);
      if (!loading && p.marker.reload > 0) this.say({ e: 'reload', by: p.id });
    }
  }
  /** Whether they may choose a gun: in the countdown, while out, until they first leave their base or, without teams, their shield is gone, and with teams whenever they are back in their own base. From a forward spawn, for a few seconds or until they have gone a few metres. */
  private choosing(p: Player) { return this.phase.is('ready') || this.phase.is('play') && (!p.alive || p.fresh || this.home(p)); }
  /** Standing in their own side's base, and not flying. */
  private home(p: Player) { const { x, y, z, fly } = p.body; return this.teams && !fly && baseAt(this.world, x, y, z)?.side === p.team; }
  /** Whether nothing can hurt them where they are. Where others see them counts as well as where they have got to. */
  private safe(p: Player, rewind = REWIND) { const { x, y, z } = p.body, t = ago(p.trail, rewind); return !!baseAt(this.world, x, y, z) || !!t && !!baseAt(this.world, t.x, t.y, t.z); }
  /** Throws or places what is in hand. */
  private use(p: Player, k: K.Control) {
    const item = K.itemOf(k), at = (o: { x: number; y: number; z: number }): K.Vec => [K.mm(o.x), K.mm(o.y), K.mm(o.z)];
    if (p.busy || p.body.fly) return;
    if (item === G.GRENADE && p.grenades) {
      const n = Gear.toss(p.body, k, ++this.gearId, p.id);
      this.nades.push(n); p.grenades--; p.shield = 0; p.busy = G.USE_TICKS;
      this.say({ e: 'toss', by: p.id, at: at(n) });
    } else if (item === G.SENTRY && p.sentries) {
      const s = Gear.placeFor(this.world, p.body, k.yaw);
      if (!s || Gear.crowded(this.world, p.team, s.x, s.z, this.sentries.filter(o => o.by === p.id || this.teams && this.find(o.by)!.team === p.team))) return;
      this.sentries.push({ id: ++this.gearId, by: p.id, ...s, yaw: k.yaw, aim: k.yaw, pitch: 0, cool: G.SENTRY_FIRE, left: G.SENTRY_LIFE });
      p.sentries--; p.shield = 0; p.busy = G.USE_TICKS;
      this.say({ e: 'placed', by: p.id, at: at(s) });
    }
  }
  private shoot(p: Player, k: K.Control, seq: number): Flying {
    const b = P.fire(p.body, p.marker, k, p.id, seq);
    if (!baseAt(this.world, p.body.x, p.body.y, p.body.z)) p.shield = 0;
    p.fired = true; p.fresh = false;
    const ball = this.fired(p, b, seq, p.marker.gun);
    this.crew?.hear(p);
    return ball;
  }
  private fired(p: Player, b: P.Ball, seq: number, gun: G.Gun, sentry = false): Flying {
    const view: K.BallView = { b: ++this.ballId, by: p.id, seq, tick: this.ticks, at: [K.mm(b.x), K.mm(b.y), K.mm(b.z)], v: [K.mm(b.vx), K.mm(b.vy), K.mm(b.vz)], gun, ...(sentry ? { sentry: 1 as const } : {}), ...(b.air !== undefined ? { air: b.air as 0 | 1 } : {}) };
    this.say({ e: 'shot', ...view });
    return { ...b, view, team: p.team, c: this.teams ? p.team : p.color, rewind: sentry ? REWIND : Math.round(p.rewind) };
  }

  private play(shots: Flying[], up: boolean) {
    for (const p of this.players) {
      if (p.back && !--p.back && !p.away) this.spawn(p);
      if (!p.alive) continue;
      // Gone too long: this life is over, though nobody splatted them.
      if (p.away && --p.grace < 0) { p.alive = false; p.streak = 0; p.by = 0; p.barred = false; p.stay = Math.max(p.stay, G.BASE_LEAST); if (this.ring || this.overtime) this.eliminate(p, 'away'); else p.back = this.wait(p); continue; }
      if (this.ring && this.outside(p)) continue;
      this.visit(p);
      if (p.fresh && !baseAt(this.world, p.body.x, p.body.y, p.body.z) && (p.came ? --p.came.left <= 0 || Math.hypot(p.body.x - p.came.x, p.body.z - p.came.z) > G.FORWARD_STRAY : this.teams && !this.ring || !p.shield)) p.fresh = false;
      p.trail.push({ x: p.body.x, y: p.body.y, z: p.body.z, crouch: p.body.crouch, fly: p.body.fly, shield: p.shield > 0 });
      if (p.trail.length > MOST_REWIND + 1) p.trail.shift();
    }
    if (this.copter) { this.copter.tick(this.find(this.copter.by)); if (this.copter.trail.length > MOST_REWIND + 1) this.copter.trail.shift(); }
    this.fly();
    this.blow();
    this.guard(shots);
    this.balls.push(...shots);
    for (const p of this.players) if (p.shield && !baseAt(this.world, p.body.x, p.body.y, p.body.z)) p.shield--;
    if (this.onHill) this.hold();
    this.take();
    for (const p of this.flags?.tick(this.players) ?? []) { p.caps++; this.tally[p.team]++; }
    const goal = G.goalOf(this.settings);
    // In Elimination time running out only closes the ring, and whoever is left is soon out of it.
    if (this.ring) { if (this.decided()) this.finish(); }
    else if (goal && this.tops().some(n => n >= goal) || up && this.overtime || (up || this.overtime) && !this.open()) this.finish();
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
  /** Counts down their time in a base while they are in one, and puts it back slowly while they aren't. Out of time, every base is shut to them, which puts them outside (physics.ts putOut), until enough is back. Being away stops the count, as their life soon ends anyway. It doesn't start for a person until they first move or fire in the match, nor for robots until they have learned the map and can leave. */
  private visit(p: Player) {
    const b = p.body;
    if (!baseAt(this.world, b.x, b.y, b.z)) p.stay = Math.min(G.BASE_STAY, p.stay + G.BASE_BACK);
    else if (!p.away && !b.fly && (p.bot ? this.crew?.guide : p.moved) && (p.stay = Math.max(0, p.stay - 1)) === 0) p.barred = true;
    if (p.barred && p.stay >= G.BASE_LEAST) p.barred = false;
    b.side = p.barred && !b.fly ? G.NOBODY : p.team;
  }

  /** Counts down someone outside the ring, and takes them out when it runs out. True if it did. */
  private outside(p: Player) {
    if (inRing(this.ring!, this.phase.left * TICK, p.body.x, p.body.z)) { p.outside = 0; return false; }
    if (++p.outside < G.RING_OUT) return false;
    p.alive = false; p.streak = 0; p.by = 0;
    this.flags?.drop(p); this.copter?.leave(p); p.hold = 0;
    this.outs.push({ x: p.body.x, y: p.body.y, z: p.body.z, ago: 0, tick: this.ticks });
    this.feed.push({ by: p.id, on: p.id, ring: 1 }); this.newFeed++;
    if (this.feed.length > G.FEED_KEPT) this.feed.shift();
    this.say({ e: 'out', by: p.id, on: p.id, ring: 1 });
    this.eliminate(p, 'ring');
    return true;
  }
  /** Out for the rest of the match, in Elimination or in overtime. */
  private eliminate(p: Player, fate: K.Fate) { p.fate = fate; p.lasted = this.ticks; p.back = 0; p.outside = 0; }
  /** A side: a team, or without teams a player. */
  private sideOf(p: Player) { return this.teams ? p.team : p.id; }
  /** Sides with anyone still in. */
  private standing() { return new Set(this.players.filter(p => !p.fate).map(p => this.sideOf(p))); }
  /** Elimination is over when one side is left, or none, or with nobody to play against, when they are out too. */
  private decided() { const n = this.standing().size; return n === 0 || n === 1 && !this.roam; }

  private foes(p: Player, o: Player) { return o.alive && o !== p && !(this.teams && o.team === p.team); }
  private guard(shots: Flying[]) {
    this.sentries = this.sentries.filter(s => --s.left > 0);
    for (const s of this.sentries) {
      const p = this.find(s.by)!;
      if (!Gear.stepSentry(this.world, s, this.players.filter(o => this.foes(p, o) && !o.shield && !this.safe(o)).map(o => o.body))) continue;
      shots.push(this.fired(p, P.shot(s.x, s.y + Gear.SENTRY_EYE, s.z, s.aim, s.pitch, s.id, this.ticks, G.RIFLE, G.SENTRY_SPREAD), 0, G.RIFLE, true));
    }
  }
  private blow() {
    const off = this.nades.filter(n => Gear.stepNade(this.world, n));
    this.nades = this.nades.filter(n => !off.includes(n));
    for (const n of off) {
      const p = this.find(n.by)!, at: K.Vec = [K.mm(n.x), K.mm(n.y), K.mm(n.z)];
      this.say({ e: 'boom', by: p.id, at });
      const c = this.copter, t = c && ago(c.trail, REWIND);
      if (c?.by && t && n.by !== c.by && Gear.blasts(this.world, n, { ...P.hullOf(t), crouch: true })) this.clang(++this.ballId, p.id, p.team, at, [0, 1, 0], G.HULL_BLAST);
      for (const h of Gear.sprayed(this.world, n)) this.mark({ b: ++this.ballId, by: p.id, c: this.teams ? p.team : p.color, at: [K.mm(h.x), K.mm(h.y), K.mm(h.z)], n: [K.mm(h.nx), K.mm(h.ny), K.mm(h.nz)] }, true);
      // Grenades are drawn as far behind as everyone else, so lag makes no difference. It does the thrower no harm.
      for (const o of this.players) {
        const s = ago(o.trail, REWIND);
        if (s && o !== p && o.alive && !baseAt(this.world, n.x, n.y, n.z) && Gear.blasts(this.world, n, P.targetOf(o.id, s)) && !(s.fly && n.y < s.y + G.HULL_TALL)) this.strike({ b: ++this.ballId, by: p.id, team: p.team, from: n }, o, [K.mm(s.x), K.mm(s.y + 1), K.mm(s.z)], [0, 1, 0]);
      }
    }
  }
  /** Paint on the helicopter. Its own side's doesn't count, unless friendly fire is on. */
  private clang(b: number, by: number, team: number, at: K.Vec, n: K.Vec, hard: number) {
    const c = this.copter!, p = this.find(c.by), q = this.find(by);
    this.say({ e: 'clang', b, by, at, n });
    if (p) this.crew?.paint(at, q, q ? q.body : p.body);
    if (p && (p.team !== team || this.settings.friendly)) c.hurt(hard, p);
  }
  private mark(paint: K.Paint, quiet = false) {
    this.paint.push(paint); this.newPaint++;
    if (this.paint.length > G.PAINT_KEPT) this.paint.shift();
    this.say({ e: 'paint', ...paint, ...(quiet ? { quiet: 1 as const } : {}) });
  }
  private fly() {
    const c = this.copter, still: Flying[] = [];
    for (const b of this.balls) {
      // A trail is only of this life, so there is nowhere earlier to be hit.
      const targets = this.players.filter(p => p.alive && p.id !== b.view.by).map(p => P.targetOf(p.id, ago(p.trail, b.rewind)!));
      if (c && c.state !== 'coming' && c.trail.length && c.by !== b.view.by) targets.push(P.hullOf(ago(c.trail, b.rewind)!));
      const hit = P.stepBall(this.world, b, targets);
      if (!hit) { still.push(b); continue; }
      if (hit === 'gone') { this.say({ e: 'gone', b: b.view.b }); continue; }
      const at: K.Vec = [K.mm(hit.x), K.mm(hit.y), K.mm(hit.z)], n: K.Vec = [K.mm(hit.nx), K.mm(hit.ny), K.mm(hit.nz)];
      if (hit.on === null) {
        const paint: K.Paint = { b: b.view.b, by: b.view.by, c: b.c, at, n };
        this.mark(paint);
        // Robots notice paint landing close by, as people do.
        this.crew?.paint(at, this.find(b.view.by), { x: b.view.at[0], y: b.view.at[1], z: b.view.at[2], sentry: !!b.view.sentry });
      } else if (hit.on === P.COPTER) this.clang(b.view.b, b.view.by, b.team, at, n, 1);
      else this.strike({ b: b.view.b, rewind: b.rewind, by: b.view.by, team: b.team, sentry: !!b.view.sentry, air: b.air !== undefined, from: { x: b.view.at[0], y: b.view.at[1], z: b.view.at[2], sentry: !!b.view.sentry } }, this.find(hit.on)!, at, n);
    }
    this.balls = still;
  }
  private strike(b: { b: number; by: number; team: number; rewind?: number; sentry?: boolean; air?: boolean; /** Where it came from, for robots to turn to. */ from: { x: number; y: number; z: number; sentry?: boolean } }, p: Player, at: K.Vec, n: K.Vec) {
    const { rewind = REWIND } = b;
    // A shield that only lag shows still counts, as it looked to whoever fired.
    const mate = this.teams && b.team === p.team, safe = p.shield > 0 || rewind > REWIND && ago(p.trail, rewind)!.shield || this.safe(p, rewind) || mate && !this.settings.friendly;
    const by = b.by;
    this.say({ e: 'hit', b: b.b, by, on: p.id, at, n, ...(safe ? { safe: 1 as const } : {}) });
    // Robots feel paint that a shield stops too, as people do.
    if (safe) { this.crew?.paint(at, this.find(by), b.from); return; }
    p.alive = false; p.outs++; p.streak = 0; p.by = by;
    p.stay = G.BASE_STAY; p.barred = false;
    if (this.ring || this.overtime) this.eliminate(p, 'splat'); else p.back = this.wait(p);
    this.flags?.drop(p); this.copter?.leave(p); p.hold = 0;
    this.outs.push({ x: p.body.x, y: p.body.y, z: p.body.z, ago: 0, tick: this.ticks });
    this.feed.push({ by, on: p.id }); this.newFeed++;
    if (this.feed.length > G.FEED_KEPT) this.feed.shift();
    this.say({ e: 'out', by, on: p.id });
    if (!mate) {
      const q = this.find(by);
      if (q) { q.splats++; if (!b.sentry && !b.air) this.reward(q); }
      if (this.teams && !this.onHill && !this.flags) this.tally[b.team]++;
    }
  }

  /** Not for a sentry's paint or any from the helicopter, nor for any that lands while its owner is out or away: there is no streak to add to. */
  private reward(p: Player) {
    if (!p.alive || p.away) return;
    p.streak++;
    if (p.streak % G.GRENADE_STREAK === 0) p.grenades++;
    if (p.streak % G.SENTRY_STREAK === 0) p.sentries++;
  }

  /** Who is on the hill now. */
  private holders() {
    if (!this.onHill) return;
    const on = this.players.filter(p => p.alive && !p.away && !p.body.fly && inZone(this.world.zone, p.body.x, p.body.y, p.body.z));
    this.hill.holders = [...new Set(on.map(p => this.teams ? p.team : p.id))].sort((a, b) => a - b);
    this.hill.state = !this.hill.holders.length ? 'empty' : this.hill.holders.length > 1 ? 'contested' : 'held';
    return on;
  }
  private hold() {
    const on = this.holders()!, h = this.hill;
    if (h.state !== 'held') return;
    if (h.by !== h.holders[0]) { h.by = h.holders[0]; this.say({ e: 'hill', by: h.by }); }
    for (const p of on) p.held++;
    if (this.teams) this.tally[h.by]++;
  }

  /** Ticks until someone just out comes back. On the hill its holders are scoring already, so coming in forward costs them FORWARD_WAIT more. */
  private wait(p: Player) { p.late = this.onHill && this.ahead(p.team); return G.ticks(this.settings.respawn) + (p.late ? G.FORWARD_WAIT : 0); }
  /** The sides with anyone in the center. Like the hill, someone away or flying isn't. */
  private centered() {
    const z = this.world.zone;
    return new Set(this.players.filter(p => p.alive && !p.away && !p.body.fly && inCenter(z, p.body.x, p.body.y, p.body.z, G.CENTER, G.CENTER_TALL)).map(p => p.team));
  }
  /** Whether a side comes in forward just now: it holds the center, and nobody of the other side is in it. */
  private ahead(team: number) { return !!this.center && this.center.by === team && !this.centered().has(1 - team); }
  /** A side alone in the center for long enough takes it. Anything else, and it starts again. */
  private take() {
    const c = this.center;
    if (!c) return;
    const on = this.centered(), sole = on.size === 1 ? [...on][0] : -1;
    if (c.by !== null && on.has(1 - c.by)) c.hot = 1; else delete c.hot;
    if (sole < 0 || sole === c.by) { this.taker = -1; this.taking = 0; return; }
    if (sole !== this.taker) { this.taker = sole; this.taking = 0; }
    if (++this.taking < G.CENTER_TAKE) return;
    c.by = sole; this.taker = -1; this.taking = 0; delete c.hot;
    this.say({ e: 'center', by: sole });
  }

  scoreOf(p: Player) { return this.onHill ? Math.floor(p.held * TICK + 1e-6) : this.flags ? p.caps : p.splats; }
  get teamScores(): [number, number] {
    // In Elimination, how many each side has still in.
    if (this.ring) return [G.RED, G.BLUE].map(t => this.players.filter(p => p.team === t && !p.fate).length) as [number, number];
    return this.onHill ? this.tally.map(n => Math.floor(n * TICK + 1e-6)) as [number, number] : [...this.tally]; }
  private tops() { return this.teams ? this.teamScores : this.players.map(p => this.scoreOf(p)); }
  private finish() {
    this.phase.enter('over', G.ticks(G.OVER));
    for (const b of this.balls) this.say({ e: 'gone', b: b.view.b });
    this.balls = []; this.nades = []; this.sentries = [];
    const won = this.won = this.winners();
    this.headline = outcome(won, { win: a => `${a} wins at Paintball!`, pair: (a, b) => `${a} and ${b} share the win at Paintball!`, none: 'Nobody is left.' });
    this.ctx.music.cue('lobby', this.ctx.music.cue('skirmishEnd', undefined, this.map).start + G.OVER);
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
      if (p.alive) f |= K.ALIVE | (b.crouch ? K.CROUCHED : 0) | (p.marker.reload ? K.RELOADING : 0) | (p.shield ? K.SHIELDED : 0) | (b.ground ? K.GROUNDED : 0) | (b.climb ? K.CLIMBING : 0) | (p.fired ? K.FIRING : 0) | (b.wade ? K.WADING : 0) | K.gunBits(p.marker.gun) | (p.marker.heat > G.STEAM ? K.STEAMING : 0) | p.shine | (p.peers ? K.PEERING : 0) | (b.fly ? K.FLYING : 0) | (b.stow ? K.STOWING : 0);
      return { id: p.id, ...(p.bot ? { bot: p.bot, ...(this.crew?.style(p) ? { style: this.crew.style(p) } : {}) } : {}), color: p.color, team: p.team, outfit: p.outfit, score: this.scoreOf(p), splats: p.splats, outs: p.outs, f, life: p.life, ...(p.alive ? { p: [K.mm(b.x), K.mm(b.y), K.mm(b.z), K.mm(p.yaw), K.mm(p.pitch)] as K.PlayerView['p'] } : {}) };
    });
    const view: K.View = { tick: this.ticks, clock: this.ctx.music.now(), phase: this.phase.name, left: K.mm(this.phase.left * TICK), map: this.map, mode: this.settings.mode, players, events: [] };
    if (this.teams) view.teams = this.teamScores;
    if (this.overtime && this.phase.is('play')) view.overtime = 1;
    if (this.ring) view.ring = { x: K.mm(this.ring.x), z: K.mm(this.ring.z), r: K.mm(this.ring.r), s: K.mm(this.ring.s) };
    if (this.phase.is('over')) view.won = this.won;
    if (this.nades.length) view.nades = this.nades.map(n => ({ id: n.id, by: n.by, p: [K.mm(n.x), K.mm(n.y), K.mm(n.z)] }));
    if (this.sentries.length) view.sentries = this.sentries.map(s => ({ id: s.id, by: s.by, p: [K.mm(s.x), K.mm(s.y), K.mm(s.z)], yaw: K.mm(s.yaw), aim: K.mm(s.aim), pitch: K.mm(s.pitch), ...(s.left < G.SENTRY_ENDS ? { end: 1 as const } : {}) }));
    if (this.onHill) view.hill = { ...this.hill };
    if (this.center) view.center = { ...this.center, ...(this.taker >= 0 ? { taker: this.taker } : {}) };
    if (this.flags) view.flags = this.flags.list.map(f => ({ state: f.state, p: [K.mm(f.x), K.mm(f.y), K.mm(f.z)], ...(f.by ? { by: f.by } : {}), ...(f.state === 'dropped' ? { left: K.mm(f.left * TICK) } : {}) })) as K.View['flags'];
    if (this.copter) view.copter = this.copter.view();
    // As it was before this view's events, which everyone gets anyway.
    if (this.full) view.full = {
      last: this.eventId - this.events.size,
      paint: this.paint.slice(0, Math.max(0, this.paint.length - this.newPaint)),
      balls: this.balls.filter(b => b.view.tick <= this.seen).map(b => b.view),
      feed: this.feed.slice(0, Math.max(0, this.feed.length - this.newFeed)),
    };
    for (const p of this.players) p.fired = false;
    view.events = this.events.take(); this.full = false; this.newPaint = this.newFeed = 0; this.seen = this.ticks;
    return view;
  }
  viewFor(id: number): K.Own {
    const p = id === SPECTATOR ? undefined : this.find(id);
    if (!p) return { ack: 0 };
    const kit = { streak: p.streak, grenades: p.grenades, sentries: p.sentries };
    if (p.alive) return { ack: p.inbox.ack, kit, me: { ...p.body, ...p.marker }, life: p.life, shield: p.shield, ...(this.choosing(p) ? { pick: 1 as const } : {}), ...(p.hold > 0 && !p.body.fly ? { board: K.mm(p.hold / G.COPTER_BOARD) } : {}), ...(p.outside ? { outside: G.RING_OUT - p.outside } : {}), ...(p.barred ? { shut: Math.ceil((G.BASE_LEAST - p.stay) / G.BASE_BACK) } : p.stay <= G.BASE_WARN && baseAt(this.world, p.body.x, p.body.y, p.body.z) ? { stay: p.stay } : {}) };
    if (p.fate) return { ack: p.inbox.ack, kit, out: p.fate, by: p.by };
    return { ack: p.inbox.ack, kit, ...(p.back ? { back: p.back, by: p.by, gun: p.marker.gun } : {}) };
  }
}

export const paintball = G.GAME.server({ input: read, start: ctx => new PaintballMatch(ctx), wire: K.wire });
