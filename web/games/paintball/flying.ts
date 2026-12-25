// Robots on the wing. With the elytra they fly somewhere far off between fights: off the ground with a double tap of
// jump from a standstill, then firing straight down to climb, gliding along once up, and down to where they were going
// once near.
import { clamp } from '../../kit/math.ts';
import { eyeOf, type Body } from '../../engine/body.ts';
import { IDLE, JUMP, type Control } from '../../engine/control.ts';
import type { Hand } from '../../engine/hand.ts';
import type { Dice } from '../../engine/robots/dice.ts';
import { apart, spotOf, toward, type Spot } from '../../engine/robots/spots.ts';
import { lieAt, sees, type World } from '../../engine/world.ts';
import type { PaintballMatch, Player } from './match.ts';
import { FIRE } from './protocol.ts';
import { RPG, SNIPER } from './rules.ts';

/**
 * They fly only somewhere at least FLY m off, firing down to climb to CRUISE m up whenever they are below LOW and
 * slower than SLOW m a second, and come down from within LAND m of it, past how high they are.
 */
const FLY = 24;
const CRUISE = 8;
const LOW = 2.5;
const SLOW = 5;
const LAND = 10;
/** Taking off is STOP ticks standing still, a jump and another TAKEOFF ticks later. */
const STOP = 8;
const TAKEOFF = 6;

/** Whether nothing is in the way of going straight up to `up`, along at that height, and down there. */
const isOpen = (w: World, b: Body, to: Spot, up: number) =>
  sees(w, b.x, eyeOf(b), b.z, b.x, up, b.z) &&
  sees(w, b.x, up, b.z, to.x, up, to.z) &&
  sees(w, to.x, up, to.z, to.x, to.y + 1.5, to.z);

export class Wings {
  private readonly m: PaintballMatch;
  private readonly hand: Hand;
  private readonly dice: Dice;
  private readonly restless: number;
  /** Ticks since taking off, where to, and whether they are firing down to climb. */
  private flight: { t: number; to: Spot; up: boolean } | null = null;
  /** When they may next think about flying. */
  private next = 0;
  constructor(m: PaintballMatch, hand: Hand, dice: Dice, restless: number) {
    this.m = m;
    this.hand = hand;
    this.dice = dice;
    this.restless = restless;
  }
  get isOut() {
    return !!this.flight;
  }
  fold() {
    this.flight = null;
  }
  /**
   * Whether to fly to `to` rather than walk there: with the elytra, somewhere far, under open sky with nothing in the
   * way up high, and more often for the restless.
   */
  takesOff({ body: b, weapon }: Player, to: Spot): boolean {
    const { m, dice } = this;
    if (m.settings.elytra !== 1 || !b.ground || b.wade || b.ride || b.crouch || m.ticks < this.next) return false;
    // The Sniper and the RPG fire too seldom to climb on.
    if (weapon.gun === SNIPER || weapon.gun === RPG || weapon.reload || weapon.ammo < weapon.hopper / 3) return false;
    this.next = m.ticks + dice.ticks(1, 3);
    const up = Math.max(b.y, to.y) + CRUISE;
    if (apart(to, b) < FLY || up + 2 > m.world.ceiling || !isOpen(m.world, b, to, up)) return false;
    if (!dice.chance(0.3 + 0.6 * this.restless)) return false;
    this.flight = { t: 0, to: spotOf(to), up: true };
    return true;
  }
  /** A tick of it, or null once down again. `clear` is that their gun is up and no teammate is underneath. */
  fly(b: Body, clear: () => boolean): Control | null {
    const { hand, m } = this;
    const flight = this.flight!;
    const { to } = flight;
    const way = toward(b, to);
    // Stopping first, so as to go straight up, then a jump and another while still rising.
    if (++flight.t <= STOP + TAKEOFF) {
      hand.move(way, -0.4, 0, 0, 0.9);
      return { ...IDLE, b: flight.t === STOP + 1 || flight.t === STOP + TAKEOFF ? JUMP : 0 };
    }
    if (!b.glide) {
      this.flight = null;
      this.next = m.ticks + this.dice.ticks(2, 5);
      return null;
    }
    const d = apart(to, b);
    const high = b.y - Math.max(lieAt(m.world, b.x, b.z), to.y);
    const speed = Math.hypot(b.vx, b.vz);
    if (high < LOW) flight.up = true;
    else if (high > CRUISE) flight.up = false;
    const isNear = d < LAND + high;
    const climbs = flight.up && speed < SLOW && !isNear;
    // Low, they climb by firing straight down, though only once slow, as looking down while going fast is a dive:
    // first they pull up, trading speed for height. Along, a shallow dive builds speed, and with it they hold their
    // height.
    let pitch = speed < 10 ? -0.12 : clamp(0.06 * (CRUISE - high), -0.2, 0.2);
    if (isNear) pitch = clamp(Math.atan2(to.y - b.y, d), -1.2, -0.2);
    else if (flight.up) pitch = climbs ? -1.5 : 0.35;
    hand.move(way, pitch, 0, 0, 1);
    return { ...IDLE, b: climbs && hand.pitch < -1.2 && clear() ? FIRE : 0 };
  }
}
