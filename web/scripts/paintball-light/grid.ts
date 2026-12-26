// Lays a map out for the workers to cast rays through, with bounds that let most rays skip most of it.
import { rgb } from '../../engine/bake.ts';
import { groundColour } from '../../engine/land.ts';
import type { World } from '../../engine/world.ts';
import { SUN_FAR, shared, type LightGrid, type Rgb } from './job.ts';

const NOWHERE = -1e9;
/** How many 8 m blocks each way a bounce can reach. */
const REACH = 4;

/** Every cell's solid boxes, lowest first, so that a ray can stop at the first that begins above it. */
function solidCells(w: World) {
  const { start: worldStart, ids, b: bounds, see } = w.grid;
  const cells = w.w * w.d;
  const solid = (cell: number) => ids.subarray(worldStart[cell], worldStart[cell + 1]).filter(id => !see[id]);
  const start = shared(Int32Array, cells + 1);
  for (let c = 0; c < cells; c++) start[c + 1] = start[c] + solid(c).length;
  const cbox = shared(Float64Array, start[cells] * 6);
  const cid = shared(Int32Array, start[cells]);
  const cellMinY = shared(Float64Array, cells).fill(1e9);
  /** The top of the highest thing in each cell, the ground being one of them. */
  const top = Float64Array.from(w.terrain.h);
  for (let c = 0; c < cells; c++) {
    const byHeight = solid(c).sort((a, b) => bounds[a * 6 + 1] - bounds[b * 6 + 1]);
    for (const [n, id] of byHeight.entries()) {
      const [x0, y0, z0, x1, y1, z1] = bounds.subarray(id * 6, id * 6 + 6);
      // Both bounds of an axis are read together, so they lie side by side.
      cbox.set([y0, y1, x0, x1, z0, z1], (start[c] + n) * 6);
      cid[start[c] + n] = id;
      cellMinY[c] = Math.min(cellMinY[c], y0);
      top[c] = Math.max(top[c], y1);
    }
  }
  return { start, cbox, cid, cellMinY, top };
}

/** The highest of each number and those within REACH places of it, along rows or down columns. */
function highestNear(values: Float64Array, across: number, down: number, stride: 'rows' | 'columns') {
  const out = new Float64Array(values.length);
  for (let k = 0; k < down; k++) {
    for (let i = 0; i < across; i++) {
      let max = NOWHERE;
      const [at, last, step] = stride === 'rows' ? [i, across - 1, 1] : [k, down - 1, across];
      const here = k * across + i;
      for (let n = Math.max(0, at - REACH); n <= Math.min(last, at + REACH); n++)
        max = Math.max(max, values[here + (n - at) * step]);
      out[here] = max;
    }
  }
  return out;
}

/** The highest thing in reach of a bounce from anywhere in each 8 m block. */
function reachTops(top: Float64Array, w: number, d: number) {
  const across = (w + 7) >> 3;
  const down = (d + 7) >> 3;
  const blocks = new Float64Array(across * down).fill(NOWHERE);
  for (let c = 0; c < top.length; c++) {
    const block = (Math.floor(c / w) >> 3) * across + ((c % w) >> 3);
    blocks[block] = Math.max(blocks[block], top[c]);
  }
  const reach = highestNear(highestNear(blocks, across, down, 'rows'), across, down, 'columns');
  const reachTop = shared(Float64Array, blocks.length);
  for (let n = 0; n < reach.length; n++) reachTop[n] = reach[n] + 1e-5;
  return { blocksAcross: across, reachTop };
}

/** When a ray along one axis is within a metre of a cell that many cells on, or null if it never is. */
function meets(cellsOn: number, speed: number): [from: number, to: number] | null {
  if (speed > 0) return [(cellsOn - 1) / speed, (cellsOn + 1) / speed];
  if (speed < 0) return [(cellsOn + 1) / speed, (cellsOn - 1) / speed];
  return cellsOn === 0 ? [-Infinity, Infinity] : null;
}
/** Every cell a ray to the sun can cross, from its own, and the least it has climbed by then; the least first. */
function cellsTowards([sx, sy, sz]: Rgb) {
  const span = (speed: number) => [
    speed < 0 ? Math.floor(SUN_FAR * speed - 1) : -1,
    speed > 0 ? Math.ceil(SUN_FAR * speed + 1) : 1,
  ];
  const [iFrom, iTo] = span(sx);
  const [kFrom, kTo] = span(sz);
  const crossed: { di: number; dk: number; climbed: number }[] = [];
  for (let di = iFrom; di <= iTo; di++) {
    const alongX = meets(di, sx);
    if (!alongX) continue;
    for (let dk = kFrom; dk <= kTo; dk++) {
      const alongZ = meets(dk, sz);
      if (!alongZ) continue;
      const enter = Math.max(0, alongX[0], alongZ[0]);
      const leave = Math.min(SUN_FAR, alongX[1], alongZ[1]);
      if (enter <= leave) crossed.push({ di, dk, climbed: sy * enter });
    }
  }
  return crossed.sort((a, b) => a.climbed - b.climbed);
}

/** How high over each cell nothing can be in the way of the sun any more. */
function sunTops(top: Float64Array, w: World, worldMaxY: number) {
  const { w: across, d: down } = w;
  const sunTop = shared(Float32Array, top.length);
  if (w.sun[1] <= 0) return sunTop.fill(Infinity);
  const crossed = cellsTowards(w.sun);
  for (let k = 0; k < down; k++) {
    for (let i = 0; i < across; i++) {
      const c = k * across + i;
      let clear = Math.max(top[c], 0);
      for (const { di, dk, climbed } of crossed) {
        if (worldMaxY - climbed <= clear) break;
        const x = i + di;
        const z = k + dk;
        if (x < 0 || x >= across || z < 0 || z >= down) continue;
        const shade = top[z * across + x] - climbed;
        if (shade > clear) clear = shade;
      }
      sunTop[c] = roundedUp(clear);
    }
  }
  return sunTop;
}

/** A height that is no lower once it is kept as a Float32. */
const roundedUp = (y: number) => Math.fround(y) + 1e-4;

function coloursOf<T>(things: ArrayLike<T>, colour: (thing: T) => Rgb) {
  const colours = shared(Float64Array, things.length * 3);
  for (let n = 0; n < things.length; n++) colours.set(colour(things[n]), n * 3);
  return colours;
}

export function lightGrid(w: World): LightGrid {
  const { top, ...boxes } = solidCells(w);
  let worldMaxY = NOWHERE;
  for (const y of top) worldMaxY = Math.max(worldMaxY, y);
  const h = shared(Float64Array, top.length);
  h.set(w.terrain.h);
  const cellTop = shared(Float32Array, top.length);
  for (let c = 0; c < top.length; c++) cellTop[c] = roundedUp(top[c]);
  const soils = new Map<string, Rgb>();
  const soil = (cap: string) => {
    const known = soils.get(cap) ?? groundColour(cap, w.backdrop.ground);
    soils.set(cap, known);
    return known;
  };
  return {
    w: w.w,
    d: w.d,
    h,
    ...boxes,
    cellTop,
    worldMaxY,
    ...reachTops(top, w.w, w.d),
    sunTop: sunTops(top, w, worldMaxY),
    boxColour: coloursOf(w.boxes, box => rgb(box.c)),
    soilColour: coloursOf(w.terrain.cap, soil),
  };
}
