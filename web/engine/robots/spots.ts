// Where things are from where a robot stands, as a person judges by eye.
import { eyeOf, type Body } from '../body.ts';
import { cast, murky, sees, type World } from '../world.ts';

export type Spot = { x: number; y: number; z: number };
type Level = { x: number; z: number };

/** Metres from one to the other along the ground. */
export const apart = (a: Level, b: Level) => Math.hypot(a.x - b.x, a.z - b.z);
/** The yaw that looks from one towards the other. */
export const toward = (from: Level, to: Level) => Math.atan2(from.x - to.x, from.z - to.z);
/** How far to the right of someone facing `yaw` a spot is. */
export const across = (b: Level, yaw: number, s: Level) => (s.x - b.x) * Math.cos(yaw) - (s.z - b.z) * Math.sin(yaw);
/** Only where it is, without whatever else it carries. */
export const spotOf = ({ x, y, z }: Spot): Spot => ({ x, y, z });

/** Whether murky water or the like hides one from the other. */
export const clouded = (w: World, a: Body, b: Body) => murky(w, a.x, eyeOf(a), a.z, b.x, eyeOf(b), b.z);
/** Whether the head or the middle of `b` shows from the eyes of `a`. */
export const shows = (w: World, a: Body, b: Body) =>
  [1.5, 0.9].some(h => sees(w, a.x, eyeOf(a), a.z, b.x, b.y + (b.crouch ? h * 0.66 : h), b.z));

/** How far off a corner may be, and how much further the open past it has to go. */
const CORNER_NEAR = 10;
const CORNER_DEEP = 5;
const CORNER_REACH = 20;
const CORNER_LOOKS = [-0.8, -0.55, -0.3, 0, 0.3, 0.55, 0.8];
/**
 * Looks out from an eye either side of `way` for the nearest corner ahead: something close on one side and open ground
 * just past it. Which way to look to see round it, or null.
 */
export function corner(w: World, x: number, y: number, z: number, way: number): number | null {
  const far = CORNER_LOOKS.map(off => {
    const yaw = way + off;
    const hit = cast(w, x, y, z, -Math.sin(yaw), 0, -Math.cos(yaw), CORNER_REACH);
    return hit ? hit.dist : CORNER_REACH;
  });
  let best: number | null = null;
  let near = CORNER_NEAR;
  for (let i = 0; i + 1 < CORNER_LOOKS.length; i++) {
    const [close, open] = far[i] < far[i + 1] ? [i, i + 1] : [i + 1, i];
    // Looks just past the edge, into where the open is.
    if (far[close] < near && far[open] > far[close] + CORNER_DEEP) {
      near = far[close];
      best = way + CORNER_LOOKS[open] + (CORNER_LOOKS[close] - CORNER_LOOKS[open]) * 0.3;
    }
  }
  return best;
}
