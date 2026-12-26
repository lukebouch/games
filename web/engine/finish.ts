// The faces get split for light samples, cut round neighbours and then reordered into patches.
// Carry the four *original* edges and the finish in the spare byte of each normal through all of that.
import type { Box } from './world.ts';
import { LEAVES } from './lamps.ts';

const metal = new Set([
  '#6d7280',
  '#f2c14a',
  '#d9a441',
  '#c3ccd6',
  '#ffe08a',
  '#ffbf36',
  '#ffbf37',
  '#d9a01a',
  '#ffca29',
  '#e5ad45',
]);
const frost = new Set(['#f4f8fc', '#d5e3f0', '#eaf2f9', '#a9d8ee']);
const wood = new Set([
  '#7a5232',
  '#5e3f28',
  '#b98352',
  '#7a5a3c',
  '#7a4a2e',
  '#4c2c1e',
  '#5c3836',
  '#b67a55',
  '#c79c70',
  '#855039',
  '#965a37',
  '#a86b42',
  '#945b36',
]);
const enamel = new Set([
  '#d8452b',
  '#a8331f',
  '#2a1f24',
  '#2e9a7e',
  '#1f6f5c',
  '#2b3a5f',
  '#33456d',
  '#1c2640',
  '#6079a8',
  // Lacquered wood, glazed market tiles and the painted trim at the water's edge.
  '#116760',
  '#1d8876',
  '#168b83',
  '#12565a',
  '#ff8518',
  '#137888',
  '#45cabb',
  '#e44236',
  '#15716e',
  '#f65a2a',
  '#143955',
  '#29458a',
  '#192c54',
]);

/** Bare ground on a map with undergrowth, which no box is. */
export const EARTH = 7;
function finish(b: Box) {
  if (b.glow) return 4;
  if (metal.has(b.c)) return 5;
  if (frost.has(b.c)) return 6;
  if (LEAVES.has(b.c)) return 3;
  if (enamel.has(b.c)) return 2;
  if (wood.has(b.c)) return 1;
  // Most pieces specify a palette, not a material. Pick up other warm, dark timbers.
  const rgb = parseInt(b.c.slice(1), 16);
  const r = rgb >> 16;
  const g = (rgb >> 8) & 255;
  const blue = rgb & 255;
  return r < 196 && r > g * 1.18 && g > blue * 1.18 && g > 0.49 * r ? 1 : 0;
}

export function markFinish(b: Box, pos: Float32Array, nor: Int8Array, start: number, end: number) {
  const material = finish(b) << 4;
  const turned = b.rx || b.ry || b.rz;
  const edge = b.panel ?? b;
  for (let i = start; i < end; i++) {
    const j = i * 4;
    const x = pos[3 * i];
    const y = pos[3 * i + 1];
    const z = pos[3 * i + 2];
    // Project on the same axes as the shader. Allow for the 1.5 mm overlap that seals cracks.
    const side = nor[j] !== 0;
    const flat = nor[j + 1] !== 0;
    const u = side ? z : x;
    const v = flat ? z : y;
    nor[j + 3] =
      material |
      (turned
        ? 0
        : (u <= (side ? edge.z0 : edge.x0) + 0.002 ? 1 : 0) |
          (u >= (side ? edge.z1 : edge.x1) - 0.002 ? 2 : 0) |
          (v <= (flat ? edge.z0 : edge.y0) + 0.002 ? 4 : 0) |
          (v >= (flat ? edge.z1 : edge.y1) - 0.002 ? 8 : 0));
  }
}
