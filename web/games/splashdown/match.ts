import type { ServerContext } from '../../kit/game.ts';
import { clamp, lerp, shuffle } from '../../kit/math.ts';
import { isRobot } from '../../kit/robots.ts';
import { TICK } from '../../shared/protocol.ts';
import { fixed } from '../../shared/delta.ts';
import { PaintballMatch, type Player, type Seen } from '../paintball/match.ts';
import type { Step } from '../paintball/inbox.ts';
import { guideOf } from '../paintball/nav.ts';
import { fieldFor, inRing } from '../paintball/ring.ts';
import * as P from '../paintball/physics.ts';
import * as K from '../paintball/protocol.ts';
import * as G from '../paintball/rules.ts';
import { lieAt, sees, type World, AFLOAT, sunk } from '../paintball/world.ts';
import './sound/music.ts';
import { board, heightOver, step, type Jumper } from './drop.ts';
import { arms } from './arms/arms.ts';
import { soaking, type Soaking } from './soak/server.ts';
import { suits } from './arms/guns.ts';
import { POCKET_KINDS, hasRoom, kindsOf, manyOf, pocket, settle, taken } from './arms/pocket.ts';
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
import { plainly, type Host, type Part } from './parts.ts';
import { pick as pickSky, skies } from './skies/skies.ts';
import { leavesOf } from './steeds/ground.ts';
import { steeds } from './steeds/steeds.ts';
import { steer } from './pilot.ts';
import { BEYOND, LIP, PACE, STANDS, flightOver, headingOf, ticksOf, type Flight } from './flight.ts';
import { GUN_OF, KINDS, LOAD, POCKET, ROBOT, SLOTS, WORN, deal, gunWith, inAll, isGold, isPocketed, isWorn, kindOf, most, roundsOf, weightOf, type Find, type Kind, type Pocketed, hideKeys } from './gear.ts';
import { island, isIsland } from './island.ts';
import { LOOT, PLACES } from './places.ts';
import { closingRing } from './closing.ts';
import { Roam } from './roam.ts';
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
import { USE_ELSE, USE_FIND, type Chute, type Own, type View } from './protocol.ts';
import * as R from './rules.ts';
import { kindIn } from './slots.ts';

/** The most dropped things kept, oldest gone first. */
const LITTER = 120;
/** How far off robots notice finds, in metres, how far with no paint left, and how far from the plane's line they pick somewhere to land. */
const NOTICE = 80, DRY = 160, STRAY = 190;
/** Ticks for which a robot thinks no more of something it could not get to. */
const FORGET = 90 / TICK;
/** A number for where something lies, never 0. */
const markOf = ([x, , z]: readonly [number, number, number]) => 1 + Math.round((x + 500) * 10) * 10000 + Math.round((z + 500) * 10);
/** Far enough from the other side's robots to land, in metres. */
const SPREAD = 110;
/** Static 2D spatial index over LOOT so proximity lookups don't scan all 318 spots. */
const LOOT_CELL = 16;
const LOOT_GRID = (() => {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, , z] of LOOT) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const nx = Math.max(1, Math.floor((x1 - x0) / LOOT_CELL) + 1), nz = Math.max(1, Math.floor((z1 - z0) / LOOT_CELL) + 1);
  const cells: (number[] | undefined)[] = new Array(nx * nz);
  for (let i = 0; i < LOOT.length; i++) {
    const cx = Math.floor((LOOT[i][0] - x0) / LOOT_CELL), cz = Math.floor((LOOT[i][2] - z0) / LOOT_CELL), c = cz * nx + cx;
    const a = cells[c]; if (a) a.push(i); else cells[c] = [i];
  }
  return { x0, z0, nx, nz, cells };
})();
type Spot = { x: number; y: number; z: number };
type Aim = { to: Spot; /** Ticks aloft at which they leave the plane. */ at: number };

/** The same settings in Paintball's words, whatever the host changes on the way. */
const translated = (ctx: ServerContext<R.Settings>): ServerContext<G.Settings> => Object.create(ctx, { settings: { get: () => R.asPaintball(ctx.settings) } });

/** A world that is this match's alone, for what stands about in it only this time. */
const ownOf = (w: World): World => (w.under ? w : { ...w, under: w });

export class Splashdown extends PaintballMatch {
  readonly flight: Flight;
  /** What is different today: one of DAYS. */
  readonly day: number;
  readonly loot: number[];
  dropped: Find[] = [];
  /** Canopies on the ground, where each came down. They stay all match. */
  readonly chutes: Chute[] = [];
  readonly smocks = new Set<number>();
  /** Which of STANDS each person started from. */
  private readonly stands = new Map<number, number>();
  private readonly roams = new Roam();
  /** Where each robot means to come down. */
  private aims = new Map<number, Aim>();
  /** What each robot is set on picking up, by markOf, until when it tries, and what it has given up on, with when it may think of it again. */
  private readonly minds = new Map<number, { at: number; idx: number; till: number; not: Map<number, number> }>();
  /** The island with this match's own things standing about on it, for whatever keeps people out of them. */
  private readonly land: World;
  private readonly long: number;
  private finds = 0;
  /** The last thing each person picked up. */
  private got = new Map<number, NonNullable<Own['got']>>();
  /** What a press of G would go to for each person, as `Own.use` tells them, looked into every few ticks. */
  private readonly meant = new Map<number, string>();
  /** Set once everything here is, as Paintball's own constructor places everyone first. */
  private aloft = 0;
  private since = 0;
  private readonly ready: boolean;
  /** Asked in this order whenever only one of them can answer. */
  readonly parts: readonly Part[];
  private readonly town: ReturnType<typeof visitors>;
  private readonly dressed: ReturnType<typeof dress>;
  private readonly clothes: Wardrobe;
  private readonly soak: Soaking;
  /** Whichever of them a ball last met. */
  private met: Part | null = null;
  /** Snapshot of `loot` for view() so unchanged views share the same array reference. */
  private lootView: number[] | null = null;
  /** Cached sight() for the current tick, and pre-filtered part hooks (re-synced if `parts` is spliced, e.g. by bare()). */
  private seenSight = 1;
  private partsLen = -1;
  private tickParts: Part[] = [];
  private movedParts: Part[] = [];
  private blocksParts: Part[] = [];
  private veilsParts: Part[] = [];
  private hidesParts: Part[] = [];
  private reachParts: Part[] = [];
  private liesParts: Part[] = [];
  private stepsParts: Part[] = [];
  private ownParts: Part[] = [];
  private sightParts: Part[] = [];
  private safeParts: Part[] = [];
  private questParts: Part[] = [];
  private heedParts: Part[] = [];

  /** Visitors only come to the island itself. */
  constructor(ctx: ServerContext<R.Settings>, rnd: () => number = Math.random, field: World = island(), town = isIsland(field) ? dealTown(rnd) : [], how?: number) {
    // Which sky it is comes first, as what the places are like goes by the season.
    const today = pickSky(ctx.settings.sky, rnd, ctx.music), states = how ?? (isIsland(field) ? dealDress(rnd, SKIES[today]) : 0);
    super(translated(ctx), undefined, rnd, { name: R.INFO.name, map: R.MAP, world: ownOf(withTown(withDress(fieldFor(field, G.ELIMINATION), states), town)), crowds: R.CROWDS, seats: G.MOST_LARGE, music: ['island', 'islandEnd'], ring: (w, rnd) => closingRing(w, ctx.settings.minutes * 60 * (1 - R.QUIET), rnd) });
    this.land = { ...this.world };
    this.flight = flightOver(field.w, field.d, rnd);
    this.long = ticksOf(this.flight);
    this.day = dayFor(ctx.settings.twist, rnd);
    const { swap } = DAYS[this.day];
    this.loot = hideKeys(stock(deal(LOOT.length, rnd), rnd).map(n => n && swap ? 1 + KINDS.indexOf(swap(KINDS[n - 1], rnd)) : n), marksOf(this.world, 'chest').filter(isGilded).length, rnd);
    const host = this.host();
    const sky = skies(host, today, ctx.settings.minutes * 60, ctx.music);
    if (sky.wind) this.flight.wind = sky.wind;
    // The toys find their places first, and what there is to do in the park keeps clear of them.
    const play = toys(host);
    const locals = folk(host, sky.view().sky, play.toys.map(({ x, z, k }) => ({ x, z, r: k.where[0].room + 1 })));
    const tunes = band(host, [...play.toys.map(({ x, z, k }) => ({ x, z, r: k.where[0].room })), ...statesOf(states).flatMap(s => s.finds.map(([x, , z]) => ({ x, z, r: 1 })))]);
    this.world.posts = this.land.posts = [...pylonsOf(this.land), ...postsOf(play.toys), ...locals.posts];
    // The craft are out before the animals to ride, which keep clear of them, but are asked after them.
    const craft = fleet(host);
    const about = play.toys.map(({ x, z, k }) => ({ x, z, room: k.where[0].room }));
    let wild: ReturnType<typeof wildlife>;
    let herd: ReturnType<typeof steeds>, plants: ReturnType<typeof forage>;
    const parts = [locals, railway(host, DAYS[this.day]), herd = steeds(host), craft, rides(host), chests(host, DAYS[this.day]), drops(host, DAYS[this.day]), diving(host), tools(host), coming(host), parklife(host, about), wild = wildlife(host), twist(host, this.day), this.town = visitors(host, town), this.dressed = dress(host, states), awards(host), gulls(host), this.clothes = wardrobe(host), play, sky, arms(host), plants = forage(host, SKIES[sky.view().sky![0]].season, wild.herds, about), ...tempest(host, sky), this.soak = soaking(host, this.smocks), tunes];
    // The balloons keep clear of all that, and whoever is in one gets out before anything else is asked.
    const up = balloons(host, sky.view().sky!, [...about, ...herd.all.map(({ at: { x, z } }) => ({ x, z, room: 2 })), ...plants.plants.map(({ x, z }) => ({ x, z, room: 1.5 })), ...tunes.posts.map(({ x, z }) => ({ x, z, room: 1.5 }))], wild.legend, parties(town).find(p => p.visitor.id === 'balloons')?.ground);
    const kept = [...about, ...statesOf(states).flatMap(s => s.finds.map(([x, , z]) => ({ x, z, room: 0 }))), ...plants.plants.map(({ x, z }) => ({ x, z, room: 1 })), ...wild.herds.herds.flatMap(({ den: d }) => (d ? [{ x: d.x, z: d.z, room: 3 }] : [])), ...tunes.posts.map(({ x, z }) => ({ x, z, room: 1.5 })), ...up.balloons.map(({ at: { x, z } }) => ({ x, z, room: 4 }))];
    const dug = hunt(host, isIsland(field) ? field : null, kept, locals);
    this.parts = [up, ...parts, dug];
    // The small animals that take to people find room among everything else, and are the last that G is for.
    this.parts = [...this.parts, pals(host, [...kept, ...herd.all.map(({ at: { x, z } }) => ({ x, z, room: 2.5 })), ...dug.caches.map(({ view: { cross: { x, z } } }) => ({ x, z, room: 1.5 })), ...dug.clues.map(({ x, z }) => ({ x, z, room: 1 }))], wild.herds)];
    // What paint lands on, now rather than when the first ball does, which would stop the match for everyone.
    this.primed();
    this.ready = true;
    const all = shuffle([...this.players], rnd);
    for (const p of all) this.takeOff(p);
    if (this.crew) { this.crew.arms = p => this.pick(p); this.crew.quest = p => { this.syncParts(); return this.heedParts.reduce<Spot | null>((to, q) => q.heed!(p, to), this.quest(p)); }; this.crew.keen = () => { const whole = ctx.settings.minutes * 60; return this.sight() * lerp(R.CALM, 1, clamp((1 - this.phase.left * TICK / whole - R.EARLY) / (R.BOLD - R.EARLY), 0, 1)); }; }
    this.syncParts();
    this.updateSight();
  }
  override input(id: number, i: Input) { if (i.a !== 'wear') return super.input(id, i); const p = this.find(id); if (p) this.clothes.wish(p, { hat: i.hat ?? -1, canopy: i.canopy ?? -1 }); }
  private host(): Host {
    // Inside its getters `this` is the host itself.
    const players = () => this.players, ticks = () => this.ticks, played = () => (this.phase.is('play') ? this.phase.t * TICK : 0), left = () => this.phase.left * TICK, lying = () => this.dropped, ring = () => this.ring!, over = () => this.phase.is('over'), sight = () => this.sight(), guide = () => this.crew?.guide ?? null;
    return {
      world: this.land, teams: this.teams, rnd: this.rnd, find: id => this.find(id),
      get players() { return players(); }, get ticks() { return ticks(); }, get played() { return played(); }, get left() { return left(); }, get lying() { return lying(); }, get ring() { return ring(); }, get over() { return over(); }, get sight() { return sight(); }, get guide() { return guide(); },
      inside: (x, z, seconds) => inRing(this.ring!, left() - seconds, x, z),
      lay: (kind, at, n) => this.lay(kind, at, n), wants: (p, f) => this.wants(p, { kind: f.kind, n: f.n ?? this.loaded(f.kind) }), disarm: p => this.disarm(p), wash: (wet, rough) => { this.wash(wet, rough); for (const q of this.parts) q.soaked?.(rough); }, surge: top => { this.world.surge = this.land.surge = top; }, nature: to => { Object.assign(this.world, to); Object.assign(this.land, to); }, drown: p => this.lose(p, 'sea'), hid: (p, from, o) => this.hides(o, p) || this.veils(from.x, from.y, from.z, o.body.x, o.body.y + 1.2, o.body.z), finds: () => this.lying(),
      sweep: covered => [...this.lying()].filter(f => covered(...f.p)).map(f => { f.take(); return { kind: f.kind, n: f.n, p: f.p }; }),
      reached: p => [...this.parts.flatMap(q => q.reach?.(p) ?? []), ...[...this.takes(p, true)].map(({ p: [x, y, z] }) => ({ x, y, z }))],
      loud: (p, far) => { this.crew?.hear(p, far); },
      did: (p, what, which) => { for (const o of this.parts) o.did?.(p, what, which); },
      squirt: (by, x, y, z, yaw, pitch, gun) => { this.balls.push(...this.fired(by, P.shot(x, y, z, yaw, pitch, by.id, this.ticks, gun), 0, gun, true)); },
    };
  }
  private syncParts() {
    if (this.partsLen === this.parts.length) return;
    this.partsLen = this.parts.length;
    this.tickParts = this.parts.filter(q => q.tick);
    this.movedParts = this.parts.filter(q => q.moved);
    this.blocksParts = this.parts.filter(q => q.blocks);
    this.veilsParts = this.parts.filter(q => q.veils);
    this.hidesParts = this.parts.filter(q => q.hides);
    this.reachParts = this.parts.filter(q => q.reach);
    this.liesParts = this.parts.filter(q => q.lies);
    this.stepsParts = this.parts.filter(q => q.steps);
    this.ownParts = this.parts.filter(q => q.own);
    this.sightParts = this.parts.filter(q => q.sight);
    this.safeParts = this.parts.filter(q => q.safe);
    this.questParts = this.parts.filter(q => q.quest);
    this.heedParts = this.parts.filter(q => q.heed);
  }
  private updateSight() {
    let far = 1;
    for (const q of this.sightParts) far *= q.sight!();
    this.seenSight = far;
  }
  private sight() { return this.seenSight; }
  /** With only a pistol, and not much paint. */
  private arm(p: Player) { const h = gunWith(G.PISTOL); p.weapon = P.newWeapon(G.PISTOL); p.weapon.spare = h.spare; p.weapon.bag = [h]; }
  /** Into the first free stand. */
  private takeOff(p: Player) {
    const taken = new Set(this.players.filter(q => q !== p && (q.body as Jumper).aboard).map(q => this.stands.get(q.id))), n = Math.max(0, STANDS.findIndex((_, i) => !taken.has(i)));
    this.arm(p); p.grenades = p.sentries = 0; p.shield = 0;
    this.stands.set(p.id, n);
    p.yaw = board(p.body, this.flight, n);
    const { worn = [], grenades = 0 } = DAYS[this.day];
    for (const k of worn) (p.body as Jumper)[k] = true;
    p.grenades = grenades;
    delete (p.body as Jumper).slots; settle(p);
    if (isRobot(p.id)) this.aims.set(p.id, this.aim(p));
  }
  /** Only until they are put in the plane. */
  protected override startAt() { return { x: 0, y: 0, z: 0, yaw: 0 }; }
  protected override spawn(p: Player) {
    super.spawn(p);
    if (this.ready && this.phase.is('ready')) this.takeOff(p);
    else if (this.ready) this.arm(p);
  }
  protected override choosing() { return false; }
  /** There are no ranks: what anyone has, they found. */
  protected override earn() {}
  protected override rankAs() {}
  override monitor() {
    const party = !this.teams ? R.SOLO : G.together(this.settings) ? R.TOGETHER : R.SIDES;
    return this.scoreboard({ Mode: R.SETTINGS.party.options[party][1], Surprise: DAYS[this.day].name }, p => {
      const b = p.body as Jumper;
      return {
        Status: p.away ? 'Away' : !p.alive ? 'Out' : b.aboard ? 'Aboard' : b.air ? 'Parachuting' : 'In play',
        Soaked: p.splats, ...(p.alive && { Wetness: `${Math.round(this.soak.of(p.id) * 100)}%` }),
      };
    });
  }
  override viewFor(id: number): Own { this.syncParts(); const { rank: _, ...own } = super.viewFor(id), got = this.got.get(id); const use = this.meant.get(id); return Object.assign({ ...own, ...(got ? { got } : {}), ...(use === undefined ? {} : { use }) }, ...this.ownParts.map(q => q.own!(id))); }

  // ---- coming down ----
  protected override move(p: Player, k: K.Control): boolean {
    const b = p.body as Jumper, up = !!(b.aboard || b.air), ball = step(this.land, b, p.weapon, k, false, this.ticks, false);
    if (up && !b.aboard && !b.air && b.laid) { p.shield = R.LANDED; this.layChute(p, b.laid!); }
    if (!up && k.b & K.DROP && !this.parts.some(q => !q.reach && q.press?.(p))) for (const q of this.uses(p, k)) if (q ? q.press!(p) : this.take(p, k)) break;
    for (const q of this.movedParts) q.moved!(p, k);
    return ball;
  }
  /** Everything a press of G could go to, for them, the plainest first: a part, or null for what lies at their feet. */
  private uses(p: Player, k?: K.Control): (Part | null)[] {
    const all: [number, Part | null][] = [];
    for (const q of this.reachParts) { const at = q.reach!(p); if (at) all.push([plainly(p, at), q]); }
    const [find] = this.swaps(p, k);
    if (find) all.push([plainly(p, { x: find.p[0], z: find.p[2] }), null]);
    return all.sort((a, b) => a[0] - b[0]).map(([, q]) => q);
  }
  /** Where they last came down, as a cannon or a geyser has them do it again. */
  private layChute(p: Player, [x, y, z, yaw]: NonNullable<Jumper['laid']>) { const n = this.chutes.findIndex(c => c.by === p.id); this.chutes[n < 0 ? this.chutes.length : n] = { by: p.id, p: [K.mm(x), K.mm(y), K.mm(z)], yaw: K.mm(yaw) }; }
  protected override after(p: Player, k: K.Control) { for (const q of this.parts) q.after?.(p, k); }
  /** Nobody is splatted on the way down. */
  protected override safe(p: Player, rewind?: number) { const b = p.body as Jumper; return !!b.aboard || !!b.air || this.ready && this.safeParts.some(q => q.safe!(p)) || super.safe(p, rewind); }
  protected override blocks(...way: [number, number, number, number, number, number]) {
    let near: number | null = null;
    for (const q of this.blocksParts) { const at = q.blocks!(...way); if (at !== null && (near === null || at < near)) { near = at; this.met = q; } }
    return near;
  }
  protected override asShown(by: number, p: Player, at: Seen, back: number) { return broughtOn(this.land, this.find(by)?.body, p.body, at, this.ticks, back); }
  protected override struck(p: Player, at: K.Vec) { this.met?.hit?.(p, at); }
  protected override painted(by: number, at: K.Vec, n: K.Vec) { for (const q of this.parts) q.painted?.(by, at, n); }
  protected override boomed(p: Player, at: K.Vec, reach: number) { for (const q of this.parts) q.boom?.(p, at, reach); }
  override veils(...way: [number, number, number, number, number, number]) { return this.ready && this.veilsParts.some(q => q.veils!(...way)); }
  override hides(o: Player, p: Player) { return this.ready && this.hidesParts.some(q => q.hides!(o, p)); }
  override baits(p: Player) { return this.ready ? this.parts.flatMap(q => q.baits?.(p) ?? []) : []; }
  protected override outside(p: Player) { return !(p.body as Jumper).aboard && super.outside(p); }
  protected override robotSteps(p: Player): Step[] {
    const b = p.body as Jumper;
    if (!b.aboard && !b.air) { for (const q of this.stepsParts) { const steps = q.steps!(p); if (steps) return steps; } return super.robotSteps(p); }
    const { to, at } = this.aims.get(p.id)!, hold = K.holding(p.weapon.gun);
    if (b.aboard) {
      // The way back is clear from every stand.
      const go = b.aboard.t >= at - (LIP - b.aboard.at.z) / G.RUN / TICK;
      return [{ seq: 1, k: K.tidy({ ...K.IDLE, b: hold, ...(go ? { fwd: 1, yaw: headingOf(this.flight) + Math.PI } : { yaw: p.yaw }) }) }];
    }
    return [{ seq: 1, k: K.tidy({ ...K.IDLE, ...steer(b, b.air!, to), b: hold }) }];
  }
  /** Somewhere with something to find, near enough the plane's way and as far as can be from where the other side's robots are coming down, and when to leave for it. */
  private aim(p: Player): Aim {
    const f = this.flight, h = headingOf(f), dx = -Math.sin(h), dz = -Math.cos(h);
    const foes = this.players.filter(q => q !== p && (!this.teams || q.team !== p.team)).flatMap(q => this.aims.get(q.id)?.to ?? []);
    let to: Spot = { x: 0, y: 0, z: 0 }, along = BEYOND, best = -Infinity;
    for (let i = 0; i < 40; i++) {
      const { x, z } = PLACES[Math.floor(this.rnd() * PLACES.length)], near = LOOT[Math.floor(this.rnd() * LOOT.length)];
      const at = near ? { x: near[0], y: near[1], z: near[2] } : { x, y: lieAt(this.world, x, z), z };
      const clear = Math.min(SPREAD, ...foes.map(o => Math.hypot(o.x - at.x, o.z - at.z))), aside = Math.abs((at.x - f.x0) * dz - (at.z - f.z0) * dx);
      const score = clear - Math.max(0, aside - STRAY) * 2;
      if (score <= best) continue;
      best = score; to = at; along = (at.x - f.x0) * dx + (at.z - f.z0) * dz;
      if (score >= SPREAD) break;
    }
    return { to, at: clamp((along + LIP + (this.rnd() - 0.6) * 90) / PACE / TICK, 0, this.long) };
  }

  // ---- finds ----
  /** How many balls a gun nobody has had yet comes with, or how many there are of what is thrown or set down. */
  private loaded(kind: Kind) { const gun = GUN_OF[kind]; return gun === undefined ? isPocketed(kind) ? POCKET[kind].n : 0 : roundsOf(gun, isGold(kind)); }
  private *lying(): Generator<{ kind: Kind; n: number; p: readonly [number, number, number]; far?: true; take(): void }> {
    for (let i = 0; i < this.loot.length; i++) if (this.loot[i]) { const kind = KINDS[this.loot[i] - 1]; yield { kind, n: this.loaded(kind), p: LOOT[i], take: () => { this.loot[i] = 0; this.lootView = null; } }; }
    for (const f of this.dropped) yield { kind: f.kind, n: f.n ?? this.loaded(f.kind), p: f.p, take: () => { this.dropped = this.dropped.filter(o => o !== f); } };
    for (const q of this.liesParts) for (const f of q.lies!()) yield { ...f, n: this.loaded(f.kind) };
  }
  /**
   * Whether they'd have it without being asked: a gun there is room for, paint a gun of theirs has room for, and any gear they lack.
   * Robots fill up only once they run low, carry no more than they find a use for, and leave what they can't use: the RPG, which is aimed on the map, bounce pads, and what is only for getting about or finding people.
   */
  private wants(p: Player, { kind, n, far }: { kind: Kind; n: number; far?: true }) {
    const bot = isRobot(p.id), b = p.body as Jumper, bag = P.bagOf(p.weapon), gun = GUN_OF[kind];
    if (bot && far) return false;
    if (gun !== undefined) {
      const h = bag.find(h => h.gun === gun);
      if (!n || bot && gun === G.RPG) return false;
      return !h ? taken(p) < SLOTS && !(bot && bag.length >= ROBOT.guns) : isGold(kind) && !h.gold || h.spare < (bot ? LOAD[gun] : most(gun));
    }
    if (kind === 'paint') return bag.some(h => bot ? h.spare < LOAD[h.gun] : h.spare <= most(h.gun) - LOAD[h.gun]);
    if (isPocketed(kind)) return hasRoom(p, kind) && !(bot && (kind === 'pad' || !manyOf(p, kind) && kindsOf(p).length >= ROBOT.kinds));
    if (kind === 'smock') return !this.smocks.has(p.id);
    return !bot && isWorn(kind) && !b[kind];
  }
  /** What they have in hand, a gun or a kind of thing, by the last they did or by `k`. */
  private hand(p: Player, k: K.Control = p.inbox.held): Pocketed | null { const kind = kindIn(K.itemOf(k)); return kind && manyOf(p, kind) ? kind : null; }
  /**
   * What is at their feet that they'd have: when `asked`, a gun or a kind of thing they lack, in place of what is in hand if there is no room, else whatever they want.
   * Their only gun never goes for something that can't be fired, so nobody is left without one.
   */
  private *takes(p: Player, asked: boolean, k?: K.Control) {
    const b = p.body, bx = b.x, by = b.y, bz = b.z;
    const bag = P.bagOf(p.weapon), stuck = asked && taken(p) >= SLOTS && bag.length < 2 && !this.hand(p, k);
    const fits = (kind: Kind, n: number, far?: true) => {
      const gun = GUN_OF[kind];
      return asked ? !(gun === undefined ? stuck || !isPocketed(kind) || manyOf(p, kind) > 0 : bag.some(h => h.gun === gun)) : this.wants(p, { kind, n, far });
    };
    const { x0, z0, nx, nz, cells } = LOOT_GRID;
    const cx0 = Math.max(0, Math.floor((bx - R.REACH - x0) / LOOT_CELL)), cx1 = Math.min(nx - 1, Math.floor((bx + R.REACH - x0) / LOOT_CELL));
    const cz0 = Math.max(0, Math.floor((bz - R.REACH - z0) / LOOT_CELL)), cz1 = Math.min(nz - 1, Math.floor((bz + R.REACH - z0) / LOOT_CELL));
    for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) {
      const bin = cells[cz * nx + cx];
      if (!bin) continue;
      for (let j = 0; j < bin.length; j++) {
        const i = bin[j], code = this.loot[i];
        if (!code) continue;
        const pos = LOOT[i];
        if (Math.abs(pos[0] - bx) > R.REACH || Math.abs(pos[2] - bz) > R.REACH || Math.abs(pos[1] - by) > 1.3) continue;
        const kind = KINDS[code - 1], n = this.loaded(kind);
        if (!fits(kind, n)) continue;
        yield { kind, n, p: pos, take: () => { this.loot[i] = 0; this.lootView = null; } };
      }
    }
    for (const f of this.dropped) {
      const pos = f.p;
      if (Math.abs(pos[0] - bx) > R.REACH || Math.abs(pos[2] - bz) > R.REACH || Math.abs(pos[1] - by) > 1.3) continue;
      const n = f.n ?? this.loaded(f.kind);
      if (!fits(f.kind, n)) continue;
      yield { kind: f.kind, n, p: pos, take: () => { this.dropped = this.dropped.filter(o => o !== f); } };
    }
    for (const q of this.liesParts) for (const f of q.lies!(bx, by, bz, R.REACH)) {
      const pos = f.p;
      if (Math.abs(pos[0] - bx) > R.REACH || Math.abs(pos[2] - bz) > R.REACH || Math.abs(pos[1] - by) > 1.3) continue;
      const n = this.loaded(f.kind);
      if (!fits(f.kind, n, f.far)) continue;
      yield { ...f, n };
    }
  }
  /** What at their feet they would only take if asked, the plainest first. */
  private swaps(p: Player, k?: K.Control) { return [...this.takes(p, true, k)].sort((a, b) => plainly(p, { x: a.p[0], z: a.p[2] }) - plainly(p, { x: b.p[0], z: b.p[2] })); }
  /** Picks up the first of those, or of what they want. `k` is their control, when they asked. Whether there was anything. */
  private take(p: Player, k?: K.Control): boolean {
    const b = p.body as Jumper;
    for (const f of k ? this.swaps(p, k) : this.takes(p, false)) {
      const { kind } = f, gun = GUN_OF[kind], had = P.bagOf(p.weapon).some(h => h.gun === gun);
      const more = had && (!isGold(kind) || P.bagOf(p.weapon).some(h => h.gun === gun && h.gold));
      f.take();
      // What they lack takes the place of what is in hand, once every slot is full.
      const swap = !!k && taken(p) >= SLOTS, thing = swap ? this.hand(p, k) : null;
      if (thing) { this.lay(thing, f.p, manyOf(p, thing)); pocket(p, thing, 0); }
      if (gun !== undefined) this.takeGun(p, gun, isGold(kind), f.n, f.p, !!thing);
      else if (kind === 'paint') this.fill(p, P.bagOf(p.weapon).map(h => ({ ...h, spare: Math.min(most(h.gun), h.spare + LOAD[h.gun]) })));
      else if (kind === 'smock') this.smocks.add(p.id);
      else if (isPocketed(kind)) {
        const out = swap && !thing ? this.disarm(p) : null;
        if (out) this.lay(out.kind, f.p, out.n);
        pocket(p, kind, Math.min(POCKET[kind].most, f.n + manyOf(p, kind)));
      }
      else if (isWorn(kind)) b[kind] = true;
      if (!isRobot(p.id)) this.got.set(p.id, { n: (this.got.get(p.id)?.n ?? 0) + 1, kind, ...(more ? { more: 1 as const } : {}) });
      return true;
    }
    return false;
  }
  /** `draws` has it in hand at once, for what was. */
  private takeGun(p: Player, gun: G.Gun, gold: boolean, n: number, at: readonly [number, number, number], draws: boolean) {
    const m = p.weapon, bag = P.bagOf(m), old = bag.find(h => h.gun === gun);
    if (old) {
      // Gold takes over from the plain one, and its paint. Otherwise it is only paint for the one they have.
      const now = gold && !old.gold ? gunWith(gun, true, n + inAll(old)) : { ...old, spare: Math.min(most(gun), old.spare + n) }, next = bag.map(h => h === old ? now : h);
      if (gold && !old.gold && m.gun === gun) P.draw(m, next, gun); else this.fill(p, next);
    } else if (draws) P.draw(m, [...bag, gunWith(gun, gold, n)], gun);
    else if (taken(p) < SLOTS) this.fill(p, [...bag, gunWith(gun, gold, n)]);
    else {
      const out = P.inHand(m);
      P.draw(m, bag.map(h => h.gun === m.gun ? gunWith(gun, gold, n) : h), gun);
      this.lay(kindOf(out), at, inAll(out));
    }
  }
  /** The gun in their hands is gone from them, unless it is all they have. What it was and how many balls it had, or null. */
  private disarm(p: Player): { kind: Kind; n: number } | null {
    const m = p.weapon, out = P.inHand(m), left = P.bagOf(m).filter(h => h.gun !== m.gun);
    if (!left.length) return null;
    P.draw(m, left, left.reduce((a, h) => inAll(h) > inAll(a) ? h : a).gun);
    return { kind: kindOf(out), n: inAll(out) };
  }
  /** What they carry now, with the gun in hand still in it. */
  private fill(p: Player, bag: readonly P.Held[]) { const m = p.weapon; m.bag = bag; m.spare = bag.find(h => h.gun === m.gun)!.spare; }
  /** The gun a robot would rather have in hand: gold, else the first it found, with any paint left, and one of the odd ones when what it is good for comes up. */
  private pick(p: Player): G.Gun {
    const foe = this.find(this.crew!.robot(p).foe), d = foe?.alive ? Math.hypot(foe.body.x - p.body.x, foe.body.z - p.body.z) : null;
    // It keeps to the one in hand unless another is clearly better, as changing takes a moment.
    const worth = (h: P.Held) => (inAll(h) ? 4 : 0) + (h.gun === G.PISTOL ? 0 : 2) + (h.gold ? 1 : 0) + suits(h.gun, d) + (h.gun === p.weapon.gun ? 0.4 : 0);
    return P.bagOf(p.weapon).filter(h => h.gun !== G.RPG).reduce<P.Held | null>((a, h) => !a || worth(h) > worth(a) ? h : a, null)?.gun ?? p.weapon.gun;
  }
  private lay(kind: Kind, p: readonly [number, number, number], n?: number): number {
    this.dropped = [...this.dropped, { id: ++this.finds, kind, p: [K.mm(p[0]), K.mm(p[1]), K.mm(p[2])] as [number, number, number], ...(n === undefined ? {} : { n }) }].slice(-LITTER);
    return this.finds;
  }
  /** Leaves everything they had round where they stand, each in a place of its own where there is floor for it. What a swimmer had sinks to the bed right under them. */
  private spill(p: Player) {
    const b = p.body as Jumper, w = this.world, y = b.swim || b.mount || b.rail ? b.y + 0.1 - heightOver(w, b) : b.y, things: [Kind, number?][] = P.bagOf(p.weapon).filter(h => inAll(h) && (h.gun !== G.PISTOL || h.gold)).map(h => [kindOf(h), inAll(h)]);
    for (const kind of kindsOf(p)) things.push([kind, manyOf(p, kind)]);
    for (const kind of WORN) if (b[kind] && !DAYS[this.day].worn?.includes(kind)) things.push([kind]);
    things.forEach(([kind, n], i) => {
      const a = i * 2.4, d = i ? 1.1 + i * 0.12 : 0, x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d;
      const clear = P.fits(w, x, y + 0.02, z) && !P.fits(w, x, y - 0.3, z, 0.4) && sees(w, b.x, y + 1, b.z, x, y + 1, z);
      this.lay(kind, clear ? [x, y, z] : [b.x, y, b.z], n);
    });
  }
  /** The nearest thing a robot wants, if the ring leaves it time and it needn't dive. */
  private quest(p: Player): Spot | null {
    const mind = this.minds.get(p.id) ?? { at: 0, idx: -1, till: 0, not: new Map<number, number>() }, now = this.ticks, b = p.body;
    this.minds.set(p.id, mind);
    // What they have not got to by now they leave be for a while: it may be on a roof, or behind a wall.
    if (mind.at && now > mind.till) { mind.not.set(mind.at, now + FORGET); mind.at = 0; mind.idx = -1; }
    let best: Spot | null = null, near = P.bagOf(p.weapon).some(inAll) ? NOTICE : DRY, at = 0, atIdx = -1;
    const bx = b.x, by = b.y, bz = b.z, leftRing = this.phase.left * TICK - 20, ring = this.ring!;
    const consider = (kind: Kind, n: number, pos: readonly [number, number, number], idx: number, far?: true): boolean => {
      const dx = pos[0] - bx, dz = pos[2] - bz, dy = Math.abs(pos[1] - by);
      // Fast Manhattan lower-bound before hypot.
      if (!mind.at && (Math.abs(dx) >= near || Math.abs(dz) >= near || 3 * dy >= near)) return false;
      const d = Math.hypot(dx, dz) + 3 * dy;
      if (d >= near && !mind.at) return false;
      const k = markOf(pos), set = k === mind.at;
      if ((set || d < near && (mind.not.get(k) ?? 0) < now) && this.wants(p, { kind, n, far }) && !this.town.beyond(pos) && !this.dressed.beyond(pos) && inRing(ring, leftRing, pos[0], pos[2]) && !sunk(this.world, pos[0], pos[1] + AFLOAT, pos[2])) {
        near = d; best = { x: pos[0], y: pos[1], z: pos[2] }; at = k; atIdx = idx;
        return set;
      }
      return false;
    };
    let done = false;
    // Fast path: if still pursuing a known LOOT index, check it first in O(1).
    if (mind.at && mind.idx >= 0) {
      const code = this.loot[mind.idx];
      if (code) {
        const kind = KINDS[code - 1];
        if (consider(kind, this.loaded(kind), LOOT[mind.idx], mind.idx)) done = true;
      }
    }
    if (!done) {
      if (mind.at) {
        for (let i = 0; i < this.loot.length; i++) {
          const code = this.loot[i];
          if (!code) continue;
          const kind = KINDS[code - 1];
          if (consider(kind, this.loaded(kind), LOOT[i], i)) { done = true; break; }
        }
      } else {
        // Expand outward in 16m cell rings around the robot and stop once the ring's min distance >= near.
        const { x0, z0, nx, nz, cells } = LOOT_GRID;
        const cx = Math.floor((bx - x0) / LOOT_CELL), cz = Math.floor((bz - z0) / LOOT_CELL);
        const maxR = Math.ceil(near / LOOT_CELL) + 1;
        for (let rad = 0; rad <= maxR; rad++) {
          if (rad > 1 && (rad - 1) * LOOT_CELL >= near) break;
          const xMin = Math.max(0, cx - rad), xMax = Math.min(nx - 1, cx + rad);
          const zMin = Math.max(0, cz - rad), zMax = Math.min(nz - 1, cz + rad);
          for (let iz = zMin; iz <= zMax; iz++) {
            const onEdgeZ = iz === cz - rad || iz === cz + rad;
            const row = iz * nx;
            for (let ix = xMin; ix <= xMax; ix++) {
              if (!onEdgeZ && ix !== cx - rad && ix !== cx + rad) continue;
              const bin = cells[row + ix];
              if (!bin) continue;
              for (let j = 0; j < bin.length; j++) {
                const i = bin[j], code = this.loot[i];
                if (!code) continue;
                const kind = KINDS[code - 1];
                consider(kind, this.loaded(kind), LOOT[i], i);
              }
            }
          }
        }
      }
    }
    if (!done) for (const f of this.dropped) if (consider(f.kind, f.n ?? this.loaded(f.kind), f.p, -1)) { done = true; break; }
    if (!done) for (const q of this.liesParts) {
      const iter = mind.at ? q.lies!() : q.lies!(bx, by, bz, near);
      for (const f of iter) if (consider(f.kind, this.loaded(f.kind), f.p, -1, f.far)) { done = true; break; }
      if (done) break;
    }
    // Once set on something they stay with it, or the way round to one thing takes them nearer another and they go to and fro between the two.
    if (at !== mind.at) { mind.at = at; mind.idx = atIdx; mind.till = now + (8 + near / 3) / TICK; }
    if (best) return best;
    for (const q of this.questParts) { const to = q.quest!(p); if (to) return to; }
    return this.roams.next(p, this.players, ring, this.phase.left * TICK, this.ticks, this.rnd, i => !!this.loot[i]);
  }
  protected override spared(p: Player) {
    if (!this.parts.some(q => q.spared?.(p))) return false;
    p.shield = R.SAVED;
    return true;
  }
  protected override withstood(p: Player, gun: G.Gun | undefined) { const only = this.soak.douse(p, gun); if (only) for (const q of this.parts) q.doused?.(p); return only; }
  /** What they had is left where they fell. */
  protected override eliminate(p: Player, fate: K.Fate) {
    super.eliminate(p, fate);
    this.smocks.delete(p.id);
    if (!this.ready || fate === 'late') return;
    const b = p.body as Jumper;
    if ((b.ground || b.swim) && !b.aboard) this.spill(p);
    if (b.air) this.layChute(p, [b.x, b.y - heightOver(this.world, b) + 0.1, b.z, b.air.head]);
    for (const q of this.parts) q.out?.(p);
    delete b.aboard; delete b.air; for (const kind of WORN) delete b[kind];
  }

  override tick() {
    this.syncParts();
    this.updateSight();
    super.tick();
    if (!this.phase.is('play')) return;
    if (!this.aloft++) this.since = this.ticks - 1;
    if (this.ticks % 6 === 0) for (const p of this.players) if (p.alive && (p.body.ground || (p.body as Jumper).swim) && !(p.body as Jumper).aboard) { this.take(p); if (isRobot(p.id)) this.crew!.robot(p).gun = this.pick(p); }
    for (const p of this.players) { let pack = this.smocks.has(p.id) ? weightOf('smock') : 0; for (let i = 0; i < POCKET_KINDS.length; i++) { const kind = POCKET_KINDS[i], n = manyOf(p, kind); if (n) pack += weightOf(kind) * n; } (p.body as Jumper).pack = pack; }
    for (const q of this.tickParts) q.tick!();
    for (const p of this.players) if (p.alive) settle(p);
    // Once everything has moved, so that it is what a press would do now.
    for (const p of this.players) if (!isRobot(p.id) && (this.ticks + p.id) % 3 === 0) { const b = p.body as Jumper, [to] = p.alive && !b.aboard && !b.air ? this.uses(p) : []; if (to === undefined) this.meant.delete(p.id); else this.meant.set(p.id, to ? to.is ?? USE_ELSE : USE_FIND); }
    // With only robots left in, the rest goes by fast.
    const { people } = this.seats;
    if (people.length && people.every(p => p.fate)) this.phase.left = Math.max(0, this.phase.left - (R.HURRY - 1));
  }
  override view(): View {
    const aboard: number[] = [], air: number[] = [], gliding: number[] = [], r = (n: number) => Math.round(n * 100) / 100;
    for (const p of this.players) if (p.alive) {
      const b = p.body as Jumper, a = b.air;
      if (b.aboard) { const { at } = b.aboard; aboard.push(p.id, r(at.x), r(at.y), r(at.z)); }
      else if (a) air.push(p.id, r(a.open), r(a.head), r(a.nose), r(a.bank), r(a.left), r(a.right));
      else if (b.glide) gliding.push(p.id);
    }
    return Object.assign({ ...super.view(), flight: fixed(this.flight), aloft: Math.min(this.aloft, this.long + 1200), since: this.since, aboard, air, chutes: this.chutes, gliding, smocks: [...this.smocks], loot: this.lootView ??= fixed([...this.loot]), dropped: this.dropped }, ...this.parts.map(q => q.view())) as View;
  }
}

export const splashdown = R.GAME.server({
  input: read, start: ctx => new Splashdown(ctx), wire: K.wire as never,
  prepare: s => {
    const w = island();
    scoutShore(w); leavesOf(w); scoutToys(w, 1.5); scoutHunt(w, 1.5);
    if (s.fill) { const field = fieldFor(w, G.ELIMINATION); if (guideOf(field, 2)) ashoreIn(field); }
  },
});
export type { Input };
