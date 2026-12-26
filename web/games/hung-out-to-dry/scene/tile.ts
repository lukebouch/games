// One square of the land: its corners, how it is folded, and the plainer self it turns into further off.
import { Box3, BufferAttribute, BufferGeometry, Sphere } from 'three';
import * as land from '../land.ts';
import { clamp } from '../../../kit/math.ts';
import { V } from '../plane/parts.ts';

/** The land is drawn in squares of so many cells, coarser further off. */
const PER = 50;
/** Squares to a side of the land. */
export const TILES = land.CELLS / PER;
/** Corners to a side of a square, and in all of it. */
const SIDE = PER + 1;
const CORNERS = SIDE * SIDE;
/** How far down the skirt round the edge goes, which hides where a fine square meets a coarse one. */
const SKIRT = 9;
export type Tile = { geo: BufferGeometry; fine: BufferAttribute; rough: BufferAttribute; box: Box3 };

/** Which corners are along the edge, the whole way round. */
const RIM: number[] = [];
for (let i = 0; i < PER; i++) RIM.push(i);
for (let j = 0; j < PER; j++) RIM.push(j * SIDE + PER);
for (let i = PER; i > 0; i--) RIM.push(PER * SIDE + i);
for (let j = PER; j > 0; j--) RIM.push(j * SIDE);

/** Where each corner is and which way the ground faces there, with how high and how low it goes. */
type Lie = { spots: number[]; normals: Int8Array; top: number; low: number };
function survey(column: number, row: number): Lie {
  const spots: number[] = [];
  const normals = new Int8Array(CORNERS * 4);
  let top = -99;
  let low = 999;
  const inside = (cell: number) => clamp(cell, 0, land.CELLS);
  for (let j = 0; j < SIDE; j++) {
    for (let i = 0; i < SIDE; i++) {
      const a = column * PER + i;
      const b = row * PER + j;
      const y = land.corner(a, b);
      top = Math.max(top, y);
      low = Math.min(low, y);
      const nx = land.corner(inside(a - 1), b) - land.corner(inside(a + 1), b);
      const nz = land.corner(a, inside(b - 1)) - land.corner(a, inside(b + 1));
      const long = Math.hypot(nx, 2 * land.STEP, nz);
      spots.push(a * land.STEP - land.HALF, y, b * land.STEP - land.HALF);
      normals.set([(nx / long) * 127, ((2 * land.STEP) / long) * 127, (nz / long) * 127, 0], (j * SIDE + i) * 4);
    }
  }
  return { spots, normals, top, low };
}
/**
 * The two corners that one lies between when every other corner is left out, or itself twice if it is one that stays.
 * `height` is of a corner.
 */
function between(i: number, j: number, height: (k: number) => number): [number, number] {
  const k = j * SIDE + i;
  const odd = i & 1;
  const down = j & 1;
  if (odd && down) {
    const a = k - SIDE - 1;
    const b = k - SIDE + 1;
    const c = k + SIDE - 1;
    const d = k + SIDE + 1;
    return Math.abs(height(a) - height(d)) < Math.abs(height(b) - height(c)) ? [a, d] : [b, c];
  }
  if (odd) return [k - 1, k + 1];
  if (down) return [k - SIDE, k + SIDE];
  return [k, k];
}
/** Where each corner would be, and how it would face, were every other one left out. */
function plainer({ spots, normals }: Lie, facing: Int8Array) {
  const heights = new Float32Array(CORNERS + RIM.length);
  const normal = new Int8Array(facing);
  const height = (k: number) => spots[k * 3 + 1];
  for (let j = 0; j < SIDE; j++) {
    for (let i = 0; i < SIDE; i++) {
      const k = j * SIDE + i;
      const [a, b] = between(i, j, height);
      heights[k] = (height(a) + height(b)) / 2;
      for (let axis = 0; axis < 3; axis++) normal[k * 4 + axis] = (normals[a * 4 + axis] + normals[b * 4 + axis]) / 2;
    }
  }
  RIM.forEach((k, i) => {
    heights[CORNERS + i] = heights[k] - SKIRT;
    normal.set(normal.subarray(k * 4, k * 4 + 4), (CORNERS + i) * 4);
  });
  return { heights, normal };
}
/**
 * Two triangles to every `step` cells, and the skirt. `sunk` is whether a corner is under the sea, which nothing shows
 * through, so what lies there is left out.
 */
function faces(step: number, height: (k: number) => number, sunk: (k: number) => boolean) {
  const index: number[] = [];
  for (let j = 0; j < PER; j += step) {
    for (let i = 0; i < PER; i += step) {
      const a = j * SIDE + i;
      const b = a + step;
      const c = a + step * SIDE;
      const d = c + step;
      if (sunk(a) && sunk(b) && sunk(c) && sunk(d)) continue;
      // Folded along whichever way is flatter, so slopes across the squares have no teeth.
      if (Math.abs(height(a) - height(d)) < Math.abs(height(b) - height(c))) index.push(a, c, d, a, d, b);
      else index.push(a, c, b, b, c, d);
    }
  }
  for (let i = 0; i < RIM.length; i += step) {
    const next = (i + step) % RIM.length;
    if (sunk(RIM[i]) && sunk(RIM[next])) continue;
    index.push(RIM[i], RIM[next], CORNERS + i, RIM[next], CORNERS + next, CORNERS + i);
  }
  return new BufferAttribute(new Uint16Array(index), 1);
}
/** The shape of a square. One that is all under the sea has none. */
export function surveyed(column: number, row: number): Lie | null {
  const lie = survey(column, row);
  return lie.top < -1.5 ? null : lie;
}
export function tile(lie: Lie): Tile {
  const { spots, normals, top, low } = lie;
  const at = new Float32Array((CORNERS + RIM.length) * 3);
  const facing = new Int8Array((CORNERS + RIM.length) * 4);
  at.set(spots);
  facing.set(normals);
  RIM.forEach((k, i) => {
    at.set([spots[k * 3], spots[k * 3 + 1] - SKIRT, spots[k * 3 + 2]], (CORNERS + i) * 3);
    facing.set(normals.subarray(k * 4, k * 4 + 4), (CORNERS + i) * 4);
  });
  const plain = plainer(lie, facing);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(at, 3));
  geo.setAttribute('normal', new BufferAttribute(facing, 4, true));
  geo.setAttribute('plain', new BufferAttribute(plain.heights, 1));
  geo.setAttribute('plainly', new BufferAttribute(plain.normal, 4, true));
  const last = (CORNERS - 1) * 3;
  const box = new Box3(V(spots[0], low - SKIRT, spots[2]), V(spots[last], top, spots[last + 2]));
  geo.boundingBox = box;
  geo.boundingSphere = box.getBoundingSphere(new Sphere());
  const height = (k: number) => spots[k * 3 + 1];
  const sunk = (k: number) => at[k * 3 + 1] < -1 && plain.heights[k] < -1;
  return { geo, fine: faces(1, height, sunk), rough: faces(2, height, sunk), box };
}
