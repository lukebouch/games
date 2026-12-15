// Robots that play like people: they move with the same physics, see only what is in front of them and not behind a wall, and take time to turn, notice and aim.
// Each has a temper of its own (temper.ts), leaning to a style such as Rusher or Marksman that a match deals out like cards, and a hand that turns like one (hand.ts), so no two play alike.
// What they are about between fights is a plan (plan.ts) chosen in `think()` and walked through in `next()`. Who they go after is weighed in `look()`, and grenades and sentries go through `act`. Who a robot is: `temper`, `mood` and `daring()`.
import * as G from './rules.ts';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import { fits, eyeOf, type Body } from './physics.ts';
import { columnAt, guideOf, nodeAt, outwardSteps, pathSteps, scratch, Walker, type Guide, type Scratch, type Way } from './nav.ts';
import { baseAt, cast, inZone, isLarge, lieAt, sees, type World } from './world.ts';
import { crowded, placeFor } from './gear.ts';
import { Hand, bell } from './hand.ts';
import { camp, choose, clears, flank, lob, open, outlook, overlook, perch, post, weigh, type Kind } from './plan.ts';
import { Traffic } from './traffic.ts';
import { daring, Mood, SKILLS, skillOf, STYLES, temperOf, type Skill, type Style, type Temper } from './temper.ts';
import { falls, glows, lampsIn } from './night.ts';
import { radiusOf } from './ring.ts';
import { TICK } from '../../shared/protocol.ts';
import type { PaintballMatch, Player } from './match.ts';
import type { Step } from './inbox.ts';
import { angle as spin, clamp } from '../../kit/math.ts';
import { isRobot } from '../../kit/robots.ts';

export { SKILLS };
/** Half of how wide they see, how far a marker is heard, how near paint has to land to be felt, how near their head it has to pass, how far someone running is heard, and how far a teammate's shout carries. */
const VIEW = 1, EARSHOT = 40, NEAR = 3, PASS = 1.5, STEPS = 8, SHOUT = 45;
/** Metres within which a marker heard is worth going to see about; further off they only look that way. */
const NEARBY = 24;
/** Metres within which they don't stop to shoot. */
const CLOSE = 10;
/** Through a scope far things are nearer: seen from further off, and sooner. */
const SCOPE = 1.6;
/** Metres at which someone takes half as long again to notice as close up, and beyond which someone not firing is very much slower to make out still.
 * They can see and fight far off, but whoever gives themselves away there is who they see: someone firing, more than someone just about. */
const SPOT = 30, QUIET = 40;
/** How much further off the flash of a Sniper going off is seen, how far a teammate's splat is heard about, and how far off a splat is from a Sniper's nest worth going round to. */
const FLASH = 2, WARN = 70, NEST = 40;
/** Metres round the other side's way in that robots keep out of in a battle between sides. */
const SPAWN = 25;
/** Seconds at most that whoever leads a raid waits, once a life, for those going with them. */
const WAIT = 3;
/** Seconds at most, once a life, that whoever leads a raid waits short of the other side's flag for those going with them, and how far short, in metres: in to the flag alone is in to its guards alone. */
const GATHER = 15, SHORT = [50, 90];
/** The share of a side's robots, nearest first, that go after whoever has their flag. Anyone close goes too. */
const CHASE = 0.6;
/** Captures behind at which a side sends nearly everyone on its raid. */
const BEHIND = 2;
/** How far a flashlight shows them someone, and half of how wide they see at night through the Sniper's scope. */
const TORCH = 18, NARROW = 0.16;
/** How far off by moonlight alone they make out someone on the move, and someone keeping still. Crouched, a little nearer than that. */
const MOON = 16, STILL = 11;
/** Metres past which, without a scope, someone is a speck and the aim wanders more and more. */
const SPECK = 22;
/** Ticks between looks round, as seeing is the costly part. */
const LOOK = 6;
/** Seconds someone out of sight is still the one they are on, as a moment behind a post or a flicker at the edge of sight is no reason to give up, and seconds in which they come back to them as they were. */
const GRACE = 0.4, AGAIN = 1;
/** Seconds after losing someone that they may still keep paint going where they were. */
const PIN = 1.8;
/** About as far as a grenade goes, in metres, and the furthest off someone can be for one thrown that far to catch them. */
const REACH = G.TOSS * G.TOSS / G.NADE_GRAVITY, LOB = REACH + 6;
/** Seconds ahead that robots keep out of the ring's way. */
const SOON = 20;
/** Milliseconds of a tick that may go on learning a map, during the countdown and after, and on finding ways, and the most places one search looks through before giving up. */
const LEARN = 4, READY = 10, SEEK = 1, MOST = 60000;
/** With the elytra they fly only somewhere at least FLY m off, firing down to climb to CRUISE m up whenever they are below LOW and slower than SLOW m a second, and come down from within LAND m of it, past how high they are. Taking off is STOP ticks standing still, a jump and another TAKEOFF ticks later. */
const FLY = 24, CRUISE = 8, LOW = 2.5, SLOW = 5, LAND = 10, STOP = 8, TAKEOFF = 6;
/** The longest they hold one spot, in seconds. */
export const HOLD = 24;
type Spot = { x: number; y: number; z: number };
/** What they are about between fights: places to go in turn, then a spot to hold for `stay` ticks looking `face`, or until `end` for the open-ended ones. */
export type Plan = { kind: Kind; legs: number[]; spot: number; stay: number; face: number | null; end: number; mate: number; to: Spot; placed: boolean; /** Gone there to put a sentry down. */ post?: boolean; /** On a raid, the way round to go by, until they get near it. */ via?: Spot };
/** A robot's part in its side's raid in Capture the Flag: going for the flag or bringing it home, going with whoever does to keep them alive, or staying back to guard. `with` is who they go with. */
export type Role = { kind: 'lead' | 'escort' | 'guard'; with: number };
/** Something to throw or put down: where to look, ticks to get it in hand, ticks spent lining up, and when it was used. */
type Act = { item: G.Item; yaw: number; pitch: number; t: number; wait: number; done: number };
/** Someone seen and lost, or only felt: where, which way they seemed to be going, and how sure of it they still are. */
type Trace = Spot & { id: number; vx: number; vz: number; at: number; sure: number; hold: number; chased: boolean; felt?: boolean };

/** Whether someone is in plain sight, whichever way they are facing. */
export const plain = (m: PaintballMatch, p: Player, o: Player) => !baseAt(m.world, p.body.x, p.body.y, p.body.z) && !baseAt(m.world, o.body.x, o.body.y, o.body.z) && [1.5, 0.9].some(h => sees(m.world, p.body.x, eyeOf(p.body), p.body.z, o.body.x, o.body.y + (o.body.crouch ? h * 0.66 : h), o.body.z));
const toward = (from: Spot, to: Spot) => Math.atan2(from.x - to.x, from.z - to.z);
/** How far to the right of someone facing `yaw` a spot is. */
const across = (b: Spot, yaw: number, s: Spot) => (s.x - b.x) * Math.cos(yaw) - (s.z - b.z) * Math.sin(yaw);
/** A teammate standing in the way of paint from `p` to `o`, if any: between them, near the line, and as high as it passes. */
export function inTheWay(mates: Player[], p: Player, o: { body: Spot }): Player | undefined {
  const b = p.body, q = o.body, dx = q.x - b.x, dz = q.z - b.z, l = Math.hypot(dx, dz), eye = eyeOf(b);
  if (l < 0.1) return undefined;
  return mates.find(m => {
    const u = m.body, k = ((u.x - b.x) * dx + (u.z - b.z) * dz) / (l * l), y = eye + (q.y + 1 - eye) * k;
    return k > 0 && k < 1 && Math.abs((u.x - b.x) * dz - (u.z - b.z) * dx) / l < 0.8 && y > u.y - 0.2 && y < u.y + 2;
  });
}
/** Looks out from an eye either side of `way` for the nearest corner ahead: something close on one side and open ground just past it. Which way to look to see round it, or null. */
export function edge(w: World, x: number, y: number, z: number, way: number): number | null {
  const offs = [-0.8, -0.55, -0.3, 0, 0.3, 0.55, 0.8], far = offs.map(o => { const a = way + o, hit = cast(w, x, y, z, -Math.sin(a), 0, -Math.cos(a), 20); return hit ? hit.dist : 20; });
  let best: number | null = null, near = 10;
  for (let i = 0; i + 1 < offs.length; i++) {
    const [s, l] = far[i] < far[i + 1] ? [i, i + 1] : [i + 1, i];
    // Looks just past the edge, into where the open is.
    if (far[s] < near && far[l] > far[s] + 5) { near = far[s]; best = way + offs[l] + (offs[s] - offs[l]) * 0.3; }
  }
  return best;
}

/** How far off they could make someone out. At night that takes a light, one they carry or one that falls on them, unless they are close enough to make out by the moon, as people can. */
export function visible(m: PaintballMatch, p: Player, o: Player, far: number): number {
  if (!m.night || o.shine || o.fired) return far;
  const q = o.body, { x, z } = q, y = q.y + (q.crouch ? 0.7 : 1.1), near = Math.min(far, (Math.hypot(q.vx, q.vz) > 1 ? MOON : STILL) * (q.crouch ? 0.75 : 1));
  if (Math.hypot(x - p.body.x, z - p.body.z) < near) return near;
  if (glows(m.world, x, y, z)) return far;
  return m.players.some(q => q !== o && q.alive && q.shine && lit(m, q, x, y, z)) ? far : near;
}

/** Whether someone's lights fall on a point near enough for a robot to make out who is there. */
function lit(m: PaintballMatch, q: Player, x: number, y: number, z: number) {
  return lampsIn(q.shine | K.gunBits(q.marker.gun)).some(l => falls(m.world, { x: q.body.x, y: eyeOf(q.body), z: q.body.z, yaw: q.yaw, pitch: q.pitch, ...l }, x, y, z, TORCH * l.far / G.BEAM_FAR));
}

/** Finds ways a bit at a time, in turn with the rest of the crew. */
class Feet extends Walker {
  /** Being looked for. */
  wanted = -1;
  lost = false;
  override goTo(_: Body, node: number) { this.wanted = node; this.goal = -1; this.ways = []; return node >= 0; }
  stop() { this.wanted = this.goal = -1; this.ways = []; }
  /** Somewhere else to go, walking on the way they were going until the way there is found, rather than stopping to think. */
  redirect(node: number) { this.wanted = node; this.goal = -1; return node >= 0; }
  found(b: Body, node: number, ways: Way[] | null) {
    if (this.wanted !== node) return;
    this.wanted = -1; this.lost = !ways;
    this.set(b, node, ways);
  }
  get idle() { return this.wanted < 0 && !this.ways.length; }
  /** The way again to where they were going, from wherever they are now. */
  again(b: Body) { const g = this.goal; this.stop(); if (g >= 0) this.goTo(b, g); }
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
  // The fight: ticks since they saw this foe, before they may fire, and frozen; which way they think the foe is going; where the aim was going and how fast.
  private seen = 0; private react = 0; private hesitate = 0;
  private ev = { x: 0, z: 0 }; private ty = 0; private tp = 0; private tvy = 0; private tvp = 0;
  private burst = 0; private rest = 0;
  /** Ticks the one they are on has been out of sight, and who they last lost and how long they had been on them. */
  private gone = 0; private lost: { id: number; seen: number; at: number } | null = null;
  // Footwork: a strafe that lasts `seg` ticks, crouched or not, maybe with a hop. Ducking is going behind something and coming back out to `from`.
  private side = 0; private seg = 0; private low = false; private hop = false; private plant = false; private stoop = true;
  private duck: { from: Spot; until: number } | null = null; private reloading = false;
  /** Ticks of surprise after paint from nowhere, and whether they will run from it. */
  private startle = 0; private flee = false;
  // Looking about between fights.
  private glance = 0; private glanceYaw = 0; private nextGlance = 0; private scan = 0; private lookPitch = 0;
  private heard = 0;
  private rumour: Spot | null = null;
  // Where they were a while ago, to tell when they are stuck.
  private was: Spot = { x: 0, y: 0, z: 0 }; private still = 0; private shake = 0; private loiter = 0; private waited = 0;
  /** Where they were splatted lately and what they were about, and where they last saw or heard the other side. */
  private deaths: (Spot & { kind: Kind | null; by: number; from: Spot | null; far: number; met?: boolean })[] = []; private intel: (Spot & { at: number })[] = []; private out = -1;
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
  /** Whether their flashlight is on, and ticks until they think again about that. */
  private torch = false; private dwell = 0;
  /** Business with a flag that won't wait, as somewhere to run, and what it is. */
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
  private sx = 0; private sz = 0; private strafed = -1;
  /** A corner ahead to keep an eye on while on the move, and ticks until they look for another. */
  private corner: number | null = null; private cornerAt = 0;
  /** Ticks left of keeping paint going where someone just went out of sight. */
  private pin = 0;
  /** When they last told their teammates about each foe. */
  private called = new Map<number, number>();
  /** Their part in their side's raid, from the crew, or null to do as they like. */
  role: Role | null = null;
  /** Ticks spent waiting, leading a raid, for the rest to catch up. */
  private waits = 0;
  /** Ticks spent waiting short of the other side's flag this life for the rest to catch up, or -1 once done. */
  private gathered = 0;
  /** Which part of `tick` decided their last move: a flinch, something in hand, a fight, or between fights. */
  doing: 'flinch' | 'use' | 'fight' | 'wreck' | 'wander' | 'fly' = 'wander';
  /** Flying with the elytra between fights: ticks since taking off, where to, and whether they are firing down to climb. */
  private wing: { t: number; to: Spot; up: boolean } | null = null;
  /** When they may next think about flying. */
  private soar = 0;
  /** A sentry of the other side they are out to break, by id, or 0, and when they last saw it. */
  private scrap = 0; private scrapSeen = 0;
  constructor(c: Crew, id: number, team: number) {
    this.c = c; this.id = id; this.team = team;
    const t = this.temper = temperOf(c.rnd, c.deal());
    t.knack = c.even(team, t.knack);
    const s = this.skill = skillOf(c.skill, t);
    // Snappier with a quicker head, and steadier ones overshoot less.
    this.hand = new Hand(s.turn, (9 + 9 * t.quick) * Math.sqrt(s.turn / SKILLS[1].turn), 0.45 + 0.4 * t.steady);
  }
  /**
   * What they are about, for the match's journal (journal.ts). `mind` is what they decided, and a change to it is worth a line;
   * the rest is how they feel and what they think they know, which changes all the time.
   */
  facts() {
    const r = (n: number) => Math.round(n * 100) / 100, pl = this.plan, tr = this.trace, act = this.act;
    return {
      mind: {
        doing: this.doing, plan: pl?.kind ?? null, foe: this.foe || null, errand: this.errand?.what ?? null,
        ...(this.role && { role: this.role.kind, ...(this.role.with && { with: this.role.with }) }),
        ...(pl && { to: [r(pl.to.x), r(pl.to.y), r(pl.to.z)], holding: this.waiting }),
        ...(this.doing === 'flinch' && { flee: this.flee }), ...(this.scrap && { sentry: this.scrap }), ...(act && { item: act.item }), ...(this.duck && { ducking: true }),
      },
      feel: {
        daring: r(daring(this.temper, this.mood)), shaken: r(this.mood.shaken), sore: r(this.mood.sore), hot: r(this.mood.hot), tilt: r(this.mood.tilt),
        ...(tr && { chasing: { id: tr.id, at: [r(tr.x), r(tr.y), r(tr.z)], sure: r(tr.sure), felt: !!tr.felt } }),
        ...(this.rumour && { rumour: [r(this.rumour.x), r(this.rumour.y), r(this.rumour.z)] }),
        ...(this.many && { seen: this.many }), ...(this.nest && { sentry: true }),
      },
    };
  }
  /** How ready they are to push just now. */
  daring(_: Player) { const d = daring(this.temper, this.mood); return this.brave ? Math.max(0.9, d) : d; }
  /** Going for the flag, or with whoever has it or is going for it: they take on anyone, and don't back off or hide, as the raid matters more than their own life. */
  private get brave() { return this.role?.kind === 'escort' || this.role?.kind === 'lead'; }
  /** Who they are keeping alive, if anyone. */
  private ward(): Player | undefined { const r = this.role; return r?.kind === 'escort' ? this.c.m.find(r.with) : undefined; }
  private r(a: number, b: number) { return a + this.c.rnd() * (b - a); }
  private chance(p: number) { return this.c.rnd() < p; }
  /** Standing still on purpose: holding a spot, or a look round. */
  get waiting() { return this.loiter > 0 && !!this.feet?.idle; }
  private begin(p: Player) {
    // Only a splat ends a life, so a robot on its second is coming back from one.
    const by = this.life >= 1 ? this.c.m.find(p.by) : undefined;
    if (this.life >= 1) { this.mood.sore = 1; this.mood.by = p.by; }
    this.life = p.life; this.hand.reset(p.yaw); this.role = null; this.mood.shaken = 0; this.had = p.splats;
    this.carry = this.pin = 0; this.sx = this.sz = 0; this.corner = null;
    this.foe = this.seen = this.burst = this.rest = this.still = this.shake = this.loiter = this.startle = this.swap = this.many = this.shy.id = this.gone = this.nade = this.waited = this.waits = this.gathered = this.scrap = 0;
    this.last(null); this.rumour = this.peer = this.duck = this.act = this.plan = this.nest = this.errand = this.lost = this.wing = null; this.reloading = false; this.was = { ...p.body };
    this.aware.clear(); this.feet?.stop();
    // While out they watched whoever splatted them, so they know where that one is.
    if (by?.alive && by !== p) this.note(by.body);
    // Later lives choose while out, since only a base lets them change once they are back.
    if (p.life <= 1) this.gun = this.c.arms?.(p) ?? this.pick(by);
  }
  /** The Sniper for those who like it, more on open maps, and more after being picked off from afar. The Pistol for the bold and restless, who would rather be quick, less on open maps, and the Machine Gun for the patient who like to spray, who don't mind being slow. */
  private pick(by: Player | undefined): G.Gun {
    const t = this.temper, d = this.deaths.at(-1), far = !!by && !!d && (by.marker.gun === G.SNIPER || Math.hypot(by.body.x - d.x, by.body.z - d.z) > 30);
    if (this.chance(clamp(1.6 * (t.range - 0.6), 0, 0.5) * (0.4 + 0.6 * (this.c.guide ? open(this.c.guide) : 0.5)) + (far ? 0.15 * t.range : 0))) return G.SNIPER;
    if (this.chance(clamp(0.4 * (t.bold + t.restless) - 0.25, 0, 0.4) * clamp(1.3 - (this.c.guide ? open(this.c.guide) : 0.5), 0.3, 1))) return G.PISTOL;
    return this.chance(clamp(0.5 * (t.spray + t.patient) - 0.3, 0, 0.3)) ? G.MACHINE : G.RIFLE;
  }
  private last(t: Trace | null) { if (t?.id !== this.trace?.id) this.nade = 0; this.trace = t; this.watch = t; }
  /** Somewhere the other side was just now. */
  private note(s: Spot) { this.intel.push({ x: s.x, y: s.y, z: s.z, at: this.c.m.ticks }); if (this.intel.length > 6) this.intel.shift(); this.c.traffic?.add(this.team, s.x, s.z); }
  hear(p: Player, o: Spot) {
    if (this.foe || this.c.m.ticks <= this.heard) return;
    this.heard = this.c.m.ticks + G.ticks(3); this.note(o);
    if (this.errand) return;
    const guess = this.watch = { x: o.x + this.r(-3, 3), y: o.y, z: o.z + this.r(-3, 3) }, pl = this.plan;
    // Holding a spot, the patient turn to watch for whoever it was rather than go and look, and with the Sniper nearly everyone does.
    if (pl && pl.face !== null && this.waiting && this.chance(p.marker.gun === G.SNIPER ? 0.9 : 0.3 + 0.6 * this.temper.patient)) { pl.face = toward(p.body, guess); this.scan = 0; return; }
    // Further off, they look that way if they weren't already, but don't go.
    if (Math.hypot(o.x - p.body.x, o.z - p.body.z) > NEARBY) { if (Math.abs(spin(toward(p.body, o) - this.hand.yaw)) < VIEW) return; this.glance = G.ticks(this.r(0.6, 1)); this.glanceYaw = toward(p.body, guess); this.lookPitch = 0; this.nextGlance = this.glance + G.ticks(1); return; }
    this.rumour = guess; this.loiter = 0; this.feet?.stop();
  }
  /** A teammate shouting where someone is. Holding a spot they turn to watch that way; otherwise the daring and the sociable go to help, and the rest at least look. */
  told(p: Player, s: Spot) {
    this.note(s);
    if (this.foe || this.errand || this.trace || this.c.m.ticks <= this.heard) return;
    this.heard = this.c.m.ticks + G.ticks(3);
    const t = this.temper, pl = this.plan, b = p.body, d = Math.hypot(s.x - b.x, s.z - b.z);
    // Expecting someone there, they see them sooner.
    this.watch = { x: s.x, y: s.y + 1.2, z: s.z };
    if (pl && pl.face !== null && this.waiting && this.chance(0.4 + 0.5 * t.patient)) { pl.face = toward(b, s); this.scan = 0; return; }
    if (d < 35 && p.marker.gun !== G.SNIPER && this.chance(0.2 + 0.35 * this.daring(p) + 0.35 * t.company)) { this.rumour = { x: s.x, y: s.y, z: s.z }; this.loiter = 0; this.feet?.stop(); }
    else { this.glance = G.ticks(this.r(0.5, 0.9)); this.glanceYaw = toward(b, s); this.lookPitch = 0; this.nextGlance = this.glance + G.ticks(1); }
  }
  /** Paint landing close or stopped by a shield, perhaps from nowhere, from a player's marker or sentry or grenade at `from`. They flinch, guess where it came from, and then turn to fight or run for it. */
  hit(p: Player, by: Player, from: Spot & { sentry?: boolean } = by.body) {
    const t = this.temper, h = this.hand, rnd = this.c.rnd;
    this.mood.shaken = Math.min(1, this.mood.shaken + 0.4 + 0.4 * t.jumpy);
    h.ex += bell(rnd) * 0.12 * (0.5 + t.jumpy); h.ey += bell(rnd) * 0.08 * (0.5 + t.jumpy);
    // Busy with someone, only the jumpy look away.
    if (this.foe === by.id || this.foe && !this.chance(t.jumpy * 0.6)) return;
    this.foe = 0; this.startle = G.ticks(this.r(0.12, 0.3) * (1.6 - t.quick));
    this.glanceYaw = h.yaw + bell(rnd) * 0.4 * (0.4 + t.jumpy); this.lookPitch = h.pitch + bell(rnd) * 0.2 * (0.4 + t.jumpy);
    if (from.sentry) {
      this.nest = { x: from.x, y: from.y, z: from.z };
      // They know where that came from: the sentry to break, rather than whoever put it there.
      const s = this.c.m.sentries.find(o => Math.hypot(o.x - from.x, o.z - from.z) < 1.5);
      if (s) { this.scrap = s.id; this.scrapSeen = this.c.m.ticks; this.flee = false; this.feet?.stop(); return; }
    }
    const a = toward(p.body, from) + bell(rnd) * (0.9 - 0.6 * t.quick), d = Math.hypot(p.body.x - from.x, p.body.z - from.z) * this.r(0.6, 1.3);
    this.last({ id: by.id, x: p.body.x - Math.sin(a) * d, y: from.y + 0.2, z: p.body.z - Math.cos(a) * d, vx: 0, vz: 0, at: this.c.m.ticks, sure: 0.8, hold: 0, chased: false, felt: true });
    this.note(this.trace!);
    this.flee = this.daring(p) < this.r(0.2, 0.7);
    // With a flag to see to, or going for one, they keep going, only looking that way.
    if (!this.busy) this.feet?.stop();
  }
  /** With a flag to see to, or going for one: someone lost is no reason to stop. */
  private get busy() { return !!this.errand || this.role?.kind === 'lead'; }
  /** How far off they could see someone: further through a scope, and further still the flash of a Sniper going off. */
  private far(p: Player, o: Player) { return this.skill.far * (p.marker.gun === G.SNIPER ? SCOPE : 1) * (o.marker.gun === G.SNIPER && o.marker.cool > 0 ? FLASH : 1); }
  private spots(p: Player, o: Player) {
    const b = p.body, dx = o.body.x - b.x, dz = o.body.z - b.z, d = Math.hypot(dx, dz);
    const sn = p.marker.gun === G.SNIPER, far = this.far(p, o), off = Math.abs(spin(Math.atan2(-dx, -dz) - this.hand.yaw));
    if (d >= far || d >= 2 && off >= VIEW || !plain(this.c.m, p, o)) return false;
    // The Sniper's scope sees in the dark: holding a spot they look through it, and at whoever they are on.
    return sn && off < NARROW && (this.waiting || this.foe === o.id) || d < visible(this.c.m, p, o, far);
  }
  /** Who they see, and how far along they are with noticing each. Slower at the edge of sight and far off, for someone still or crouched; quicker close, in the middle, for someone moving or firing, or where they were expecting someone. */
  private look(p: Player) {
    const m = this.c.m, s = this.skill, t = this.temper, b = p.body, was = this.foe, zone = m.world.zone;
    const far = s.far * (p.marker.gun === G.SNIPER ? SCOPE : 1);
    let best: Player | null = null, score = Infinity, most = 0.3, many = 0, kept = false;
    const crowd = { n: 0, x: 0, y: 0, z: 0 }, seen: Spot[] = [];
    this.peer = null;
    for (const o of m.players) {
      if (o === p || !o.alive || m.teams && o.team === p.team) continue;
      const w = this.aware.get(o.id);
      if (!this.spots(p, o)) {
        if (w && (w.a -= 0.25) <= 0) this.aware.delete(o.id);
        // Someone running close by is heard, whoever can't be seen. Creeping, crouched, isn't.
        const q = o.body;
        if (!was && q.ground && !q.crouch && Math.hypot(q.vx, q.vz) > G.RUN * 0.6 && Math.hypot(q.x - b.x, q.y - b.y, q.z - b.z) < STEPS) this.hear(p, q);
        continue;
      }
      const q = o.body, d = Math.hypot(q.x - b.x, q.z - b.z), fired = o.marker.cool > 0, owed = this.grudge.get(o.id) ?? 0;
      if (o.id !== was) {
        const off = Math.abs(spin(toward(b, q) - this.hand.yaw)) / VIEW, near = this.watch && Math.hypot(q.x - this.watch.x, q.z - this.watch.z) < 5, dd = d * this.skill.far / this.far(p, o);
        const roll = w?.roll ?? this.r(0.7, 1.45);
        const time = s.notice * roll * (0.45 + 0.9 * off * off) * (0.55 + 0.9 * dd / SPOT) * (fired || dd < QUIET ? 1 : 1 + ((dd - QUIET) / 12) ** 2) * (Math.hypot(q.vx, q.vz) > 1 ? 0.8 : 1.35) * (q.crouch ? 1.25 : 1) * (fired ? 0.55 : 1) * (near ? 0.5 : 1) * (d < 6 ? 0.6 : 1) * (owed >= 2 ? 0.75 : 1);
        const a = Math.min(1, (w?.a ?? 0) + LOOK / 60 / time);
        this.aware.set(o.id, { a, roll });
        if (a < 1) { if (a > most) { most = a; this.peer = { x: q.x, y: q.y + 1.2, z: q.z }; } continue; }
      }
      many++; seen.push(q); if (o.id === was) kept = true;
      if (m.onHill && inZone(zone, q.x, q.y, q.z)) { crowd.n++; crowd.x += q.x; crowd.y = q.y; crowd.z += q.z; }
      // The one they are on, unless another is more pressing: nearer, shooting at them, reloading, looking the other way, or whoever splatted them last.
      const facing = Math.abs(spin(o.yaw - toward(q, b))), aimed = fired && facing < 0.3;
      if (o.id === this.shy.id && m.ticks < this.shy.until && d > 7 && !aimed) continue;
      // Going for the flag, they don't give themselves away firing at anyone far off who isn't onto them: the flag is the point, not a fight.
      if (this.role?.kind === 'lead' && !m.flags?.held(p) && d > 25 && !aimed && facing > 0.5) continue;
      const wd = this.ward(), near = wd?.alive && Math.hypot(q.x - wd.body.x, q.z - wd.body.z) < 20 ? 8 : 0, flag = m.flags?.list[p.team].by === o.id ? 40 : 0;
      const sc = d - near - flag - (o.id === was ? 4 + 6 * t.patient : 0) - (aimed ? 5 : 0) - (o.marker.reload ? 3 + 5 * t.bold : 0) - (facing > 2 ? 2 + 4 * t.bold : 0) - (o.id === this.mood.by ? 3 + 8 * this.mood.sore : 0) - (owed >= 2 ? 1 + 4 * t.bold : 0);
      if (sc < score) { score = sc; best = o; }
    }
    this.many = many;
    // A knot of them on the hill, or anywhere standing close together, is what a grenade is for.
    if (crowd.n >= 2 && p.grenades && !this.act && !inZone(zone, b.x, b.y, b.z) && this.chance(0.1 + 0.4 * t.grenades)) this.toss(p, { x: crowd.x / crowd.n, y: crowd.y, z: crowd.z / crowd.n });
    else if (seen.length >= 2 && p.grenades && !this.act) {
      let knot: Spot[] = [];
      for (const a of seen) { const l = seen.filter(q => Math.hypot(q.x - a.x, q.z - a.z) < 4); if (l.length > knot.length) knot = l; }
      if (knot.length >= 2 && this.chance(0.1 + 0.4 * t.grenades)) this.toss(p, { x: knot.reduce((v, q) => v + q.x, 0) / knot.length, y: knot[0].y, z: knot.reduce((v, q) => v + q.z, 0) / knot.length });
    }
    if (kept) this.gone = 0;
    this.spy(p);
    // Gone for a moment, out of sight but not far off, they stay on them, aiming where they went, unless someone else is in plain view.
    const o = was && !kept ? m.find(was) : undefined;
    if (o?.alive && !best && Math.hypot(o.body.x - b.x, o.body.z - b.z) < far * 1.15 && (this.gone += LOOK) < G.ticks(GRACE)) return;
    if (best) { if (best.id !== was) this.engage(p, best); }
    else if (was) { this.foe = 0; if (o?.alive) this.lose(p, o); }
  }
  /** Any sentry of the other side in sight and in reach of their gun: the nearest is one to break, once nobody is about to fight. Not with a flag to see to, unless already after it. */
  private spy(p: Player) {
    const m = this.c.m, b = p.body, eye = eyeOf(b), reach = Math.min(this.skill.far, G.reachOf(p.marker.gun) * 0.85);
    let near = Infinity, id = 0;
    for (const s of m.sentries) {
      const o = m.find(s.by), d = Math.hypot(s.x - b.x, s.z - b.z);
      if (s.by === p.id || m.teams && o?.team === p.team || d >= reach || d >= near) continue;
      if (d > 3 && Math.abs(spin(Math.atan2(b.x - s.x, b.z - s.z) - this.hand.yaw)) > VIEW || !sees(m.world, b.x, eye, b.z, s.x, s.y + 0.6, s.z)) continue;
      near = d; id = s.id;
    }
    if (id && id === this.scrap) this.scrapSeen = m.ticks;
    else if (id && !this.scrap && !this.errand) { this.scrap = id; this.scrapSeen = m.ticks; }
  }
  /**
   * Breaking a sentry: from outside where it can shoot them if they can, so first out of its reach or its arc, still facing it; then still, and paint on it.
   * Given up once it is broken, out of sight a while, or there is someone to fight.
   */
  private wreck(p: Player): K.Control | null {
    const m = this.c.m, s = m.sentries.find(o => o.id === this.scrap), b = p.body, h = this.hand, f = this.feet;
    if (!s || m.ticks - this.scrapSeen > G.ticks(2)) { this.scrap = 0; return null; }
    const d = Math.hypot(s.x - b.x, s.z - b.z), gun = G.GUNS[p.marker.gun];
    if (d > G.reachOf(p.marker.gun) * 0.85) { this.scrap = 0; return null; }
    const fly = d / (gun.speed * G.more(p.marker.ups, G.SPEED_UP)), ty = toward(b, s), tp = Math.atan2(s.y + 0.6 - eyeOf(b) + gun.gravity * fly * fly / 2, Math.max(0.5, d));
    h.move(ty, tp);
    // In its arc and near enough to be shot: back out of it, sideways and away, still facing it.
    const facing = Math.abs(spin(s.yaw - Math.atan2(s.x - b.x, s.z - b.z))) < G.SENTRY_ARC * 1.6;
    if (facing && d < G.SENTRY_RANGE + 2 && f && this.c.guide) {
      const side = this.id % 2 ? 1 : -1, a = s.yaw + side * G.SENTRY_ARC * 3, r = G.SENTRY_RANGE + 5;
      if (f.idle) f.goTo(b, this.c.node({ x: s.x - Math.sin(a) * r, y: b.y, z: s.z - Math.cos(a) * r }));
      if (f.ways.length) return f.control(b, h.yaw);
    } else f?.stop();
    let buttons = p.marker.ammo === 0 && !p.marker.reload ? K.RELOAD : 0;
    const on = Math.abs(spin(ty - h.yaw)) < Math.max(0.01, Math.atan2(0.3, d)) && Math.abs(tp - h.pitch) < Math.max(0.015, Math.atan2(0.4, d));
    if (on && !p.marker.reload && !this.swap && p.marker.ammo > 0 && b.ground && !inTheWay(this.c.mates(p), p, { body: { x: s.x, y: s.y - 0.4, z: s.z } })) buttons |= K.FIRE;
    return { ...K.IDLE, b: buttons | (this.temper.patient > 0.5 ? K.CROUCH : 0) };
  }
  private engage(p: Player, o: Player) {
    const t = this.temper, s = this.skill, b = p.body, tr = this.trace, m = this.c.m;
    // Lost a moment ago and back, they carry on where they were, aim and all.
    const back = this.lost?.id === o.id && m.ticks - this.lost.at < G.ticks(AGAIN) ? this.lost : null;
    this.foe = o.id; this.gone = 0; this.lost = null;
    if (!back) this.burst = this.seg = 0;
    // Someone just lost and seen again is no surprise: they carry on much as they were. Someone who just shot them is half expected.
    const known = tr?.id === o.id && this.c.m.ticks - tr.at < G.ticks(2);
    if (known && !tr.felt) { this.seen = Math.max(G.ticks(0.3), back?.seen ?? 0); this.react = this.hesitate = 0; }
    else {
      this.seen = 0;
      this.react = known ? 0 : G.ticks(s.notice * this.r(0.1, 0.4));
      this.hesitate = !known && this.chance(0.1 + 0.45 * t.jumpy * (1 - t.bold)) ? G.ticks(this.r(0.1, 0.45)) : 0;
      // They don't yet know which way someone is going.
      this.ev = { x: o.body.vx * this.r(0, 0.6), z: o.body.vz * this.r(0, 0.6) };
      if (Math.hypot(o.body.x - b.x, o.body.z - b.z) < 6) this.mood.shaken = Math.min(1, this.mood.shaken + 0.3 * t.jumpy);
    }
    this.last(null); this.rumour = this.peer = null; this.startle = 0; this.pin = 0; this.note(o.body); this.call(p, o);
    // Holding a spot, they go back to it after.
    const pl = this.plan;
    if (pl && pl.spot >= 0 && !pl.legs.length && this.loiter > 0) { pl.legs = [pl.spot]; pl.stay = Math.min(this.loiter, G.ticks(HOLD / 2)); }
    this.loiter = 0;
    if (this.duck || !this.feet) return;
    // Caught in the open from afar by someone looking their way, the careful make for cover. The rest run on a few steps before they stop to fight, as people do, rather than stop dead.
    const d = Math.hypot(o.body.x - b.x, o.body.z - b.z), moving = this.feet.ways.length > 0 && Math.hypot(b.vx, b.vz) > 2, seen = Math.abs(spin(o.yaw - toward(o.body, b))) < 0.5;
    this.carry = 0;
    if (!known && seen && d > CLOSE && !this.errand && !this.brave && this.chance(0.45 * (1 - this.daring(p)) * (0.4 + t.patient))) { this.feet.stop(); this.hide(p, o, 0); }
    else if (moving && !this.errand) this.carry = G.ticks(this.r(0.15, 0.45) * (0.6 + t.restless));
    else this.feet.stop();
  }
  /** Tells teammates in earshot where someone is, now and then rather than every moment. */
  private call(p: Player, o: Player) {
    const m = this.c.m, at = this.called.get(o.id) ?? -Infinity;
    if (!m.teams || m.ticks - at < G.ticks(4)) return;
    this.called.set(o.id, m.ticks); this.c.call(p, o);
  }
  /** Out of sight: they think on where someone was going, sometimes wrongly, and first watch the spot for a moment, longer if patient. */
  private lose(p: Player, o: Player) {
    const t = this.temper, wrong = this.chance(0.3 - 0.12 * t.knack) ? -1 : 1;
    this.lost = { id: o.id, seen: this.seen, at: this.c.m.ticks }; this.gone = 0;
    this.aware.set(o.id, { a: 1, roll: 1 }); this.note(o.body);
    this.last({ id: o.id, x: o.body.x, y: o.body.y + 1.2, z: o.body.z, vx: this.ev.x * wrong, vz: this.ev.z * wrong, at: this.c.m.ticks, sure: 1, chased: false,
      hold: Math.max(this.boom - this.c.m.ticks, this.duck ? 0 : G.ticks(this.r(0.4, 1.6) * (0.5 + t.patient) * (1.4 - this.daring(p)))) });
    if (!this.duck) this.feet?.stop();
    // The trigger-happy keep some paint going where they went, to keep their head down.
    this.pin = !this.duck && p.marker.gun !== G.SNIPER && p.marker.ammo > 4 && this.chance(0.1 + 0.6 * t.spray * (0.4 + t.bold)) ? G.ticks(this.r(0.4, 1.1)) : 0;
    // Just round a corner is where a grenade goes, and if that is too far, once they have gone after them a way.
    const at = { x: o.body.x + this.ev.x * 0.4, y: o.body.y, z: o.body.z + this.ev.z * 0.4 };
    if (p.grenades && !this.act && !this.duck && this.chance(0.15 + 0.7 * t.grenades) && !this.toss(p, at) && Math.hypot(at.x - p.body.x, at.z - p.body.z) > LOB) this.nade = G.ticks(4);
  }
  /** Walks away from a fight they don't fancy: behind something or just away, and not to take it up again for a few seconds unless pressed. */
  private decline(p: Player, o: Player) {
    const { c } = this, b = p.body, q = o.body;
    this.shy = { id: o.id, until: c.m.ticks + G.ticks(this.r(2.5, 5)) };
    this.foe = this.burst = 0; this.flee = true; this.duck = null; this.note(q);
    this.last({ id: o.id, x: q.x, y: q.y + 1.2, z: q.z, vx: 0, vz: 0, at: c.m.ticks, sure: 0.7, hold: 0, chased: true });
    if (!this.feet) return;
    const a = toward(q, b), g = c.guide!, away = nodeAt(g.nav, b.x - Math.sin(a) * 7, b.y, b.z - Math.cos(a) * 7), n = c.cover(p, { x: q.x, y: eyeOf(q), z: q.z });
    if (n >= 0 || away >= 0 && g.good[away]) this.feet.goTo(b, n >= 0 ? n : away); else this.feet.stop();
  }
  /** Gets a grenade out to lob at a spot, if it is in reach and none of their own are near it, judging the throw by eye: often short, sometimes long. */
  private toss(p: Player, at: Spot) {
    const { c } = this, m = c.m, b = p.body, t = this.temper, eye = eyeOf(b), d = Math.hypot(at.x - b.x, at.z - b.z);
    if (d > LOB) return false;
    // Short of it to roll on in, or over whatever hides it, by however far looks right.
    const over = !sees(m.world, b.x, eye, b.z, at.x, at.y + 0.5, at.z);
    const far = d * clamp((over ? 1.05 : 0.8) + bell(c.rnd) * 0.14 * (1.3 - 0.4 * t.knack - 0.4 * t.grenades), 0.5, 1.3), yaw = toward(b, at) + bell(c.rnd) * 0.05;
    // Too far to reach, they throw it as far as they can, but never where it would catch them or one of their own.
    for (const f of [far, far * 0.93, far * 0.86]) for (const high of [false, true]) {
      if (f < G.BLAST + 1) return false;
      const lx = b.x - Math.sin(yaw) * f, lz = b.z - Math.cos(yaw) * f;
      if (c.mates(p).some(o => Math.hypot(o.body.x - lx, o.body.z - lz) < G.BLAST)) break;
      const pitch = lob(f, at.y + 0.3 - eye, high);
      if (pitch === null || !clears(m.world, b.x, eye, b.z, yaw, pitch, f)) continue;
      this.act = { item: G.GRENADE, yaw, pitch, t: G.ticks(this.r(0.2, 0.5)), wait: 0, done: 0 };
      // They wait for it to go off before going after anyone there.
      this.boom = m.ticks + this.act.t + G.ticks(0.6) + G.FUSE;
      if (this.trace) this.trace.hold = Math.max(this.trace.hold, this.boom - m.ticks);
      return true;
    }
    return false;
  }
  /** With something in hand: line up, use it, and a moment later the gun is back up. */
  private use(p: Player): K.Control {
    const a = this.act!, h = this.hand, m = this.c.m;
    if (a.done) { h.move(h.yaw, h.pitch, 0, 0, 0.5); if (m.ticks >= a.done) { this.act = null; this.swap = G.ticks(0.15); } return K.IDLE; }
    h.move(a.yaw, a.pitch, 0, 0, 0.9);
    if (a.t > 0) { a.t--; return K.IDLE; }
    if (++a.wait > G.ticks(2)) { this.act = null; return K.IDLE; }
    if (Math.abs(spin(a.yaw - h.yaw)) + Math.abs(a.pitch - h.pitch) > 0.04 || p.busy) return K.IDLE;
    // Refused there, they give up on it rather than press again.
    if (a.item === G.SENTRY && !this.c.room(p, h.yaw)) { this.act = null; return K.IDLE; }
    a.done = m.ticks + G.ticks(this.r(0.25, 0.6));
    return { ...K.IDLE, b: K.USE };
  }

  tick(p: Player): K.Control {
    const { c } = this, m = c.m, h = this.hand, b = p.body;
    if (p.life !== this.life) this.begin(p);
    if (!p.alive && this.out !== p.life) {
      // Who did it and from where, and their teammates hear of it.
      const by = p.by && p.by !== p.id ? m.find(p.by) : undefined, from = by ? { x: by.body.x, y: by.body.y, z: by.body.z } : null;
      this.out = p.life; this.deaths.push({ x: b.x, y: b.y, z: b.z, kind: this.plan?.kind ?? null, by: by?.id ?? 0, from, far: from ? Math.hypot(from.x - b.x, from.z - b.z) : 0 }); if (this.deaths.length > 4) this.deaths.shift();
      if (by && m.teams && by.team !== p.team) c.warn(p, by);
      this.mood.out(this.temper, p.splats - this.had);
      if (p.by && p.by !== p.id) this.grudge.set(p.by, (this.grudge.get(p.by) ?? 0) + 1);
      this.gun = this.c.arms?.(p) ?? this.pick(p.by && p.by !== p.id ? m.find(p.by) : undefined);
    }
    if (!m.phase.is('play') || !p.alive) return K.tidy({ ...K.IDLE, b: K.holding(this.gun), yaw: h.yaw });
    if (!this.feet && c.guide) this.feet = new Feet(c.guide.nav);
    this.mood.tick(); this.mood.hot = Math.min(1, p.streak / 3);
    if (!m.exploring && (m.ticks + this.id * 5) % LOOK === 0) this.look(p);
    if (m.flags && (m.ticks + this.id * 5) % LOOK === 0) this.cast(p);
    if ((m.flags || m.ring) && (m.ticks + this.id * 5) % LOOK === 0) { const was = this.errand; this.errand = null; if (m.ring && c.guide) this.squeeze(p, was); if (!this.errand && m.flags) this.duty(p); this.off(was); }
    const foe = this.foe ? m.find(this.foe) : undefined, was = h.yaw;
    // Someone close in a fight is no time to be holding anything but the gun.
    const a0 = this.act;
    if (a0 && foe?.alive && !a0.done && (a0.item === G.SENTRY || Math.hypot(foe.body.x - b.x, foe.body.z - b.z) < 12)) { this.act = null; this.swap = G.ticks(this.r(0.2, 0.45)); }
    if (this.swap > 0) this.swap--;
    let k: K.Control;
    this.doing = this.startle > 0 ? 'flinch' : this.act ? 'use' : foe?.alive ? 'fight' : this.scrap ? 'wreck' : 'wander';
    let w: K.Control | null = null;
    if (this.startle > 0) k = this.flinch(p);
    else if (this.act) { k = this.use(p); this.still = 0; this.was = { ...b }; }
    else if (foe?.alive) { k = this.fight(p, foe); this.still = 0; this.was = { ...b }; }
    else if (this.scrap && (w = this.wreck(p))) { k = w; this.still = 0; this.was = { ...b }; }
    else { this.foe = 0; if (this.doing === 'wreck') this.doing = 'wander'; k = this.wander(p); }
    // What they meant to do with their feet still holds while they turn.
    const a = spin(h.yaw - was), { side, fwd } = k, hand = this.act ? this.act.item : this.gun;
    let light = 0;
    if (m.night) {
      // On in a fight, and to see who is there when someone is half seen, heard or just lost; otherwise only now and then, as a light is seen from far off.
      // Going for the flag or with whoever is, or holding a spot, they keep dark, so as not to be seen coming or waiting. With the Sniper the scope does for a fight, or holding a spot.
      if (--this.dwell <= 0) { this.dwell = G.ticks(this.r(3, 8)); this.torch = this.chance(0.45 - 0.35 * this.temper.patient); }
      const scoped = this.gun === G.SNIPER && (foe?.alive || this.waiting), seek = !!(this.trace || this.peer || this.rumour);
      if (!scoped && (foe?.alive || seek || this.torch && !this.brave && !this.waiting)) light = K.LIGHT | K.bright(G.LEVEL);
    }
    return K.tidy({ b: k.b & ~K.ITEM | K.holding(hand) | light, side: side * Math.cos(a) + fwd * Math.sin(a), fwd: fwd * Math.cos(a) - side * Math.sin(a), yaw: h.yaw, pitch: h.pitch });
  }
  /** The moment after paint from nowhere: a duck or a jump, a twitch of the hand. Then round to face it, or off to cover. */
  private flinch(p: Player): K.Control {
    const t = this.temper, tr = this.trace;
    this.hand.move(this.glanceYaw, this.lookPitch);
    if (--this.startle > 0) return { ...K.IDLE, b: t.jumpy > 0.65 ? K.CROUCH : t.jumpy > 0.45 && this.startle === 1 ? K.JUMP : 0 };
    if (tr && this.flee && this.feet) {
      // Behind something, or failing that just away.
      const b = p.body, a = toward(tr, b), g = this.c.guide!, away = nodeAt(g.nav, b.x - Math.sin(a) * 5, b.y, b.z - Math.cos(a) * 5), n = this.c.cover(p, { ...tr, y: tr.y + 0.4 });
      if (n >= 0 || away >= 0 && g.good[away]) this.feet.goTo(b, n >= 0 ? n : away); else this.flee = false;
    }
    if (tr && !this.flee) tr.hold = G.ticks(this.r(0.8, 2));
    return K.IDLE;
  }

  private fight(p: Player, foe: Player): K.Control {
    const { c } = this, m = c.m, s = this.skill, t = this.temper, h = this.hand, b = p.body, o = foe.body;
    if (!this.gone) this.seen++;
    // Which way they think someone is going takes a moment to catch up when that changes.
    const catchUp = 1 / G.ticks(0.15 - 0.08 * t.quick - 0.03 * t.knack);
    this.ev.x += (o.vx - this.ev.x) * catchUp; this.ev.z += (o.vz - this.ev.z) * catchUp;
    // Each gun its own lead and drop.
    const gun = G.GUNS[p.marker.gun], sn = p.marker.gun === G.SNIPER;
    const dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz), up = o.crouch ? 0.7 : 1.05, fly = Math.hypot(d, o.y - b.y) / (gun.speed * G.more(p.marker.ups, G.SPEED_UP)), lead = fly * s.lead;
    const ty = Math.atan2(-(dx + this.ev.x * lead), -(dz + this.ev.z * lead)), tp = Math.atan2(o.y + up - eyeOf(b) + gun.gravity * fly * fly / 2, Math.max(0.5, d));
    if (this.seen === 1) {
      this.tvy = this.tvp = 0;
      // The first shots are usually off, often past where they meant, and walked on after.
      h.ex += (Math.sign(spin(ty - h.yaw)) || 1) * s.wild * this.r(0.3, 1.8) * (1.3 - t.steady); h.ey += s.wild * this.r(-0.6, 0.6);
    } else { this.tvy += (spin(ty - this.ty) * 60 - this.tvy) * 0.3; this.tvp += ((tp - this.tp) * 60 - this.tvp) * 0.3; }
    this.ty = ty; this.tp = tp;
    // Better the longer they have been on someone; worse on the move, just turned, or shaken.
    // Far off, without a scope, more still: someone a long way off is a speck to anyone.
    const tracked = Math.min(1, this.seen / G.ticks(0.8 + 1.6 * (1 - t.steady))), speed = Math.hypot(b.vx, b.vz) / G.RUN, speck = sn ? 1 : 1 + (Math.max(0, d - SPECK) / 16) ** 2;
    h.drift(s.wild * (sn ? 0.25 : 0.42) * speck * (1.5 - 0.9 * tracked) * (1 + 0.8 * speed * (1.2 - t.steady)) * (1 + 1.2 * this.mood.shaken + 0.5 * this.mood.tilt) * (1 + 0.6 * h.busy), 0.25 + 0.5 * t.steady, c.rnd);
    // A fight they would lose, they may walk away from: reloading, outnumbered, or a Sniper with someone close.
    if ((m.ticks + this.id * 5) % LOOK === 0 && !this.duck && this.seen > G.ticks(0.5)) {
      const mates = m.teams ? m.players.filter(q => q !== p && q.alive && q.team === p.team && Math.hypot(q.body.x - b.x, q.body.z - b.z) < 12).length : 0;
      // Someone who keeps splatting them, the less bold would rather not face.
      const owed = Math.min(3, this.grudge.get(foe.id) ?? 0), bad = (p.marker.reload ? 0.3 : 0) + Math.max(0, this.many - 1 - mates) * 0.3 + (sn && d < 10 ? 0.5 : 0) + (owed >= 2 ? 0.15 * owed * (1 - t.bold) : 0);
      if (bad > 0.3 && !this.brave && this.chance((bad - 0.8 * this.daring(p)) * 0.15)) { this.decline(p, foe); return K.IDLE; }
    }
    // Too far off to shoot back, the less daring get out of it; the rest close in at a run.
    const short = d > G.reachOf(p.marker.gun) * 0.9;
    if (short && (m.ticks + this.id * 5) % LOOK === 0 && !this.duck && !this.errand && this.daring(p) < 0.5 && this.seen > this.react) { this.decline(p, foe); return K.IDLE; }
    // Someone just behind something, or a fight that drags on, at a good distance for it: a grenade.
    if ((m.ticks + this.id * 5) % LOOK === 0 && p.grenades && !this.duck && (this.gone || this.seen > G.ticks(2)) && d > G.BLAST + 2 && d < LOB && this.chance(0.1 + 0.4 * t.grenades) && this.toss(p, o)) return K.IDLE;
    // About to shoot from afar, the steady stop (and the Sniper always does), crouch if they like, and look down the gun; the rest shoot on the move and miss more.
    // A teammate in the way, they don't shoot but step aside to get a clear line.
    const mate = m.teams ? inTheWay(c.mates(p), p, foe) : undefined;
    if (mate) { const want = across(b, h.yaw, mate.body) > 0 ? -1 : 1; if (Math.sign(this.side) !== want) { this.side = want; this.seg = G.ticks(0.4); } }
    const can = this.seen > this.react && !this.hesitate && !p.marker.reload && !foe.shield && !this.swap, aiming = can && !mate && !short && this.rest < G.ticks(0.3) && this.plant;
    const k = this.footwork(p, foe, d, sn, aiming), follow = tracked * (0.7 + 0.3 * t.steady);
    h.move(ty + h.ex, tp + h.ey, this.tvy * follow, this.tvp * follow);
    const zoom = aiming && (sn || d > 18 && t.patient > 0.4);
    let buttons = zoom ? K.ZOOM : 0;
    if (can) {
      if (this.rest > 0) this.rest--;
      else {
        // On, as far as they can tell: tappers wait for it, sprayers don't, and the eager go as it swings on. A Sniper shot is a considered one, still and settled.
        const ey = spin(ty + h.ex - h.yaw), ep = tp + h.ey - h.pitch;
        const on = sn ? clamp(Math.atan2(0.25, d), 0.008, 0.05) + (ey * h.vy > 0 ? t.eager * 0.015 : 0) : clamp(Math.atan2(0.45, d) * (1 + 2.5 * t.spray), 0.025, 0.16) + (ey * h.vy > 0 ? t.eager * 0.06 : 0);
        // Planted, they wait for the aim to settle; never in the air, unless very eager.
        const settled = !this.plant || p.marker.loose <= P.looseOf(b, p.marker.gun, zoom) * 1.2 + 1e-4, landed = b.ground || t.eager > 0.8;
        const ready = settled && landed && (!sn || tracked > 0.2);
        if (ready && !mate && Math.abs(ey) < on && Math.abs(ep) < on * 1.3 && d < G.reachOf(p.marker.gun) * 0.9 && plain(m, p, foe)) {
          if (!this.burst) this.burst = sn ? 1 : Math.round(this.r(...s.burst));
          buttons |= K.FIRE;
          if (!p.marker.cool && !--this.burst) {
            this.rest = sn ? G.ticks(this.r(0.1, 0.7) * (1.5 - t.patient)) : G.ticks(this.r(...s.rest));
            // Patient, careful ones now and then get behind something between bursts, to come back out.
            if (!this.duck && this.chance(0.25 * t.patient * (1 - this.daring(p)))) this.hide(p, foe, 0);
          }
        }
      }
    }
    // Some top up in a lull; others fire until it runs dry.
    if (this.rest > 0 && t.tidy > 0.6 && p.marker.ammo <= (sn ? 2 : 5)) buttons |= K.RELOAD;
    return { ...k, b: k.b | buttons };
  }
  /** Behind something close that the foe can't see, then back out to where they were. */
  private hide(p: Player, foe: Player, wait: number) {
    const n = this.feet ? this.c.cover(p, { x: foe.body.x, y: eyeOf(foe.body), z: foe.body.z }) : -1;
    if (n < 0) return;
    this.duck = { from: { ...p.body }, until: this.c.m.ticks + G.ticks(wait + this.r(0.3, 1.2) * (0.5 + this.temper.patient)) };
    this.feet!.goTo(p.body, n);
  }
  /** Where to keep going in a fight with someone `d` metres off, for one with a part in a raid: on to the flag, or after whoever they go with once that one is getting away. */
  private onward(p: Player, d: number): Spot | null {
    const r = this.role, b = p.body;
    if (r?.kind === 'lead' && d > 8 && this.c.m.flags) {
      // The way round they chose, not straight through whoever is in the way.
      const v = this.plan?.kind === 'raid' ? this.plan.via : undefined;
      if (v && Math.hypot(v.x - b.x, v.z - b.z) > 10) return v;
      return this.c.m.flags.list[1 - p.team];
    }
    const wd = this.ward();
    if (wd?.alive && Math.hypot(wd.body.x - b.x, wd.body.z - b.z) > 12) return wd.body;
    return null;
  }
  /** How they move in a fight, which depends on who they are and how it is going. */
  private footwork(p: Player, foe: Player, d: number, sn: boolean, aiming: boolean): K.Control {
    const { c } = this, t = this.temper, s = this.skill, b = p.body, h = this.hand, dare = this.daring(p);
    const f = this.feet;
    // Running on a step or two after spotting someone.
    if (this.carry > 0 && !this.duck) {
      if (this.hesitate > 0) this.hesitate--;
      if (--this.carry > 0 && f?.ways.length) return f.control(b, h.yaw);
      this.carry = 0; f?.stop();
    }
    if (this.hesitate > 0) { this.hesitate--; return K.IDLE; }
    // With a flag to see to, they shoot on the run; so does whoever is going for it, at anyone not close, and whoever goes with them, rather than be left behind.
    const run = this.errand?.to ?? this.onward(p, d);
    if (run && f) {
      this.duck = null;
      if (f.idle && Math.hypot(run.x - b.x, run.z - b.z) > 1) f.goTo(b, c.node(run));
      if (f.ways.length) return f.control(b, h.yaw);
    }
    // Reloading, the less daring get behind something.
    const reload = p.marker.reload > 0;
    if (reload && !this.reloading && !this.duck && this.chance(0.3 + 0.65 * (1 - dare))) this.hide(p, foe, p.marker.reload / 60);
    this.reloading = reload;
    if (this.duck && c.m.ticks > this.duck.until && !reload) { this.duck = null; this.feet?.stop(); }
    if (this.duck && this.feet?.ways.length) return this.feet.control(b, h.yaw);
    if (this.duck) return { ...K.IDLE, b: t.patient > 0.5 ? K.CROUCH : 0 };
    // A strafe of their own rhythm: the restless change it often, often back the other way; the patient crouch to shoot; and now and then a hop.
    if (--this.seg <= 0) {
      this.seg = G.ticks(this.r(0.25, 1.3) * (1.5 - t.restless));
      const dodge = clamp(s.dodge + 0.3 * this.mood.shaken, 0, 1);
      this.side = this.chance(dodge) ? (this.side && this.chance(0.3 + 0.5 * t.restless) ? -Math.sign(this.side) : this.chance(0.5) ? -1 : 1) * this.r(0.5, 1) : 0;
      this.low = !reload && this.chance((this.side ? 0.1 : 0.3) + 0.4 * t.patient * (d > 12 ? 1 : 0.4) - 0.3 * t.restless);
      this.hop = this.chance(0.12 * t.restless * (0.5 + t.bold));
      // Whether they stop to shoot this time: from afar the steady nearly always do, the restless seldom.
      // On a raid, far off is no reason to stop: they shoot on the move rather than fall behind or be left standing in the open.
      this.plant = sn || d > CLOSE && !(this.brave && d > 25) && this.chance(0.2 + 0.8 * t.steady * (1 - 0.6 * t.restless));
      // With the Sniper: still to shoot, maybe low, and only a step aside while it cycles.
      if (sn) { this.side = p.marker.cool > 0 && this.chance(dodge * 0.6) ? this.side || (this.chance(0.5) ? -1 : 1) : 0; this.low = this.chance(0.25 + 0.6 * t.patient); this.hop = false; }
      // Crouching only where they would still see over whatever is in front of them.
      const o = foe.body;
      this.stoop = !(this.low || t.patient > 0.5) || sees(c.m.world, b.x, eyeOf({ y: b.y, crouch: true }), b.z, o.x, o.y + (o.crouch ? 0.6 : 0.9), o.z);
      if (!this.stoop) this.low = false;
    }
    // Planted to shoot, still; between shots they move.
    if (aiming && !(sn && d < 12)) return { ...K.IDLE, b: (this.low || t.patient > 0.5) && this.stoop ? K.CROUCH : 0 };
    // To where they like to fight from, onto someone who is reloading, and back for a Sniper with anyone close.
    const like = sn ? 24 + 12 * t.range : 10 + 16 * t.range, push = !sn && dare > 0.55 && foe.marker.reload > 0, back = sn && d < 12;
    let side = this.side, fwd = push ? 0.8 : back ? -0.7 : d > G.reachOf(p.marker.gun) * 0.9 && !sn ? 1 : d > like + 4 && !sn ? 0.6 : d < 3 + 4 * (1 - dare) ? -0.6 : 0;
    if (c.m.ticks < this.boom) fwd = Math.min(fwd, 0);
    // Not shoulder to shoulder with a teammate.
    const by = c.mates(p).find(o => Math.hypot(o.body.x - b.x, o.body.z - b.z) < 1.5);
    if (by) side = clamp(side - Math.sign(across(b, h.yaw, by.body) || 1) * 0.6, -1, 1);
    const sin = Math.sin(h.yaw), cos = Math.cos(h.yaw);
    // Never off an edge.
    if (!this.c.floor(b, cos * side - sin * fwd, -sin * side - cos * fwd)) { this.side = side = -side; fwd = 0; if (!this.c.floor(b, cos * side, -sin * side)) side = 0; }
    let buttons = this.low ? K.CROUCH : 0;
    if (this.hop && b.ground) { buttons |= K.JUMP; this.hop = false; }
    // Feet don't change direction at once: from however they were going, they ease into the new strafe, the restless quicker.
    const now = c.m.ticks;
    if (this.strafed !== now - 1) { this.sx = clamp((b.vx * cos - b.vz * sin) / G.RUN, -1, 1); this.sz = clamp((-b.vx * sin - b.vz * cos) / G.RUN, -1, 1); }
    this.strafed = now;
    const ease = 1 / G.ticks(0.16 - 0.08 * t.restless);
    this.sx += (side - this.sx) * ease; this.sz += (fwd - this.sz) * ease;
    if (!this.c.floor(b, cos * this.sx - sin * this.sz, -sin * this.sx - cos * this.sz)) { this.sx = side; this.sz = fwd; }
    return { ...K.IDLE, b: buttons, side: this.sx, fwd: this.sz };
  }

  /** No foe in sight: after someone lost, towards something heard, or about the field, looking about as they go. */
  private wander(p: Player): K.Control {
    // With a flag to see to, or going for one, someone lost is no reason to stop. Paint from nowhere they look towards as they go, to see who it is and shoot back on the run.
    const { c } = this, busy = this.busy, shot = busy && this.trace?.felt && c.m.ticks - this.trace.at < G.ticks(1.5) ? this.trace : null;
    if (busy) { if (!shot) this.last(null); this.duck = null; }
    const t = this.temper, h = this.hand, b = p.body, f = this.feet, tr = busy ? null : this.trace;
    let buttons = 0, k: K.Control = K.IDLE;
    if (p.marker.ammo < Math.round((3 + 15 * t.tidy) * p.marker.hopper / 20) && !p.marker.reload) buttons |= K.RELOAD;
    // A sentry that shot at them: whoever put it there is likely near it.
    if (this.nest && p.grenades && this.chance(0.3 + 0.7 * t.grenades)) this.toss(p, this.nest);
    this.nest = null;
    if (tr && f) {
      // Less and less sure, and then forgotten.
      tr.sure -= 1 / G.ticks(4 + 8 * t.patient);
      const age = Math.min(1.2, (c.m.ticks - tr.at) / 60), guess = { x: tr.x + tr.vx * age, y: tr.y, z: tr.z + tr.vz * age };
      if (tr.sure <= 0) this.last(null);
      else if (tr.hold > 0) {
        tr.hold--;
        this.aimAt(p, tr, 1);
        // Only just after losing them: paint saved up and sent later where they were long ago is wasted, and gives them away.
        if (c.m.ticks - tr.at > G.ticks(PIN)) this.pin = 0;
        if (this.pin > 0 && !tr.felt) {
          this.pin--;
          // Only once the gun is on the spot, and never with a teammate there.
          const on = Math.abs(spin(toward(b, tr) - h.yaw)) < 0.06, mate = c.mates(p).some(o => Math.hypot(o.body.x - tr.x, o.body.z - tr.z) < 3);
          if (on && !mate && !p.marker.reload && !this.swap && p.marker.ammo > 2) buttons |= K.FIRE;
        }
        return { ...K.IDLE, b: buttons | (t.patient > 0.6 && !(buttons & K.FIRE) ? K.CROUCH : 0) };
      } else if (this.duck) {
        // Back out to where they ducked from, looking where the foe was.
        if (f.idle && c.m.ticks > this.duck.until && !p.marker.reload) { const back = this.duck.from; this.duck = null; f.goTo(b, c.node(back)); }
        k = f.ways.length ? f.control(b, h.yaw) : K.IDLE;
        this.aimAt(p, tr, 1);
        return { ...k, b: k.b | buttons };
      } else if (f.idle && !this.flee && !tr.chased && (!this.role || this.role.kind === 'guard') && this.daring(p) > 0.3 && !c.m.onHill && p.marker.gun !== G.SNIPER) { tr.chased = true; f.goTo(b, c.node(guess)); }
      else if (f.idle && (this.flee || !tr.chased)) { this.flee = false; tr.chased = true; tr.hold = G.ticks(this.r(0.4, 1.2)); }
      else if (f.idle) this.last(null);
      if (this.trace && f.ways.length) {
        if (this.nade > 0 && --this.nade % LOOK === 0 && p.grenades && !this.act && Math.hypot(guess.x - b.x, guess.z - b.z) < LOB && this.toss(p, guess)) { this.nade = 0; return K.IDLE; }
        k = f.control(b, h.yaw);
        // Close to where they went, the careful slow down to come round on them with the gun up, rather than walk out in the open.
        const dare = this.daring(p), care = t.patient + (1 - dare) - 0.7;
        if (!this.flee && care > 0 && Math.hypot(guess.x - b.x, guess.z - b.z) < 8) { const slow = clamp(1 - care, 0.4, 1); k = { ...k, side: k.side * slow, fwd: k.fwd * slow }; }
        // Looking where they think the foe is, unless that would mean walking backwards into things, or they are running for it.
        const way = this.heading(p, f) ?? h.yaw;
        if (Math.abs(spin(toward(b, guess) - way)) < 1.6 && !this.flee) this.aimAt(p, guess, 0.8);
        else this.gaze(p, f, way);
        return { ...k, b: k.b | buttons };
      }
    }
    if (f && !shot && (this.wing || this.takeOff(p, f))) { this.doing = 'fly'; return this.flight(p, f, buttons); }
    if (f) { k = this.roam(p, f); if (shot) this.aimAt(p, shot, 0.9); else this.gaze(p, f, this.heading(p, f)); }
    else h.move(h.yaw, 0, 0, 0, 0.5);
    return { ...k, b: k.b | buttons };
  }
  /** Whether to fly where they are going rather than walk: with the elytra, somewhere far, under open sky with nothing in the way up high, and more often for the restless. */
  private takeOff(p: Player, f: Feet): boolean {
    const m = this.c.m, w = m.world, b = p.body, mk = p.marker, to = f.ways.at(-1);
    if (p.rank < G.ELYTRA_RANK || !to || f.wanted >= 0 || !b.ground || b.wade || b.ride || b.crouch || this.shake > 0 || m.ticks < this.soar) return false;
    // The Sniper fires too seldom to climb on.
    if (mk.gun === G.SNIPER || mk.reload || mk.ammo < mk.hopper / 3) return false;
    this.soar = m.ticks + G.ticks(this.r(1, 3));
    const up = Math.max(b.y, to.y) + CRUISE;
    if (Math.hypot(to.x - b.x, to.z - b.z) < FLY || up + 2 > w.ceiling) return false;
    if (!sees(w, b.x, eyeOf(b), b.z, b.x, up, b.z) || !sees(w, b.x, up, b.z, to.x, up, to.z) || !sees(w, to.x, up, to.z, to.x, to.y + 1.5, to.z)) return false;
    if (!this.chance(0.3 + 0.6 * this.temper.restless)) return false;
    this.wing = { t: 0, to: { x: to.x, y: to.y, z: to.z }, up: true };
    return true;
  }
  /** Off the ground with a double tap of jump from a standstill, then firing straight down to climb, gliding along once up, and down to where they were going once near. Landing, they walk on from there. */
  private flight(p: Player, f: Feet, buttons: number): K.Control {
    const w = this.wing!, b = p.body, h = this.hand, m = this.c.m, to = w.to, way = toward(b, to), d = Math.hypot(to.x - b.x, to.z - b.z);
    this.still = 0; this.was = { ...b };
    // Stopping first, so as to go straight up, then a jump and another while still rising.
    if (++w.t <= STOP + TAKEOFF) { h.move(way, -0.4, 0, 0, 0.9); return { ...K.IDLE, b: buttons | (w.t === STOP + 1 || w.t === STOP + TAKEOFF ? K.JUMP : 0) }; }
    if (!b.glide) { this.wing = null; this.doing = 'wander'; this.soar = m.ticks + G.ticks(this.r(2, 5)); f.again(b); return { ...K.IDLE, b: buttons }; }
    const high = b.y - Math.max(lieAt(m.world, b.x, b.z), to.y), hs = Math.hypot(b.vx, b.vz);
    // Low, they climb by firing straight down, though only once slow, as looking down while going fast is a dive: first they pull up, trading speed for height.
    if (high < LOW) w.up = true; else if (high > CRUISE) w.up = false;
    const near = d < LAND + high, slow = hs < SLOW;
    // Along, a shallow dive builds speed, and with it they hold their height.
    const pitch = near ? clamp(Math.atan2(to.y - b.y, d), -1.2, -0.2) : w.up ? slow ? -1.5 : 0.35 : hs < 10 ? -0.12 : clamp(0.06 * (CRUISE - high), -0.2, 0.2);
    h.move(way, pitch, 0, 0, 1);
    // Never with a teammate underneath.
    const under = this.c.mates(p).some(o => Math.hypot(o.body.x - b.x, o.body.z - b.z) < 3);
    return { ...K.IDLE, b: buttons | (w.up && slow && !near && h.pitch < -1.2 && !under && !this.swap ? K.FIRE : 0) };
  }
  private aimAt(p: Player, s: Spot, ease: number) {
    const b = p.body;
    this.hand.move(toward(b, s), Math.atan2(s.y - eyeOf(b), Math.max(0.5, Math.hypot(s.x - b.x, s.z - b.z))), 0, 0, ease);
  }
  /** Where their head points between fights: mostly along the way, with a look down side passages and behind now and then, round about when stopped, and at anything half seen. */
  private gaze(p: Player, f: Feet, way: number | null) {
    const { c } = this, t = this.temper, h = this.hand, b = p.body;
    if (this.peer) return this.aimAt(p, this.peer, 0.8);
    if (this.glance > 0) { this.glance--; return h.move(this.glanceYaw, this.lookPitch, 0, 0, 0.6); }
    if (--this.nextGlance <= 0) {
      this.nextGlance = G.ticks(this.r(2, 5) * (1.4 - 0.5 * t.restless - 0.4 * t.jumpy));
      this.glance = G.ticks(this.r(0.25, 0.6)); this.lookPitch = this.r(-0.12, 0.06);
      const base = way ?? h.yaw;
      if (this.rumour) this.glanceYaw = toward(b, this.rumour);
      // Behind them now and then, and often with the flag, as whoever wants it back comes from behind.
      else if (this.chance(c.m.flags?.held(p) ? 0.5 : 0.1 + 0.2 * t.jumpy)) this.glanceYaw = base + Math.PI + this.r(-0.5, 0.5);
      else {
        // A side passage if there is one: somewhere to stand a few steps off that can be seen from here.
        const turn = this.r(1, 1.6) * (this.chance(0.5) ? 1 : -1), g = c.guide!.nav;
        this.glanceYaw = base + this.r(-0.6, 0.6);
        for (const a of [base + turn, base - turn]) {
          const x = b.x - Math.sin(a) * 5, z = b.z - Math.cos(a) * 5, n = nodeAt(g, x, b.y, z, 1);
          if (n >= 0 && Math.abs(g.y[n] - b.y) < 1 && sees(c.m.world, b.x, eyeOf(b), b.z, g.x[n], g.y[n] + 1.2, g.z[n])) { this.glanceYaw = a; break; }
        }
      }
      return;
    }
    if (way !== null && !this.shake) {
      // On the move, an eye on the corners ahead, where someone could step out.
      if (--this.cornerAt <= 0) { this.cornerAt = G.ticks(this.r(0.4, 0.9)); this.corner = edge(c.m.world, b.x, eyeOf(b), b.z, way); }
      const look = this.corner !== null && Math.abs(spin(this.corner - way)) < 0.9 ? this.corner : way;
      return h.move(look, this.lookPitch * 0.5, 0, 0, 0.8);
    }
    // Stopped: a look one way, then another, or holding a spot, about the way they are watching, and down from up high.
    const face = this.waiting ? this.plan?.face ?? null : null;
    if (--this.scan <= 0) {
      this.scan = G.ticks(this.r(0.6, 1.6) * (face === null ? 1 : 1 + t.patient));
      this.glanceYaw = face === null ? h.yaw + this.r(-1.4, 1.4) : face + this.r(-0.6, 0.6) * (1.3 - t.patient);
      this.lookPitch = face !== null && b.y - lieAt(c.m.world, b.x, b.z) > 1.3 ? this.r(-0.3, -0.05) : this.r(-0.12, 0.06); this.glance = this.scan;
    }
    h.move(h.yaw, this.lookPitch, 0, 0, 0.5);
  }
  /** About the field, towards what was heard, or to the hill. */
  private roam(p: Player, f: Feet): K.Control {
    const b = p.body;
    if (this.shake > 0) { this.shake--; this.still = 0; return { ...K.IDLE, b: this.shake % 40 > 30 ? K.JUMP : 0, side: this.side, fwd: 1 }; }
    if (f.lost) { f.lost = false; this.push(f); }
    // Leading a raid, they wait for those going with them to catch up.
    if (this.lag(p)) { if (f.ways.length) f.stop(); this.still = 0; return this.stand(p); }
    // A sentry earned is worth going somewhere for at once, wherever they were going (but not every moment when there is nowhere it is allowed).
    const m = this.c.m;
    if (p.sentries && !m.onHill && !this.errand && !this.plan?.post && m.ticks > this.mull) {
      this.mull = m.ticks + G.ticks(10);
      const at = this.site(p);
      if (at) { this.plan = at; this.loiter = 0; f.redirect(this.keep(p, this.go(at))); }
    }
    if (f.idle) {
      if (this.loiter > 0) { this.loiter--; return this.stand(p); }
      f.goTo(b, this.next(p));
      this.rumour = null;
    }
    // Going with someone who has got well away from where they were making for, after them again at once, on the move.
    const wd = this.ward(), pl = this.plan, aim = f.ways.at(-1);
    if (wd?.alive && pl?.kind === 'mate' && aim && f.wanted < 0 && Math.hypot(wd.body.x - b.x, wd.body.z - b.z) > 15 && Math.hypot(wd.body.x - aim.x, wd.body.z - aim.z) > 10) f.redirect(this.follow(p, pl));
    // Waiting too long for a way there, somewhere else.
    if (f.wanted >= 0) { if (++this.waited > G.ticks(3)) { this.waited = 0; this.push(f); } }
    else this.waited = 0;
    // Not getting anywhere for a while means somewhere else, and at worst a push in any direction.
    if (f.ways.length && ++this.still > G.ticks(2.5)) {
      const went = Math.hypot(b.x - this.was.x, b.y - this.was.y, b.z - this.was.z);
      this.was = { ...b }; this.still = 0;
      if (went < 0.8) this.push(f);
    }
    return f.ways.length ? f.control(b, this.hand.yaw) : K.IDLE;
  }
  /** Whether to wait where they are, leading a raid with too few of those going with them close by while more are on their way: for no more than WAIT seconds a life setting out, and GATHER once short of the flag. */
  private lag(p: Player): boolean {
    const m = this.c.m, fl = m.flags, b = p.body;
    if (this.role?.kind !== 'lead' || !fl || fl.held(p) || this.errand) { if (this.waits > 0) this.waits = 0; return false; }
    // While setting out from home, and once more short of the flag, as nobody gets it alone past its guards. Anywhere else out on the field, standing waiting is only a mark for the other side.
    const to = fl.list[1 - p.team], home = fl.stands[p.team], left = Math.hypot(to.x - b.x, to.z - b.z);
    const setting = this.waits >= 0 && left >= 40 && Math.hypot(home.x - b.x, home.z - b.z) <= 40, short = this.gathered >= 0 && left >= SHORT[0] && left <= SHORT[1] && !setting;
    if (!setting && !short) return false;
    const with_ = this.c.mates(p).filter(o => isRobot(o.id) && this.c.robot(o).role?.with === p.id), d = with_.map(o => Math.hypot(o.body.x - b.x, o.body.z - b.z));
    const close = d.filter(v => v < (short ? 20 : 12)).length, coming = d.filter(v => v >= (short ? 20 : 12) && v < (short ? 130 : 90)).length;
    if (close * 2 >= with_.length || !coming) { if (setting) this.waits = 0; return false; }
    // Waited long enough, they go on, and don't wait there again this life.
    if (short) { if (++this.gathered > G.ticks(GATHER)) { this.gathered = -1; return false; } }
    else if (++this.waits > G.ticks(WAIT)) { this.waits = -1; return false; }
    this.plan && (this.plan.face = toward(b, to));
    return true;
  }
  /** Standing on purpose. At a spot to hold: which way to watch, and perhaps a sentry to put down facing it. */
  private stand(p: Player): K.Control {
    const pl = this.plan, t = this.temper, sn = p.marker.gun === G.SNIPER;
    if (!pl || pl.spot < 0 || pl.legs.length) return K.IDLE;
    if (pl.face === null) pl.face = pl.kind === 'watch' ? toward(p.body, this.c.m.world.zone) : outlook(this.c.m.world, p.body.x, eyeOf(p.body), p.body.z, toward(p.body, pl.to), sn ? 45 : 30);
    if (p.sentries && !pl.placed && !this.act) {
      // Where it would go shows before it is put down, so they turn a little either way to find room, keeping what it watches in its arc. No room at all, and on the hill modes they look for another spot.
      pl.placed = true;
      const yaw = [0, 0.2, -0.2, 0.33, -0.33].map(o => pl.face! + o).find(y => this.c.room(p, y));
      if (yaw === undefined) { if (this.c.m.onHill) this.loiter = 0; }
      else if (this.c.m.onHill || pl.post || this.chance(0.35 + 0.65 * t.sentries)) this.act = { item: G.SENTRY, yaw, pitch: -0.15, t: G.ticks(this.r(0.3, 0.6)), wait: 0, done: 0 };
    }
    return { ...K.IDLE, b: t.patient > 0.55 || sn && t.patient > 0.3 ? K.CROUCH : 0 };
  }
  /** Where to go when nothing more pressing calls: towards what was heard, or the next step of the plan, or a new plan. */
  private next(p: Player): number { return this.keep(p, this.whither(p)); }
  /** In Elimination, somewhere well inside instead of anywhere the ring will have closed on by the time they could be there, or the way in from there goes out of it. */
  private keep(p: Player, i: number): number {
    const c = this.c, q = c.m.ring;
    if (!q || i < 0) return i;
    const n = c.guide!.nav, b = p.body, trip = Math.hypot(n.x[i] - b.x, n.z[i] - b.z) / G.RUN, safe = radiusOf(q, c.m.phase.left * TICK - SOON - trip);
    if (c.outward(i) < safe - 4) return i;
    if (this.plan?.spot === i) this.plan.spot = -1;
    return c.inward(b, safe * this.r(0.3, 0.6));
  }
  private whither(p: Player): number {
    const { c } = this, m = c.m;
    if (this.errand) { this.loiter = this.errand.what === 'wait' ? G.ticks(1) : 0; return c.node(this.errand.to); }
    if (this.rumour) return c.node(this.rumour);
    let pl = this.plan;
    // A sentry earned is worth a rethink, but not every moment when there is nowhere it is allowed. On the hill modes that is somewhere looking onto the hill (think()), and otherwise somewhere it watches the way the other side comes.
    if (p.sentries && !pl?.post && m.ticks > this.mull && m.onHill) { this.mull = m.ticks + G.ticks(10); if (pl && pl.spot < 0) pl = null; }
    for (let i = 0; i < 2; i++) {
      if (pl?.legs.length) { const n = pl.legs.shift()!; if (!pl.legs.length) this.loiter = pl.stay; return n; }
      if (pl && m.ticks < pl.end) {
        if (pl.kind === 'hill') { this.loiter = G.ticks(this.r(1, 3)); return c.hill(); }
        if (pl.kind === 'raid') return c.node(m.flags!.list[1 - p.team]);
        const n = pl.kind === 'mate' ? this.follow(p, pl) : -1;
        if (n >= 0) return n;
      }
      pl = this.plan = this.think(p);
    }
    return c.somewhere(p.body);
  }
  /** The first step of a plan just made. */
  private go(pl: Plan) { const n = pl.legs.shift()!; if (!pl.legs.length) this.loiter = pl.stay; return n; }
  /** A plan to put a sentry down where it does most good (plan.ts post), or null. Not for whoever is going for the flag or keeping alive whoever has it. In Capture the Flag it may watch their own flag, which the other side has to come to. */
  private site(p: Player): Plan | null {
    const { c } = this, m = c.m, tr = c.traffic, fl = m.flags, wd = this.ward();
    if (!tr || !c.guide || this.role?.kind === 'lead' || wd && fl?.held(wd)) return null;
    const must = fl && (!this.role || this.role.kind === 'guard') ? [fl.stands[p.team]] : [];
    const at = post(c.guide, p.body, (x, z) => tr.at(p.team, x, z), must, (x, z) => !c.crowded(p, x, z), c.rnd);
    if (!at) return null;
    return { kind: 'hold', legs: [at.node], spot: at.node, stay: G.ticks(this.r(1.5, 3)), face: at.yaw, end: 0, mate: 0, to: c.at(at.node), placed: false, post: true };
  }
  /** A new plan, by who they are and how things are going: what they like, what got them splatted, and what their teammates are already doing. */
  private think(p: Player): Plan {
    const { c } = this, m = c.m, t = this.temper, b = p.body, sn = p.marker.gun === G.SNIPER, d = this.deaths, n = d.length;
    const mates = c.mates(p), taken: Partial<Record<Kind, number>> = {}, held: Spot[] = [];
    for (const o of mates) {
      const q = isRobot(o.id) ? c.robot(o).plan : null;
      if (q) { taken[q.kind] = (taken[q.kind] ?? 0) + 1; if (q.spot >= 0) held.push(c.at(q.spot)); }
    }
    const burnt = n >= 2 && Math.hypot(d[n - 1].x - d[n - 2].x, d[n - 1].z - d[n - 2].z) < 10 ? d[n - 1].kind : null;
    // Picked off twice from afar by the same one, they go round to them; and anywhere to hold is out of sight of whoever got them last from afar.
    const nest = n >= 2 && d[n - 1].by && d[n - 1].by === d[n - 2].by && d[n - 1].far > NEST && d[n - 2].far > NEST && !d[n - 1].met ? d[n - 1] : null, eye = n && d[n - 1].far > NEST ? d[n - 1].from : null;
    if (nest) nest.met = true;
    const w = weigh(t, this.mood, { teams: m.teams, hill: m.onHill, flags: !!m.flags, sniper: sn, sentry: p.sentries > 0, dare: this.daring(p), mate: mates.length > 0, burnt, taken });
    // Even someone set in their ways tries something else now and then.
    if (this.plan) w[this.plan.kind] *= 0.6;
    let kind = choose(w, c.rnd);
    if (nest && !sn && !m.onHill && !m.flags) kind = 'flank';
    // A part in their side's raid comes first.
    const role = this.role;
    if (role) kind = role.kind === 'lead' ? 'raid' : role.kind === 'escort' ? 'mate' : 'guard';
    // A sentry on the hill modes is for covering the hill.
    if (p.sentries && m.onHill && m.ticks >= this.mull - G.ticks(10)) kind = 'watch';
    const to = nest?.from && kind === 'flank' ? nest.from : this.front(p), pl: Plan = { kind, legs: [], spot: -1, stay: G.ticks(this.r(0.3, 1.5)), face: null, end: 0, mate: 0, to, placed: false };
    const hold = () => G.ticks(Math.min(HOLD, this.r(3, 9) * (0.5 + t.patient) * (sn ? 1.4 : 1)));
    if (kind === 'push') pl.legs = [c.node(to)];
    else if (kind === 'flank') { const via = flank(c.guide!, b, to, this.chance(0.5) ? 1 : -1, c.rnd); pl.legs = via >= 0 ? [via, c.node(to)] : [c.node(to)]; }
    else if (kind === 'hold') {
      const sides = m.teams && !m.onHill && !m.flags ? { home: camp(m.world, p.team), away: camp(m.world, 1 - p.team) } : undefined;
      for (let i = 0; i < 3; i++) { pl.spot = perch(c.guide!, b, to, t, sn, [...d, ...held], c.rnd, sides); if (!eye || !sees(m.world, eye.x, eye.y + 1.6, eye.z, c.at(pl.spot).x, c.at(pl.spot).y + 1.2, c.at(pl.spot).z)) break; }
      pl.legs = [pl.spot]; pl.stay = hold();
    }
    else if (kind === 'watch') { pl.spot = overlook(c.guide!, p.sentries > 0 ? (x, z) => !c.crowded(p, x, z) : null, c.rnd); if (pl.spot >= 0) { pl.legs = [pl.spot]; pl.stay = hold(); } else { pl.kind = 'hill'; pl.end = m.ticks + G.ticks(this.r(20, 45)); } }
    else if (kind === 'raid') {
      // The long way round as often as straight there. Leading it, whichever way their side has lately seen the fewest of the other side, as a fight on the way there is the end of it.
      const at = m.flags!.list[1 - p.team], tr = c.traffic;
      let via = this.chance(0.5) ? flank(c.guide!, b, at, this.chance(0.5) ? 1 : -1, c.rnd) : -1;
      if (role?.kind === 'lead' && tr && Math.hypot(at.x - b.x, at.z - b.z) > 40) {
        const busy = (s: Spot) => tr.near(p.team, s.x, s.z, 24) * this.r(0.8, 1.25);
        // Straight through the middle is where everyone meets, so only if it is clearly the quieter way.
        let least = busy({ x: (b.x + at.x) / 2, y: 0, z: (b.z + at.z) / 2 }) * 1.5 + 3;
        via = -1;
        for (const side of [1, -1]) { const v = flank(c.guide!, b, at, side, c.rnd); if (v >= 0 && v !== via) { const s = busy(c.at(v)); if (s < least) { least = s; via = v; } } }
      }
      pl.end = m.ticks + G.ticks(this.r(20, 45)); pl.legs = via >= 0 ? [via, c.node(at)] : [c.node(at)]; pl.stay = 0;
      if (via >= 0) pl.via = c.at(via);
    } else if (kind === 'guard') {
      const s = m.flags!.stands[p.team], a = this.r(0, 6.283), d = this.r(3, 9);
      pl.spot = c.node({ x: s.x + Math.cos(a) * d, y: s.y, z: s.z + Math.sin(a) * d }); pl.legs = [pl.spot]; pl.stay = hold(); pl.to = camp(m.world, 1 - p.team);
    } else if (kind === 'hill') pl.end = m.ticks + G.ticks(this.r(20, 45));
    else if (kind === 'mate') {
      // The nearest, and a person rather than a robot.
      let near = Infinity;
      for (const o of mates) { const dd = Math.hypot(o.body.x - b.x, o.body.z - b.z) * (isRobot(o.id) ? 1 : 0.6); if (dd < near) { near = dd; pl.mate = o.id; } }
      pl.end = m.ticks + G.ticks(this.r(10, 25));
      if (role?.kind === 'escort') { pl.mate = role.with; pl.end = m.ticks + G.ticks(120); }
    } else { pl.legs = [c.somewhere(b)]; pl.stay = this.chance(0.3 + 0.3 * t.patient) ? G.ticks(this.r(0.3, 1.2)) : 0; }
    return pl;
  }
  /** Takes up whatever part the crew now gives them, dropping what they were about for it. */
  private cast(p: Player) {
    const r = this.c.role(p), was = this.role;
    if (r?.kind === was?.kind && r?.with === was?.with) return;
    this.role = r;
    if (!this.plan) return;
    // Going with someone else now, they carry on as they were, only with them.
    if (r && r.kind === was?.kind) { if (this.plan.kind === 'mate') this.plan.mate = r.with; return; }
    // Something else to do: they think what while still on the move, rather than stop where they are.
    this.plan = null; this.loiter = 0;
    if (!this.foe && !this.errand && this.feet && this.c.guide) this.feet.redirect(this.next(p));
  }
  /**
   * Looks to the flags: home with theirs, after one that has just been dropped, or after whoever has their own. Everyone is shown where the flags are.
   * Their own flag taken, nearly everyone goes after it: all but whoever is about to take the other side's or is keeping alive whoever has it.
   */
  private duty(p: Player) {
    const { c } = this, fl = c.m.flags!, b = p.body, own = fl.list[p.team], theirs = fl.list[1 - p.team];
    const far = (s: Spot) => Math.hypot(s.x - b.x, s.z - b.z), near = (s: Spot) => !c.mates(p).some(o => Math.hypot(o.body.x - s.x, o.body.z - s.z) < far(s));
    const go = (what: string, { x, y, z }: Spot) => ({ what, to: { x, y, z } });
    const r = this.role, wd = this.ward(), busy = r?.kind === 'lead' && far(own) >= 25 || !!wd && fl.held(wd);
    // After whoever has their flag go those nearest them, most of the side but not all, so that their own raid goes on.
    const hunters = c.mates(p).filter(o => isRobot(o.id) && c.robot(o).role?.kind !== 'lead'), nearer = hunters.filter(o => Math.hypot(o.body.x - own.x, o.body.z - own.z) < far(own)).length;
    const hunt = far(own) < 25 || nearer < Math.ceil((hunters.length + 1) * CHASE);
    if (theirs.by === p.id) this.errand = own.state === 'dropped' ? go('fetch', own) : own.state === 'home' ? go('home', fl.stands[p.team]) : go('wait', fl.stands[p.team]);
    else if (own.state === 'dropped' && (far(own) < 30 || near(own))) this.errand = go('fetch', own);
    else if (own.state === 'carried' && !busy && hunt) this.errand = go('chase', this.cut(p, own, fl.stands[1 - p.team]));
    else if (theirs.state === 'dropped' && (far(theirs) < 15 || near(theirs))) this.errand = go('grab', theirs);
    else if (theirs.state === 'home' && (r?.kind === 'lead' && far(theirs) < 30 || (this.plan?.kind === 'raid' || r?.kind === 'escort') && far(theirs) < 12)) this.errand = go('grab', theirs);
  }
  /** Where to run to catch whoever has their flag at `at`, going home to `home`: straight at them when close, otherwise ahead of them on their way, to meet them. */
  private cut(p: Player, at: Spot, home: Spot): Spot {
    const b = p.body, d = Math.hypot(at.x - b.x, at.z - b.z), l = Math.hypot(home.x - at.x, home.z - at.z);
    if (d < 20 || l < 1) return at;
    const k = clamp(0.5 * d / l, 0, 0.8);
    return { x: at.x + (home.x - at.x) * k, y: at.y, z: at.z + (home.z - at.z) * k };
  }
  /** In Elimination, into the ring before it closes on them: once it will reach them or the way in from where they are soon, to somewhere well inside where it will be by then. Once on their way they keep on until well in, and a place already chosen does while it is still well inside. */
  private squeeze(p: Player, was: { what: string; to: Spot } | null) {
    const c = this.c, m = c.m, q = m.ring!, b = p.body, soon = radiusOf(q, m.phase.left * TICK - SOON), on = was?.what === 'ring';
    if (c.outward(b) < (on ? soon * 0.75 - 4 : soon - 4)) return;
    if (on && c.outward(was.to) < soon * 0.7) { this.errand = was; return; }
    this.errand = { what: 'ring', to: c.at(c.inward(b, soon * this.r(0.2, 0.5))) };
  }
  private off(was: { what: string; to: Spot } | null) {
    const e = this.errand;
    // Off at once on something new, and again when whoever they are after has got away from where they were headed, without stopping to think which way.
    if (e && (!was || was.what !== e.what || Math.hypot(was.to.x - e.to.x, was.to.z - e.to.z) > 6)) { if (this.feet && this.c.guide) this.feet.redirect(this.c.node(e.to)); this.loiter = 0; this.rumour = null; }
    else if (e && was && !this.feet?.idle) e.to = was.to;
  }
  /** Where the other side is likely to be: where they were seen or heard lately, else their side of the field, or the hill. In a battle between sides, never their way in, as camping there is no game. */
  private front(p: Player): Spot {
    const { c } = this, m = c.m, them = m.teams && !m.onHill && !m.flags ? camp(m.world, 1 - p.team) : null;
    const fresh = this.intel.filter(s => m.ticks - s.at < G.ticks(25) && !(them && Math.hypot(s.x - them.x, s.z - them.z) < SPAWN));
    if (fresh.length && this.chance(0.8)) return this.short(them, fresh[fresh.length - 1 - Math.floor(c.rnd() ** 2 * fresh.length)]);
    if (m.onHill) return m.world.zone;
    // Where the flag is now, not the flag itself, which goes about with whoever has it.
    if (m.flags) { const { x, y, z } = m.flags.list[1 - p.team]; return { x, y, z }; }
    if (m.teams) { const s = camp(m.world, 1 - p.team), f = this.r(0.35, 0.75); return this.short(them, { x: s.x * f + this.r(-6, 6), y: 0, z: s.z * f + this.r(-6, 6) }); }
    return c.at(c.somewhere(p.body));
  }
  /** Somewhere no nearer the other side's way in than SPAWN, back towards the middle if need be. */
  private short(them: Spot | null, s: Spot): Spot {
    if (!them) return s;
    const d = Math.hypot(s.x - them.x, s.z - them.z), l = Math.hypot(them.x, them.z);
    if (d >= SPAWN || l < SPAWN) return s;
    return { x: them.x * (1 - SPAWN / l), y: s.y, z: them.z * (1 - SPAWN / l) };
  }
  /** A few steps behind a teammate and to one side, watching the way they aren't. */
  private follow(p: Player, pl: Plan): number {
    const { c } = this, o = c.m.find(pl.mate);
    if (!o?.alive) return -1;
    const q = o.body, s = this.id % 2 ? 2 : -2, n = c.guide!.nav, esc = this.role?.kind === 'escort' && this.role.with === o.id, fl = c.m.flags;
    // Far from someone bringing a flag home, they make for the way home ahead of them, to meet them on it, rather than trail behind.
    if (esc && fl?.held(o)) {
      const h = fl.stands[o.team], b = p.body, l = Math.hypot(h.x - q.x, h.z - q.z), k = Math.min(1, 20 / Math.max(l, 1)), x = q.x + (h.x - q.x) * k, z = q.z + (h.z - q.z) * k;
      if (Math.hypot(q.x - b.x, q.z - b.z) > 15) { this.loiter = 0; pl.face = toward(b, q); return c.node({ x, y: q.y, z }); }
    }
    // Escorting, a little ahead of the way they are going and to one side, watching outwards; otherwise a few steps behind, watching the way they aren't.
    const a = esc && Math.hypot(q.vx, q.vz) > 1 ? Math.atan2(-q.vx, -q.vz) + Math.PI : o.yaw, back = esc ? -3.5 : 3;
    const i = nodeAt(n, q.x + Math.sin(a) * back + Math.cos(a) * s, q.y, q.z + Math.cos(a) * back - Math.sin(a) * s, 2);
    pl.face = esc ? a + Math.PI - Math.sign(s) * 0.6 : a - Math.sign(s) * 0.9;
    // They stop with them, but keep up while they are on the move.
    const to = i >= 0 && c.guide!.good[i] ? i : c.node(q), b = p.body;
    this.loiter = Math.hypot(q.vx, q.vz) < 1 && Math.hypot(n.x[to] - b.x, n.z[to] - b.z) < 3 ? G.ticks(this.r(0.3, 1.2)) : 0;
    return to;
  }
  private push(f: Feet) { f.stop(); this.rumour = null; this.loiter = 0; this.shake = 30; this.side = this.r(-1, 1); this.glanceYaw = this.hand.yaw + this.r(-Math.PI, Math.PI); }
  /** Along the way ahead, or null when not going anywhere. */
  private heading(p: Player, f: Feet): number | null {
    const b = p.body;
    for (const w of f.ways.slice(0, 6)) if (Math.hypot(w.x - b.x, w.z - b.z) > 1.2) return toward(b, w);
    return f.ways.length || this.shake ? this.hand.yaw : null;
  }
}

/** A side's raid: who leads it, who goes with them, and who stays to guard, and when that was dealt. */
type Squad = { lead: number; escorts: number[]; guards: number[]; at: number };

/** Every robot in a match, and what they share. */
export class Crew {
  readonly m: PaintballMatch;
  readonly rnd: () => number;
  /** The match's skill, before each robot's temper. */
  readonly skill: Skill;
  guide: Guide | null = null;
  /** Where each side has lately noticed the other. */
  traffic: Traffic | null = null;
  /** The gun each robot takes, whatever its temper, for sim.ts to compare guns fairly. Real matches leave it unset. */
  arms: ((p: Player) => G.Gun) | null = null;
  private robots = new Map<number, Robot>();
  private search: { it: Generator<void, Way[] | null>; r: Robot; node: number; life: number } | null = null;
  /** In Elimination, how far out the way in to the ring's middle goes from each node, worked out a bit at a time once the map is learnt. */
  private ways: { it: Generator<void, Float32Array> | null; out: Float32Array | null } = { it: null, out: null };
  private space: Scratch | null = null;
  private turn = 0;
  /** Shouts on their way to teammates: who hears, when, and where the foe was. */
  private calls: { to: number; at: number; s: Spot }[] = [];
  constructor(m: PaintballMatch, rnd: () => number) { this.m = m; this.rnd = rnd; this.skill = SKILLS[m.settings.skill] ?? SKILLS[1]; }
  /** The robot playing in a seat, made the first time it is asked for. */
  robot(p: Player) { let r = this.robots.get(p.id); if (!r) this.robots.set(p.id, r = new Robot(this, p.id, p.team)); return r; }
  /** Each side's robots' knack so far. */
  private knacks = [0, 0];
  /** A robot's knack, turned about if it would put its side further ahead of the other in knack, so neither side's robots are much better than the other's. */
  even(team: number, k: number): number {
    if (!this.m.teams || team < 0 || team > 1) return k;
    if ((this.knacks[team] - this.knacks[1 - team]) * k > 0) k = -k;
    this.knacks[team] += k;
    return k;
  }
  steps(p: Player): Step[] { const r = this.robot(p), k = r.tick(p); return [{ seq: ++r.seq, k }]; }
  /** Robots on `p`'s side within a shout hear a moment later where `o` is. */
  call(p: Player, o: Player) {
    for (const q of this.mates(p)) if (isRobot(q.id) && Math.hypot(q.body.x - p.body.x, q.body.z - p.body.z) < SHOUT) this.calls.push({ to: q.id, at: this.m.ticks + G.ticks(0.4 + this.rnd() * 0.8), s: { x: o.body.x, y: o.body.y, z: o.body.z } });
  }
  /** Robots on `p`'s side within earshot of their splat hear a moment later where it came from. */
  warn(p: Player, o: Player) {
    for (const q of this.mates(p)) if (isRobot(q.id) && Math.hypot(q.body.x - p.body.x, q.body.z - p.body.z) < WARN) this.calls.push({ to: q.id, at: this.m.ticks + G.ticks(0.4 + this.rnd() * 0.8), s: { x: o.body.x, y: o.body.y, z: o.body.z } });
  }
  /** Styles for robots yet to come, dealt like cards so that a match has a mix of them rather than four of a kind. */
  private deck: Style[] = [];
  deal(): Style {
    if (!this.deck.length) { this.deck = [...STYLES]; for (let i = this.deck.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]]; } }
    return this.deck.pop()!;
  }
  /** The sort of player a robot is, once it has played. */
  style(p: Player) { return this.robots.get(p.id)?.temper.style; }
  /** What a robot that has played is like and about, for the match's journal. */
  about(p: Player) { return this.robots.get(p.id); }
  hear(o: Player) {
    for (const p of this.m.players) if (isRobot(p.id) && p !== o && p.alive && !(this.m.teams && p.team === o.team) && Math.hypot(p.body.x - o.body.x, p.body.y - o.body.y, p.body.z - o.body.z) < EARSHOT) this.robot(p).hear(p, o.body);
  }
  /** Paint from the other side landing within a couple of metres, or stopped by a shield or a base, fired from `from`. Whoever already felt it go past, in `felt`, doesn't feel it again. */
  paint(at: [number, number, number], by: Player | undefined, from: Spot & { sentry?: boolean }, felt: readonly number[] = []) {
    if (!by) return;
    for (const p of this.m.players) if (isRobot(p.id) && p.alive && p !== by && !felt.includes(p.id) && !(this.m.teams && by.team === p.team) && Math.hypot(p.body.x - at[0], p.body.y + 1 - at[1], p.body.z - at[2]) < NEAR) this.robot(p).hit(p, by, from);
  }
  /** Paint from the other side going past their head this tick, from `a` to `e`, fired from `from`: a near miss is felt as one that lands close. Each feels a ball once, and `felt` keeps who has. */
  pass(a: Spot, e: Spot, by: Player | undefined, from: Spot & { sentry?: boolean }, felt: number[]) {
    if (!by) return;
    const dx = e.x - a.x, dy = e.y - a.y, dz = e.z - a.z, l = dx * dx + dy * dy + dz * dz || 1;
    for (const p of this.m.players) {
      if (!isRobot(p.id) || !p.alive || p === by || felt.includes(p.id) || this.m.teams && by.team === p.team) continue;
      const b = p.body, y = eyeOf(b), f = clamp(((b.x - a.x) * dx + (y - a.y) * dy + (b.z - a.z) * dz) / l, 0, 1);
      if (Math.hypot(a.x + dx * f - b.x, a.y + dy * f - y, a.z + dz * f - b.z) < PASS) { felt.push(p.id); this.robot(p).hit(p, by, from); }
    }
  }
  /** Whether a sentry put down now facing `yaw` would be allowed: room and floor, and not too near another of their side's or a base they are kept out of. */
  room(p: Player, yaw: number) { const s = placeFor(this.m.world, p.body, yaw); return !!s && !this.crowded(p, s.x, s.z); }
  crowded(p: Player, x: number, z: number) { return !!crowded(this.m.world, p.team, x, z, this.m.sentries.filter(o => o.by === p.id || this.m.teams && this.m.find(o.by)?.team === p.team)); }
  /** Teammates still in. */
  mates(p: Player) { return this.m.teams ? this.m.players.filter(o => o !== p && o.alive && o.team === p.team) : []; }
  at(i: number): Spot { const n = this.guide!.nav; return { x: n.x[i], y: n.y[i], z: n.z[i] }; }
  /** Each side's raid in Capture the Flag, dealt again every second or so. */
  private squads: (Squad | null)[] = [null, null];
  /** A robot's part in its side's raid, or null if it may do as it likes. */
  role(p: Player): Role | null {
    const m = this.m;
    if (!m.flags || !m.teams || p.team < 0 || p.team > 1) return null;
    let s = this.squads[p.team];
    if (!s || m.ticks - s.at >= G.ticks(1) || !m.find(s.lead)?.alive) s = this.squads[p.team] = this.squad(p.team as 0 | 1, s);
    return p.id === s.lead ? { kind: 'lead', with: 0 } : s.escorts.includes(p.id) ? { kind: 'escort', with: s.lead } : s.guards.includes(p.id) ? { kind: 'guard', with: 0 } : null;
  }
  /**
   * Who does what. Whoever has the other side's flag, person or robot, is the one the rest go with, and nearly all of them do. Otherwise a robot goes for it: one of those that went with the last if any are left, else the one nearest the flag with teammates about it,
   * and a few go with it, most of the side once it is two captures behind. A few nearest home stay to guard it, just the one once behind. Those already at something keep at it, so nobody is sent this way and that.
   */
  private squad(team: 0 | 1, was: Squad | null): Squad {
    const m = this.m, fl = m.flags!, theirs = fl.list[1 - team], stand = fl.stands[team];
    const bots = m.players.filter(o => o.alive && o.team === team && isRobot(o.id)), far = (o: Player, s: Spot) => Math.hypot(o.body.x - s.x, o.body.z - s.z);
    const keep = (l: number[] | undefined, by: (o: Player) => number, n: number, not: number[]) => {
      const free = bots.filter(o => !not.includes(o.id));
      const kept = free.filter(o => l?.includes(o.id)).slice(0, n), rest = free.filter(o => !kept.includes(o)).sort((p, q) => by(p) - by(q));
      return [...kept, ...rest.slice(0, n - kept.length)].map(o => o.id);
    };
    const held = theirs.state === 'carried' ? m.find(theirs.by) : undefined;
    let lead = held?.alive && held.team === team ? held : undefined;
    if (!lead) {
      const old = was && m.find(was.lead);
      lead = old?.alive && old.team === team && isRobot(old.id) ? old : undefined;
    }
    // The one leading it out, whoever was going with them nearest the flag takes over, so the raid goes on from where it got to.
    if (!lead && was) lead = bots.filter(o => was.escorts.includes(o.id)).sort((p, q) => far(p, theirs) - far(q, theirs))[0];
    if (!lead && bots.length) {
      const score = (o: Player) => bots.filter(q => q !== o && far(q, o.body) < 15).length * 10 - far(o, theirs);
      lead = bots.reduce((a, o) => score(o) > score(a) ? o : a);
    }
    if (!lead) return { lead: 0, escorts: [], guards: [], at: m.ticks };
    // How many guard goes by the whole side, people too and whoever is out just now, so that a splat doesn't send everyone this way and that, but only robots are sent.
    // Whoever was going with the last one goes on with the next.
    const n = bots.length, all = m.players.filter(o => o.team === team), size = all.length, many = all.filter(o => isRobot(o.id)).length;
    // Two captures behind, guarding what they have lost already counts for less than getting one back, so most go.
    const behind = m.tally[1 - team] - m.tally[team] >= BEHIND;
    const guards = keep(was?.guards, o => far(o, stand), size >= 4 ? (held || behind ? 1 : Math.round(size / 4)) : 0, [lead.id]);
    const escorts = keep(was?.escorts, o => far(o, lead.body), held ? n : clamp(Math.round(many * (behind ? 0.7 : 0.45)), 1, behind ? 8 : 5), [lead.id, ...guards]);
    return { lead: lead.id, escorts, guards, at: m.ticks };
  }
  /** A place on the hill. */
  hill(): number {
    const g = this.guide!, z = this.m.world.zone, i = nodeAt(g.nav, z.x + (this.rnd() - 0.5) * (z.w - 1), z.y, z.z + (this.rnd() - 0.5) * (z.d - 1));
    return i >= 0 && g.good[i] ? i : this.node(z);
  }
  node(s: Spot): number {
    const n = this.guide!.nav, w = n.world, x = clamp(s.x, 1 - w.w / 2, w.w / 2 - 1), z = clamp(s.z, 1 - w.d / 2, w.d / 2 - 1);
    let i = nodeAt(n, x, s.y, z);
    // Somewhere only roughly known is on the ground, however high that is.
    if (i < 0) i = nodeAt(n, x, lieAt(w, x, z), z);
    // Up in the air, it is whatever is below.
    if (i < 0) { const floor = cast(w, x, s.y, z, 0, -1, 0, 40); if (floor) i = nodeAt(n, x, floor.y, z); }
    return i >= 0 && this.guide!.good[i] ? i : this.any();
  }
  private any() { const g = this.guide!, u = this.rnd(), l = u < 0.22 && g.under.length ? g.under : u < 0.5 && g.up.length ? g.up : g.ground; return l[Math.floor(this.rnd() * l.length)]; }
  /** In Elimination, the furthest from the ring's middle a way in to it goes from a node or a place: as the crow flies until that is worked out, or for somewhere with no node. */
  outward(s: number | Spot): number {
    const q = this.m.ring!, n = this.guide!.nav, i = typeof s === 'number' ? s : nodeAt(n, s.x, s.y, s.z), out = this.ways.out;
    const far = i >= 0 ? Math.hypot(n.x[i] - q.x, n.z[i] - q.z) : Math.hypot((s as Spot).x - q.x, (s as Spot).z - q.z);
    return out && i >= 0 ? Math.max(far, out[i]) : far;
  }
  /** In Elimination, somewhere within `r` of the ring's middle with the way in from it within `r` too: about where `b` would be brought in straight towards the middle, or nearer the middle failing that. */
  inward(b: Spot, r: number): number {
    const q = this.m.ring!, g = this.guide!, n = g.nav, d = Math.max(1, Math.hypot(b.x - q.x, b.z - q.z)), k = Math.min(1, r / d), x = q.x + (b.x - q.x) * k, z = q.z + (b.z - q.z) * k;
    for (let t = 0; t < 48; t++) {
      const u = t / 48, a = this.rnd() * 6.283, s = t ? (2 + r * 0.4) * this.rnd() * (1 - u) : 0, px = x + (q.x - x) * u + Math.cos(a) * s, pz = z + (q.z - z) * u + Math.sin(a) * s;
      const [s0, s1] = columnAt(n, px, pz);
      let best = -1;
      for (let i = s0; i < s1; i++) if (g.good[i] && !n.off[i] && !n.low[i] && !n.wet[i] && this.outward(i) < r && (best < 0 || Math.abs(n.y[i] - b.y) < Math.abs(n.y[best] - b.y))) best = i;
      if (best >= 0) return best;
    }
    return this.node({ x: q.x, y: lieAt(this.m.world, q.x, q.z), z: q.z });
  }
  /** Somewhere to wander to, not too near, or a place on the hill. */
  somewhere(b: Body): number {
    const g = this.guide!, n = g.nav, z = this.m.world.zone;
    if (this.m.onHill && this.rnd() < 0.8) { const i = nodeAt(n, z.x + (this.rnd() - 0.5) * (z.w - 1), z.y, z.z + (this.rnd() - 0.5) * (z.d - 1)); if (i >= 0 && g.good[i]) return i; }
    let best = this.any();
    for (let i = 0; i < 6 && Math.hypot(n.x[best] - b.x, n.z[best] - b.z) < 12; i++) best = this.any();
    return best;
  }
  /** Somewhere close that can't be seen from an eye at `from`, or -1. */
  cover(p: Player, from: Spot): number {
    const g = this.guide!, b = p.body;
    for (let i = 0; i < 8; i++) {
      const a = this.rnd() * 6.283, d = 2 + this.rnd() * 5, n = nodeAt(g.nav, b.x + Math.cos(a) * d, b.y, b.z + Math.sin(a) * d, 0.8);
      if (n >= 0 && g.good[n] && Math.abs(g.nav.y[n] - b.y) < 1.5 && !sees(this.m.world, from.x, from.y, from.z, g.nav.x[n], g.nav.y[n] + 1, g.nav.z[n])) return n;
    }
    return -1;
  }
  /** Whether there is room and floor a step that way. */
  floor(b: Body, x: number, z: number) {
    const l = Math.hypot(x, z);
    if (l < 0.05) return true;
    const px = b.x + x / l * 0.7, pz = b.z + z / l * 0.7;
    return fits(this.m.world, px, b.y + 0.56, pz, G.LOW) && !fits(this.m.world, px, b.y - 0.7, pz, 0.6);
  }
  tick() {
    const m = this.m;
    if (this.calls.length) this.calls = this.calls.filter(c => { if (c.at > m.ticks) return true; const q = m.find(c.to); if (q?.alive && isRobot(q.id) && m.phase.is('play')) this.robot(q).told(q, c.s); return false; });
    // Not learnt before the countdown, the map is learnt in bigger pieces during it.
    if (!this.guide) { this.guide = guideOf(m.world, m.phase.is('ready') ? READY : LEARN); return; }
    this.traffic ??= new Traffic(m.world.w, m.world.d);
    if (m.ticks % G.ticks(0.5) === 0) this.traffic.fade();
    if (m.ring && !this.ways.out) {
      this.ways.it ??= outwardSteps(this.guide.nav, m.ring.x, m.ring.z);
      const end = performance.now() + LEARN;
      for (let i = 0; i < 40 && performance.now() < end; i++) { const r = this.ways.it.next(); if (r.done) { this.ways = { it: null, out: r.value }; break; } }
    }
    const end = performance.now() + SEEK;
    let left = isLarge(m.world) ? 60 : 12;
    do {
      if (!this.search) {
        const list = m.seats.robots.filter(p => p.alive);
        let who: Player | undefined, r: Robot | undefined;
        for (let i = 0; i < list.length; i++) { const p = list[++this.turn % list.length], q = this.robot(p); if (q.feet && q.feet.wanted >= 0) { who = p; r = q; break; } }
        if (!who || !r) return;
        const b = who.body, node = r.feet!.wanted, g = this.guide, n = g.nav;
        this.space ??= scratch(n);
        // Nowhere to stand, as halfway up a ladder, they look from somewhere a little further off they can be sent. Somewhere that can't be got to and back from isn't looked for.
        let from = nodeAt(n, b.x, b.y, b.z);
        if (from < 0) from = nodeAt(n, b.x, b.y, b.z, 2.5, g.good);
        if (from < 0 || !g.good[node]) { r.feet!.found(b, node, null); continue; }
        // In Elimination, ways keep inside where the ring will soon be where they can.
        const q = m.ring, keep = q ? { x: q.x, z: q.z, r: radiusOf(q, m.phase.left * TICK - SOON) } : null;
        this.search = { it: pathSteps(n, from, node, this.space, who.body.side, MOST, keep), r, node, life: who.life };
      }
      const s = this.search, q = s.it.next();
      if (!q.done) continue;
      const p = m.find(s.r.id);
      if (p && p.life === s.life) s.r.feet!.found(p.body, s.node, q.value);
      this.search = null;
    } while (--left > 0 && performance.now() < end);
  }
}
