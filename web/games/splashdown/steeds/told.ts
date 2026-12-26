// What the server tells of the steeds, and what both sides work out from it in the same way.
import { struck, type Pose } from '../fleet/solid.ts';
import { KINDS, RAIL, SPEC } from './kinds.ts';
import { TUCKED } from './move.ts';

/** How many numbers each has in Told.steeds. */
export const EACH = 8;
export type Told = {
  /**
   * Every one there is, EACH numbers each: its place in KINDS times 8 and its coat, x, y, z, yaw, pitch, the bits of
   * Steed.on, and who is on it, or 0. One that stands still stays the same, so nothing of it is sent.
   * After them comes the hitching rail, if there is one, as if it were of a kind past the last.
   */
  steeds: number[];
  /** The paint on each: whose, and where on it, as wildlife/bones.ts coat has it. */
  steedCoats: number[][];
};
/** `steed` is which one G would get you on just now, if it would. */
export type ToldOne = { steed?: number };
type Stands = Omit<Pose, 'roll'> & { /** The bits of Steed.on. */ on: number };
const HITCH = [[-RAIL.long, 0, -0.1, RAIL.long, RAIL.high, 0.1]] as const;
/**
 * Whether a point is over one, where only whoever rides it can be, so that what they fire doesn't stop on their own
 * side of it.
 */
const over = (p: Stands, kind: number, x: number, y: number, z: number) => {
  const s = SPEC[KINDS[kind]];
  const sn = Math.sin(p.yaw);
  const cs = Math.cos(p.yaw);
  const dx = x - p.x;
  const dz = z - p.z;
  const ahead = kind === 5 ? 1.5 : 2.2;
  return (
    Math.abs(dx * cs - dz * sn) < s.wide + 0.35 &&
    -(dx * sn + dz * cs) < ahead &&
    dx * sn + dz * cs < s.long + 0.3 &&
    y > p.y + s.seat[1] * 0.6 &&
    y < p.y + s.seat[1] + 1.6
  );
};
/** How far along a ball's way this tick the first of them is, or null, and which: `met` is its place in `poses`. */
export const met = { n: -1 };
const level: Pose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 };
export function stopped(
  poses: Iterable<readonly [pose: Stands, kind: number, ridden: boolean]>,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
): number | null {
  let best: number | null = null;
  let n = -1;
  for (const [p, kind, ridden] of poses) {
    n++;
    const far = 4 + Math.abs(dx) + Math.abs(dy) + Math.abs(dz);
    if (
      Math.abs(p.x - ox) > far ||
      Math.abs(p.z - oz) > far ||
      Math.abs(p.y - oy) > far ||
      (ridden && over(p, kind, ox, oy, oz))
    )
      continue;
    level.x = p.x;
    level.y = p.y;
    level.z = p.z;
    level.yaw = p.yaw;
    level.pitch = p.pitch;
    if (kind < KINDS.length) {
      // It tips about its hips, not its feet.
      const { hip, sinks } = SPEC[KINDS[kind]];
      const lie = Math.sin(p.pitch) * hip;
      level.x -= Math.sin(p.yaw) * lie;
      level.z -= Math.cos(p.yaw) * lie;
      level.y += hip * (1 - Math.cos(p.pitch)) - (p.on & TUCKED ? sinks : 0);
    }
    const at = struck(level, kind < KINDS.length ? SPEC[KINDS[kind]].body : HITCH, ox, oy, oz, dx, dy, dz, 0.05);
    if (at !== null && (best === null || at < best)) {
      best = at;
      met.n = n;
    }
  }
  return best;
}
