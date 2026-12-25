// A robot's gun on the one it is fighting: how long until it dares fire, how far off it holds, and when it pulls the
// trigger.
import { angle as spin, clamp } from '../../kit/math.ts';
import type { Body } from '../body.ts';
import type { Hand } from '../hand.ts';
import { RUN, ticks } from '../numbers.ts';
import type { Dice } from './dice.ts';
import type { Mood, Skill, Temper } from './temper.ts';

/** The gun in hand, as far as it goes to how its carrier fights. */
export type Arms = {
  /** It is looked through at someone far off, and fired from a standstill, one ball at a time. */
  scoped: boolean;
  /** It is lobbed and bursts, `blast` metres across, or 0 for one fired straight. */
  blast: number;
  /** How far its balls carry, in metres, and how far off it is best fired from, or 0 for as they like. */
  reach: number;
  best: number;
  /** How far apart the balls of one shot fly, as a share of how far they go. */
  fan: number;
  /** How fast its balls leave and how hard they fall. */
  speed: number;
  gravity: number;
  /** The lowest it can be pointed, in radians, if it is only ever lobbed. */
  least: number;
  /** Firing it gives nobody away. */
  quiet: boolean;
};
/** Which way to point a gun. */
export type Bearing = { yaw: number; pitch: number };

/** Metres past which, without a scope, someone is a speck and the aim wanders more and more. */
const SPECK = 22;
/**
 * Metres past which even through a scope the aim on a person wanders more and more, so that being picked off from
 * beyond where they could see it coming is rare.
 */
const SNIPE = 45;

export class Aim {
  private readonly hand: Hand;
  private readonly skill: Skill;
  private readonly temper: Temper;
  private readonly dice: Dice;
  /** Ticks since they made this foe out, before they may fire, and frozen. */
  seen = 0;
  react = 0;
  hesitate = 0;
  /** Ticks this foe has been out of sight. */
  gone = 0;
  /** Which way they think the foe is going, in metres a second. */
  readonly going = { x: 0, z: 0 };
  /** Ticks until the next burst. */
  rest = 0;
  /** Balls left of this one, once it has begun. */
  private burst = 0;
  /**
   * Balls still to put beside a person just taken on rather than on them, and how many metres to which side: paint
   * landing close is their warning.
   */
  private warn = 0;
  private wide = 0;
  /** Where the aim was going and how fast, in radians a second. */
  private last: Bearing = { yaw: 0, pitch: 0 };
  private turning = 0;
  private tilting = 0;
  constructor(hand: Hand, skill: Skill, temper: Temper, dice: Dice) {
    this.hand = hand;
    this.skill = skill;
    this.temper = temper;
    this.dice = dice;
  }

  begin() {
    this.seen = this.burst = this.rest = this.gone = 0;
  }
  /** Gives this foe up. */
  drop() {
    this.burst = 0;
  }
  /** Someone else to fight, unless they were on them only a moment ago. */
  turnTo(back: boolean) {
    this.gone = 0;
    if (!back) this.burst = this.warn = 0;
  }
  /** Someone lost a moment ago and seen again is no surprise: they carry on much as they were. */
  resume(seen: number) {
    this.seen = Math.max(ticks(0.3), seen);
    this.react = this.hesitate = 0;
  }
  /**
   * Someone new, or `known` only by paint from them, who is half expected. `ease` is how much easier they go on them,
   * from 0 to 1.
   */
  meet(foe: Body, { known, person, ease }: { known: boolean; person: boolean; ease: number }) {
    const { dice, skill, temper: t } = this;
    this.seen = 0;
    // A person needs a moment to react to being seen too, so they wait about as long again as noticing took before
    // firing at one, and longer for one they go easy on.
    this.react = known
      ? 0
      : ticks(skill.notice * (person ? dice.between(0.5, 1) * (1 + ease) : dice.between(0.1, 0.4)));
    // And the first ball or two at a person go close by, not on them: paint landing near is the warning a person gets
    // that they have been seen.
    this.warn = person && !known ? 1 + (dice.chance(0.5) ? 1 : 0) + (ease > 0.5 ? 1 : 0) : 0;
    this.wide = (dice.chance(0.5) ? 1 : -1) * dice.between(1, 1.8);
    this.hesitate = !known && dice.chance(0.1 + 0.45 * t.jumpy * (1 - t.bold)) ? dice.ticks(0.1, 0.45) : 0;
    // They don't yet know which way someone is going.
    this.going.x = foe.vx * dice.between(0, 0.6);
    this.going.z = foe.vz * dice.between(0, 0.6);
  }

  /** A tick on them. Which way they think someone is going takes a moment to catch up when that changes. */
  follow(foe: Body) {
    const { temper: t, going } = this;
    if (!this.gone) this.seen++;
    const catchUp = 1 / ticks(0.15 - 0.08 * t.quick - 0.03 * t.knack);
    going.x += (foe.vx - going.x) * catchUp;
    going.z += (foe.vz - going.z) * catchUp;
  }
  /** How well they have got the measure of them, better the longer they have been on them. */
  get tracked() {
    return Math.min(1, this.seen / ticks(0.8 + 1.6 * (1 - this.temper.steady)));
  }
  /**
   * The gun is to come to bear `to` there. A person can't see where a robot's eyes are, only where its gun goes, so on
   * one the aim comes on more as theirs would.
   */
  bring(to: Bearing, person: boolean) {
    const { hand, dice, skill, temper: t } = this;
    if (this.seen === 1) {
      this.turning = this.tilting = 0;
      // The first shots are usually off, often past where they meant, and walked on after.
      hand.ex += (Math.sign(spin(to.yaw - hand.yaw)) || 1) * skill.wild * dice.between(0.3, 1.8) * (1.3 - t.steady);
      hand.ey += skill.wild * dice.between(-0.6, 0.6);
      // Having looked their way while making them out is having a look, not the gun on them: from there it still has to
      // be brought on.
      if (person && Math.abs(spin(to.yaw - hand.yaw)) < 0.15) {
        hand.ex += (dice.chance(0.5) ? 1 : -1) * dice.between(0.15, 0.35);
        hand.ey += dice.between(-0.08, 0.08);
      }
    } else {
      this.turning += (spin(to.yaw - this.last.yaw) * 60 - this.turning) * 0.3;
      this.tilting += ((to.pitch - this.last.pitch) * 60 - this.tilting) * 0.3;
    }
    this.last = to;
  }
  /**
   * How far off the aim wanders at someone `d` metres off. Better the longer they have been on someone; worse on the
   * move, just turned, or shaken, or on someone they go easy on.
   * Far off, without a scope, more still: someone a long way off is a speck to anyone. With one, a person far off
   * still is.
   */
  wander(b: Body, d: number, { scoped, person, ease }: { scoped: boolean; person: boolean; ease: number }, mood: Mood) {
    const { hand, temper: t } = this;
    const speed = Math.hypot(b.vx, b.vz) / RUN;
    let speck = 1;
    if (!scoped) speck = 1 + (Math.max(0, d - SPECK) / 16) ** 2;
    else if (person) speck = 1 + (Math.max(0, d - SNIPE) / 30) ** 2;
    hand.drift(
      this.skill.wild *
        (scoped ? 0.25 : 0.42) *
        speck *
        (1.5 - 0.9 * this.tracked) *
        (1 + 0.8 * speed * (1.2 - t.steady)) *
        (1 + 1.2 * mood.shaken + 0.5 * mood.tilt) *
        (1 + 0.6 * hand.busy) *
        (1 + 0.6 * ease),
      0.25 + 0.5 * t.steady,
      this.dice.rnd,
    );
  }
  /** Moves the hand on to where the gun is to point, `d` metres off. How far it still has to go. */
  move(d: number, person: boolean): Bearing {
    const { hand, last, tracked } = this;
    const follow = (person ? tracked * tracked : tracked) * (0.7 + 0.3 * this.temper.steady);
    const miss = this.warn ? Math.atan2(this.wide, Math.max(1, d)) : 0;
    hand.move(last.yaw + miss + hand.ex, last.pitch + hand.ey, this.turning * follow, this.tilting * follow);
    return { yaw: spin(last.yaw + miss + hand.ex - hand.yaw), pitch: last.pitch + hand.ey - hand.pitch };
  }
  /**
   * Whether the gun is on them, as far as they can tell, with so far still to go: tappers wait for it, sprayers don't,
   * and the eager go as it swings on. A shot through a scope is a considered one, still and settled.
   */
  isOn(off: Bearing, d: number, { scoped, blast, fan }: Arms) {
    const { temper: t } = this;
    const swinging = off.yaw * this.hand.vy > 0;
    let on: number;
    if (blast) on = clamp(Math.atan2(blast * 0.4, d), 0.02, 0.2);
    else if (scoped) on = clamp(Math.atan2(0.25, d), 0.008, 0.05) + (swinging ? t.eager * 0.015 : 0);
    else
      on = clamp(Math.atan2(0.45, d) * (1 + 2.5 * t.spray) + fan * 0.5, 0.025, 0.16) + (swinging ? t.eager * 0.06 : 0);
    return Math.abs(off.yaw) < on && Math.abs(off.pitch) < on * 1.3;
  }
  /** They hold the trigger down for a tick. True if that was the last of a burst. `ready` is that a ball leaves now. */
  pull(ready: boolean, { scoped, blast }: Arms) {
    const { dice, skill } = this;
    if (!this.burst) this.burst = scoped || blast ? 1 : Math.round(dice.between(...skill.burst));
    if (!ready) return false;
    if (this.warn) this.warn--;
    if (--this.burst) return false;
    this.rest = scoped ? dice.ticks(0.1, 0.7, 1.5 - this.temper.patient) : dice.ticks(...skill.rest);
    return true;
  }
}
