// What stands on the island, drawn box by box, and the shade each throws.
import type { Box, World } from '../../../../engine/world.ts';
import type { Eye } from './eye.ts';
import { LEAF, WALL } from './raster.ts';
import type { Sun } from './sun.ts';
import { isLeaf, toneOf } from './tone.ts';

/** The least anything may come out, in dots, to be worth drawing, and how big it is to throw a shade, in metres. */
const LEAST = 1.1;
const SHADES = 0.22;
/** The six ways a side can face, and its corners as which end of each axis it is at. */
export const SIDES = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
] as const;
const CORNERS = [
  [1, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1],
  [0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0],
  [0, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0],
  [0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1],
  [0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1],
  [0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0],
].map(l => [0, 3, 6, 9].map(q => (l[q] + l[q + 1] * 2 + l[q + 2] * 4) * 3));
export const TOP = 2;
/** The ways twelve kinds of side face, near enough: the six of an upright box, and those between (`faceOf`). */
export const NORMALS: readonly (readonly [number, number, number])[] = [
  ...SIDES,
  [0.5, 0.7, 0.5],
  [0.2, 0.7, 0.6],
  [0, -0.7, 0],
  [0.7, 0, 0.7],
  [0.7, 0, -0.7],
];
/** Which of NORMALS a side faces. */
function faceOf(x: number, y: number, z: number): number {
  const a = Math.abs(x);
  const b = Math.abs(y);
  const c = Math.abs(z);
  if (b > 0.86) return y > 0 ? 2 : 3;
  if (a > 0.92) return x > 0 ? 0 : 1;
  if (c > 0.92) return z > 0 ? 4 : 5;
  if (b > 0.4) {
    if (y <= 0) return 8;
    return a > c ? 6 : 7;
  }
  return x > 0 === z > 0 ? 9 : 10;
}

// ---- Everything there is to draw, by where it is
const CELL = 16;
type Index = {
  across: number;
  down: number;
  cells: number[][];
  /** The middle of each box, and how far its corners are from there. */ at: Float32Array;
};
const indexes = new WeakMap<Box[], Index>();
const cellOf = (at: number, size: number, cells: number) =>
  Math.max(0, Math.min(cells - 1, Math.floor((at + size / 2) / CELL)));
/** Which boxes stand in each square of 16 metres. Kept for as long as the world is. */
export function* indexOf(w: World): Generator<void, Index> {
  const had = indexes.get(w.boxes);
  if (had) return had;
  const across = Math.ceil(w.w / CELL);
  const down = Math.ceil(w.d / CELL);
  const cells: number[][] = Array.from({ length: across * down }, () => []);
  const at = new Float32Array(w.boxes.length * 4);
  for (let i = 0; i < w.boxes.length; i++) {
    const b = w.boxes[i];
    const x = (b.x0 + b.x1) / 2;
    const z = (b.z0 + b.z1) / 2;
    at[i * 4] = x;
    at[i * 4 + 1] = (b.y0 + b.y1) / 2;
    at[i * 4 + 2] = z;
    at[i * 4 + 3] = Math.sqrt((b.x1 - b.x0) ** 2 + (b.y1 - b.y0) ** 2 + (b.z1 - b.z0) ** 2) / 2;
    if (!b.hide) cells[cellOf(z, w.d, down) * across + cellOf(x, w.w, across)].push(i);
    if (i % 12000 === 11999) yield;
  }
  const index = { across, down, cells, at };
  indexes.set(w.boxes, index);
  return index;
}

// ---- One of them
/** How the box being drawn is turned, a row at a time, and its eight corners. */
const turned = new Float64Array(9);
const corners = new Float64Array(24);
const spun = { x: 0, y: 0, z: 0 };
function spinX(a: number) {
  const { y, z } = spun;
  spun.y = y * Math.cos(a) - z * Math.sin(a);
  spun.z = y * Math.sin(a) + z * Math.cos(a);
}
function spinY(a: number) {
  const { x, z } = spun;
  spun.x = x * Math.cos(a) + z * Math.sin(a);
  spun.z = z * Math.cos(a) - x * Math.sin(a);
}
function spinZ(a: number) {
  const { x, y } = spun;
  spun.x = x * Math.cos(a) - y * Math.sin(a);
  spun.y = x * Math.sin(a) + y * Math.cos(a);
}
function turn(b: Box) {
  const isTurned = !!(b.rx || b.ry || b.rz);
  for (let axis = 0; axis < 3; axis++) {
    spun.x = axis === 0 ? 1 : 0;
    spun.y = axis === 1 ? 1 : 0;
    spun.z = axis === 2 ? 1 : 0;
    if (isTurned) {
      if (b.xFirst) spinX(b.rx ?? 0);
      else spinZ(b.rz ?? 0);
      spinY(b.ry ?? 0);
      if (b.xFirst) spinZ(b.rz ?? 0);
      else spinX(b.rx ?? 0);
    }
    turned[axis] = spun.x;
    turned[axis + 3] = spun.y;
    turned[axis + 6] = spun.z;
  }
}
/** Its corners round its middle, once it has been turned. */
function spread(x: number, y: number, z: number, dx: number, dy: number, dz: number) {
  const m = turned;
  for (let q = 0; q < 8; q++) {
    const a = (q & 1 ? dx : -dx) / 2;
    const b = (q & 2 ? dy : -dy) / 2;
    const c = (q & 4 ? dz : -dz) / 2;
    corners[q * 3] = x + m[0] * a + m[1] * b + m[2] * c;
    corners[q * 3 + 1] = y + m[3] * a + m[4] * b + m[5] * c;
    corners[q * 3 + 2] = z + m[6] * a + m[7] * b + m[8] * c;
  }
}

/** Draws one box if it is `inView`, and the shade it throws if it `casts` any. */
function stand(world: World, index: Index, eye: Eye, sun: Sun, id: number, inView: boolean, casts: boolean) {
  const x = index.at[id * 4];
  const y = index.at[id * 4 + 1];
  const z = index.at[id * 4 + 2];
  const r = index.at[id * 4 + 3];
  const isSeen = inView && eye.sees(x, y, z, r, LEAST);
  const isBig = casts && r > SHADES;
  if (!isSeen && !isBig) return;
  const box = world.boxes[id];
  const dx = box.x1 - box.x0;
  const dy = box.y1 - box.y0;
  const dz = box.z1 - box.z0;
  const isDark = isBig && !box.glow;
  const kind = (box.veil || box.breeze) && isLeaf(box.c) ? LEAF : WALL;
  const tone = Math.round(toneOf(box.c) * 255);
  const roof = box.top ? Math.round(toneOf(box.top) * 255) : tone;
  turn(box);
  spread(x, y, z, dx, dy, dz);
  const m = turned;
  for (let f = 0; f < 6; f++) {
    const [a, b, c] = SIDES[f];
    const nx = m[0] * a + m[1] * b + m[2] * c;
    const ny = m[3] * a + m[4] * b + m[5] * c;
    const nz = m[6] * a + m[7] * b + m[8] * c;
    const out = (a ? dx : b ? dy : dz) / 2;
    const l = CORNERS[f];
    if (isSeen && nx * (eye.x - x) + ny * (eye.y - y) + nz * (eye.z - z) > out) {
      for (let q = 0; q < 4; q++) eye.corner(q, corners[l[q]], corners[l[q] + 1], corners[l[q] + 2]);
      eye.draw(faceOf(nx, ny, nz), f === TOP ? roof : tone, kind, id + 1);
    }
    if (isDark && nx * sun.x + ny * sun.y + nz * sun.z > 0) {
      for (let q = 0; q < 4; q++) sun.corner(q, corners[l[q]], corners[l[q] + 1], corners[l[q] + 2]);
      sun.cast();
    }
  }
}

/** Those boxes by themselves, with nothing in front of them. */
export function drawOnly(world: World, index: Index, eye: Eye, sun: Sun, only: readonly number[]) {
  for (const id of only) stand(world, index, eye, sun, id, true, false);
}
/** Every box that comes into the picture or throws a shade there. */
export function* drawBoxes(world: World, index: Index, eye: Eye, sun: Sun): Generator<void> {
  let n = 0;
  for (let k = 0; k < index.down; k++) {
    for (let i = 0; i < index.across; i++) {
      const x = (i + 0.5) * CELL - world.w / 2;
      const z = (k + 0.5) * CELL - world.d / 2;
      const ahead = (x - eye.x) * eye.fx + (z - eye.z) * eye.fz;
      const inView =
        Math.hypot(x - eye.x, z - eye.z) < eye.far + CELL &&
        ahead > -CELL * 2.5 &&
        Math.abs((x - eye.x) * eye.rx + (z - eye.z) * eye.rz) < Math.max(0, ahead) * eye.half * 1.25 + CELL * 3;
      const casts = sun.isNear(x, z);
      if (!inView && !casts) continue;
      for (const id of index.cells[k * index.across + i]) {
        stand(world, index, eye, sun, id, inView, casts);
        if (++n % 500 === 0) yield;
      }
    }
  }
}
