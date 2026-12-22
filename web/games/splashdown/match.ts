import type { ServerContext } from '../../kit/game.ts';
import { clamp, shuffle } from '../../kit/math.ts';
import { isRobot } from '../../kit/robots.ts';
import { TICK } from '../../shared/protocol.ts';
import { PaintballMatch, type Player } from '../paintball/match.ts';
import type { Step } from '../paintball/inbox.ts';
import { guideOf } from '../paintball/nav.ts';
import { fieldFor, inRing } from '../paintball/ring.ts';
import * as P from '../paintball/physics.ts';
import * as K from '../paintball/protocol.ts';
import * as G from '../paintball/rules.ts';
import { read, type Input } from '../paintball/wire.ts';
import { lieAt, type World } from '../paintball/world.ts';
import { board, canJump, heightOver, step, type Jumper } from './drop.ts';
import { steer, throwOf } from './pilot.ts';
import { BEYOND, PACE, STANDS, flightOver, headingOf, ticksOf, type Flight } from './flight.ts';
import { GUN_OF, KINDS, deal, kindOf, type Find, type Kind } from './gear.ts';
import { island } from './island.ts';
import { LOOT, PLACES } from './places.ts';
import type { Chute, View } from './protocol.ts';
import * as R from './rules.ts';

/** The most dropped things kept, oldest gone first. */
const LITTER = 40;
/** How far off robots notice finds, in metres, and how far from the plane's line they pick somewhere to land. */
const NOTICE = 80, STRAY = 190;
/** Far enough from the other side's robots to land, in metres. */
const SPREAD = 110;
type Spot = { x: number; y: number; z: number };
type Aim = { to: Spot; /** Ticks aloft at which they jump. */ at: number };

/** The same settings in Paintball's words, whatever the host changes on the way. */
const translated = (ctx: ServerContext<R.Settings>): ServerContext<G.Settings> => Object.create(ctx, { settings: { get: () => R.asPaintball(ctx.settings) } });

export class Splashdown extends PaintballMatch {
  readonly flight: Flight;
  readonly loot: number[];
  dropped: Find[] = [];
  /** Canopies on the ground, where each came down. They stay all match. */
  readonly chutes: Chute[] = [];
  readonly smocks = new Set<number>();
  /** Where each robot means to come down. */
  private aims = new Map<number, Aim>();
  private readonly long: number;
  private finds = 0;
  /** Set once everything here is, as Paintball's own constructor places everyone first. */
  private aloft = 0;
  private readonly ready: boolean;

  constructor(ctx: ServerContext<R.Settings>, rnd: () => number = Math.random, world: World = island()) {
    super(translated(ctx), undefined, rnd, { map: R.MAP, world, crowds: R.CROWDS, seats: G.MOST_LARGE, song: R.SONG });
    this.ring!.s = Math.min(this.ring!.s, ctx.settings.minutes * 60 * (1 - R.QUIET));
    this.flight = flightOver(world.w, world.d, rnd);
    this.long = ticksOf(this.flight);
    this.loot = deal(LOOT.length, rnd);
    this.ready = true;
    const all = shuffle([...this.players], rnd);
    for (const p of all) this.takeOff(p);
    if (this.crew) { this.crew.arms = p => p.weapon.gun; this.crew.quest = p => this.quest(p); this.crew.keen = () => (this.phase.left * TICK > this.ring!.s ? R.CALM : 1); }
  }
  /** Into the first free stand, with only a pistol. */
  private takeOff(p: Player) {
    const taken = new Set(this.players.map(q => (q.body as Jumper).aboard?.n)), n = STANDS.findIndex((_, i) => !taken.has(i));
    p.weapon = P.newWeapon(G.PISTOL); p.grenades = p.sentries = 0; p.shield = 0;
    p.yaw = board(p.body, this.flight, Math.max(0, n));
    if (isRobot(p.id)) this.aims.set(p.id, this.aim(p));
  }
  /** Only until they are put in the plane. */
  protected override startAt() { return { x: 0, y: 0, z: 0, yaw: 0 }; }
  protected override spawn(p: Player) {
    super.spawn(p);
    if (this.ready && this.phase.is('ready')) this.takeOff(p);
    else if (this.ready) { p.weapon = P.newWeapon(G.PISTOL); }
  }
  protected override choosing() { return false; }
  /** There are no ranks: what anyone has, they found. */
  protected override earn() {}
  protected override rankAs() {}
  override viewFor(id: number) { const { rank: _, ...own } = super.viewFor(id); return own as ReturnType<PaintballMatch['viewFor']>; }

  // ---- coming down ----
  protected override move(p: Player, k: K.Control): boolean {
    const b = p.body as Jumper, up = !!(b.aboard || b.air), ball = step(this.world, b, p.weapon, k, false, this.ticks, false);
    if (up && !b.aboard && !b.air) { p.shield = R.LANDED; this.layChute(p, b.laid!); }
    if (!up && k.b & K.DROP) this.take(p, true);
    return ball;
  }
  private layChute(p: Player, [x, y, z, yaw]: NonNullable<Jumper['laid']>) { this.chutes.push({ by: p.id, p: [K.mm(x), K.mm(y), K.mm(z)], yaw: K.mm(yaw) }); }
  /** Nobody is splatted on the way down. */
  protected override safe(p: Player, rewind?: number) { const b = p.body as Jumper; return !!b.aboard || !!b.air || super.safe(p, rewind); }
  protected override outside(p: Player) { return !(p.body as Jumper).aboard && super.outside(p); }
  protected override robotSteps(p: Player): Step[] {
    const b = p.body as Jumper;
    if (!b.aboard && !b.air) return super.robotSteps(p);
    const { to, at } = this.aims.get(p.id)!, hold = K.holding(p.weapon.gun);
    if (b.aboard) return [{ seq: 1, k: K.tidy({ ...K.IDLE, b: hold | (b.aboard.t >= at && canJump(b.aboard) ? K.JUMP : 0), yaw: p.yaw }) }];
    const { pull, ...on } = steer(b, b.air!, to);
    return [{ seq: 1, k: K.tidy({ ...K.IDLE, ...on, b: hold | (pull ? K.JUMP : 0) }) }];
  }
  /** Somewhere with something to find, near enough the plane's way and as far as can be from where the other side's robots are coming down, and when to jump for it. */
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
    // They carry on the way it was going as they fall.
    return { to, at: clamp((along - throwOf(f.y - to.y) - this.rnd() * 60) / PACE / TICK, 0, this.long) };
  }

  // ---- finds ----
  private *lying(): Generator<{ kind: Kind; p: readonly [number, number, number]; take(): void }> {
    for (let i = 0; i < this.loot.length; i++) if (this.loot[i]) yield { kind: KINDS[this.loot[i] - 1], p: LOOT[i], take: () => { this.loot[i] = 0; } };
    for (const f of this.dropped) yield { kind: f.kind, p: f.p, take: () => { this.dropped = this.dropped.filter(o => o !== f); } };
  }
  /** Whether they'd have it without being asked: anything they lack, and any gun over the pistol, though robots leave the RPG, which is aimed on the map. */
  private wants(p: Player, kind: Kind) { return kind === 'grenades' ? p.grenades < 6 : kind === 'sentry' ? !p.sentries : kind === 'smock' ? !this.smocks.has(p.id) : p.weapon.gun === G.PISTOL && !(kind === 'rpg' && isRobot(p.id)); }
  /** Picks up what is at their feet: with `swap`, a gun in place of theirs, else whatever they want. */
  private take(p: Player, swap = false) {
    const b = p.body;
    for (const f of this.lying()) {
      if (Math.abs(f.p[0] - b.x) > R.REACH || Math.abs(f.p[2] - b.z) > R.REACH || Math.abs(f.p[1] - b.y) > 1.3) continue;
      const gun = GUN_OF[f.kind];
      if (swap ? gun === undefined || gun === p.weapon.gun : !this.wants(p, f.kind)) continue;
      f.take();
      if (gun !== undefined) { const old = p.weapon.gun; p.weapon = P.newWeapon(gun); this.leaveGun(old, f.p); if (isRobot(p.id)) this.crew!.robot(p).gun = gun; }
      else if (f.kind === 'smock') this.smocks.add(p.id);
      else if (f.kind === 'sentry') p.sentries++;
      else p.grenades += 2;
      return;
    }
  }
  private leaveGun(gun: G.Gun, p: readonly [number, number, number]) {
    const kind = kindOf(gun);
    if (kind) this.lay(kind, p);
  }
  private lay(kind: Kind, p: readonly [number, number, number]) {
    this.dropped.push({ id: ++this.finds, kind, p: [K.mm(p[0]), K.mm(p[1]), K.mm(p[2])] });
    if (this.dropped.length > LITTER) this.dropped.shift();
  }
  /** The nearest thing a robot wants, if the ring leaves it time. */
  private quest(p: Player): Spot | null {
    let best: Spot | null = null, near = NOTICE;
    for (const f of this.lying()) {
      const d = Math.hypot(f.p[0] - p.body.x, f.p[2] - p.body.z) + 3 * Math.abs(f.p[1] - p.body.y);
      if (d < near && this.wants(p, f.kind) && inRing(this.ring!, this.phase.left * TICK - 20, f.p[0], f.p[2])) { near = d; best = { x: f.p[0], y: f.p[1], z: f.p[2] }; }
    }
    return best;
  }
  protected override spared(p: Player) {
    if (!this.smocks.delete(p.id)) return false;
    p.shield = R.SAVED;
    return true;
  }
  /** What they had is left where they fell. */
  protected override eliminate(p: Player, fate: K.Fate) {
    super.eliminate(p, fate);
    this.smocks.delete(p.id);
    if (!this.ready || fate === 'late') return;
    const b = p.body as Jumper;
    if (b.ground && !b.aboard) { this.leaveGun(p.weapon.gun, [b.x, b.y, b.z]); if (p.grenades > 1) this.lay('grenades', [b.x + 0.8, b.y, b.z]); if (p.sentries) this.lay('sentry', [b.x - 0.8, b.y, b.z]); }
    if (b.air?.open) this.layChute(p, [b.x, b.y - heightOver(this.world, b) + 0.1, b.z, b.air.head]);
    delete b.aboard; delete b.air;
  }

  override tick() {
    super.tick();
    if (!this.phase.is('play')) return;
    this.aloft++;
    if (this.ticks % 6 === 0) for (const p of this.players) if (p.alive && p.body.ground && !(p.body as Jumper).aboard) this.take(p);
    // With only robots left in, the rest goes by fast.
    const { people } = this.seats;
    if (people.length && people.every(p => p.fate)) this.phase.left = Math.max(0, this.phase.left - (R.HURRY - 1));
  }
  override view(): View {
    const aboard: number[] = new Array(STANDS.length).fill(0), air: number[] = [], r = (n: number) => Math.round(n * 100) / 100;
    for (const p of this.players) if (p.alive) {
      const b = p.body as Jumper, a = b.air;
      if (b.aboard) aboard[b.aboard.n] = p.id;
      else if (a) air.push(p.id, r(a.open), r(a.head), r(a.nose), r(a.bank), r(a.left), r(a.right));
    }
    return { ...super.view(), flight: this.flight, aloft: Math.min(this.aloft, this.long + 1200), aboard, air, chutes: this.chutes, smocks: [...this.smocks], loot: [...this.loot], dropped: this.dropped };
  }
}

export const splashdown = R.GAME.server({
  input: read, start: ctx => new Splashdown(ctx), wire: K.wire as never,
  prepare: s => { if (s.fill) guideOf(fieldFor(island(), G.ELIMINATION), 2); },
});
export type { Input };
