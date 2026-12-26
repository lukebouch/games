// The way up to every stunt ramp on Splashdown's island and the ground its leap comes down on: land.mjs leaves nothing
// standing there that a buggy would hit, whatever has grown or been put out near it.

export type Ramp = { x: number; z: number; turn?: number; set?: { h?: unknown } };
/**
 * How far to each side of its middle a lane goes, how far back from the foot of the ramp and how far on from its lip,
 * in metres.
 */
export const ASIDE = 3.5;
export const BACK = 18;
export const ON = 30;
/** The way each ramp's foot is from its middle, by its turn: south, west, north, east. */
const FOOT = [
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 0],
] as const;
/** The middle of the lane so many metres on from the middle of the ramp, or back from it if less than none. */
export const along = (r: Ramp, on: number): [x: number, z: number] => {
  const [x, z] = FOOT[r.turn ?? 0];
  return [r.x - x * on, r.z - z * on];
};
/** Whether something at `x`, `z` that reaches `by` metres round it stands in the lane. */
export const inLane = (r: Ramp, x: number, z: number, by = 0) => {
  const [a, b] = FOOT[r.turn ?? 0];
  const h = Number(r.set?.h ?? 2);
  const on = (r.x - x) * a + (r.z - z) * b;
  const off = Math.abs((x - r.x) * b - (z - r.z) * a);
  return off < ASIDE + by && on > -h - BACK - by && on < h + ON + by;
};
