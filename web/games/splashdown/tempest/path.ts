// The way an avalanche will come down, as a picture to lay over the map.
import type { World } from '../../../engine/world.ts';
import type { Ahead } from './ahead.ts';
import { CELL } from './flow.ts';
import { SIDE } from './slide.ts';

/** Pixels to a metre. */
const FINE = 2;
/** How far in something has to be to show at all, and to be past the edge. */
const SHOWS = 0.4;
const INSIDE = 0.7;
const EDGE = [255, 255, 255, 240];
const DARK = [118, 92, 214, 200];
const PALE = [118, 92, 214, 120];

/** Violet stripes wherever it gets to, with a white edge. */
export function pathOf(w: World, { s: slide, when }: Ahead): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w.w * FINE;
  canvas.height = w.d * FINE;
  const context = canvas.getContext('2d')!;
  const picture = context.createImageData(SIDE * CELL * FINE, SIDE * CELL * FINE);
  const there = (i: number, k: number) => (i >= 0 && k >= 0 && i < SIDE && k < SIDE && when[k * SIDE + i] >= 0 ? 1 : 0);
  /** How far in a pixel is, from 0 to 1, smoothed between cells. */
  const within = (x: number, y: number) => {
    const p = (x + 0.5) / FINE / CELL - 0.5;
    const q = (y + 0.5) / FINE / CELL - 0.5;
    const i = Math.floor(p);
    const k = Math.floor(q);
    const u = p - i;
    const v = q - k;
    return (
      (there(i, k) * (1 - u) + there(i + 1, k) * u) * (1 - v) +
      (there(i, k + 1) * (1 - u) + there(i + 1, k + 1) * u) * v
    );
  };
  const wide = picture.width;
  for (let y = 0; y < wide; y++) {
    for (let x = 0; x < wide; x++) {
      const f = within(x, y);
      if (f < SHOWS) continue;
      const stripe = (x + y) % 8 < 4 ? DARK : PALE;
      picture.data.set(f < INSIDE ? EDGE : stripe, (y * wide + x) * 4);
    }
  }
  context.putImageData(
    picture,
    Math.round((slide.x0 + canvas.width / FINE / 2) * FINE),
    Math.round((slide.z0 + canvas.height / FINE / 2) * FINE),
  );
  return canvas;
}
