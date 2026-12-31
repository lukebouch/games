// The solid boxes of a map by the square metre of ground they stand on, laid out for the bake's rays and lookups.
import { finish } from '../../kit/steps.ts';
import { rgb } from '../../kit/three/color.ts';
import type { World } from '../world.ts';

const NOWHERE = -1e9;
/** Rows of the ground, and boxes, gone through between one step and the next. */
const ROWS = 16;
const BOXES = 4096;

/** Boxes by the 1 m cells they reach into, packed so that going through one cell's reads memory in order. */
export type CellBoxes = {
  /** Where each cell's entries start; one more at the end. */
  start: Int32Array;
  /** Six per entry: x0, y0, z0, x1, y1, z1. Float64, to keep the exact bounds. */
  cbox: Float64Array;
  /** The box each entry is. */
  cid: Int32Array;
  cellMaxY: Float32Array;
  cellMinY: Float32Array;
  /** Which half metres above the cell's `yBase` have something in them, a bit each. */
  yMask: Uint32Array;
};

export type BakeGrid = CellBoxes & {
  w: number;
  d: number;
  hw: number;
  hd: number;
  /** The height of the ground. */
  h: Float64Array;
  /** The ground's height rounded down: where the bits of `yMask` count from. */
  yBase: Int16Array;
  /** The highest thing in each 4 m block, and in it and the blocks round it. */
  bw4: number;
  bd4: number;
  block4Y: Float32Array;
  block4ReachY: Float32Array;
  /** The highest thing in each 8 m block and the blocks round it. */
  bw: number;
  bd: number;
  blockReachY: Float32Array;
  worldMaxY: number;
  /** The colour of every box as light, three each. */
  boxCol: Float32Array;
};

/** Which bit of `yMask` a height falls on. What is below or above them all shares the first or last. */
export function sliceOf(y: number, base: number) {
  const slice = Math.floor((y - base) * 2);
  if (slice < 0) return 0;
  return slice > 31 ? 31 : slice;
}
/** The bits of `yMask` from one height to another. */
export function slicesOf(y0: number, y1: number, base: number) {
  const first = sliceOf(y0, base);
  return (0xffffffff >>> (31 - (sliceOf(y1, base) - first))) << first;
}

/** Room for as many entries as `start` says. Fill it with `putBox`. */
export const emptyCells = (start: Int32Array): CellBoxes => finish(emptyInSteps(start));
/** The same, one list at a time, as clearing that much memory takes a while. */
function* emptyInSteps(start: Int32Array): Generator<void, CellBoxes> {
  const cells = start.length - 1;
  const entries = start[cells];
  const cbox = new Float64Array(entries * 6);
  yield;
  const cid = new Int32Array(entries);
  yield;
  const cellMaxY = new Float32Array(cells).fill(NOWHERE);
  yield;
  const cellMinY = new Float32Array(cells).fill(1e9);
  yield;
  return { start, cbox, cid, cellMaxY, cellMinY, yMask: new Uint32Array(cells) };
}
/** Write a box, from the world's own packed `bounds`, as one entry of a cell. */
export function putBox(into: CellBoxes, cell: number, entry: number, id: number, bounds: Float64Array, base: number) {
  const { cbox, cellMaxY, cellMinY, yMask } = into;
  const from = id * 6;
  const to = entry * 6;
  const y0 = bounds[from + 1];
  const y1 = bounds[from + 4];
  cbox[to] = bounds[from];
  cbox[to + 1] = y0;
  cbox[to + 2] = bounds[from + 2];
  cbox[to + 3] = bounds[from + 3];
  cbox[to + 4] = y1;
  cbox[to + 5] = bounds[from + 5];
  into.cid[entry] = id;
  if (y1 > cellMaxY[cell]) cellMaxY[cell] = y1;
  if (y0 < cellMinY[cell]) cellMinY[cell] = y0;
  yMask[cell] |= slicesOf(y0, y1, base);
}

/** The entry of a box in this cell with the point inside it, other than the box `not`, or -1. */
export function entryAt(cells: CellBoxes, cell: number, x: number, y: number, z: number, not: number): number {
  const { start, cbox, cid } = cells;
  for (let entry = start[cell], end = start[cell + 1]; entry < end; entry++) {
    const o = entry * 6;
    if (
      y > cbox[o + 1] &&
      y < cbox[o + 4] &&
      cid[entry] !== not &&
      x > cbox[o] &&
      x < cbox[o + 3] &&
      z > cbox[o + 2] &&
      z < cbox[o + 5]
    )
      return entry;
  }
  return -1;
}

/** Each block's highest thing, counting those of the blocks round it. */
function reachOf(highest: Float32Array, across: number, down: number) {
  const reach = new Float32Array(across * down);
  for (let bk = 0; bk < down; bk++) {
    for (let bi = 0; bi < across; bi++) {
      let max = NOWHERE;
      for (let k = Math.max(0, bk - 1); k <= Math.min(down - 1, bk + 1); k++) {
        for (let i = Math.max(0, bi - 1); i <= Math.min(across - 1, bi + 1); i++) {
          const y = highest[k * across + i];
          if (y > max) max = y;
        }
      }
      reach[bk * across + bi] = max;
    }
  }
  return reach;
}

function* boxColours({ boxes, grid: { see } }: World): Generator<void, Float32Array> {
  const colours = new Float32Array(boxes.length * 3);
  for (let i = 0; i < boxes.length; i++) {
    if (!see[i]) colours.set(rgb(boxes[i].c), i * 3);
    if (i % BOXES === BOXES - 1) yield;
  }
  return colours;
}

function* makeGrid(w: World): Generator<void, BakeGrid> {
  const { start: worldStart, ids, b: bounds, see } = w.grid;
  const { w: W, d: D } = w;
  const { h } = w.terrain;
  const cells = W * D;
  const start = new Int32Array(cells + 1);
  const yBase = new Int16Array(cells);
  let worldMaxY = NOWHERE;
  for (let c = 0; c < cells; c++) {
    if (c % (W * ROWS) === W * ROWS - 1) yield;
    if (h[c] > worldMaxY) worldMaxY = h[c];
    yBase[c] = Math.floor(h[c]);
    let solid = 0;
    for (let j = worldStart[c], end = worldStart[c + 1]; j < end; j++) if (!see[ids[j]]) solid++;
    start[c + 1] = start[c] + solid;
  }
  yield;
  const boxes = yield* emptyInSteps(start);
  yield;
  const bw4 = (W + 3) >> 2;
  const bd4 = (D + 3) >> 2;
  const block4Y = new Float32Array(bw4 * bd4).fill(NOWHERE);
  const bw = (W + 7) >> 3;
  const bd = (D + 7) >> 3;
  const block8Y = new Float32Array(bw * bd).fill(NOWHERE);
  for (let k = 0; k < D; k++) {
    if (k % ROWS === 0) yield;
    for (let i = 0; i < W; i++) {
      const c = k * W + i;
      let entry = start[c];
      for (let j = worldStart[c], end = worldStart[c + 1]; j < end; j++) {
        const id = ids[j];
        if (see[id]) continue;
        putBox(boxes, c, entry++, id, bounds, yBase[c]);
        if (bounds[id * 6 + 4] > worldMaxY) worldMaxY = bounds[id * 6 + 4];
      }
      const top = Math.max(h[c], boxes.cellMaxY[c]);
      const block4 = (k >> 2) * bw4 + (i >> 2);
      if (top > block4Y[block4]) block4Y[block4] = top;
      const block8 = (k >> 3) * bw + (i >> 3);
      if (top > block8Y[block8]) block8Y[block8] = top;
    }
  }
  yield;
  const block4ReachY = reachOf(block4Y, bw4, bd4);
  yield;
  const blockReachY = reachOf(block8Y, bw, bd);
  yield;
  return {
    ...boxes,
    w: W,
    d: D,
    hw: W / 2,
    hd: D / 2,
    h,
    yBase,
    bw4,
    bd4,
    block4Y,
    block4ReachY,
    bw,
    bd,
    blockReachY,
    worldMaxY,
    boxCol: yield* boxColours(w),
  };
}

const grids = new WeakMap<World, BakeGrid>();
export const gridOf = (w: World): BakeGrid => grids.get(w) ?? finish(gridInSteps(w));
/** The same, a little at a time. */
export function* gridInSteps(w: World): Generator<void, BakeGrid> {
  let grid = grids.get(w);
  if (!grid) grids.set(w, (grid = yield* makeGrid(w)));
  return grid;
}

/** The ground's cell under a point, or -1 off the map. */
export function cellOf(g: BakeGrid, x: number, z: number) {
  const i = Math.floor(x + g.hw);
  const k = Math.floor(z + g.hd);
  return i < 0 || k < 0 || i >= g.w || k >= g.d ? -1 : k * g.w + i;
}

/** Whether a point is in something solid and drawn. */
export function inside(w: World, x: number, y: number, z: number, not = -1): boolean {
  return insideGrid(gridOf(w), x, y, z, not);
}
export function insideGrid(g: BakeGrid, x: number, y: number, z: number, not = -1): boolean {
  const cell = cellOf(g, x, z);
  if (cell < 0) return y < 0;
  if (y < g.h[cell]) return true;
  if (y >= g.cellMaxY[cell] || y <= g.cellMinY[cell]) return false;
  if (((g.yMask[cell] >>> sliceOf(y, g.yBase[cell])) & 1) === 0) return false;
  return entryAt(g, cell, x, y, z, not) >= 0;
}
