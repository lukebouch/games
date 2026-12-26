// What of a cable car stops paint: its floor, its roof and the sides up to someone's waist. People go by step.ts
// instead, as it never meets the ground.
import { CAR, MAST, carAt, newCar, type Cable, type Pylon } from './cable.ts';

/** The car from outside: half its length and width. */
export const LONG = CAR.l + 0.36;
export const WIDE = CAR.w + 0.36;
/** Half the width of its gates. */
export const GATE = 0.95;
type Block = readonly [left: number, low: number, back: number, right: number, high: number, front: number];
/** The two sides, in three pieces each, the gates first. */
const SIDES = [-1, 1].flatMap(side =>
  [
    [-GATE, GATE],
    [GATE, LONG],
    [-LONG, -GATE],
  ].map(([back, front]): Block =>
    side > 0 ? [WIDE - 0.1, 0, back, WIDE, CAR.side, front] : [-WIDE, 0, back, -WIDE + 0.1, CAR.side, front],
  ),
);
/** What a car is made of, from the middle of its floor: across to the right, up, and ahead, low corner then high. */
const SOLID: readonly Block[] = [
  [-WIDE, -0.4, -LONG, WIDE, 0, LONG],
  [-WIDE - 0.15, CAR.roof, -LONG - 0.15, WIDE + 0.15, CAR.roof + 0.4, LONG + 0.15],
  [-WIDE, 0, LONG - 0.1, WIDE, CAR.side, LONG],
  [-WIDE, 0, -LONG, WIDE, CAR.side, -LONG + 0.1],
  ...SIDES,
];
/** The same without its gates. */
const OPEN = SOLID.filter((_, i) => i !== 4 && i !== 7);
/** How far from the middle of its floor any of it is, at the most. */
const REACH = 3.4;

/** A ball's way this tick: from where, and how far each way it goes. */
export type Shot = { x: number; y: number; z: number; dx: number; dy: number; dz: number };
/** The same as seen from a car: across, up and ahead of the middle of its floor. */
const start = [0, 0, 0];
const go = [0, 0, 0];
const car = newCar();

/** How far along its way, 0 to 1, a ball meets one of the cars or a pylon, or null. */
export function hitCar(cables: readonly Cable[], tick: number, shot: Shot): number | null {
  let first = Infinity;
  for (const line of cables) {
    if (shot.x < line.x0 || shot.x > line.x1 || shot.z < line.z0 || shot.z > line.z1) continue;
    for (const p of line.pylons) first = Math.min(first, hitPylon(p, shot));
    first = Math.min(first, hitCoach(line, 0, tick, shot), hitCoach(line, 1, tick, shot));
  }
  return first === Infinity ? null : first;
}
function hitPylon(p: Pylon, { x, y, z, dx, dy, dz }: Shot) {
  const px = p.x - x;
  const pz = p.z - z;
  const l = dx * dx + dz * dz;
  // Where it passes nearest to the middle.
  const u = l && (px * dx + pz * dz) / l;
  const nx = px - dx * u;
  const nz = pz - dz * u;
  const hit = u >= 0 && u <= 1 && nx * nx + nz * nz < MAST * MAST && y + dy * u < p.y + CAR.rope;
  return hit ? u : Infinity;
}
function hitCoach(line: Cable, side: 0 | 1, tick: number, shot: Shot) {
  carAt(line, side, tick, car);
  const { dx, dy, dz } = shot;
  const x = shot.x - car.x;
  const y = shot.y - car.y;
  const z = shot.z - car.z;
  const reach = Math.abs(dx) + Math.abs(dy) + Math.abs(dz) + REACH;
  let first = Infinity;
  if (x * x + y * y + z * z > reach * reach) return first;
  start[0] = z * car.dx - x * car.dz;
  start[1] = y;
  start[2] = x * car.dx + z * car.dz;
  go[0] = dz * car.dx - dx * car.dz;
  go[1] = dy;
  go[2] = dx * car.dx + dz * car.dz;
  for (const block of car.open ? OPEN : SOLID) first = Math.min(first, enters(block));
  return first;
}
/** How far along its way the ball in `start` and `go` enters a block, or Infinity. */
function enters(block: Block) {
  let enter = 0;
  let leave = 1;
  for (let axis = 0; axis < 3; axis++) {
    const low = block[axis] - start[axis];
    const high = block[axis + 3] - start[axis];
    const d = go[axis];
    if (d < 1e-9 && d > -1e-9) {
      if (low > 0 || high < 0) return Infinity;
      continue;
    }
    enter = Math.max(enter, Math.min(low / d, high / d));
    leave = Math.min(leave, Math.max(low / d, high / d));
    if (enter > leave) return Infinity;
  }
  return enter;
}
