// Everything in the air and set down in a match: balls, grenades and sentries, what each of them hits, and the marks
// they leave. What being hit does to anyone is the game's to say, and so is who may hit whom.
import { clamp } from '../../kit/math.ts';
import { fanned, stepBall, targetOf, type Ball, type Flight } from '../ball.ts';
import { eyeOf, heightOf } from '../body.ts';
import type { Control, Vec } from '../control.ts';
import { HALF } from '../numbers.ts';
import type { Source } from '../robots/crew.ts';
import { blasts, placeFor, sprayed, stepNade, stepSentry, toss, SENTRY_EYE } from '../thrown.ts';
import type { Nade, NadeSpec, Sentry } from '../thrown.ts';
import { baseAt, murky, sees, type World } from '../world.ts';
import type { BallView, FightEvent, NadeView, Paint } from './events.ts';
import { ago, type Fighter, type Seen } from './fighters.ts';
import { Marks } from './marks.ts';
import { Sentries, type SentryRules } from './sentries.ts';
import { sent } from './states.ts';

type Spot = { x: number; y: number; z: number };
export type Flying<Gun extends number = number, F extends Flight = Flight> = Ball<F> & {
  view: BallView<Gun>;
  team: number;
  c: number;
  /** Its owner's when it was fired, all the way. */
  rewind: number;
  /** Robots it has gone past close enough to feel. */
  felt?: number[];
};
/** What hits someone: a ball, or something going off, for which `gun` is what threw it, or undefined for a grenade. */
export type Blow<Gun extends number = number> = {
  b: number;
  by: number;
  team: number;
  rewind?: number;
  /** A sentry of theirs fired it. */
  sentry?: boolean;
  gun?: Gun;
  /** Where it came from, for robots to turn to. */
  from: Source;
};
export type BarrageRules = {
  /** Ticks that others are drawn behind with no lag. */
  rewind: number;
  /** Paint that goes this near someone counts as theirs to mind. */
  near: number;
  /** Ticks between two uses of what is thrown or put down. */
  uses: number;
  nade: NadeSpec;
  sentry: SentryRules;
};
/** The match, as what flies about in it knows it. */
export type Range<P extends Fighter, Gun extends number, Odd extends number> = {
  readonly world: World;
  readonly teams: boolean;
  readonly ticks: number;
  readonly players: readonly P[];
  readonly crew: {
    pass(a: Spot, b: Spot, by: P | undefined, from: Source, felt: number[]): void;
    paint(at: Vec, by: P | undefined, from: Source, felt?: readonly number[]): void;
  } | null;
  find(id: number): P | undefined;
  say(e: FightEvent<Gun, Odd>): void;
  strike(blow: Blow<Gun>, on: P, at: Vec, n: Vec): void;
  /** Nothing can hurt them where they are. */
  safe(p: P): boolean;
};

/** How far back along its way a ball goes off, so that it isn't inside what it hit. */
const BACK = 0.15;
/** The middle of a sentry, for a blast. */
const MIDDLE = 0.6;

export abstract class Barrage<
  P extends Fighter,
  Gun extends number = number,
  Odd extends number = never,
  F extends Flight = Flight,
> {
  balls: Flying<Gun, F>[] = [];
  nades: Nade[] = [];
  readonly sentries: Sentries;
  readonly marks: Marks<Paint<Odd>>;
  protected readonly m: Range<P, Gun, Odd>;
  private readonly rules: BarrageRules;
  private ballId = 0;
  private gearId = 0;
  constructor(m: Range<P, Gun, Odd>, rules: BarrageRules) {
    this.m = m;
    this.rules = rules;
    this.sentries = new Sentries(rules.sentry);
    this.marks = new Marks(m.world);
  }
  /** How far what a gun fires reaches when it goes off, and how many marks it flings, or undefined if it doesn't. */
  protected abstract blastOf(gun: Gun): { reach: number; marks: number } | undefined;
  /** What browsers are told of what went off, if it was fired from a gun. */
  protected abstract calledAs(gun: Gun): { rocket?: 1; gun?: Odd };
  /** A sentry's ball. */
  protected abstract sentryBall(s: Sentry, from: Spot): { ball: Ball<F>; gun: Gun };
  /** Whether a sentry of theirs may not go there, for what is near it. */
  protected abstract crowded(p: P, x: number, z: number, mine: readonly Sentry[]): boolean;

  /** Whether paint of `p`'s does whatever `owner` put down harm: anyone's but its owner's side's. */
  protected against(p: P, owner: number) {
    return owner !== p.id && !(this.m.teams && this.m.find(owner)?.team === p.team);
  }
  /** Whether a sentry looking from `eye` can't make someone out, though nothing stands between them. */
  protected hidden(_eye: Spot, _owner: P, _p: P) {
    return false;
  }
  /** Where someone was that many ticks ago, as `by` was shown them. */
  protected shown(_by: number, p: P, back: number): Seen {
    return ago(p, back)!;
  }
  /** What a ball leaves where it lands, if not a splash. */
  protected leaves(_b: Flying<Gun, F>): Odd | undefined {
    return undefined;
  }
  /** A ball going from `a` meets something this tick that isn't the field itself. True if that stops it. */
  protected stopped(_b: Flying<Gun, F>, _a: Spot, _by: P | undefined, _onSomeone: boolean) {
    return false;
  }

  private mate(p: P, o: P) {
    return this.m.teams && o.team === p.team;
  }
  /** Whose colour their paint is: their side's, or without sides their own. */
  private colourOf(p: P) {
    return this.m.teams ? p.team : p.color;
  }
  /** Sentries of someone's side. */
  private ours(p: P) {
    return this.sentries.list.filter(s => s.by === p.id || (this.m.teams && this.m.find(s.by)!.team === p.team));
  }
  /** Whatever is theirs goes with them. */
  drop(id: number) {
    this.sentries.removeOf(id);
    this.nades = this.nades.filter(n => n.by !== id);
  }
  /** Takes everything out of the air. */
  clear() {
    for (const b of this.balls) this.m.say({ e: 'gone', b: b.view.b });
    this.balls = [];
    this.nades = [];
  }
  nadeViews(): NadeView[] {
    return this.nades.map(n => ({ id: n.id, by: n.by, p: sent(n) }));
  }

  // ---- What people fire, throw and put down
  /** Throws a grenade. */
  throwNade(p: P, k: Control) {
    const n = toss(p.body, k, ++this.gearId, p.id, this.rules.nade);
    this.nades.push(n);
    p.grenades--;
    this.used(p);
    this.m.say({ e: 'toss', by: p.id, at: sent(n) });
  }
  /** Puts a sentry down in front of them, if there is room. */
  putSentry(p: P, k: Control) {
    const at = placeFor(this.m.world, p.body, k.yaw);
    if (!at || this.crowded(p, at.x, at.z, this.ours(p))) return;
    this.sentries.put(++this.gearId, p.id, at, k.yaw);
    p.sentries--;
    this.used(p);
    this.m.say({ e: 'placed', by: p.id, at: sent(at) });
  }
  private used(p: P) {
    p.shield = 0;
    p.busy = this.rules.uses;
  }
  /** Tells everyone of a ball, and gives it with any that fan out with it, whose ids follow on from its own. */
  fired(p: P, ball: Ball<F>, seq: number, gun: Gun, sentry = false): Flying<Gun, F>[] {
    const view: BallView<Gun> = {
      b: this.ballId + 1,
      by: p.id,
      seq,
      tick: this.m.ticks,
      at: sent(ball),
      v: sent({ x: ball.vx, y: ball.vy, z: ball.vz }),
      gun,
      ...(sentry ? { sentry: 1 as const } : {}),
    };
    this.m.say({ e: 'shot', ...view });
    const rewind = sentry ? this.rules.rewind : Math.round(p.rewind);
    return fanned(ball, seq).map(one => ({
      ...one,
      view: { ...view, b: ++this.ballId },
      team: p.team,
      c: this.colourOf(p),
      rewind,
    }));
  }

  // ---- A tick
  /** Everything already out moves on for a tick, and then what was fired in it, `shots`, is out too. */
  tick(shots: Flying<Gun, F>[]) {
    this.fly();
    this.blow();
    this.guard(shots);
    this.balls.push(...shots);
  }
  private fly() {
    const still: Flying<Gun, F>[] = [];
    for (const b of this.balls) if (this.flies(b)) still.push(b);
    this.balls = still;
  }
  /** One ball, for a tick. True if it is still in the air. */
  private flies(b: Flying<Gun, F>): boolean {
    const { m } = this;
    const { by: owner, sentry } = b.view;
    const by = m.find(owner);
    const a = { x: b.x, y: b.y, z: b.z };
    // On teams, paint goes through its own side, so no teammate soaks up a shot.
    const targets = m.players
      .filter(p => p.alive && p.id !== owner && !(m.teams && p.team === b.team))
      .map(p => targetOf(p.id, this.shown(owner, p, b.rewind)));
    const met = stepBall(m.world, b, targets);
    const hit = met === 'gone' ? null : met;
    if (this.stopped(b, a, by, !!hit && hit.on !== null)) return false;
    // A sentry of the other side in the way this tick, before whatever else it met, takes the hit.
    if (by && this.onSentry(b, a, by)) return false;
    // Robots feel paint going past their head, as people do, though it lands far off.
    const from: Source = { x: b.view.at[0], y: b.view.at[1], z: b.view.at[2], sentry: !!sentry };
    const end = hit || b;
    if (by && !sentry) this.press(by, a, end);
    m.crew?.pass(a, end, by, from, (b.felt ??= []));
    if (!met) return true;
    // What bursts does so on whatever it meets, or at the end of its flight, though not at the edge of a base.
    const bursts = this.blastOf(b.view.gun) && (hit || b.t <= 0);
    if (hit) this.lands(b, hit, from, !!bursts);
    if (bursts) this.goOff(b, b, hit?.on ?? undefined);
    else if (!hit) m.say({ e: 'gone', b: b.view.b });
    return false;
  }
  /** A ball has hit the field, which it marks unless it `bursts`, or someone, who is `on`. */
  private lands(
    b: Flying<Gun, F>,
    hit: Spot & { nx: number; ny: number; nz: number; on: number | null },
    from: Source,
    bursts: boolean,
  ) {
    const { m } = this;
    const { b: id, by, gun, sentry } = b.view;
    const at = sent(hit);
    const n = sent({ x: hit.nx, y: hit.ny, z: hit.nz });
    if (hit.on !== null) {
      const blow = { b: id, rewind: b.rewind, by, team: b.team, gun, sentry: !!sentry && !bursts, from };
      m.strike(blow, m.find(hit.on)!, at, n);
    } else if (!bursts) {
      const own = this.leaves(b);
      this.mark({ b: id, by, c: b.c, at, n, ...(own === undefined ? {} : { gun: own }) });
      // Robots notice paint landing close by, as people do.
      m.crew?.paint(at, m.find(by), from, b.felt);
    }
  }
  /** A ball on its way from `a` meets something at `at` that it leaves no mark on. */
  protected clang(b: Flying<Gun, F>, at: Spot, way: Spot) {
    const far = Math.hypot(way.x, way.y, way.z) || 1;
    const n = sent({ x: -way.x / far, y: -way.y / far, z: -way.z / far });
    this.m.say({ e: 'ding', b: b.view.b, by: b.view.by, at: sent(at), n });
  }
  private onSentry(b: Flying<Gun, F>, a: Spot, by: P): boolean {
    const met = this.sentries.inWay(a, b, s => this.against(by, s.by));
    if (!met) return false;
    const way = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const at = { x: a.x + way.x * met.at, y: a.y + way.y * met.at, z: a.z + way.z * met.at };
    if (this.blastOf(b.view.gun)) this.goOff(b, at);
    else {
      this.clang(b, at, way);
      this.dent(met.sentry, by.id, 1);
    }
    return true;
  }
  /** A sentry takes `n` hits from `by`, and breaks once it has had all it can take. */
  protected dent(s: Sentry, by: number, n: number) {
    if (this.sentries.dent(s, n)) this.m.say({ e: 'wreck', of: s.by, by, at: sent(s) });
  }
  /** Paint of `by`'s going from `a` to `e` this tick: whoever on another side it hit or passed close by remembers it. */
  private press(by: P, a: Spot, e: Spot) {
    const dx = e.x - a.x;
    const dy = e.y - a.y;
    const dz = e.z - a.z;
    const l = dx * dx + dy * dy + dz * dz || 1;
    for (const p of this.m.players) {
      if (!p.alive || p === by || this.mate(p, by)) continue;
      const { x, y: feet, z } = p.body;
      const y = feet + heightOf(p.body) / 2;
      const f = clamp(((x - a.x) * dx + (y - a.y) * dy + (z - a.z) * dz) / l, 0, 1);
      if (Math.hypot(a.x + dx * f - x, a.y + dy * f - y, a.z + dz * f - z) < this.rules.near + HALF)
        p.near.set(by.id, this.m.ticks);
    }
  }
  private guard(shots: Flying<Gun, F>[]) {
    const { m } = this;
    for (const s of this.sentries.list) {
      const owner = m.find(s.by)!;
      const eye = { x: s.x, y: s.y + SENTRY_EYE, z: s.z };
      const foes = m.players.filter(p => this.isTarget(eye, owner, p)).map(p => p.body);
      if (!stepSentry(m.world, s, foes, this.rules.sentry)) continue;
      const { ball, gun } = this.sentryBall(s, eye);
      shots.push(...this.fired(owner, ball, 0, gun, true));
    }
  }
  private isTarget(eye: Spot, owner: P, p: P) {
    if (!p.alive || p.shield || !this.against(p, owner.id) || this.m.safe(p)) return false;
    const { body } = p;
    return !murky(this.m.world, eye.x, eye.y, eye.z, body.x, eyeOf(body), body.z) && !this.hidden(eye, owner, p);
  }

  // ---- What goes off
  private blow() {
    const { gravity, blast } = this.rules.nade;
    const off = this.nades.filter(n => stepNade(this.m.world, n, gravity));
    this.nades = this.nades.filter(n => !off.includes(n));
    // Grenades are drawn as far behind as everyone else, so lag makes no difference.
    for (const n of off) this.burst(this.m.find(n.by)!, n, { reach: blast, rewind: this.rules.rewind });
  }
  /** What bursts where it stopped doing so, a little back along its way. It does no harm to `spared`, whom it already met. */
  protected goOff(b: Flying<Gun, F>, { x, y, z }: Spot, spared?: number) {
    const { b: id, by, gun } = b.view;
    this.m.say({ e: 'gone', b: id });
    const p = this.m.find(by);
    if (!p) return;
    const v = Math.hypot(b.vx, b.vy, b.vz) || 1;
    const at = { x: x - (b.vx / v) * BACK, y: y - (b.vy / v) * BACK, z: z - (b.vz / v) * BACK };
    this.burst(p, at, { ...this.blastOf(gun)!, rewind: b.rewind, spared, gun });
  }
  /**
   * Something of `p`'s going off, `reach` metres across, on everyone as they were `rewind` ticks ago, as whoever fired
   * it saw them. It does `p` no harm.
   */
  protected burst(
    p: P,
    n: Spot,
    {
      reach,
      marks,
      rewind,
      spared,
      gun,
    }: { reach: number; marks?: number; rewind: number; spared?: number; gun?: Gun },
  ) {
    const { m } = this;
    const at = sent(n);
    const c = this.colourOf(p);
    m.say({ e: 'boom', by: p.id, at, ...(gun === undefined ? {} : this.calledAs(gun)) });
    for (const hit of sprayed(m.world, n, reach, marks))
      this.mark({ b: ++this.ballId, by: p.id, c, at: sent(hit), n: sent({ x: hit.nx, y: hit.ny, z: hit.nz }) }, true);
    const inBase = !!baseAt(m.world, n.x, n.y, n.z);
    for (const o of m.players) {
      if (inBase || o === p || o.id === spared || !o.alive || !o.trail.length) continue;
      const was = this.shown(p.id, o, rewind);
      if (!blasts(m.world, n, targetOf(o.id, was), reach)) continue;
      const blow = { b: ++this.ballId, by: p.id, team: p.team, rewind, gun, from: n };
      m.strike(blow, o, sent({ x: was.x, y: was.y + 1, z: was.z }), [0, 1, 0]);
    }
    for (const s of this.sentries.list) {
      if (!this.against(p, s.by) || Math.hypot(s.x - n.x, s.y + MIDDLE - n.y, s.z - n.z) >= reach) continue;
      if (sees(m.world, n.x, n.y + 0.3, n.z, s.x, s.y + MIDDLE, s.z)) this.dent(s, p.id, this.rules.sentry.blast);
    }
  }
  /** Leaves a mark. `quiet` is part of a blast. */
  protected mark(paint: Paint<Odd>, quiet = false) {
    this.marks.add(paint);
    this.m.say({ e: 'paint', ...paint, ...(quiet ? { quiet: 1 as const } : {}) });
  }
}
