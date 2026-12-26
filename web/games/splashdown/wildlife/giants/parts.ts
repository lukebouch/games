// What the legends' models share: their pose, and how one thing they do runs into the next.
import { clamp01, type Pose } from '../bones.ts';
import { LETS } from '../legends.ts';
import { TICK } from '../../../../shared/protocol.ts';

/**
 * An animal's pose, and besides that how many seconds it has been doing what it is, how much it has had of it, 0 to 1,
 * whether it is cross and whether it has given up.
 */
export type Big = Pose & { at: number; hurt: number; cross: number; over: boolean };
/** From 0 to 1 and no further, slowly at both ends. */
export const smooth = (u: number) => {
  u = clamp01(u);
  return u * u * (3 - 2 * u);
};
/** Up from 0 at `a` to 1 at `b`, and down again between `c` and `d`. */
export const hump = (t: number, a: number, b: number, c: number, d: number) =>
  smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));
/** Seconds until one that has given up lets go of what it had. */
export const LET = LETS * TICK;
