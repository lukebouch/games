// Every robot in a match, and what they share: the map's ways, and who hears what.
import { clamp } from '../../kit/math.ts';
import { isRobot } from '../../kit/robots.ts';
import { eyeOf } from '../body.ts';
import { HIDDEN, sunk } from '../world.ts';
import type { Control } from '../control.ts';
import { guideOf, type Guide } from '../nav.ts';
import { ticks } from '../numbers.ts';
import { placeFor } from '../thrown.ts';
import { Traffic } from '../traffic.ts';
import type { Feet } from './feet.ts';
import type { Ground } from './ground.ts';
import { Search, type Within } from './search.ts';
import { isMate, type Match, type Someone } from './someone.ts';
import { apart, spotOf, type Spot } from './spots.ts';
import { SKILLS, STYLES, type Skill, type Style, type Temper } from './temper.ts';

/** How far a gun is heard, how near paint has to land to be felt, and how near their head it has to pass. */
const EARSHOT = 40;
const NEAR = 3;
const PASS = 1.5;
/** How far a teammate's shout carries, and how far a teammate's end is heard about. */
const SHOUT = 45;
const WARN = 70;
/** Milliseconds of a tick that may go on learning a map, and on working out more about it once it is learnt. */
const GUIDE = 10;
export const LEARN = 4;

/** Where paint came from, and whether that was a sentry. */
export type Source = Spot & { sentry?: boolean };
/** A robot as its crew knows it. */
type Member<P extends Someone> = {
  readonly temper: Temper;
  readonly feet: Feet | null;
  seq: number;
  tick(p: P): Control;
  hear(p: P, at: Spot): void;
  told(p: P, at: Spot, hunts?: boolean): void;
  hit(p: P, by: P, from: Source): void;
};

export abstract class Crew<P extends Someone, R extends Member<P>> {
  readonly m: Match<P>;
  readonly rnd: () => number;
  /** The match's skill, before each robot's temper. */
  readonly skill: Skill;
  /** The map, once it is learnt. */
  ground: Ground | null = null;
  /** Where each side has lately noticed the other. */
  traffic: Traffic | null = null;
  private readonly robots = new Map<number, R>();
  private search: Search<P> | null = null;
  /** Shouts on their way to teammates: who hears, when, and where the foe was. */
  private calls: { to: number; at: number; s: Spot; hunts: boolean }[] = [];
  /** Each side's robots' knack so far. */
  private readonly knacks = [0, 0];
  /** Styles for robots yet to come. */
  private deck: Style[] = [];
  constructor(m: Match<P>, rnd: () => number) {
    this.m = m;
    this.rnd = rnd;
    this.skill = SKILLS[m.settings.skill] ?? SKILLS[1];
  }
  protected abstract hire(p: P): R;
  protected abstract groundOf(guide: Guide): Ground;
  /** Whether a sentry of their side may not go there, for what is near it. */
  abstract crowded(p: P, x: number, z: number): boolean;
  /** The circle that ways should keep inside where they can. */
  abstract within(): Within;

  get guide() {
    return this.ground?.guide ?? null;
  }
  /** The robot playing in a seat, made the first time it is asked for. */
  robot(p: P): R {
    let robot = this.robots.get(p.id);
    if (!robot) this.robots.set(p.id, (robot = this.hire(p)));
    return robot;
  }
  feetOf(p: P) {
    return this.robot(p).feet;
  }
  /** What a robot that has played is like and about, for the match's journal. */
  about(p: P) {
    return this.robots.get(p.id);
  }
  /** The sort of player a robot is, once it has played. */
  style(p: P) {
    return this.robots.get(p.id)?.temper.style;
  }
  steps(p: P) {
    const robot = this.robot(p);
    const k = robot.tick(p);
    return [{ seq: ++robot.seq, k }];
  }
  /**
   * A robot's knack, turned about if it would put its side further ahead of the other in knack, so neither side's
   * robots are much better than the other's.
   */
  even(team: number, knack: number): number {
    if (!this.m.teams || team < 0 || team > 1) return knack;
    if ((this.knacks[team] - this.knacks[1 - team]) * knack > 0) knack = -knack;
    this.knacks[team] += knack;
    return knack;
  }
  /** A style, dealt like cards so that a match has a mix of them rather than four of a kind. */
  deal(): Style {
    if (!this.deck.length) {
      this.deck = [...STYLES];
      for (let i = this.deck.length - 1; i > 0; i--) {
        const j = Math.floor(this.rnd() * (i + 1));
        [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
      }
    }
    return this.deck.pop()!;
  }

  /** Teammates still in. */
  mates(p: P): P[] {
    return this.m.teams ? this.m.players.filter(o => o !== p && o.alive && o.team === p.team) : [];
  }
  /** Robots on `p`'s side within a shout hear a moment later where `foe` is, who may be `alone`. */
  call(p: P, foe: P, alone = false) {
    const near = this.inEarshot(p, SHOUT);
    this.passOn(near, foe, alone ? this.hunter(near, foe) : undefined);
  }
  /** Which of those who hear of someone alone closes in on them, if any. */
  protected hunter(_near: readonly P[], _foe: P): P | undefined {
    return undefined;
  }
  /** Robots on `p`'s side near where they went out hear a moment later where that came from. */
  warn(p: P, foe: P) {
    this.passOn(this.inEarshot(p, WARN), foe);
  }
  private inEarshot(p: P, far: number) {
    return this.mates(p).filter(o => isRobot(o.id) && apart(o.body, p.body) < far);
  }
  private passOn(near: readonly P[], foe: P, hunter?: P) {
    for (const o of near) {
      const at = this.m.ticks + ticks(0.4 + this.rnd() * 0.8);
      this.calls.push({ to: o.id, at, s: spotOf(foe.body), hunts: o === hunter });
    }
  }
  /** Robots of the other side within `far` of someone hear them, unless they are under water. */
  hear(o: P, far = EARSHOT) {
    const { body } = o;
    if (sunk(this.m.world, body.x, eyeOf(body), body.z) > HIDDEN) return;
    for (const p of this.m.players) {
      if (!this.minds(p, o)) continue;
      if (Math.hypot(p.body.x - body.x, p.body.y - body.y, p.body.z - body.z) < far) this.robot(p).hear(p, body);
    }
  }
  /**
   * Paint from the other side landing close, or stopped by something close, fired from `from`. Whoever already felt it
   * go past, in `felt`, doesn't feel it again.
   */
  paint(at: readonly number[], by: P | undefined, from: Source, felt: readonly number[] = []) {
    if (!by) return;
    for (const p of this.m.players) {
      if (!this.minds(p, by) || felt.includes(p.id)) continue;
      const { x, y, z } = p.body;
      if (Math.hypot(x - at[0], y + 1 - at[1], z - at[2]) < NEAR) this.robot(p).hit(p, by, from);
    }
  }
  /**
   * Paint from the other side going past their head this tick, from `a` to `e`: a near miss is felt as one that lands
   * close. Each feels a ball once, and `felt` keeps who has.
   */
  pass(a: Spot, e: Spot, by: P | undefined, from: Source, felt: number[]) {
    if (!by) return;
    const dx = e.x - a.x;
    const dy = e.y - a.y;
    const dz = e.z - a.z;
    const l = dx * dx + dy * dy + dz * dz || 1;
    for (const p of this.m.players) {
      if (!this.minds(p, by) || felt.includes(p.id)) continue;
      const { x, z } = p.body;
      const y = eyeOf(p.body);
      const f = clamp(((x - a.x) * dx + (y - a.y) * dy + (z - a.z) * dz) / l, 0, 1);
      if (Math.hypot(a.x + dx * f - x, a.y + dy * f - y, a.z + dz * f - z) >= PASS) continue;
      felt.push(p.id);
      this.robot(p).hit(p, by, from);
    }
  }
  /** Whether `p` is a robot still in, against `o`. */
  private minds(p: P, o: P) {
    return isRobot(p.id) && p.alive && p !== o && !isMate(this.m, p, o);
  }
  /** Whether a sentry put down now facing `yaw` would be allowed. */
  room(p: P, yaw: number) {
    const at = placeFor(this.m.world, p.body, yaw);
    return !!at && !this.crowded(p, at.x, at.z);
  }
  /** Sentries of their side's. */
  protected sentriesOf(p: P) {
    return this.m.sentries.filter(s => {
      const owner = this.m.find(s.by);
      return s.by === p.id || (this.m.teams && owner?.team === p.team);
    });
  }

  tick() {
    this.deliver();
    if (this.learn()) this.search!.tick(this);
  }
  private deliver() {
    const { m } = this;
    if (!this.calls.length) return;
    this.calls = this.calls.filter(({ to, at, s, hunts }) => {
      if (at > m.ticks) return true;
      const p = m.find(to);
      if (p?.alive && isRobot(p.id) && m.phase.is('play')) this.robot(p).told(p, s, hunts);
      return false;
    });
  }
  /** Learns the map, a piece a tick. True once it was already learnt. */
  protected learn(): boolean {
    const { m } = this;
    if (!this.ground) {
      // Not learnt before the countdown, the map is learnt in bigger pieces from then on.
      const guide = guideOf(m.world, GUIDE, m.phase.is('ready') ? m.phase.left : 0);
      if (guide) {
        this.ground = this.groundOf(guide);
        this.search = new Search(guide, m.world);
      }
      return false;
    }
    this.traffic ??= new Traffic(m.world.w, m.world.d);
    if (m.ticks % ticks(0.5) === 0) this.traffic.fade();
    return true;
  }
}
