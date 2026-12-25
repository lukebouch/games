// What people have put up out in the country: mills, towers, railways and the like.
import type { Kind } from './features.ts';
import { CORNERS, type Box, type Site } from './site.ts';
import { house } from './homes.ts';

export function cableway(_: Kind<'cableway'>, { box, moves }: Site) {
  for (const x of [-126, 0, 126]) {
    box(4, 40, 4, '#a09782', x, -36, 0);
    box(2.5, 31, 2.5, '#455065', x, 4, 0);
    box(3, 2, 16, '#d54435', x, 33, 0);
    box(2, 4, 9, '#455065', x, 29, 0);
  }
  for (const lane of [-1, 1]) {
    const z = lane * 6;
    moves();
    box(252, 0.35, 0.35, '#27354c', 0, 34, z);
    for (const x of [-75 * lane, 50 * lane]) {
      moves({ kind: 'car', lane });
      box(0.55, 4, 0.55, '#455065', x, 30, z);
      box(9, 1, 6, '#f6f8ef', x, 29, z);
      box(8, 3, 5, '#416278', x, 26, z);
      box(8, 2, 5, '#d54435', x, 24, z);
      for (const dx of [-3.8, 0, 3.8]) box(0.4, 3, 5.1, '#d54435', x + dx, 26, z);
    }
  }
}

export function windmill(_: Kind<'windmill'>, { box, moves }: Site) {
  for (let i = 0; i < 6; i++)
    box(7 - i * 0.6, i ? 2.6 : 5.6, 7 - i * 0.6, i % 2 ? '#e9e1cc' : '#f4ecd6', 0, i ? i * 2.6 : -3, 0);
  box(5, 1.4, 5.4, '#a8573f', 0, 15.6, 0);
  box(3.4, 1.2, 4, '#a8573f', 0, 17, 0);
  box(1, 1, 2.4, '#6b4a2f', 0, 15.6, 3.6);
  moves({ kind: 'sails' }, 16.125);
  // Sails, set at a slant in steps.
  for (const [i, j] of [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ]) {
    for (let n = 1; n <= 7; n++) {
      const u = n * 0.95;
      box(1.05, 1.05, 0.24, '#6b4a2f', i * u, 15.6 + j * u, 4.6);
      if (n > 1) box(1.1, 1.1, 0.14, '#fff6e0', i * u + j * 0.95, 15.6 + j * u - i * 0.95, 4.5);
    }
  }
  moves();
  box(1.6, 2.4, 0.2, '#6b4a2f', 0, 0, 3.6);
}

export function lighthouse(_: Kind<'lighthouse'>, { box }: Site) {
  box(9, 7, 9, '#b3a68f', 0, -5, 0);
  for (let i = 0; i < 7; i++)
    box(5.6 - i * 0.38, 3.4, 5.6 - i * 0.38, i % 2 ? '#d9463a' : '#fff6e0', 0, 2 + i * 3.4, 0);
  box(5.2, 0.5, 5.2, '#2d3142', 0, 25.8, 0);
  box(2.6, 2.6, 2.6, '#ffe79a', 0, 26.3, 0);
  for (const [i, j] of CORNERS) box(0.25, 2.6, 0.25, '#2d3142', i * 1.5, 26.3, j * 1.5);
  box(3.6, 0.8, 3.6, '#d9463a', 0, 28.9, 0);
  box(1.8, 0.8, 1.8, '#d9463a', 0, 29.7, 0);
  house(box, { x: -9, z: 0, w: 7, d: 6, h: 3.4 }, '#fff6e0', '#d9463a');
}

/** Four legs, `half` out from the middle, braced twice. */
function trestle(box: Box, half: number, height: number, legs: string, brace: number) {
  for (const [i, j] of CORNERS) box(0.5, height, 0.5, legs, i * half, -3, j * half);
  for (const y of [3, 7]) {
    box(brace, 0.3, 0.3, '#7a5436', 0, y, half);
    box(brace, 0.3, 0.3, '#7a5436', 0, y, -half);
    box(0.3, 0.3, brace, '#7a5436', half, y, 0);
    box(0.3, 0.3, brace, '#7a5436', -half, y, 0);
  }
}
export function waterTower(_: Kind<'water-tower'>, { box }: Site) {
  trestle(box, 2.2, 13, '#7a5436', 5);
  box(6.4, 0.4, 6.4, '#7a5436', 0, 10, 0);
  box(5.6, 5, 5.6, '#b0824f', 0, 10.4, 0);
  for (const y of [11, 14.2]) box(5.8, 0.4, 5.8, '#6d7280', 0, y, 0);
  for (let i = 0; i < 3; i++) box(6.2 - i * 2, 0.8, 6.2 - i * 2, '#8a5f3c', 0, 15.4 + i * 0.8, 0);
}

export function headframe(_: Kind<'headframe'>, { box }: Site) {
  box(12, 8, 9, '#a4764a', -6, -3, 0);
  for (let i = 0; i < 3; i++) box(13, 0.9, 10 - i * 3, '#8d5b42', -6, 5 + i * 0.9, 0);
  // Its legs lean in as they go up.
  for (const [i, j] of CORNERS) {
    for (let n = 0; n < 8; n++) {
      const out = 3.4 - n * 0.28;
      box(0.8, 2.5, 0.8, '#6b4a2f', 7 + i * out, -2 + n * 2.4, j * out);
    }
  }
  for (const y of [3, 8, 13]) {
    const r = 6.4 - y * 0.2;
    box(r, 0.5, 0.4, '#7a5436', 7, y, r / 2);
    box(r, 0.5, 0.4, '#7a5436', 7, y, -r / 2);
    box(0.4, 0.5, r, '#7a5436', 7 - r / 2, y, 0);
    box(0.4, 0.5, r, '#7a5436', 7 + r / 2, y, 0);
  }
  // The wheel on top, and heaps of what came up.
  box(5, 0.6, 5, '#7a5436', 7, 17.4, 0);
  box(0.5, 3.4, 3.4, '#3d4350', 7, 18.2, 0);
  box(0.52, 1.6, 4.4, '#3d4350', 7, 19.1, 0);
  box(0.52, 4.4, 1.6, '#3d4350', 7, 17.7, 0);
  for (const [x, z, k] of [
    [-2, 9, 1],
    [1, 10, 0.7],
    [12, 7, 1.2],
  ]) {
    box(5 * k, 1.6 * k, 4 * k, '#b4623f', x, 0, z);
    box(3 * k, 1.2 * k, 2.4 * k, '#c8744a', x, 1.6 * k, z);
  }
}

export function lookout(_: Kind<'lookout'>, { box }: Site) {
  trestle(box, 2, 15, '#6b4a2f', 4.4);
  box(7, 0.4, 7, '#7a5436', 0, 12, 0);
  box(4.6, 3, 4.6, '#a06a40', 0, 12.4, 0);
  box(4.7, 1.1, 4.7, '#9fd0e8', 0, 13.5, 0);
  for (let i = 0; i < 3; i++) box(6.4 - i * 2, 0.7, 6.4 - i * 2, '#4c6b52', 0, 15.4 + i * 0.7, 0);
  for (const s of [-1, 1]) {
    box(7, 0.8, 0.15, '#7a5436', 0, 12.4, s * 3.4);
    box(0.15, 0.8, 7, '#7a5436', s * 3.4, 12.4, 0);
  }
}

export function pier({ l }: Kind<'pier'>, { box }: Site) {
  box(3.4, 0.4, l, '#b08656', 0, 1.4, 0);
  for (let z = -l / 2 + 1; z < l / 2; z += 5) {
    for (const s of [-1, 1]) box(0.5, 9, 0.5, '#7a5436', s * 1.5, -7, z);
  }
  box(8, 0.4, 7, '#b08656', 0, 1.4, l / 2 + 3);
  box(4, 3, 4, '#d9463a', 0, 1.8, l / 2 + 3.6);
  box(4.8, 0.7, 4.8, '#f4ecd6', 0, 4.8, l / 2 + 3.6);
}

export function viaduct({ l, h }: Kind<'viaduct'>, { box }: Site) {
  box(l, 1.2, 5, '#8f7a62', 0, h, 0);
  for (const s of [-1, 1]) box(l, 0.9, 0.4, '#6b4a2f', 0, h + 1.2, s * 2.2);
  for (let x = -l / 2 + 6; x < l / 2; x += 13) {
    box(2, h + 24, 3.6, '#a4764a', x, -24, 0);
    box(6, 1.6, 4, '#8a5f3c', x, h - 1.6, 0);
    box(10, 0.8, 0.5, '#8a5f3c', x + 1, h * 0.5, 0);
  }
}

const INK = '#262a34';
const RED = '#d8432f';
const BRASS = '#f2c14a';
const GREEN = '#2f8f6b';
const LIT = '#ffe2a0';
/**
 * On a viaduct of the same place and size, front to the east: engine, tender, box car, gold car and caboose, as one. A
 * third bigger than life, to be made out from the field.
 */
export function train({ l, h: deck }: Kind<'train'>, { box, moves }: Site) {
  moves({ kind: 'freight', l });
  const k = 1.35;
  const onRails: Box = (w, h, d, c, x, y, z, glow) =>
    box(w * k, h * k, d * k, c, x * k, deck + 1.2 + y * k, z * k, glow);
  engine(onRails);
  tender(onRails);
  cars(onRails);
  steam(onRails);
}
function engine(box: Box) {
  box(12.6, 0.5, 3.2, INK, 19.7, 1, 0);
  box(1.2, 1.2, 3.2, RED, 26.4, 0.2, 0);
  box(0.9, 0.7, 2.4, RED, 27.3, 0.2, 0);
  for (const x of [17.4, 20, 22.6]) box(2.1, 2.1, 3.4, RED, x, 0, 0);
  box(1.2, 1.2, 3.4, INK, 25, 0, 0);
  box(7, 0.3, 3.8, '#c9ccd2', 20, 0.9, 0);
  box(7.6, 2.6, 2.6, '#3a4050', 21.6, 1.5, 0);
  box(0.8, 2.9, 2.9, INK, 25.6, 1.4, 0);
  for (const x of [19.4, 22.6]) box(0.35, 2.8, 2.8, BRASS, x, 1.4, 0);
  box(0.7, 0.8, 0.8, '#fff3b0', 26, 4.3, 0, true);
  box(1.1, 1.8, 1.1, INK, 24.3, 4.1, 0);
  box(1.6, 0.5, 1.6, INK, 24.3, 5.9, 0);
  box(2.1, 0.7, 2.1, INK, 24.3, 6.4, 0);
  box(1.2, 1, 1.2, BRASS, 21.6, 4.1, 0);
  box(1, 0.7, 1, RED, 19.8, 4.1, 0);
  box(3.6, 3.6, 3.4, GREEN, 15.5, 1.5, 0);
  box(1.5, 1.1, 3.5, LIT, 15.7, 3.5, 0, true);
  box(4.8, 0.4, 3.9, RED, 15.3, 5.1, 0);
}
function tender(box: Box) {
  box(6.2, 2.4, 3.2, GREEN, 8.8, 1.2, 0);
  box(6.3, 0.3, 3.3, BRASS, 8.8, 2.9, 0);
  box(4.6, 0.6, 2.4, '#1b1d24', 9.1, 3.6, 0);
}
/** All the wheels behind the engine, and the cars on them. */
function cars(box: Box) {
  for (const x of [7, 10.6, -2.6, 3, -12.6, -7, -22.6, -17]) box(1.6, 1.2, 3.4, INK, x, 0, 0);
  for (const x of [0.2, -9.8, -19.8]) box(9, 0.4, 3.2, '#3a3028', x, 1.1, 0);
  box(8.6, 3.2, 3.2, '#b5432f', 0.2, 1.5, 0);
  box(2.2, 2.7, 3.3, '#8e3323', 0.2, 1.6, 0);
  box(9, 0.4, 3.5, '#7d3324', 0.2, 4.7, 0);
  box(8.6, 1.5, 3.2, '#4f7fa8', -9.8, 1.5, 0);
  box(7.4, 0.8, 2.4, BRASS, -9.8, 3, 0);
  box(4, 0.6, 1.8, '#ffd76a', -10.4, 3.8, 0);
  box(7.6, 3, 3.2, RED, -19.8, 1.5, 0);
  box(1.1, 1, 3.3, LIT, -17.8, 3, 0, true);
  box(1.1, 1, 3.3, LIT, -21.6, 3, 0, true);
  box(8.4, 0.4, 3.6, '#7a2a22', -19.8, 4.5, 0);
  box(2.4, 1.2, 2.4, RED, -19.8, 4.9, 0);
  box(2.8, 0.3, 2.8, '#7a2a22', -19.8, 6.1, 0);
}
/** Left behind as it goes. */
function steam(box: Box) {
  for (const [x, y, s] of [
    [23.6, 7.4, 1.7],
    [20.8, 8.8, 2.3],
    [17, 10.4, 3],
    [12, 11.8, 3.6],
    [6, 12.8, 4.1],
  ])
    box(s, s * 0.8, s, '#f6f2ea', x, y, (x % 2) - 0.5);
}
