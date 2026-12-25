// A robot's eyes on the other side: whom it sees, whom it goes after, and what it makes of paint from nowhere. It sees
// only what is in front of it and not behind a wall, and takes time to notice, as people do.
import { angle as spin } from '../../kit/math.ts';
import { isRobot } from '../../kit/robots.ts';
import { eyeOf } from '../body.ts';
import { bell } from '../hand.ts';
import { RUN, ticks } from '../numbers.ts';
import { sees } from '../world.ts';
import { Aim } from './aim.ts';
import type { Crew, Source } from './crew.ts';
import type { Trace } from './memory.ts';
import { LOOK, VIEW } from './noticing.ts';
import { Rover, type Kit } from './rover.ts';
import { isMate, type Someone } from './someone.ts';
import { apart, spotOf, toward, type Spot } from './spots.ts';
import { lobReach, throwAt } from './throwing.ts';

/** How far someone running is heard. */
const STEPS = 8;
/** Through a scope far things are nearer: seen from further off, and sooner. */
const SCOPE = 1.6;
/** How much further off the flash of a scoped gun going off is seen. */
const FLASH = 2;
/**
 * Seconds someone out of sight is still the one they are on, as a moment behind a post or a flicker at the edge of
 * sight is no reason to give up, and seconds in which they come back to them as they were.
 */
const GRACE = 0.4;
const AGAIN = 1;
/** How near together some of the other side stand for a grenade to be the thing for them. */
const KNOT = 4;

/** Something of the other side's to break. */
type Thing = Spot & { id: number; by: number };
/** Someone in view: how far off, whether they just fired, and how far from facing them they are. */
export type Seen<P> = { o: P; d: number; aimed: boolean; facing: number };

export abstract class Scout<P extends Someone, Kind extends string> extends Rover<P, Kind> {
  protected readonly aim: Aim;
  protected life = -1;
  /** Foes in sight at the last look. */
  protected many = 0;
  /** Ticks of surprise after paint from nowhere, and whether they will run from it. */
  protected startle = 0;
  protected flee = false;
  /** Behind something, to come back out to `from` once it is time. */
  protected duck: { from: Spot; until: number } | null = null;
  /** Ticks left of meaning to throw a grenade after whoever they are after, once near enough. */
  protected nade = 0;
  /** When a grenade of their own goes off, before which they keep back from it. */
  protected boom = 0;
  /** A sentry that shot at them. */
  protected nest: Spot | null = null;
  /** Something of the other side's they are out to break, by id, or 0, and when they last saw it. */
  protected scrap = 0;
  protected scrapSeen = 0;
  constructor(crew: Crew<P, Rover<P, Kind>>, kit: Kit, id: number, team: number) {
    super(crew, kit, id, team);
    this.aim = new Aim(this.hand, this.skill, this.temper, this.dice);
  }

  /** Whether someone is in plain sight, whichever way they are facing. */
  protected abstract plain(p: P, o: P): boolean;
  /** Takes on someone just made out, or loses who they were on. */
  protected abstract engage(p: P, foe: P): void;
  protected abstract lose(p: P, foe: P): void;

  // What a game's own robot may see otherwise.
  /** With something to see to that someone lost is no reason to stop for. */
  protected get busy() {
    return !!this.errand;
  }
  /** Metres they look. */
  protected get sight() {
    return this.skill.far;
  }
  /** Whether they can make out someone in plain view `off` from the middle of it, whom they could see `far` off. */
  protected isLit(_p: P, _o: P, _off: number, _far: number) {
    return true;
  }
  /** How many metres off someone is to them, less for whom they would sooner go after, or Infinity not to at all. */
  protected distanceTo(_p: P, { d }: Seen<P>) {
    return d;
  }
  /** What there is to break. */
  protected targets(_p: P): readonly Thing[] {
    return this.crew.m.sentries;
  }
  protected inView(p: P, x: number, y: number, z: number) {
    return sees(this.crew.m.world, p.body.x, eyeOf(p.body), p.body.z, x, y, z);
  }

  /** How far off they could see someone: further through a scope, and further still the flash of one going off. */
  private farFor(p: P, o: P) {
    const flash = this.scoped(o) && o.weapon.cool > 0 ? FLASH : 1;
    return this.sight * (this.scoped(p) ? SCOPE : 1) * flash;
  }
  private spots(p: P, o: P) {
    const d = apart(o.body, p.body);
    const far = this.farFor(p, o);
    const off = Math.abs(spin(toward(p.body, o.body) - this.hand.yaw));
    return d < far && (d < 2 || off < VIEW) && this.plain(p, o) && this.isLit(p, o, off, far);
  }
  /** Goes after someone lost, or only felt. */
  protected after(trace: Trace | null) {
    const { memory } = this;
    if (trace?.id !== memory.trace?.id) this.nade = 0;
    memory.trace = trace;
    memory.watch = trace;
  }

  /** A look round: who they see, whom they go after of those, and who is lost. */
  protected look(p: P) {
    const { m } = this.crew;
    const was = this.foe;
    const seen: P[] = [];
    let best: P | null = null;
    let least = Infinity;
    this.noticing.begin();
    for (const o of m.players) {
      if (o === p || !o.alive || isMate(m, p, o)) continue;
      if (!this.spots(p, o)) {
        this.noticing.fade(o.id);
        if (!was) this.listen(p, o);
        continue;
      }
      const d = apart(o.body, p.body);
      const fired = o.weapon.cool > 0 && !this.arms(o.weapon.gun).quiet;
      if (o.id !== was && !this.makesOut(p, o, d, fired)) continue;
      seen.push(o);
      const score = this.scoreOf(p, o, d, fired);
      if (score < least) {
        least = score;
        best = o;
      }
    }
    this.many = seen.length;
    this.breakUp(p, seen);
    const kept = seen.some(o => o.id === was);
    if (kept) this.aim.gone = 0;
    this.spy(p);
    const lost = was && !kept ? m.find(was) : undefined;
    if (best) {
      if (best.id !== was) this.engage(p, best);
    } else if (was && !this.waitsFor(p, lost)) {
      this.foe = 0;
      if (lost?.alive) this.lose(p, lost);
    }
  }
  /** Someone running close by is heard, whoever can't be seen. Creeping, crouched, isn't. */
  private listen(p: P, { body: q }: P) {
    if (!q.ground || q.crouch || Math.hypot(q.vx, q.vz) <= RUN * 0.6) return;
    if (Math.hypot(q.x - p.body.x, q.y - p.body.y, q.z - p.body.z) < STEPS) this.hear(p, q);
  }
  private makesOut(p: P, o: P, d: number, fired: boolean) {
    const { memory, skill } = this;
    const how = {
      d,
      seems: (d * skill.far) / this.farFor(p, o),
      aside: Math.abs(spin(toward(p.body, o.body) - this.hand.yaw)) / VIEW,
      fired,
      expected: !!memory.watch && apart(o.body, memory.watch) < 5,
      wary: memory.owed(o.id) >= 2,
    };
    return this.noticing.makesOut(o.id, o.body, how, skill.notice, this.dice);
  }
  /**
   * How pressing someone is, less being more: the one they are on, unless another is nearer, shooting at them,
   * reloading, looking the other way, or whoever put them out last.
   */
  private scoreOf(p: P, o: P, d: number, fired: boolean) {
    const { memory, mood, temper: t } = this;
    const facing = Math.abs(spin(o.yaw - toward(o.body, p.body)));
    const aimed = fired && facing < 0.3;
    if (o.id === memory.shy.id && this.crew.m.ticks < memory.shy.until && d > 7 && !aimed) return Infinity;
    return (
      this.distanceTo(p, { o, d, aimed, facing }) -
      (o.id === this.foe ? 4 + 6 * t.patient : 0) -
      (aimed ? 5 : 0) -
      (o.weapon.reload ? 3 + 5 * t.bold : 0) -
      (facing > 2 ? 2 + 4 * t.bold : 0) -
      (o.id === mood.by ? 3 + 8 * mood.sore : 0) -
      (memory.owed(o.id) >= 2 ? 1 + 4 * t.bold : 0)
    );
  }
  /** Gone for a moment, out of sight but not far off, they stay on them, aiming where they went. */
  private waitsFor(p: P, lost: P | undefined) {
    if (!lost?.alive || apart(lost.body, p.body) >= this.sight * (this.scoped(p) ? SCOPE : 1) * 1.15) return false;
    return (this.aim.gone += LOOK) < ticks(GRACE);
  }
  /** A knot of them standing close together is what a grenade is for. */
  protected breakUp(p: P, seen: readonly P[]) {
    if (seen.length < 2 || !p.grenades || this.pocket.item !== null) return;
    let knot: readonly P[] = [];
    for (const a of seen) {
      const near = seen.filter(o => apart(o.body, a.body) < KNOT);
      if (near.length > knot.length) knot = near;
    }
    if (knot.length >= 2 && this.dice.chance(0.1 + 0.4 * this.temper.grenades))
      this.toss(p, amid(knot, knot[0].body.y));
  }
  /**
   * Anything there is to break in sight and in reach of their gun: the nearest is one to break, once nobody is about to
   * fight. Not with something else to see to, unless already after it.
   */
  private spy(p: P) {
    const { m } = this.crew;
    const b = p.body;
    let near = Math.min(this.skill.far, this.arms(p.weapon.gun).reach * 0.85);
    let id = 0;
    for (const s of this.targets(p)) {
      const owner = m.find(s.by);
      const d = apart(s, b);
      if (s.by === p.id || (m.teams && owner?.team === p.team) || d >= near) continue;
      if (d > 3 && Math.abs(spin(toward(b, s) - this.hand.yaw)) > VIEW) continue;
      if (!this.inView(p, s.x, s.y + 0.6, s.z)) continue;
      near = d;
      id = s.id;
    }
    if (!id || (id !== this.scrap && (this.scrap || this.errand))) return;
    this.scrap = id;
    this.scrapSeen = m.ticks;
  }

  /**
   * Turns to someone. Lost a moment ago and back, they carry on where they were, aim and all. True if they were known
   * to be about: just lost, which is no surprise, or just felt, which is half expected.
   */
  protected takeOn(p: P, foe: P, ease: number) {
    const { aim, memory, mood, temper: t } = this;
    const now = this.crew.m.ticks;
    const { trace, lost } = memory;
    const back = lost?.id === foe.id && now - lost.at < ticks(AGAIN) ? lost : null;
    this.foe = foe.id;
    memory.lost = null;
    aim.turnTo(!!back);
    if (!back) this.strafe.restart();
    const known = trace?.id === foe.id && now - trace.at < ticks(2);
    if (known && !trace.felt) aim.resume(back?.seen ?? 0);
    else {
      aim.meet(foe.body, { known, person: !isRobot(foe.id), ease });
      if (apart(foe.body, p.body) < 6) mood.shaken = Math.min(1, mood.shaken + 0.3 * t.jumpy);
    }
    this.after(null);
    memory.rumour = this.noticing.peer = null;
    this.startle = 0;
    return known;
  }

  /**
   * Paint landing close or stopped by a shield, perhaps from nowhere, from a player's gun or sentry or grenade at
   * `from`. They flinch, guess where it came from, and then turn to fight or run for it.
   */
  hit(p: P, by: P, from: Source = by.body) {
    const { dice, hand, mood, temper: t } = this;
    const { rnd } = dice;
    mood.shaken = Math.min(1, mood.shaken + 0.4 + 0.4 * t.jumpy);
    hand.ex += bell(rnd) * 0.12 * (0.5 + t.jumpy);
    hand.ey += bell(rnd) * 0.08 * (0.5 + t.jumpy);
    // Busy with someone, only the jumpy look away.
    if (this.foe === by.id || (this.foe && !dice.chance(t.jumpy * 0.6))) return;
    this.foe = 0;
    this.startle = dice.ticks(0.12, 0.3, 1.6 - t.quick);
    const yaw = hand.yaw + bell(rnd) * 0.4 * (0.4 + t.jumpy);
    this.gaze.startle(yaw, hand.pitch + bell(rnd) * 0.2 * (0.4 + t.jumpy));
    if (from.sentry && this.blamesSentry(from)) return;
    this.guessAt(p, by, from);
    this.flee = this.daring() < dice.between(0.2, 0.7);
    // With something to see to, they keep going, only looking that way.
    if (!this.busy) this.feet?.stop();
  }
  /** They know where that came from: the sentry to break, rather than whoever put it there. */
  private blamesSentry(from: Spot) {
    this.nest = spotOf(from);
    const { m } = this.crew;
    const sentry = m.sentries.find(s => apart(s, from) < 1.5);
    if (!sentry) return false;
    this.scrap = sentry.id;
    this.scrapSeen = m.ticks;
    this.flee = false;
    this.feet?.stop();
    return true;
  }
  /** About where paint that they felt must have come from. */
  private guessAt(p: P, by: P, from: Spot) {
    const { dice, temper: t } = this;
    const b = p.body;
    const yaw = toward(b, from) + bell(dice.rnd) * (0.9 - 0.6 * t.quick);
    const d = apart(b, from) * dice.between(0.6, 1.3);
    const at = { x: b.x - Math.sin(yaw) * d, y: from.y + 0.2, z: b.z - Math.cos(yaw) * d };
    const now = this.crew.m.ticks;
    this.after({ id: by.id, ...at, vx: 0, vz: 0, at: now, sure: 0.8, hold: 0, chased: false, felt: true });
    this.note(at);
  }

  /** Gets a grenade out to lob at a spot, if it is in reach and none of their own are near it. */
  protected toss(p: P, at: Spot) {
    const { dice, kit, memory } = this;
    const { m } = this.crew;
    const way = throwAt(m.world, p.body, at, this.crew.mates(p), kit.toss, this.temper, dice);
    if (!way) return false;
    const ready = dice.ticks(0.2, 0.5);
    this.pocket.take(kit.grenade, way, ready);
    // They wait for it to go off before going after anyone there.
    this.boom = m.ticks + ready + ticks(0.6) + kit.toss.fuse;
    if (memory.trace) memory.trace.hold = Math.max(memory.trace.hold, this.boom - m.ticks);
    return true;
  }
  /** Whether a spot is too far off to throw anything to. */
  protected isPastThrow(b: Spot, at: Spot) {
    return apart(at, b) > lobReach(this.kit.toss);
  }
}
/** The middle of some people, at that height. */
export const amid = (all: readonly { body: Spot }[], y: number): Spot => ({
  x: all.reduce((sum, o) => sum + o.body.x, 0) / all.length,
  y,
  z: all.reduce((sum, o) => sum + o.body.z, 0) / all.length,
});
