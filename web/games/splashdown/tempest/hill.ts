// The mountains as a slide of snow meets them, and the faces on them that hold fresh snow which could come down. All of
// it follows from how the island lies, so the server and browsers find the same.
import { finish } from '../../../kit/steps.ts';
import type { World } from '../../../engine/world.ts';
import { CELL } from './flow.ts';
import { bareOf } from './great.ts';

/**
 * How steep a face has to be to shed its snow and still hold any, as a rise for each metre along, and how high up, in
 * metres.
 */
const LOW = 0.6;
const HIGH = 1.45;
const UP = 25;
/** Cells in a face at the least and at the most, and how much they have to look the same way. */
const FEW = 105;
const MANY = 300;
const ALIKE = 0.68;
/** Metres between the middles of two faces, and how many of them there are at the most. */
const APART = 26;
const MOST = 8;
/**
 * How far a face has to have below it for its snow to be worth watching, in metres, and how far along that is looked
 * for, in cells.
 */
const FALL = 14;
const ALONG = 55;
/** How deep fresh snow lies on a face, in metres, and what more of it there is to pick up on the slopes below. */
export const SLAB = 1.9;
const LIES = 0.3;

/**
 * Somewhere up there that is loaded: its cells by their place in the whole hill's grid, its middle, and which way is
 * down.
 */
export type Face = { cells: readonly number[]; x: number; y: number; z: number; dx: number; dz: number };
export type Hill = {
  nx: number;
  nz: number;
  /** The northwest corner. */ x0: number;
  z0: number;
  bed: Float64Array;
  fresh: Float64Array;
  /** Where something is built. */ built: Uint8Array;
  faces: readonly Face[];
};

const hills = new WeakMap<World['terrain'], Hill>();
export const hillOf = (at: World): Hill => finish(hillInSteps(at));
/** The same, a little at a time. */
export function* hillInSteps(at: World): Generator<void, Hill> {
  const w = bareOf(at);
  let h = hills.get(w.terrain);
  if (!h) hills.set(w.terrain, (h = yield* survey(w)));
  return h;
}
/** Rows of cells between one step and the next. */
const ROWS = 16;
function* survey(w: World): Generator<void, Hill> {
  const nx = Math.floor(w.w / CELL);
  const nz = Math.floor(w.d / CELL);
  const { bed, built } = yield* bedOf(w, nx, nz);
  yield;
  const slopes = yield* slopesOf(bed, nx, nz);
  yield;
  const fresh = new Float64Array(nx * nz);
  for (let c = 0; c < fresh.length; c++) {
    if (slopes.steep[c] > 0.25 && slopes.even[c] > 8 && !built[c]) fresh[c] = LIES;
  }
  const grid: Grid = { ...slopes, nx, nz, x0: -w.w / 2, z0: -w.d / 2, bed, built };
  yield;
  return { nx, nz, x0: grid.x0, z0: grid.z0, bed, fresh, built, faces: yield* facesOf(grid) };
}

/** How high each cell is, with whatever is built in it, and in which there is something. */
function* bedOf(w: World, nx: number, nz: number): Generator<void, Pick<Hill, 'bed' | 'built'>> {
  const bed = new Float64Array(nx * nz);
  const built = new Uint8Array(nx * nz);
  for (let k = 0; k < nz; k++) {
    if (k % ROWS === 0) yield;
    for (let i = 0; i < nx; i++) {
      let ground = 0;
      let house = 0;
      let on = 0;
      for (let a = 0; a < CELL * CELL; a++) {
        const c = (k * CELL + Math.floor(a / CELL)) * w.w + i * CELL + (a % CELL);
        const g = w.terrain.h[c];
        const top = topOver(w, c);
        ground += g;
        if (top > g + 1) {
          on++;
          house += top - g;
        }
      }
      const c = k * nx + i;
      bed[c] = ground / (CELL * CELL) + (on >= 3 ? house / on : 0);
      built[c] = on >= 2 ? 1 : 0;
    }
  }
  return { bed, built };
}
/** The top of what stands on one square metre of ground and is no mere post. What is overhead isn't in the way. */
function topOver({ terrain: { h }, grid: { start, ids, b } }: World, c: number) {
  const ground = h[c];
  let top = ground;
  for (let j = start[c]; j < start[c + 1]; j++) {
    const o = ids[j] * 6;
    const stands = b[o + 1] < ground + 1.2;
    if (stands && b[o + 4] > top && b[o + 3] - b[o] > 0.9 && b[o + 5] - b[o + 2] > 0.9) top = b[o + 4];
  }
  return top;
}

type Slopes = Record<'even' | 'east' | 'south' | 'steep', Float64Array>;
/**
 * The hill with its bumps evened out, how fast it rises to the east and to the south, and how steep that is, except
 * right at the edge of the field, where that is all 0.
 */
function* slopesOf(bed: Float64Array, nx: number, nz: number): Generator<void, Slopes> {
  const even = new Float64Array(bed.length);
  const east = new Float64Array(bed.length);
  const south = new Float64Array(bed.length);
  const steep = new Float64Array(bed.length);
  for (let k = 1; k < nz - 1; k++) {
    if (k % ROWS === 0) yield;
    for (let i = 1; i < nx - 1; i++) {
      let s = 0;
      for (let q = -1; q <= 1; q++) {
        for (let p = -1; p <= 1; p++) s += bed[(k + q) * nx + i + p];
      }
      even[k * nx + i] = s / 9;
    }
  }
  for (let k = 3; k < nz - 3; k++) {
    if (k % ROWS === 0) yield;
    for (let i = 3; i < nx - 3; i++) {
      const c = k * nx + i;
      const x = (east[c] = (even[c + 2] - even[c - 2]) / (4 * CELL));
      const z = (south[c] = (even[c + 2 * nx] - even[c - 2 * nx]) / (4 * CELL));
      steep[c] = Math.sqrt(x * x + z * z);
    }
  }
  return { even, east, south, steep };
}

type Grid = Pick<Hill, 'nx' | 'nz' | 'x0' | 'z0' | 'bed' | 'built'> & Slopes;

/** The faces most worth watching, best first. */
function* facesOf(g: Grid): Generator<void, Face[]> {
  const found: (Face & { worth: number })[] = [];
  let n = 0;
  for (let k = 8; k < g.nz - 8; k += 4) {
    for (let i = 8; i < g.nx - 8; i += 4) {
      const c = k * g.nx + i;
      if (!holds(g, c)) continue;
      const cells = joinedTo(g, c);
      if (++n % 16 === 0) yield;
      if (cells.length < FEW) continue;
      const face = faceOf(g, cells);
      const { low, end } = runOut(g, face);
      if (face.y - low < FALL || low < 0.6) continue;
      found.push({ ...face, worth: (face.y - low) * Math.sqrt(cells.length) * Math.sqrt(end) });
    }
  }
  found.sort((p, q) => q.worth - p.worth || p.cells[0] - q.cells[0]);
  const faces: Face[] = [];
  for (const { worth: _, ...f } of found) {
    const near = (o: Face) => (o.x - f.x) * (o.x - f.x) + (o.z - f.z) * (o.z - f.z) < APART * APART;
    if (faces.length < MOST && !faces.some(near)) faces.push(f);
  }
  return faces;
}
/** Whether it is steep enough there to shed its snow and still hold any. */
const holds = (g: Grid, c: number) => g.steep[c] > LOW && g.steep[c] < HIGH && g.even[c] > UP && !g.built[c];

/** Whatever is joined to a cell and looks the same way, nearest first. */
function joinedTo(g: Grid, c: number) {
  const { nx, east, south, steep } = g;
  const x = east[c] / steep[c];
  const z = south[c] / steep[c];
  const cells = [c];
  const has = new Set(cells);
  for (let j = 0; j < cells.length && cells.length < MANY; j++) {
    for (const o of [cells[j] - nx, cells[j] - 1, cells[j] + 1, cells[j] + nx]) {
      if (cells.length < MANY && !has.has(o) && holds(g, o) && east[o] * x + south[o] * z > ALIKE * steep[o]) {
        has.add(o);
        cells.push(o);
      }
    }
  }
  return cells;
}

function faceOf({ nx, x0, z0, bed, east, south }: Grid, cells: readonly number[]): Face {
  let x = 0;
  let y = 0;
  let z = 0;
  let dx = 0;
  let dz = 0;
  for (const c of cells) {
    x += ((c % nx) + 0.5) * CELL + x0;
    y += bed[c];
    z += (Math.floor(c / nx) + 0.5) * CELL + z0;
    dx -= east[c];
    dz -= south[c];
  }
  const n = cells.length;
  const long = Math.sqrt(dx * dx + dz * dz) || 1;
  return { cells, x: x / n, y: y / n, z: z / n, dx: dx / long, dz: dz / long };
}

/** Straight down from its middle: how low that gets before it levels, and after how many cells. */
function runOut({ nx, nz, x0, z0, even }: Grid, { x, y, z, dx, dz }: Face) {
  let low = y;
  let end = 0;
  for (let j = 1; j <= ALONG; j++) {
    const p = Math.floor((x + dx * j * CELL - x0) / CELL);
    const q = Math.floor((z + dz * j * CELL - z0) / CELL);
    if (p < 3 || q < 3 || p >= nx - 3 || q >= nz - 3) break;
    const ground = even[q * nx + p];
    if (ground > low + 3) break;
    if (ground < low - 0.5) {
      low = ground;
      end = j;
    }
  }
  return { low, end };
}
