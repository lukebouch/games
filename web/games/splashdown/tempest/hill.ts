// The mountains as a slide of snow meets them, and the faces on them that hold fresh snow which could come down. All of
// it follows from how the island lies, so the server and browsers find the same.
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
export function hillOf(at: World): Hill {
  const w = bareOf(at);
  let h = hills.get(w.terrain);
  if (!h) hills.set(w.terrain, (h = make(w)));
  return h;
}
function make(w: World): Hill {
  const {
    terrain: { h },
    grid: { start, ids, b },
  } = w;
  const nx = Math.floor(w.w / CELL);
  const nz = Math.floor(w.d / CELL);
  const n = nx * nz;
  const bed = new Float64Array(n);
  const built = new Uint8Array(n);
  const fresh = new Float64Array(n);
  const even = new Float64Array(n);
  const gx = new Float64Array(n);
  const gz = new Float64Array(n);
  const steep = new Float64Array(n);
  for (let k = 0; k < nz; k++) {
    for (let i = 0; i < nx; i++) {
      let ground = 0;
      let house = 0;
      let on = 0;
      for (let a = 0; a < CELL * CELL; a++) {
        const c = (k * CELL + Math.floor(a / CELL)) * w.w + i * CELL + (a % CELL);
        const g = h[c];
        let top = g;
        // What stands on the ground and is no mere post is in the way. What is overhead isn't.
        for (let j = start[c]; j < start[c + 1]; j++) {
          const o = ids[j] * 6;
          if (b[o + 1] < g + 1.2 && b[o + 4] > top && b[o + 3] - b[o] > 0.9 && b[o + 5] - b[o + 2] > 0.9)
            top = b[o + 4];
        }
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
  for (let k = 1; k < nz - 1; k++) {
    for (let i = 1; i < nx - 1; i++) {
      let s = 0;
      for (let q = -1; q <= 1; q++) {
        for (let p = -1; p <= 1; p++) s += bed[(k + q) * nx + i + p];
      }
      even[k * nx + i] = s / 9;
    }
  }
  for (let k = 3; k < nz - 3; k++) {
    for (let i = 3; i < nx - 3; i++) {
      const c = k * nx + i;
      const x = (gx[c] = (even[c + 2] - even[c - 2]) / (4 * CELL));
      const z = (gz[c] = (even[c + 2 * nx] - even[c - 2 * nx]) / (4 * CELL));
      steep[c] = Math.sqrt(x * x + z * z);
      if (steep[c] > 0.25 && even[c] > 8 && !built[c]) fresh[c] = LIES;
    }
  }
  const holds = (c: number) => steep[c] > LOW && steep[c] < HIGH && even[c] > UP && !built[c];
  const found: (Face & { worth: number })[] = [];
  const X = (c: number) => ((c % nx) + 0.5) * CELL - w.w / 2;
  const Z = (c: number) => (Math.floor(c / nx) + 0.5) * CELL - w.d / 2;
  for (let k = 8; k < nz - 8; k += 4) {
    for (let i = 8; i < nx - 8; i += 4) {
      const s = k * nx + i;
      if (!holds(s)) continue;
      // Whatever is joined to it and looks the same way, nearest first.
      const ax = gx[s] / steep[s];
      const az = gz[s] / steep[s];
      const cells = [s];
      const has = new Set(cells);
      for (let j = 0; j < cells.length && cells.length < MANY; j++) {
        for (const o of [cells[j] - nx, cells[j] - 1, cells[j] + 1, cells[j] + nx]) {
          if (cells.length < MANY && !has.has(o) && holds(o) && gx[o] * ax + gz[o] * az > ALIKE * steep[o]) {
            has.add(o);
            cells.push(o);
          }
        }
      }
      if (cells.length < FEW) continue;
      let x = 0;
      let y = 0;
      let z = 0;
      let dx = 0;
      let dz = 0;
      for (const c of cells) {
        x += X(c);
        y += bed[c];
        z += Z(c);
        dx -= gx[c];
        dz -= gz[c];
      }
      const m = cells.length;
      const l = Math.sqrt(dx * dx + dz * dz) || 1;
      x /= m;
      y /= m;
      z /= m;
      dx /= l;
      dz /= l;
      // Straight down from its middle: how far that goes before it levels, and whether it ends on land.
      let low = y;
      let end = 0;
      for (let j = 1; j <= ALONG; j++) {
        const p = Math.floor((x + dx * j * CELL + w.w / 2) / CELL);
        const q = Math.floor((z + dz * j * CELL + w.d / 2) / CELL);
        if (p < 3 || q < 3 || p >= nx - 3 || q >= nz - 3) break;
        const g = even[q * nx + p];
        if (g > low + 3) break;
        if (g < low - 0.5) {
          low = g;
          end = j;
        }
      }
      if (y - low < FALL || low < 0.6) continue;
      found.push({ cells, x, y, z, dx, dz, worth: (y - low) * Math.sqrt(m) * Math.sqrt(end) });
    }
  }
  found.sort((p, q) => q.worth - p.worth || p.cells[0] - q.cells[0]);
  const faces: Face[] = [];
  for (const { worth: _, ...f } of found) {
    if (faces.length < MOST && !faces.some(o => (o.x - f.x) * (o.x - f.x) + (o.z - f.z) * (o.z - f.z) < APART * APART))
      faces.push(f);
  }
  return { nx, nz, x0: -w.w / 2, z0: -w.d / 2, bed, fresh, built, faces };
}
