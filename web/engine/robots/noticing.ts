// How a robot comes to notice someone in view: not at once, but slower at the edge of sight and far off, for someone
// still or crouched, and quicker close, in the middle, for someone moving or firing, or where they expected someone.
import type { Body } from '../body.ts';
import type { Dice } from './dice.ts';
import type { Spot } from './spots.ts';

/** Half of how wide they see. */
export const VIEW = 1;
/** Ticks between looks round, as seeing is the costly part. */
export const LOOK = 6;
/**
 * Metres at which someone takes half as long again to notice as close up, and beyond which someone not firing is very
 * much slower to make out still.
 * They can see and fight far off, but whoever gives themselves away there is who they see: someone firing, more than
 * someone just about.
 */
const SPOT = 30;
const QUIET = 40;
/** How far along they have to be with someone to look that way. */
const HALF_SEEN = 0.3;

/** How someone in view shows. */
export type Showing = {
  /** Metres off, and how far that is to eyes that see further than usual or less far. */
  d: number;
  seems: number;
  /** How far from the middle of their view, from 0 to 1 at its edge. */
  aside: number;
  fired: boolean;
  /** They expected someone there. */
  expected: boolean;
  /** They are wary of them. */
  wary: boolean;
};

export class Noticing {
  /** How far along they are with each person in view, from 0 to 1, and the slowness of this encounter. */
  private readonly aware = new Map<number, { a: number; roll: number }>();
  /** Someone half noticed, to look at. */
  peer: Spot | null = null;
  private most = HALF_SEEN;

  clear() {
    this.aware.clear();
    this.peer = null;
  }
  /** Another look round begins. */
  begin() {
    this.peer = null;
    this.most = HALF_SEEN;
  }
  /** Someone who can't be seen now is slowly put out of mind. */
  fade(id: number) {
    const known = this.aware.get(id);
    if (known && (known.a -= 0.25) <= 0) this.aware.delete(id);
  }
  /** Someone just lost is known at once when they show again. */
  remember(id: number) {
    this.aware.set(id, { a: 1, roll: 1 });
  }
  /** Whether they have made someone in view out by now. `notice` is how many seconds that takes them. */
  makesOut(id: number, body: Body, how: Showing, notice: number, dice: Dice): boolean {
    const known = this.aware.get(id);
    const roll = known?.roll ?? dice.between(0.7, 1.45);
    const a = Math.min(1, (known?.a ?? 0) + LOOK / 60 / slowness(notice * roll, body, how));
    this.aware.set(id, { a, roll });
    if (a >= 1) return true;
    if (a > this.most) {
      this.most = a;
      this.peer = { x: body.x, y: body.y + 1.2, z: body.z };
    }
    return false;
  }
}
/** How long someone in view takes to make out, of `time` seconds for someone in the middle of things. */
const slowness = (time: number, body: Body, { d, seems, aside, fired, expected, wary }: Showing) =>
  time *
  (0.45 + 0.9 * aside * aside) *
  (0.55 + (0.9 * seems) / SPOT) *
  (fired || seems < QUIET ? 1 : 1 + ((seems - QUIET) / 12) ** 2) *
  (Math.hypot(body.vx, body.vz) > 1 ? 0.8 : 1.35) *
  (body.crouch ? 1.25 : 1) *
  (fired ? 0.55 : 1) *
  (expected ? 0.5 : 1) *
  (d < 6 ? 0.6 : 1) *
  (wary ? 0.75 : 1);
