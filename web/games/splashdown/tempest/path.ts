// The way an avalanche will come down, as a picture to lay over the map.
import type { World } from '../../../engine/world.ts';
import type { Ahead } from './ahead.ts';
import { CELL } from './flow.ts';
import { SIDE } from './slide.ts';

/** Pixels to a metre. */
const FINE = 2;
/** Violet stripes wherever it gets to, with a white edge. */
export function pathOf(w: World, a: Ahead): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const W = (c.width = w.w * FINE);
  const H = (c.height = w.d * FINE);
  const g = c.getContext('2d')!;
  const img = g.createImageData(SIDE * CELL * FINE, SIDE * CELL * FINE);
  const {
    s: { x0, z0 },
    when,
  } = a;
  const wide = img.width;
  const there = (i: number, k: number) => (i >= 0 && k >= 0 && i < SIDE && k < SIDE && when[k * SIDE + i] >= 0 ? 1 : 0);
  for (let y = 0; y < wide; y++) {
    for (let x = 0; x < wide; x++) {
      // How far in it is, smoothed between cells.
      const p = (x + 0.5) / FINE / CELL - 0.5;
      const q = (y + 0.5) / FINE / CELL - 0.5;
      const i = Math.floor(p);
      const k = Math.floor(q);
      const u = p - i;
      const v = q - k;
      const f =
        (there(i, k) * (1 - u) + there(i + 1, k) * u) * (1 - v) +
        (there(i, k + 1) * (1 - u) + there(i + 1, k + 1) * u) * v;
      const o = (y * wide + x) * 4;
      if (f < 0.4) continue;
      const edge = f < 0.7;
      const stripe = (x + y) % 8 < 4;
      img.data[o] = edge ? 255 : 118;
      img.data[o + 1] = edge ? 255 : 92;
      img.data[o + 2] = edge ? 255 : 214;
      img.data[o + 3] = edge ? 240 : stripe ? 200 : 120;
    }
  }
  g.putImageData(img, Math.round((x0 + W / FINE / 2) * FINE), Math.round((z0 + H / FINE / 2) * FINE));
  return c;
}
