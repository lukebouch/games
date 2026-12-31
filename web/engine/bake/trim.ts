// Decoration: what is drawn but nothing touches.
import { finish } from '../../kit/steps.ts';
import type { Box, World } from '../world.ts';
import { emptyCells, putBox, type CellBoxes } from './grid.ts';

const standsSquare = (b: Box) => !(b.axle || b.hide || b.glow || b.rx || b.ry || b.rz);

/** Boxes gone through between one step and the next. */
const BOXES = 8192;
/** Decoration near a place: trims and floors that stand a little proud of what balls hit. */
export type DecoNear = (x: number, z: number) => Box[];
export const decoNear = (w: World): DecoNear => finish(decoInSteps(w));
/** The same, a little at a time. */
export function* decoInSteps(w: World): Generator<void, DecoNear> {
  // In cells of two metres, with a few to spare for what sticks out over the edge.
  const ox = Math.floor(-w.w / 4) - 2;
  const oz = Math.floor(-w.d / 4) - 2;
  const across = Math.ceil(w.w / 2) + 5;
  const down = Math.ceil(w.d / 2) + 5;
  const cells: (Box[] | undefined)[] = new Array(across * down);
  for (const [n, b] of w.boxes.entries()) {
    if (n % BOXES === BOXES - 1) yield;
    if (!b.deco || !standsSquare(b)) continue;
    const i0 = Math.max(0, Math.floor(b.x0 / 2) - ox);
    const i1 = Math.min(across - 1, Math.floor(b.x1 / 2) - ox);
    const k0 = Math.max(0, Math.floor(b.z0 / 2) - oz);
    const k1 = Math.min(down - 1, Math.floor(b.z1 / 2) - oz);
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i <= i1; i++) {
        const there = cells[k * across + i];
        if (there) there.push(b);
        else cells[k * across + i] = [b];
      }
    }
  }
  const none: Box[] = [];
  return (x: number, z: number) => {
    const i = Math.floor(x / 2) - ox;
    const k = Math.floor(z / 2) - oz;
    if (i < 0 || k < 0 || i >= across || k >= down) return none;
    return cells[k * across + i] ?? none;
  };
}

/** How soon a box may vanish as you walk away. */
export const ALWAYS = 0;
const MID = 1;
export const NEAR = 2;
/** Small props may disappear at a distance. Only permanent surfaces can hide other faces. */
export function detailOf(b: Box) {
  // Whatever hides somebody is there from any distance.
  if (!b.deco || b.veil) return ALWAYS;
  const dx = b.x1 - b.x0;
  const dy = b.y1 - b.y0;
  const dz = b.z1 - b.z0;
  const long = Math.max(dx, dy, dz);
  const thin = Math.min(dx, dy, dz);
  const middle = dx + dy + dz - long - thin;
  if (b.glow) return long <= 0.35 ? NEAR : ALWAYS;
  if (long <= 0.65 || (middle <= 0.2 && long <= 2.4) || middle <= 0.14) return NEAR;
  return (long <= 1.6 && thin <= 0.65) || (middle <= 0.6 && long <= 3.5) ? MID : ALWAYS;
}

/** The decoration that is always there and stands square, by the cells of the map's own grid. */
export function trimGrid(w: World, yBase: Int16Array, detail: Uint8Array): CellBoxes {
  const { w: W, d: D, boxes } = w;
  const bounds = w.grid.b;
  /** Which box, then the cells it reaches: from and to along x, from and to along z. */
  const reaches: [id: number, i0: number, i1: number, k0: number, k1: number][] = [];
  const start = new Int32Array(W * D + 1);
  boxes.forEach((b, id) => {
    if (!b.deco || detail[id] || !standsSquare(b)) return;
    const o = id * 6;
    const i0 = Math.max(0, Math.floor(bounds[o] + W / 2));
    const i1 = Math.min(W - 1, Math.floor(bounds[o + 3] + W / 2));
    const k0 = Math.max(0, Math.floor(bounds[o + 2] + D / 2));
    const k1 = Math.min(D - 1, Math.floor(bounds[o + 5] + D / 2));
    if (i0 > i1 || k0 > k1) return;
    reaches.push([id, i0, i1, k0, k1]);
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) start[k * W + i + 1]++;
  });
  for (let c = 0; c < W * D; c++) start[c + 1] += start[c];
  const cells = emptyCells(start);
  const next = start.slice(0, W * D);
  for (const [id, i0, i1, k0, k1] of reaches) {
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i <= i1; i++) {
        const c = k * W + i;
        putBox(cells, c, next[c]++, id, bounds, yBase[c]);
      }
    }
  }
  return cells;
}
