// Where a robot's head points between fights: mostly along the way, with a look down side passages and behind now and
// then, round about when stopped, and at anything half seen.
import { angle as spin } from '../../kit/math.ts';
import { eyeOf, type Body } from '../body.ts';
import type { Hand } from '../hand.ts';
import { nodeAt, type Nav } from '../nav.ts';
import { ticks } from '../numbers.ts';
import { lieAt, sees, type World } from '../world.ts';
import type { Dice } from './dice.ts';
import { corner, toward, type Spot } from './spots.ts';
import type { Temper } from './temper.ts';

/** What there is to look at just now. */
export type Around = {
  /** Someone half noticed. */
  peer: Spot | null;
  /** Along the way they are going, or null when not going anywhere. */
  way: number | null;
  /** Somewhere they heard someone. */
  rumour: Spot | null;
  /** The way to watch from a spot they are holding, or null. */
  face: number | null;
  /** How likely a look round is to be behind them. */
  behind: number;
  /** They are wedged somewhere, and only shaking themselves loose. */
  shaking: boolean;
};

export class Gaze {
  private readonly hand: Hand;
  private readonly temper: Temper;
  private readonly dice: Dice;
  /** Ticks left of a look somewhere, and until the next. */
  private glance = 0;
  private nextGlance = 0;
  /** Where that look goes. Up and down it also holds between looks. */
  private yaw = 0;
  private pitch = 0;
  /** Ticks until they look another way from where they stand. */
  private scan = 0;
  /** A corner ahead to keep an eye on while on the move, and ticks until they look for another. */
  private corner: number | null = null;
  private cornerAt = 0;
  constructor(hand: Hand, temper: Temper, dice: Dice) {
    this.hand = hand;
    this.temper = temper;
    this.dice = dice;
  }

  begin() {
    this.corner = null;
  }
  at(b: Body, s: Spot, ease: number) {
    const pitch = Math.atan2(s.y - eyeOf(b), Math.max(0.5, Math.hypot(s.x - b.x, s.z - b.z)));
    this.hand.move(toward(b, s), pitch, 0, 0, ease);
  }
  /** A look that way for so many ticks, level, before any other. */
  turnTo(yaw: number, long: number) {
    this.glance = long;
    this.yaw = yaw;
    this.pitch = 0;
    this.nextGlance = this.glance + ticks(1);
  }
  /** From here on they watch another way from the spot they hold. */
  rescan() {
    this.scan = 0;
  }
  /** Turned about, they look that way at the next chance. */
  face(yaw: number) {
    this.yaw = yaw;
  }
  /** A twitch at something that startled them, which `flinch` carries out. */
  startle(yaw: number, pitch: number) {
    this.yaw = yaw;
    this.pitch = pitch;
  }
  flinch() {
    this.hand.move(this.yaw, this.pitch);
  }

  /** A tick between fights. */
  wander(b: Body, w: World, nav: Nav, { peer, way, rumour, face, behind, shaking }: Around) {
    const { hand } = this;
    if (peer) return this.at(b, peer, 0.8);
    if (this.glance > 0) {
      this.glance--;
      return hand.move(this.yaw, this.pitch, 0, 0, 0.6);
    }
    if (--this.nextGlance <= 0) return this.lookRound(b, w, nav, way ?? hand.yaw, rumour, behind);
    if (way !== null && !shaking) return this.watchCorners(b, w, way);
    this.lookAbout(b, w, face);
    hand.move(hand.yaw, this.pitch, 0, 0, 0.5);
  }
  /** Chooses where to look next: towards a rumour, behind, or down a side passage. */
  private lookRound(b: Body, w: World, nav: Nav, ahead: number, rumour: Spot | null, behind: number) {
    const { dice, temper: t } = this;
    this.nextGlance = dice.ticks(2, 5, 1.4 - 0.5 * t.restless - 0.4 * t.jumpy);
    this.glance = dice.ticks(0.25, 0.6);
    this.pitch = dice.between(-0.12, 0.06);
    if (rumour) this.yaw = toward(b, rumour);
    else if (dice.chance(behind)) this.yaw = ahead + Math.PI + dice.between(-0.5, 0.5);
    else {
      const turn = dice.between(1, 1.6) * (dice.chance(0.5) ? 1 : -1);
      this.yaw = ahead + dice.between(-0.6, 0.6);
      const side = [ahead + turn, ahead - turn].find(yaw => isPassage(b, w, nav, yaw));
      if (side !== undefined) this.yaw = side;
    }
  }
  /** On the move, an eye on the corners ahead, where someone could step out. */
  private watchCorners(b: Body, w: World, way: number) {
    if (--this.cornerAt <= 0) {
      this.cornerAt = this.dice.ticks(0.4, 0.9);
      this.corner = corner(w, b.x, eyeOf(b), b.z, way);
    }
    const look = this.corner !== null && Math.abs(spin(this.corner - way)) < 0.9 ? this.corner : way;
    this.hand.move(look, this.pitch * 0.5, 0, 0, 0.8);
  }
  /**
   * Stopped: a look one way, then another, or holding a spot, about the way they are watching, and down from up high.
   */
  private lookAbout(b: Body, w: World, face: number | null) {
    if (--this.scan > 0) return;
    const { dice, temper: t } = this;
    this.scan = dice.ticks(0.6, 1.6, face === null ? 1 : 1 + t.patient);
    this.yaw =
      face === null ? this.hand.yaw + dice.between(-1.4, 1.4) : face + dice.between(-0.6, 0.6) * (1.3 - t.patient);
    const high = face !== null && b.y - lieAt(w, b.x, b.z) > 1.3;
    this.pitch = high ? dice.between(-0.3, -0.05) : dice.between(-0.12, 0.06);
    this.glance = this.scan;
  }
}
/** Whether there is somewhere to stand a few steps off that way that can be seen from here. */
function isPassage(b: Body, w: World, nav: Nav, yaw: number) {
  const n = nodeAt(nav, b.x - Math.sin(yaw) * 5, b.y, b.z - Math.cos(yaw) * 5, 1);
  return n >= 0 && Math.abs(nav.y[n] - b.y) < 1 && sees(w, b.x, eyeOf(b), b.z, nav.x[n], nav.y[n] + 1.2, nav.z[n]);
}
