// How people hold themselves while they are at something in the park: where their hands are, which way they face, and
// how far they sink to sit.
import { still } from '../../../kit/canvas/motion.ts';
import { lerp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { ease } from '../exact.ts';
import type { Spot } from '../parts.ts';
import type { Hang } from '../screen/given.ts';
import {
  BITE,
  DRINK,
  FLY,
  HOLD,
  LIGHT,
  LOOK,
  REEL,
  SOAK,
  THROW,
  TOAST,
  WAIT,
  facing,
  type Doing,
  type Stand,
} from './stand.ts';
import type { Use } from './uses.ts';

type Hands = NonNullable<Hang['hands']>;

/** How far they sink to sit, in metres: on a log, and on the bottom of a pool. */
const SAT = 0.36;
const SUNK = 0.58;
const FISHING: Hands = [
  [0.0, 0.2, -0.24],
  [0.12, 0.3, -0.42],
];
const HANDS: Record<Doing, Hands> = {
  [WAIT]: FISHING,
  [BITE]: FISHING,
  [REEL]: FISHING,
  [HOLD]: [
    [-0.27, 1.3, -0.12],
    [0.27, 1.3, -0.12],
  ],
  [LOOK]: [
    [-0.32, 0.36, -0.42],
    [0.32, 0.36, -0.42],
  ],
  [LIGHT]: [
    [-0.1, 0.02, -0.5],
    [0.12, 0.08, -0.48],
  ],
  [TOAST]: [
    [-0.42, 0.12, -0.3],
    [0.2, 0.22, -0.44],
  ],
  [SOAK]: [
    [-0.66, 0.4, 0.06],
    [0.66, 0.4, 0.06],
  ],
  [DRINK]: [
    [-0.46, 0.02, -0.08],
    [0.1, 0.6, -0.36],
  ],
  [FLY]: [
    [-0.24, 0.42, -0.42],
    [0.24, 0.42, -0.42],
  ],
};
/** How far back they lean, for those who don't stand up straight. */
const LEANS: Partial<Record<Doing, number>> = { [LIGHT]: -0.3, [FLY]: 0.06, [REEL]: 0.14 };

const sits = (what: Doing) => what === TOAST || what === SOAK;
/** How far a rod is back over their shoulder, 0 to 1, `t` seconds after they began to throw. */
export function thrownBack(t: number) {
  const k = t / (THROW * TICK);
  return k < 0.32 ? ease(k / 0.32) : 1 - ease((k - 0.32) / 0.16);
}
/** How near a cup is to their lips, 0 to 1. */
export const raised = (t: number) => ease((t - 0.8) / 0.3);

function handsOf(what: Doing, t: number): Hands {
  const hands = HANDS[what];
  if (what === WAIT) {
    // Both come up over their shoulder for a throw.
    const up = thrownBack(t);
    return [
      [lerp(0, 0.16, up), lerp(0.2, 0.72, up), lerp(-0.24, -0.16, up)],
      [lerp(0.12, 0.3, up), lerp(0.3, 0.86, up), lerp(-0.42, -0.1, up)],
    ];
  }
  if (what === REEL && !still()) {
    const wound = t * 34;
    return [[-0.06 + Math.cos(wound) * 0.06, 0.2 + Math.sin(wound) * 0.06, -0.34], hands[1]];
  }
  if (what === DRINK) {
    const up = raised(t);
    return [hands[0], [lerp(0.3, 0.1, up), lerp(0.2, 0.62, up), lerp(-0.44, -0.34, up)]];
  }
  return hands;
}
/** How someone is held who has been at it for `t` seconds and stands at `at`. */
export const poseOf = (u: Use, s: Stand, at: Spot, t: number): Hang => ({
  yaw: u.what === LOOK ? u.yaw : facing(s, at),
  pitch: LEANS[u.what] ?? 0,
  roll: 0,
  hands: handsOf(u.what, t),
  ...(sits(u.what) ? { sit: true } : {}),
});
/** Where they sit, or null if they are on their feet. */
export const seatOf = ({ what }: Use, at: Spot, t: number): Spot | null =>
  sits(what) ? { x: at.x, y: at.y - (what === TOAST ? SAT : SUNK) * ease(t / 0.35), z: at.z } : null;
