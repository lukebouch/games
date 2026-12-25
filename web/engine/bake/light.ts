// Lamplight and daylight at a point.
import type { World } from '../world.ts';
import { castAny, castNearest, hit, Ray } from './casts.ts';
import { gridOf, type BakeGrid } from './grid.ts';
import { AIR_RAYS, FAR } from './rays.ts';
import { NX, NY, NZ } from './sides.ts';

const LAMP_REACH = 12;
const LAMP_COLOUR = [1, 0.72, 0.32];
/** The side of a cell of the lamp grid, in metres. */
const LAMP_CELL = 6;
/** The lamps that reach each cell: `start` is where a cell's entries begin, and `data` has x, y, z and brightness. */
export type LampGrid = { nx: number; nz: number; start: Int32Array; data: Float32Array };

const clampedCell = (at: number, cells: number) => Math.max(0, Math.min(cells - 1, Math.floor(at / LAMP_CELL)));
/** How far a coordinate is from a cell of the lamp grid. */
function gapTo(at: number, cell: number) {
  const from = cell * LAMP_CELL;
  const to = from + LAMP_CELL;
  if (at < from) return from - at;
  return at > to ? at - to : 0;
}

function makeLampGrid({ w, d, lamps }: World): LampGrid {
  const nx = Math.ceil(w / LAMP_CELL);
  const nz = Math.ceil(d / LAMP_CELL);
  const near: number[][] = Array.from({ length: nx * nz }, () => []);
  for (const lamp of lamps) {
    const x = lamp.x + w / 2;
    const z = lamp.z + d / 2;
    const i0 = Math.max(0, Math.floor((x - LAMP_REACH) / LAMP_CELL));
    const i1 = Math.min(nx - 1, Math.floor((x + LAMP_REACH) / LAMP_CELL));
    const k0 = Math.max(0, Math.floor((z - LAMP_REACH) / LAMP_CELL));
    const k1 = Math.min(nz - 1, Math.floor((z + LAMP_REACH) / LAMP_CELL));
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i <= i1; i++) {
        const dx = gapTo(x, i);
        const dz = gapTo(z, k);
        if (dx * dx + dz * dz <= LAMP_REACH * LAMP_REACH) near[k * nx + i].push(lamp.x, lamp.y, lamp.z, lamp.i);
      }
    }
  }
  const start = new Int32Array(nx * nz + 1);
  near.forEach((cell, c) => (start[c + 1] = start[c] + cell.length / 4));
  return { nx, nz, start, data: Float32Array.from(near.flat()) };
}

const lampGrids = new WeakMap<World, LampGrid>();
export function lampGridOf(w: World): LampGrid {
  let lamps = lampGrids.get(w);
  if (!lamps) lampGrids.set(w, (lamps = makeLampGrid(w)));
  return lamps;
}

/** Whether any lamp reaches a patch of the map, whose middle is `hw` and `hd` in. */
export function lampNear(lamps: LampGrid, hw: number, hd: number, x0: number, z0: number, x1: number, z1: number) {
  const { nx, nz, start } = lamps;
  const i0 = Math.max(0, Math.floor((x0 + hw) / LAMP_CELL));
  const i1 = Math.min(nx - 1, Math.floor((x1 + hw) / LAMP_CELL));
  const k0 = Math.max(0, Math.floor((z0 + hd) / LAMP_CELL));
  const k1 = Math.min(nz - 1, Math.floor((z1 + hd) / LAMP_CELL));
  for (let k = k0; k <= k1; k++) {
    for (let i = i0; i <= i1; i++) if (start[k * nx + i] !== start[k * nx + i + 1]) return true;
  }
  return false;
}

const lit: [red: number, green: number, blue: number] = [0, 0, 0];
const toLamp = new Ray();
/** The lamplight on side `f` of something, or in the open air with -1. The answer is overwritten by the next call. */
export function lamplight(lamps: LampGrid, g: BakeGrid, x: number, y: number, z: number, f: number) {
  lit[0] = lit[1] = lit[2] = 0;
  const cell = clampedCell(z + g.hd, lamps.nz) * lamps.nx + clampedCell(x + g.hw, lamps.nx);
  const end = lamps.start[cell + 1];
  const { data } = lamps;
  for (let i = lamps.start[cell]; i < end; i++) {
    const o = i * 4;
    const dx = data[o] - x;
    const dy = data[o + 1] - y;
    const dz = data[o + 2] - z;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > LAMP_REACH * LAMP_REACH) continue;
    const distance = Math.sqrt(d2) || 1e-3;
    const over = 1 / distance;
    const cos = f < 0 ? 0.6 : (NX[f] * dx + NY[f] * dy + NZ[f] * dz) * over;
    if (cos <= -0.1) continue;
    const fade = 1 - d2 * (1 / (LAMP_REACH * LAMP_REACH));
    const falloff = distance > 0.6 ? distance : 0.6;
    const strength =
      ((data[o + 3] * (0.95 / Math.PI)) / (falloff * Math.sqrt(falloff))) *
      fade *
      fade *
      ((cos > 0 ? cos : 0) * 0.75 + 0.25);
    if (strength < 0.012) continue;
    if (castAny(g, toLamp.from(x, y, z).along(dx * over, dy * over, dz * over, distance - 0.05))) continue;
    const e = strength < 0.95 ? strength : 0.95;
    lit[0] += e * LAMP_COLOUR[0];
    lit[1] += e * LAMP_COLOUR[1];
    lit[2] += e * LAMP_COLOUR[2];
  }
  return lit;
}

/** Daylight 0 to 1 at a point in the open air. */
function daylight(g: BakeGrid, x: number, y: number, z: number) {
  let sum = 0;
  for (const ray of AIR_RAYS) sum += castNearest(g, ray.from(x, y, z)) ? (hit.dist / FAR) * 0.55 : 1;
  return 0.26 + 0.74 * Math.pow(sum / AIR_RAYS.length, 0.65);
}

/** The light in the open air: red, green and blue of lamps, then daylight. */
export function lightAt(w: World, x: number, y: number, z: number, out: Float32Array | number[]) {
  const g = gridOf(w);
  const lamps = lamplight(lampGridOf(w), g, x, y, z, -1);
  for (let i = 0; i < 3; i++) out[i] = Math.min(lamps[i], 0.9);
  out[3] = daylight(g, x, y, z);
}

const toSun = new Ray();
/** Whether the sun shines on a point. */
export function sunny(w: World, x: number, y: number, z: number) {
  return !castAny(gridOf(w), toSun.from(x, y, z).along(w.sun[0], w.sun[1], w.sun[2], 60));
}
