// Which of LOOT are near a place, by squares of the island, as nobody has the time to look through them all.
import type { Spots } from '../chart.ts';

/** How wide a square is, in metres. */
export const SQUARE = 16;
export function squaresOf(spots: Spots) {
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  for (const [x, , z] of spots) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  const NX = Math.max(1, Math.floor((x1 - x0) / SQUARE) + 1);
  const NZ = Math.max(1, Math.floor((z1 - z0) / SQUARE) + 1);
  const columnOf = (x: number) => Math.floor((x - x0) / SQUARE);
  const rowOf = (z: number) => Math.floor((z - z0) / SQUARE);
  const NONE: readonly number[] = [];
  const SQUARES: number[][] = Array.from({ length: NX * NZ }, () => []);
  spots.forEach(([x, , z], i) => SQUARES[rowOf(z) * NX + columnOf(x)].push(i));
  /** Those in one square, which may be off the edge. */
  const inSquare = (column: number, row: number) =>
    column >= 0 && column < NX && row >= 0 && row < NZ ? SQUARES[row * NX + column] : NONE;
  return { columnOf, rowOf, inSquare };
}
