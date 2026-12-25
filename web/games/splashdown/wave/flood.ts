// The shore a great wave will reach, as a picture to lay over the map.
import type { World } from '../../../engine/world.ts';
import type { Scout } from './scout.ts';
import { CELL } from './water.ts';

/** Pixels to a cell. */
const FINE = 4;
/** Blue wherever it will be on land, striped, with a white edge along the line it gets to. */
export function flood(w: World, s: Scout): HTMLCanvasElement {
  const c = document.createElement('canvas'), W = c.width = w.w / CELL * FINE, H = c.height = w.d / CELL * FINE, g = c.getContext('2d')!, img = g.createImageData(W, H), { nx, nz, x0, z0, still } = s.bed;
  // How far in it is, smoothed between cells: land it reaches is 1, and land it doesn't 0. The sea counts as whatever is next to it.
  const wet = new Float32Array(nx * nz);
  for (let i = 0; i < wet.length; i++) wet[i] = still[i] > 0 || s.when[i] >= 0 ? 1 : 0;
  const at = (px: number, pz: number, of: ArrayLike<number>) => {
    const p = (px / FINE * CELL - w.w / 2 - x0) / CELL - 0.5, q = (pz / FINE * CELL - w.d / 2 - z0) / CELL - 0.5, i = Math.floor(p), k = Math.floor(q), u = p - i, v = q - k, o = k * nx + i;
    return (of[o] * (1 - u) + of[o + 1] * u) * (1 - v) + (of[o + nx] * (1 - u) + of[o + nx + 1] * u) * v;
  };
  const dry = Float32Array.from(still, d => (d > 0 ? 1 : 0));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const f = at(x + 0.5, y + 0.5, wet), sea = at(x + 0.5, y + 0.5, dry), o = (y * W + x) * 4;
    if (f < 0.5 || sea > 0.5) continue;
    const edge = f < 0.68, stripe = (x + y) % 8 < 4;
    img.data[o] = edge ? 255 : 30; img.data[o + 1] = edge ? 255 : 150; img.data[o + 2] = 255; img.data[o + 3] = edge ? 235 : stripe ? 190 : 120;
  }
  g.putImageData(img, 0, 0);
  return c;
}
