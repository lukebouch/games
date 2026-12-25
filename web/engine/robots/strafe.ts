// How a robot moves its feet in a fight, side to side in a rhythm of its own: the restless change it often, often back
// the other way; the patient crouch to shoot; and now and then a hop.
import { clamp } from '../../kit/math.ts';
import { eyeOf, type Body } from '../body.ts';
import { CROUCH, IDLE, JUMP, type Control } from '../control.ts';
import { RUN, ticks } from '../numbers.ts';
import { sees, type World } from '../world.ts';
import type { Dice } from './dice.ts';
import type { Skill, Temper } from './temper.ts';

/** How the fight they are moving in is going. */
export type Bout = {
  foe: Body;
  /** Metres to them. */
  d: number;
  scoped: boolean;
  /** Ticks until their own gun can fire again, and whether it is being filled. */
  cool: number;
  reloading: boolean;
  shaken: number;
  /** They have somewhere to be, and don't stop to shoot at anyone far off. */
  hurried: boolean;
};
/** Metres within which they don't stop to shoot. */
export const CLOSE = 10;

export class Strafe {
  private readonly skill: Skill;
  private readonly temper: Temper;
  private readonly dice: Dice;
  /** Ticks left of this step, which way it goes, from -1 to 1, and whether it is crouched or has a hop in it. */
  private left = 0;
  side = 0;
  private low = false;
  private hop = false;
  /** Whether they stop to shoot this time, and whether they could still see over what is in front of them crouched. */
  private plants = false;
  private seesOver = true;
  /** The step they are actually making, eased towards what they mean, and the tick they last did. */
  private x = 0;
  private z = 0;
  private stepped = -1;
  constructor(skill: Skill, temper: Temper, dice: Dice) {
    this.skill = skill;
    this.temper = temper;
    this.dice = dice;
  }

  begin() {
    this.x = this.z = 0;
  }
  /** Someone new to fight: a new step at once. */
  restart() {
    this.left = 0;
  }
  /** Whether they stop to shoot. */
  get planted() {
    return this.plants;
  }

  /** A tick of it, before `step` or `stand`. */
  think(b: Body, w: World, bout: Bout) {
    if (--this.left > 0) return;
    const { dice, temper: t } = this;
    const { d, scoped, reloading } = bout;
    this.left = dice.ticks(0.25, 1.3, 1.5 - t.restless);
    const dodge = clamp(this.skill.dodge + 0.3 * bout.shaken, 0, 1);
    this.side = dice.chance(dodge) ? this.newSide() * dice.between(0.5, 1) : 0;
    this.low =
      !reloading && dice.chance((this.side ? 0.1 : 0.3) + 0.4 * t.patient * (d > 12 ? 1 : 0.4) - 0.3 * t.restless);
    this.hop = dice.chance(0.12 * t.restless * (0.5 + t.bold));
    // From afar the steady nearly always stop to shoot, the restless seldom.
    this.plants =
      scoped || (d > CLOSE && !(bout.hurried && d > 25) && dice.chance(0.2 + 0.8 * t.steady * (1 - 0.6 * t.restless)));
    // With a scope: still to shoot, maybe low, and only a step aside while the gun cycles.
    if (scoped) {
      this.side = bout.cool > 0 && dice.chance(dodge * 0.6) ? this.side || (dice.chance(0.5) ? -1 : 1) : 0;
      this.low = dice.chance(0.25 + 0.6 * t.patient);
      this.hop = false;
    }
    // Crouching only where they would still see over whatever is in front of them.
    const { foe } = bout;
    this.seesOver =
      !(this.low || t.patient > 0.5) ||
      sees(w, b.x, eyeOf({ y: b.y, crouch: true }), b.z, foe.x, foe.y + (foe.crouch ? 0.6 : 0.9), foe.z);
    if (!this.seesOver) this.low = false;
  }
  private newSide() {
    const { dice } = this;
    if (this.side && dice.chance(0.3 + 0.5 * this.temper.restless)) return -Math.sign(this.side);
    return dice.chance(0.5) ? -1 : 1;
  }
  /** Planted to shoot. */
  stand(): Control {
    return { ...IDLE, b: (this.low || this.temper.patient > 0.5) && this.seesOver ? CROUCH : 0 };
  }
  /**
   * Moves `side` and `fwd` as they look towards `yaw`, but never off an edge, which `isFloor` says of a way along the
   * field's axes. Feet don't change direction at once: from however they were going, they ease into the new step, the
   * restless quicker.
   */
  step(
    b: Body,
    yaw: number,
    now: number,
    { side, fwd }: { side: number; fwd: number },
    isFloor: (x: number, z: number) => boolean,
  ): Control {
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    if (!isFloor(cos * side - sin * fwd, -sin * side - cos * fwd)) {
      this.side = side = -side;
      fwd = 0;
      if (!isFloor(cos * side, -sin * side)) side = 0;
    }
    let buttons = this.low ? CROUCH : 0;
    if (this.hop && b.ground) {
      buttons |= JUMP;
      this.hop = false;
    }
    if (this.stepped !== now - 1) {
      this.x = clamp((b.vx * cos - b.vz * sin) / RUN, -1, 1);
      this.z = clamp((-b.vx * sin - b.vz * cos) / RUN, -1, 1);
    }
    this.stepped = now;
    const ease = 1 / ticks(0.16 - 0.08 * this.temper.restless);
    this.x += (side - this.x) * ease;
    this.z += (fwd - this.z) * ease;
    if (!isFloor(cos * this.x - sin * this.z, -sin * this.x - cos * this.z)) {
      this.x = side;
      this.z = fwd;
    }
    return { ...IDLE, b: buttons, side: this.x, fwd: this.z };
  }
}
