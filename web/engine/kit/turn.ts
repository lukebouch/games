// Turning what has been built round 0, 0 by quarters, clockwise as seen from above, and putting it in its place.
import type { Box, Lift } from '../world.ts';
import { turnAxes } from './shapes.ts';

export type Place = { x: number; y: number; z: number; turn: number };
/** Anything with corners. A wall or a ladder also has a side it faces, and a lift stops at floors. */
type Span = { x0: number; x1: number; z0: number; z1: number; y?: number; y0?: number; y1?: number } & {
  nx?: number;
  nz?: number;
} & Pick<Box, 'rx' | 'ry' | 'rz' | 'xFirst' | 'form'> &
  Partial<Pick<Lift, 'stops'>>;
type Spot = { x: number; y: number; z: number; yaw?: number };

export function turnX(x: number, z: number, turn: number) {
  switch (turn) {
    case 0:
      return x;
    case 1:
      return -z;
    case 2:
      return -x;
    default:
      return z;
  }
}
export function turnZ(x: number, z: number, turn: number) {
  switch (turn) {
    case 0:
      return z;
    case 1:
      return x;
    case 2:
      return -z;
    default:
      return -x;
  }
}

/** Moves those of the list from `from` on. */
export function moveSpans(list: Span[], from: number, { x, y, z, turn }: Place) {
  for (let i = from; i < list.length; i++) {
    const b = list[i];
    const ax = turnX(b.x0, b.z0, turn);
    const az = turnZ(b.x0, b.z0, turn);
    const bx = turnX(b.x1, b.z1, turn);
    const bz = turnZ(b.x1, b.z1, turn);
    b.x0 = x + Math.min(ax, bx);
    b.x1 = x + Math.max(ax, bx);
    b.z0 = z + Math.min(az, bz);
    b.z1 = z + Math.max(az, bz);
    if (b.stops) b.stops = b.stops.map(stop => stop + y);
    else if (b.y !== undefined) b.y += y;
    else {
      b.y0! += y;
      b.y1! += y;
    }
    if (b.nx !== undefined) {
      const { nx } = b;
      const nz = b.nz!;
      b.nx = turnX(nx, nz, turn);
      b.nz = turnZ(nx, nz, turn);
    }
    turnAxes(b, turn);
  }
}
export function moveSpot(spot: Spot, { x, y, z, turn }: Place) {
  const { x: px, z: pz } = spot;
  spot.x = turnX(px, pz, turn) + x;
  spot.z = turnZ(px, pz, turn) + z;
  spot.y += y;
  if (spot.yaw !== undefined) spot.yaw -= (turn * Math.PI) / 2;
}
