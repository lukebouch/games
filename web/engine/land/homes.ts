// Where people live, out in the country.
import type { Kind } from './features.ts';
import type { Box, Site } from './site.ts';

const WALLS = ['#f4ecd6', '#f2d9a8', '#e9c9b1', '#dfe4e0', '#e8d7c3'];
const ROOFS = ['#c4503c', '#a8573f', '#b96a3e', '#5f7f9c', '#8c5a35'];

const TIMBER = ['#8c5a35', '#a06a40', '#7a4e30'];
const PLANKS = ['#b98a5a', '#a4764a', '#c79a68'];

/** Where a house stands, by the middle of its floor, and how wide, deep and high its walls are. */
type Plot = { x: number; z: number; w: number; d: number; h: number };
/** A house with a stepped roof along its longer side. */
export function house(box: Box, { x, z, w, d, h }: Plot, wall: string, roof: string) {
  box(w, h + 3, d, wall, x, -3, z);
  box(w + 0.2, 3.4, d + 0.2, '#8f8a80', x, -3, z);
  const along = w >= d;
  const span = along ? d : w;
  for (let i = 0; i < 4; i++) {
    const k = span + 1 - (i * span) / 4;
    box(along ? w + 0.9 : k, 0.8, along ? k : d + 0.9, roof, x, h + i * 0.8, z);
  }
  // The chimney, three windows a side and the door.
  box(0.9, 3.2, 0.9, '#8f8a80', x + w * 0.28, h + 1.2, z + (along ? d * 0.2 : 0));
  for (const s of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      box(1, 1.1, 0.16, '#41556b', x + i * w * 0.3, h * 0.45, z + s * (d / 2 + 0.06));
      box(0.16, 1.1, 1, '#41556b', x + s * (w / 2 + 0.06), h * 0.45, z + i * d * 0.3);
    }
  }
  box(1.2, 2, 0.2, '#6b4a2f', x, 0.3, z + d / 2 + 0.12);
}
/** A shop with a false front, and a porch along it. */
function storefront(box: Box, { x, z, w, d }: Plot, wall: string) {
  const front = z + d / 2;
  box(w, 8, d, wall, x, -3, z);
  box(w + 0.6, 4, 0.4, '#8a5f3c', x, 3.5, front + 0.2);
  box(w + 1, 0.3, 2.4, '#7a5436', x, 3, front + 1.2);
  for (const s of [-1, 1]) box(0.25, 3, 0.25, '#7a5436', x + (s * w) / 2, 0, front + 2.2);
  box(1.4, 2.2, 0.2, '#5b3c26', x, 0, front + 0.12);
}
function church(box: Box) {
  box(8, 10, 13, '#f4ecd6', 0, -3, 0);
  for (let i = 0; i < 4; i++) box(9 - i * 2.2, 1, 14, '#5f7f9c', 0, 7 + i, 0);
  box(5, 19, 5, '#e9e1cc', 0, -3, 8.5);
  for (let i = 0; i < 5; i++) box(5.6 - i * 1.2, 1.7, 5.6 - i * 1.2, '#5f7f9c', 0, 16 + i * 1.7, 8.5);
  box(1.6, 1.6, 0.2, '#41556b', 0, 11.5, 11.05);
  box(0.3, 2, 0.3, '#ffcf3f', 0, 24.4, 8.5);
}

/** Houses here and there about the middle, closer together towards it, never two on top of one another. */
export function village({ r, houses, style, church: hasChurch }: Kind<'village'>, { box, at, ground }: Site) {
  const taken: [x: number, z: number][] = [];
  if (hasChurch && style !== 'frontier') {
    church(box);
    taken.push([0, 4]);
  }
  for (let built = 0, n = 0; built < houses && n < houses * 14; n++) {
    const angle = at(n) * 6.283;
    const out = (0.22 + 0.78 * Math.sqrt(at(n + 500))) * r;
    const x = Math.round(Math.cos(angle) * out);
    const z = Math.round(Math.sin(angle) * out);
    if (taken.some(p => Math.hypot(p[0] - x, p[1] - z) < 13)) continue;
    taken.push([x, z]);
    built++;
    const plot = { x, z, w: 6 + Math.floor(at(n + 900) * 5), d: 6 + Math.floor(at(n + 1300) * 4), h: 3.6 };
    const y = ground(x, z);
    const here: Box = (w, h, d, c, bx, by, bz) => box(w, h, d, c, bx, by + y, bz);
    if (style === 'frontier') storefront(here, plot, PLANKS[n % PLANKS.length]);
    else if (style === 'alpine') {
      house(here, plot, TIMBER[n % TIMBER.length], '#54443a');
      here(plot.w * 0.7, 0.5, plot.d * 0.5, '#f5f9ff', x, 6.8, z);
    } else {
      plot.h = 3.4 + Math.floor(at(n + 70) * 2) * 2.4;
      house(here, plot, WALLS[n % WALLS.length], ROOFS[Math.floor(at(n + 33) * ROOFS.length)]);
    }
  }
}

export function farm(_: Kind<'farm'>, { box }: Site) {
  house(box, { x: -7, z: 2, w: 9, d: 7, h: 5 }, '#f4ecd6', '#8c5a35');
  // The barn, the silo and the hay.
  box(10, 9, 14, '#b5432f', 6, -3, 0);
  for (let i = 0; i < 4; i++) box(11 - i * 2.7, 1.2, 15, '#7d8490', 6, 6 + i * 1.2, 0);
  box(4, 4, 0.2, '#f4ecd6', 6, 0, 7.1);
  box(3.4, 3.6, 0.3, '#8c3425', 6, 0, 7.15);
  box(4, 16, 4, '#c9ccd2', 13.5, -3, -4);
  box(3.2, 1.2, 3.2, '#9aa0aa', 13.5, 13, -4);
  box(1.6, 1, 1.6, '#9aa0aa', 13.5, 14.2, -4);
  for (const [x, z] of [
    [-4, 9],
    [-1, 10],
    [1, 8.5],
  ])
    box(1.8, 1.4, 1.4, '#e3b94a', x, 0, z);
}

export function lodge(_: Kind<'lodge'>, { box }: Site) {
  box(22, 5, 11, '#8f8a80', 0, -3, 0);
  box(21, 4, 10, '#8c5a35', 0, 2, 0);
  box(21.6, 3.4, 10.6, '#a06a40', 0, 6, 0);
  for (let i = 0; i < 5; i++) box(24, 1.1, 14 - i * 2.8, '#54443a', 0, 9.4 + i * 1.1, 0);
  box(22, 0.5, 2.2, '#f5f9ff', 0, 14.9, 0);
  for (let i = -3; i <= 3; i++) {
    box(1.6, 1.8, 0.2, '#ffdf9a', i * 2.8, 6.8, 5.4);
    box(1.6, 1.6, 0.2, '#ffdf9a', i * 2.8, 3, 5.1);
  }
  box(23, 0.4, 3, '#7a5436', 0, 5.6, 6.5);
  box(23, 0.9, 0.2, '#7a5436', 0, 6, 7.9);
  for (let i = -4; i <= 4; i += 2) box(0.4, 6, 0.4, '#6b4a2f', i * 2.7, 0, 7.8);
  box(2, 9, 2, '#8f8a80', 7, 9, -2);
}
