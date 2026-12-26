// What the server tells of the balloons, and what both sides work out from it in the same way.
import { struck, type Pose } from '../fleet/solid.ts';
import { BASKET, MIDDLE, REACH, SEATS } from './shape.ts';
import type { Winds } from './wind.ts';

/** How many numbers each has in Told.balloons, where among them who is in it starts, and how many each of those has. */
export const WHO = 13;
export const EACH_ONE = 3;
export const EACH = WHO + SEATS * EACH_ONE;
/** The bits of its flags: its burner is on, its vent is open, its ropes are tied, and it rests on something. */
export const BURN = 1;
export const VENT = 2;
export const TIED = 4;
export const DOWN = 8;
export type Told = {
  /** How the wind blows at each height now, as wind.ts has it. */ winds: Winds;
  /**
   * Every balloon there is, EACH numbers each: which of DESIGNS, x, y, z, yaw, how far its top leans along x and z, how
   * hot it is, how much gas it has, its flags, how many holes there are in it, how far it has gone flat, 0 to 1, and
   * which of GUESTS is along, or 0.
   * Then for each who is in it, the one at the burner first: their id, or 0, and how far to the right and the back of
   * it they stand.
   */
  balloons: number[];
  /** The paint on the cloth of each: whose, and where, as `cellAt` counts it. */ torn: number[][];
};

/** How the cloth of one is shaped, near enough for paint to meet: how far it reaches across, up and along. */
export type Fat = readonly [x: number, y: number, z: number];
export const ROUND: Fat = [REACH, REACH + 0.5, REACH];
/** Where on the cloth something is: 32 steps round and 16 up. */
const ROUNDS = 32;
const UPS = 16;
export type Stands = { x: number; y: number; z: number; yaw: number; ax: number; az: number };
const pose: Pose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 };
const B = BASKET.half;
const BODY: Parameters<typeof struck>[1] = [[-B, 0, -B, B, BASKET.high, B]];

/**
 * Whether a point is in the basket, where only those in it can be, so that what they fire doesn't stop on their own
 * side of it.
 */
const within = (q: Stands, x: number, y: number, z: number) => {
  const s = Math.sin(q.yaw);
  const c = Math.cos(q.yaw);
  const dx = x - q.x;
  const dz = z - q.z;
  return y > q.y && y < q.y + 3.2 && Math.abs(dx * c - dz * s) < B + 0.15 && Math.abs(dx * s + dz * c) < B + 0.15;
};
/** A place on the cloth as a number, and back again as a way out from its middle. */
export const cellAt = (u: number, v: number) =>
  Math.min(UPS - 1, Math.max(0, Math.floor(((v + 1) / 2) * UPS))) * ROUNDS +
  (((Math.floor((u / Math.PI / 2) * ROUNDS) % ROUNDS) + ROUNDS) % ROUNDS);
export const cellOf = (n: number): [round: number, up: number] => [
  (((n % ROUNDS) + 0.5) / ROUNDS) * Math.PI * 2,
  ((Math.floor(n / ROUNDS) + 0.5) / UPS) * 2 - 1,
];
/** What the last ball `met` stopped on: which balloon, and where on its cloth, or -1 for its basket. */
export const last = { n: -1, cell: -1 };
/**
 * How far along a ball's way this tick the first of them is, or null. Each comes with the shape of its cloth, or null
 * while that lies on the ground.
 */
export function met(
  all: Iterable<readonly [Stands, Fat | null]>,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
): number | null {
  let best: number | null = null;
  let n = -1;
  const far = 22 + Math.abs(dx) + Math.abs(dy) + Math.abs(dz);
  for (const [q, fat] of all) {
    n++;
    if (Math.abs(q.x - ox) > far || Math.abs(q.z - oz) > far || Math.abs(q.y - oy) > far || within(q, ox, oy, oz))
      continue;
    pose.x = q.x;
    pose.y = q.y;
    pose.z = q.z;
    pose.yaw = q.yaw;
    const at = struck(pose, BODY, ox, oy, oz, dx, dy, dz, 0.05);
    if (at !== null && (best === null || at < best)) {
      best = at;
      last.n = n;
      last.cell = -1;
    }
    if (!fat) continue;
    // A round thing pulled wide and tall: squeezed back to round, with the ball's way along with it.
    const s = Math.sin(q.yaw);
    const c = Math.cos(q.yaw);
    const mx = ox - q.x - q.ax * MIDDLE;
    const my = oy - q.y - MIDDLE;
    const mz = oz - q.z - q.az * MIDDLE;
    const px = (mx * c - mz * s) / fat[0];
    const py = my / fat[1];
    const pz = (mx * s + mz * c) / fat[2];
    const vx = (dx * c - dz * s) / fat[0];
    const vy = dy / fat[1];
    const vz = (dx * s + dz * c) / fat[2];
    const k = px * px + py * py + pz * pz - 1;
    if (k < 0) continue;
    const a = vx * vx + vy * vy + vz * vz;
    const b = px * vx + py * vy + pz * vz;
    const w = b * b - a * k;
    if (w < 0 || a < 1e-12) continue;
    const t = (-b - Math.sqrt(w)) / a;
    if (t < 0 || t > 1 || (best !== null && t >= best)) continue;
    best = t;
    last.n = n;
    last.cell = cellAt(Math.atan2(px + vx * t, pz + vz * t), py + vy * t);
  }
  return best;
}
