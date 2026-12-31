// Gumball Grove. The dispenser stands at the head of the packing line.
import type { Kit } from '../../../engine/kit.ts';
import { beam, both, glow, word } from '../../../engine/pieces/parts.ts';
import { colour, num } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

const berry = '#e72e57';
const pink = '#ff76ae';
const cherry = '#ad2146';
const jam = '#6b2646';
const cocoa = '#643940';
const toast = '#b45d3c';
const wafer = '#efa661';
const cream = '#fff0c7';
const white = '#fffbeb';
const gold = '#ffb22d';
const lemon = '#ffef55';
const mint = '#21c5aa';
const ink = '#252045';
const sweets = [lemon, '#995ced', '#fd414a', '#8ad83e', pink, '#32c9f3', '#ff922d', mint];

// Two interlocking bars give each sweet its own highlights in the faceted globe.
function sweet(k: Kit, x: number, y: number, z: number, r: number, c: string) {
  k.deco(2 * r, 1.39 * r, 1.54 * r, c, x, y - 0.7 * r, z);
  k.deco(1.34 * r, 1.9 * r, 1.47 * r, c, x, y - 0.95 * r, z);
  k.deco(1.41 * r, 1.37 * r, 1.94 * r, c, x, y - 0.69 * r, z);
  k.deco(0.39 * r, 0.26 * r, 0.13 * r, white, x - 0.29 * r, y + 0.36 * r, z + 0.92 * r);
}

function globe(k: Kit) {
  // The stepped core catches paint. Offset successive rings like marbles in a jar.
  for (const [i, n] of [12, 16, 19, 20, 19, 16, 12].entries()) {
    const r = n * 0.259;
    const y = 9.6 + i * 1.53;
    const span = (r + 0.17) * 1.57;
    k.off(span, 1.53, span, '#591447', 0, y - 0.77, 0);
    for (let j = 0; j < n; j++) {
      const a = ((j + 0.47 * (i % 2)) * Math.PI * 2) / n;
      const c = sweets[(j * 5 + i * 3 + Math.floor(j / 3)) % sweets.length];
      sweet(k, r * Math.sin(a), y, r * Math.cos(a), 0.99, c);
    }
  }
  // Glass seams. Each arc goes from the bottom rim to the cap.
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI * i) / 2;
    const at = (t: number): [number, number, number] => {
      const h = (t - 4) * 1.42;
      const r = 0.9 + Math.sqrt(34 - h * h) * 0.94;
      return [r * Math.sin(a), 14.2 + h, r * Math.cos(a)];
    };
    for (let j = 0; j < 8; j++) beam(k, at(j), at(j + 1), 0.135, '#c1edee');
  }
}

piece('Landmarks', 'ground', 'Gumball machine', {}, k => {
  k.off(9.2, 0.66, 9.2, jam, 0, 0, 0);
  k.off(8.75, 0.38, 8.75, gold, 0, 0.66, 0);
  k.off(8, 6.9, 8, berry, 0, 1.04, 0);
  k.off(8.48, 0.4, 8.48, cherry, 0, 7.94, 0);
  k.off(8.9, 0.5, 8.9, gold, 0, 8.34, 0, { voice: 'bell' });
  for (const s of both) {
    k.lamps.push({ x: 3.6 * s, y: 4.2, z: 5.34, i: 14, night: true });
    k.deco(0.56, 6.9, 8.05, cherry, s * 3.6, 1.04, 0);
    k.deco(8.08, 0.26, 0.15, cream, 0, 7.53, s * 4.06);
    for (let i = 0; i < 10; i++) {
      k.deco(0.4, 0.42, 0.4, lemon, s * 3.61, 1.44 + i * 0.62, 4.06, glow);
      k.deco(0.35, 0.42, 0.42, cream, s * 4.04, 1.44 + i * 0.62, -3.58);
    }
    k.deco(0.28, 4.57, 4.57, cherry, s * 4, 2.22, 0);
    k.deco(0.28, 3.95, 3.95, gold, s * 4.08, 2.53, 0);
    k.deco(0.28, 3.51, 3.51, cream, s * 4.13, 2.75, 0);
    sweet(k, s * 4.28, 4.51, 0, 1.12, mint);
  }
  k.deco(4.8, 3.32, 0.32, cherry, 0, 1.05, 4.05);
  k.deco(4.14, 2.9, 0.36, gold, 0, 1.05, 4.12);
  k.deco(3.64, 2.55, 0.38, ink, 0, 1.05, 4.17);
  k.off(4.08, 1.2, 0.76, jam, 0, 0, 4.78);
  k.deco(4.26, 0.26, 0.95, gold, 0, 1.18, 4.78);
  k.deco(3.93, 2.88, 0.3, cherry, 0, 4.49, 4.03);
  k.deco(3.51, 2.49, 0.35, cream, 0, 4.69, 4.08);
  // The handle on the front panel turns during a capture.
  k.deco(2.21, 2.2, 0.37, gold, 0, 4.85, 4.13);
  globe(k);
  k.lamps.push({ x: 0, y: 14, z: 7.1, i: 19, night: true });
  k.off(8.36, 0.48, 8.36, gold, 0, 19.52, 0);
  k.off(8.62, 0.75, 8.62, cherry, 0, 20, 0);
  k.off(7.68, 0.83, 7.68, berry, 0, 20.75, 0);
  k.off(5.66, 0.53, 5.66, berry, 0, 21.58, 0);
  k.off(2.52, 0.71, 2.52, gold, 0, 22.11, 0);
  sweet(k, 0, 23.52, 0, 1.33, berry);
  k.deco(0.41, 1.63, 0.4, cocoa, 0.17, 24.33, 0, { rz: -0.43 });
  k.deco(1.48, 0.51, 0.83, '#7ad359', -0.36, 25.41, 0, { rz: -0.27 });
});

// A hard sugar shell with fondant running over the edge.
function drizzle(k: Kit, x: number, y: number, z: number, w: number, d: number, c: string) {
  k.deco(w + 0.12, 0.22, d + 0.12, c, x, y - 0.13, z);
  const count = Math.round(w / 0.85);
  for (const s of both)
    for (let i = 0; i < count; i++) {
      const h = 0.16 + (0.56 * ((i * 7) % 13)) / 13;
      k.deco((w / count) * 0.72, h, 0.18, c, x + w * ((i + 0.5) / count - 0.5), y - h - 0.07, z + s * (d / 2 + 0.01));
    }
}

piece(
  'Cover and props',
  'ground',
  'Wafer stack',
  { w: num(6, 2, 14, 1), h: num(2, 1, 5, 0.5), icing: colour(pink) },
  (k, { w, h, icing }) => {
    k.off(w, h, 2.2, wafer, 0, 0, 0);
    for (let i = 1; i < h * 2; i++) k.deco(w + 0.05, 0.16, 2.25, i % 2 ? cocoa : cream, 0, i * 0.5 - 0.08, 0);
    drizzle(k, 0, h, 0, w, 2.2, icing);
  },
);

piece('Cover and props', 'ground', 'Drop tin', { h: num(2.5, 1, 4, 0.5), c: colour(mint) }, (k, { h, c }) => {
  k.off(3.4, h, 3.4, c, 0, 0, 0);
  for (const y of [0.06, h - 0.32]) k.deco(3.5, 0.26, 3.5, gold, 0, y, 0);
  k.deco(1.63, h * 0.57, 3.43, cream, 0, h * 0.215, 0);
  k.deco(3.43, h * 0.57, 1.63, cream, 0, h * 0.215, 0);
  for (const s of both) {
    k.deco(0.72, 0.28 * h, 0.07, berry, 0, 0.36 * h, s * 1.72, { rz: -s * 0.32 });
    k.deco(0.07, 0.28 * h, 0.72, berry, s * 1.72, 0.36 * h, 0, { rx: s * 0.32 });
  }
});

// An iced shop with a striped awning and a second counter facing the path behind it.
piece('Buildings', 'ground', 'Sweet shop', { c: colour(mint) }, (k, { c }) => {
  k.off(10, 5.5, 6, toast, 0, 0, 0);
  for (const s of both) {
    for (const x of [-4.76, 4.76]) {
      k.deco(0.54, 5.41, 0.54, cream, x, 0.05, s * 2.77);
      for (let i = 0; i < 7; i++) k.deco(0.56, 0.39, 0.56, berry, x, 0.37 + 0.78 * i, s * 2.77);
    }
    k.deco(7.36, 2.78, 0.22, cocoa, 0, 0.97, s * 3);
    k.deco(6.89, 2.38, 0.23, ink, 0, 1.18, s * 3.05);
    for (const x of [-2.7, 2.7]) k.lantern(x, 3.04, 3.99 * s, 5);
    k.deco(7.76, 0.29, 0.74, cream, 0, 1.02, s * 3.12);
    for (let i = -5; i <= 5; i++) {
      const x = i * 0.73;
      const a = i % 2 ? c : white;
      k.deco(0.73, 0.22, 1.52, a, x, 3.83, s * 3.59, { rx: s * 0.29 });
      k.deco(0.72, 0.45, 0.15, a, x, 3.36, s * 4.29);
      sweet(k, x, 1.67, 3.24 * s, 0.39, sweets[(i + 7) % sweets.length]);
    }
    for (let i = -2; i <= 2; i++) k.deco(0.12, 2.48, 0.11, cream, i * 1.46, 1.17, s * 3.29);
    k.deco(0.24, 3.14, 3.14, cream, 5 * s, 1.24, 0, { rx: Math.PI / 4 });
    k.deco(0.27, 2.47, 2.47, c, 5 * s, 1.58, 0, { rx: Math.PI / 4 });
  }
  k.off(10.32, 0.63, 6.32, cocoa, 0, 5.5, 0);
  drizzle(k, 0, 6.13, 0, 10.32, 6.32, c);
  for (let i = 0; i < 5; i++) k.off(10.18, 0.55, 5.88 - i * 1.08, i % 2 ? toast : wafer, 0, 6.13 + i * 0.55, 0);
  k.deco(10.34, 0.18, 1.74, cream, 0, 8.81, 0);
  for (const s of both)
    for (let j = 0; j < 7; j++)
      k.deco(
        0.37,
        0.3,
        0.85,
        sweets[j],
        (j - 3) * 1.4,
        7.56 + 0.55 * Math.cos(j * 3.1),
        s * (1.37 - 0.55 * Math.cos(j * 3.1)),
        { rx: s * 0.64 },
      );
  k.deco(1.34, 3, 1.31, cocoa, 3.16, 7.15, 0);
  k.deco(1.62, 0.46, 1.67, cream, 3.16, 10.12, 0);
});

// The west lane climbs over the stalls. The space below stays open right across the lane.
piece('Building parts', 'ground', 'Biscuit bridge', {}, k => {
  k.slab([-2.65, -10, 2.65, 10], 4, wafer);
  for (let i = -9; i <= 9; i += 2) k.deco(5.38, 0.07, 0.22, toast, 0, 3.94, i);
  for (const s of both) {
    k.stairs(0, 0, 14.875 * s, 5.3, 8, s > 0 ? 'n' : 's', toast, 0.5, 0.65);
    for (const z of [-7, 7]) {
      k.off(1.1, 3.8, 1.1, cream, s * 2.05, 0, z);
      for (let i = 0; i < 5; i++) k.deco(1.12, 0.33, 1.12, berry, s * 2.05, i * 0.77, z);
    }
    k.off(0.4, 0.88, 20, cocoa, 2.46 * s, 4, 0);
    k.deco(0.43, 0.13, 20.05, gold, 2.46 * s, 4.67, 0);
    for (let i = -9; i <= 9; i += 2) k.deco(0.48, 0.15, 1.9, (i + 11) % 4 ? cream : mint, 2.46 * s, 4.88, i);
    for (const z of [-6, 6]) {
      k.off(0.62, 1.35, 2.83, wafer, s * 2.35, 4.88, z);
      k.deco(0.75, 0.25, 2.92, pink, s * 2.35, 6.11, z);
    }
  }
});

piece('Underground', 'underground', 'Mint tunnel', {}, k => {
  k.path(
    [
      [19, 24],
      [19, -11],
      [8, -11],
    ],
    { depth: 3, w: 4, beams: false, c: '#77dacc', lining: '#205264' },
  );
  // The stripes lead uphill, out through the side of the square.
  for (let z = -10; z < 18; z += 2) {
    for (const s of both) {
      k.deco(0.12, 0.15, 1.93, z % 4 ? mint : cream, 19 + s * 1.95, -1.91, z + 1, glow);
    }
  }
  for (let x = 14; x < 18; x += 2) k.deco(1.96, 0.15, 0.12, cream, x + 1, -1.91, -12.95, glow);
});

piece('Nature and rock', 'ground', 'Candy tree', { h: num(7, 4, 13, 0.5), c: colour(pink) }, (k, { h, c }) => {
  const r = h * 0.29;
  k.off(0.89, h, 0.89, cream, 0, 0, 0);
  for (let i = 0; i < h - 1.5; i += 1.12) k.deco(0.925, 0.51, 0.925, berry, 0, i, 0);
  k.off(r * 1.54, r * 1.62, r * 1.54, c, 0, h - r * 0.78, 0);
  sweet(k, 0, h, 0, r, c);
  k.deco(r * 1.69, 0.34, r * 1.99, cream, 0, h - r * 0.13, 0);
  k.deco(r * 1.99, 0.34, r * 1.69, cream, 0, h - r * 0.13, 0);
});

piece('Terrain and water', 'ground', 'Sugar lane', { w: num(8, 2, 32, 2), l: num(22, 2, 104, 2) }, (k, { w, l }) => {
  for (let x = -w / 2; x < w / 2; x++)
    for (let z = -l / 2; z < l / 2; z++) {
      const edge = Math.abs(x + 0.5) === (w - 1) / 2;
      const tile = (Math.floor(x / 2) + Math.floor(z / 2)) % 2;
      k.tint(x, z, x + 1, z + 1, edge ? (tile ? '#ebb16e' : '#d78e64') : tile ? '#ffe4ac' : '#ffdc9a');
    }
});

piece('Landmarks', 'ground', 'Sugar arch', {}, k => {
  for (const s of both) {
    k.off(1.7, 7.3, 1.74, cream, s * 5.85, 0, 0);
    for (let i = 0; i < 6; i++) k.deco(1.75, 0.62, 1.77, berry, s * 5.85, 1.2 * i, 0);
    k.off(2.24, 1, 2.24, cherry, s * 5.85, 0, 0);
    sweet(k, 5.85 * s, 8.36, 0, 1.24, mint);
  }
  k.lantern(0, 5.98, 0, 11);
  k.off(13.54, 0.55, 2.16, cocoa, 0, 6.81, 0);
  k.off(9.67, 3.95, 1.46, berry, 0, 6.35, 0);
  k.deco(9.1, 3.48, 1.54, jam, 0, 6.57, 0);
  k.deco(8.76, 3.18, 1.62, berry, 0, 6.72, 0);
  for (const s of both) word(k, 'GUM', 0, 8.32, 0.87 * s, 0.43, lemon, s, glow);
  drizzle(k, 0, 10.26, 0, 9.75, 1.67, cream);
});
