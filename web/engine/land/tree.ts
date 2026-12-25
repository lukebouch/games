// A tree, out of a few boxes, or fewer the farther off it is.
import type { Tree } from '../surroundings.ts';
import type { Box } from './site.ts';

/** `tint`, from 0 to 1, chooses among its kind's shades. */
export type Planted = { kind: Tree; x: number; y: number; z: number; scale: number; tint: number };
/** How closely a tree may be looked at: `block` is little more than a box. */
export type Detail = 'full' | 'plain' | 'block';

const PINE = ['#2f6b46', '#387a4c', '#2a5f45', '#42855a'];
const AUTUMN = ['#d98a35', '#c8663a', '#e0a53f'];
const LEAFY = ['#3f9148', '#378544', '#4c9a48'];
/** The colour of the most of a tree that has shades. */
export function shadeOf(kind: Tree, tint: number) {
  const shades = kind === 'pine' ? PINE : kind === 'autumn' ? AUTUMN : LEAFY;
  return shades[Math.floor(tint * shades.length)];
}

export function tree(box: Box, planted: Planted, detail: Detail) {
  if (planted.kind === 'pine') pine(box, planted, detail);
  else if (planted.kind === 'palm') palm(box, planted, detail);
  else if (planted.kind === 'cactus') cactus(box, planted, detail);
  else broadleaf(box, planted, detail);
}
function pine(box: Box, { x, y, z, scale: k, tint }: Planted, detail: Detail) {
  const c = shadeOf('pine', tint);
  box(0.6 * k, 1.6 * k, 0.6 * k, '#6f4a30', x, y - 0.4, z);
  if (detail === 'block') box(2.6 * k, 4.4 * k, 2.6 * k, c, x, y + k, z);
  else if (detail === 'plain') {
    box(2.8 * k, 2.4 * k, 2.8 * k, c, x, y + k, z);
    box(1.4 * k, 2.6 * k, 1.4 * k, c, x, y + 3.4 * k, z);
  } else {
    for (let i = 0; i < 4; i++)
      box((3.2 - i * 0.78) * k, 1.3 * k, (3.2 - i * 0.78) * k, i % 2 ? '#43875a' : c, x, y + (1 + i * 1.15) * k, z);
  }
}
function palm(box: Box, { x, y, z, scale: k }: Planted, detail: Detail) {
  box(0.5 * k, 4.6 * k, 0.5 * k, '#a5794c', x, y - 0.4, z);
  box(4.4 * k, 0.35 * k, 0.9 * k, '#4fa352', x, y + 4.1 * k, z);
  box(0.9 * k, 0.35 * k, 4.4 * k, '#459a4e', x, y + 4.05 * k, z);
  if (detail !== 'full') return;
  box(1.5 * k, 0.6 * k, 1.5 * k, '#66bd5c', x, y + 4.4 * k, z);
  for (const s of [-1, 1]) {
    box(0.6 * k, 0.9 * k, 0.8 * k, '#3f9148', x + s * 2.1 * k, y + 3.4 * k, z);
    box(0.8 * k, 0.9 * k, 0.6 * k, '#3f9148', x, y + 3.4 * k, z + s * 2.1 * k);
  }
}
function cactus(box: Box, { x, y, z, scale: k }: Planted, detail: Detail) {
  box(0.8 * k, 3.6 * k, 0.8 * k, '#4c8f52', x, y - 0.4, z);
  if (detail !== 'full') return;
  box(1.9 * k, 0.55 * k, 0.55 * k, '#4c8f52', x + 0.4 * k, y + 1.2 * k, z);
  box(0.55 * k, 1.3 * k, 0.55 * k, '#5aa05c', x + 1.2 * k, y + 1.5 * k, z);
}
function broadleaf(box: Box, { kind, x, y, z, scale: k, tint }: Planted, detail: Detail) {
  const c = shadeOf(kind, tint);
  const [middle, crown] = kind === 'autumn' ? ['#e6a744', '#f0bf57'] : ['#4faa52', '#66bd5c'];
  box(0.7 * k, 2.6 * k, 0.7 * k, '#8c5a35', x, y - 0.4, z);
  if (detail === 'block') {
    box(2.8 * k, 2.8 * k, 2.8 * k, c, x, y + 2 * k, z);
    return;
  }
  box(3 * k, 1.7 * k, 3 * k, c, x, y + 2 * k, z);
  box(2.1 * k, 1.3 * k, 2.1 * k, middle, x, y + 3.7 * k, z);
  if (detail === 'full') box(k, 0.8 * k, k, crown, x, y + 5 * k, z);
}
