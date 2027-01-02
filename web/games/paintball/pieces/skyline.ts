// Skyline Gardens. The conservatory, garden bridges and market stalls sit above the service tunnels.
import { hash, type Kit } from '../../../engine/kit.ts';
import { beam, both, glow, word } from '../../../engine/pieces/parts.ts';
import { colour, num } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

const iron = '#154953';
const jade = '#23938a';
const mint = '#76d8b5';
const gold = '#ffbd41';
const sun = '#ffe678';
const shell = '#ffefd0';
const stone = '#e0bc91';
const leaf = '#398857';
const rose = '#ff5980';

function bed(k: Kit, x: number, y: number, z: number, w: number, h: number, c: string) {
  k.off(w, 0.58, 1.35, stone, x, y, z);
  k.deco(w + 0.14, 0.19, 1.5, shell, x, y + 0.44, z);
  k.off(w - 0.14, h - 0.58, 1.25, leaf, x, y + 0.58, z, { emit: 'blossom' });
  for (let i = 0; i < w; i++) {
    const a = x - (w - 1) / 2 + i;
    k.deco(1.06, 0.29, 1.31, i % 2 ? '#69ac4f' : '#83b947', a, y + h - 0.21, z);
    for (const s of both) {
      const u = i % 3 ? c : i % 2 ? shell : sun;
      k.deco(0.41, 0.24, 0.42, u, a + 0.2 * s, y + h - 0.05, z + 0.33 * s, { breeze: 0.08 });
      k.deco(0.15, 0.09, 0.16, gold, a + 0.2 * s, y + h + 0.18, z + 0.33 * s);
    }
  }
}

piece(
  'Cover and props',
  'ground',
  'Flower bed',
  {
    w: num(5, 2, 12, 1),
    h: num(1.3, 1, 3, 0.1),
    bloom: colour(rose),
  },
  (k, v) => bed(k, 0, 0, 0, v.w, v.h, v.bloom),
);

// A bell cast in the shape of a bumblebee. Only the bronze body rings, not the wings or the plinth.
function bee(k: Kit) {
  const ink = '#422842';
  const honey = '#ffb219';
  const stripe = '#522d38';
  const bell = { voice: 'bell' } as const;
  k.off(2.9, 1.05, 2.9, gold, 0, 12.85, 0);
  for (const [z, d, w, h, c] of [
    [-3.49, 0.78, 2.06, 1.9, stripe],
    [-2.51, 1.18, 3.98, 3.31, honey],
    [-1.38, 1.08, 4.9, 4.1, stripe],
    [-0.24, 1.2, 5.2, 4.4, honey],
    [0.84, 0.96, 5.22, 4.42, stripe],
    [2.13, 1.62, 5.06, 4.3, honey],
    [3.24, 0.6, 4.48, 3.69, gold],
  ] as const)
    k.off(w, h, d, c, 0, 16 - h / 2, z, bell);
  for (const s of both) {
    k.deco(0.62, 0.93, 0.22, ink, 1.16 * s, 15.96, 3.58);
    k.deco(0.22, 0.24, 0.07, shell, 1.16 * s - 0.1, 16.56, 3.7, glow);
    k.deco(0.66, 0.31, 0.1, '#ff7745', 1.65 * s, 15.48, 3.55);
    k.deco(0.15, 0.28, 0.1, ink, 0.45 * s, 15.33, 3.57);
    beam(k, [s, 17.94, 2.3], [1.64 * s, 19.48, 2.3], 0.19, ink);
    k.deco(0.59, 0.58, 0.58, ink, 1.64 * s, 19.26, 2.3);
    // A pair of enamel wings on each side.
    for (const z of [-1.77, 0.09]) {
      const a = z > 0 ? 0.57 : 0.33;
      const len = z > 0 ? 5.4 : 4;
      const x = (1.71 + (Math.cos(a) * len) / 2) * s;
      const y = 17.25 + (Math.sin(a) * len) / 2;
      const tilt = { rz: s * a };
      k.deco(len, 0.52, 1.8, '#7edcdc', x, y - 0.26, z, tilt);
      k.deco(len - 0.41, 0.56, 1.53, '#e0fff7', x, y - 0.28, z, tilt);
      k.deco(len - 1.52, 0.61, 0.12, '#97ebec', x, y - 0.305, z, tilt);
    }
    for (const z of [-1.35, 0.83, 2.3]) k.deco(0.63, 0.79, 0.56, ink, 1.54 * s, 13.26, z, { rz: s * 0.31 });
  }
  k.deco(0.84, 0.16, 0.11, ink, 0, 15.22, 3.58);
  k.lamps.push({ x: 0, y: 14, z: 5.5, i: 22, night: true });
}

function conservatory(k: Kit) {
  // The service room under the crossing screens the two bases from each other.
  k.off(4.4, 3.8, 8.6, jade, 0, 0, 0);
  for (const s of both) {
    k.deco(4.44, 0.32, 8.64, iron, 0, s < 0 ? 0.12 : 3.05, 0);
    k.deco(3.2, 2.88, 0.12, iron, 0, 0, s * 4.31);
    for (const t of both) {
      k.deco(1.49, 2.69, 0.09, '#527f87', t * 0.78, 0, s * 4.4);
      k.deco(0.12, 0.46, 0.09, gold, t * 0.27, 1, s * 4.49);
      k.hang(t * 3.6, 3.8, s * 3.8, 0.74);
    }
    for (let j = -2; j <= 2; j++) {
      k.deco(0.07, 1.6, 1.12, iron, s * 2.2, 1.06, j * 1.57);
      k.deco(0.04, 1.35, 0.92, mint, s * 2.25, 1.17, j * 1.57);
    }
  }
  k.slab([-7, -7, 7, 7], 4, shell);
  for (const s of both) {
    k.stairs(0, 0, s * 11.5, 4.8, 8, s < 0 ? 's' : 'n', stone);
    // A copper cornice, with low beds for cover at the four corners.
    for (const t of both) {
      const x = s * 6.47,
        z = t * 6.47;
      k.off(0.66, 9.7, 0.66, iron, x, 0, z);
      for (const y of [0, 3.26, 4, 8.85]) {
        k.deco(0.96, 0.52, 0.96, jade, x, y, z);
        k.deco(1.02, 0.12, 1.02, gold, x, y + 0.43, z);
      }
      bed(k, s * 4.2, 4, t * 5.93, 3, 1.1, rose);
      k.off(0.86, 1.1, 3.6, jade, s * 6.55, 4, t * 4.1);
      k.deco(0.97, 0.13, 3.7, mint, s * 6.55, 5.02, t * 4.1);
      beam(k, [x, 7.39, z], [s * 4.15, 9.4, z], 0.27, jade);
      beam(k, [x, 7.39, z], [x, 9.4, t * 4.15], 0.27, jade);
      k.hang(s * 3.62, 9.25, t * 6.46, 1.19);
      k.off(0.45, 0.79, 4.5, jade, 2.84 * s, 0, t * 9.56);
      beam(k, [2.84 * s, 0.69, 11.7 * t], [2.84 * s, 4.74, 7 * t], 0.22, iron);
    }
    k.off(14.6, 0.37, 0.48, jade, 0, 9.24, s * 6.49);
    k.off(0.48, 0.37, 14.6, jade, s * 6.49, 9.24, 0);
    k.deco(14.64, 0.13, 0.52, gold, 0, 9.49, s * 6.49);
    k.deco(0.52, 0.13, 14.64, gold, s * 6.49, 9.49, 0);
    k.deco(8.65, 1.37, 0.4, iron, 0, 8.79, s * 6.62);
    word(k, 'GARDENS', 0, 9.47, s * 6.84, 0.21, sun, s, glow);
    // Open ribs leave the sky visible from the point. The four crowns meet under the bell.
    for (let i = -3; i <= 3; i++) {
      const x = i * 2.15;
      const c = i === 0 || Math.abs(i) === 3 ? gold : jade;
      beam(k, [x, 9.58, s * 6.5], [x, 11.13, s * 5.2], 0.23, c);
      beam(k, [x, 11.13, s * 5.2], [x, 12.43, s * 2.53], 0.23, c);
      beam(k, [x, 12.43, s * 2.53], [x, 12.83, 0], 0.23, c);
      if (s > 0 && Math.abs(i) === 3) {
        k.deco(0.38, 0.21, 12.9, jade, x, 10.78, 0);
        k.deco(0.38, 0.21, 5.2, jade, x, 12.04, 0);
      }
    }
    for (const [y, z] of [
      [11.03, 5.2],
      [12.33, 2.53],
    ])
      k.deco(13.43, 0.18, 0.19, mint, 0, y, s * z);
  }
  k.off(13.37, 0.37, 0.66, jade, 0, 12.61, 0);
  bee(k);
}

piece('Landmarks', 'ground', 'Bee conservatory', {}, k => {
  conservatory(k);
  // A bridge and a raised terrace on either side. Four staircases and two ladders serve the point.
  for (const s of both) {
    k.slab([s * 14 - 7, -2.4, s * 14 + 7, 2.4], 4, stone);
    const x = s * 25;
    k.slab([x - 4, -5, x + 4, 5], 4, shell);
    k.stairs(s * 33.5, 0, 0, 4, 8, s < 0 ? 'e' : 'w', stone);
    for (const t of both) {
      k.off(14, 0.7, 0.19, iron, s * 14, 4, t * 2.3);
      k.deco(14, 0.1, 0.24, gold, s * 14, 4.64, t * 2.3);
      k.deco(14, 0.42, 0.26, jade, s * 14, 3.48, t * 2.3);
      for (let i = 0; i < 7; i++) {
        const a = 8 + i * 2;
        beam(k, [s * (a - 1), 3.61, t * 2.3], [s * a, 3.09, t * 2.3], 0.13, jade);
        beam(k, [s * a, 3.09, t * 2.3], [s * (a + 1), 3.61, t * 2.3], 0.13, jade);
      }
      k.hang(s * 14, 3.48, t * 2.3, 0.61);
      // Stagger the two screens. A runner can dodge from one to the next.
      k.off(1.12, 1.6, 1.55, jade, s * 14 + t * 3, 4, t * 1.38);
      k.deco(1.23, 0.17, 1.64, mint, s * 14 + t * 3, 5.48, t * 1.38);
      bed(k, x, 4, t * 4.26, 3, 1.1, gold);
      for (const u of both) {
        k.off(0.72, 7.75, 0.72, iron, x + u * 3.5, 0, t * 4.46);
        for (const y of [0, 3.31, 7.2]) k.deco(0.91, 0.41, 0.91, jade, x + u * 3.5, y, t * 4.46);
        k.off(0.73, 1.24, 1.98, jade, x + u * 3.5, 4, t * 3.48);
      }
      k.deco(8.61, 0.31, 0.39, iron, x, 7.37, t * 4.46);
      k.deco(0.42, 0.31, 10.28, jade, x + 3.5 * t, 7.49, 0);
    }
    for (let i = -5; i <= 5; i++) {
      const c = i % 2 ? mint : shell;
      k.deco(8.5, 0.18, 0.69, c, x, 7.8, i * 0.92);
    }
    k.hang(x, 7.8, 0, 0.63);
    k.ladder(x + 2.3 * s, 5 * s, 0, 4, s > 0 ? 's' : 'n', gold);
  }
});

// Past the market, the tallest flowers mark the ends of the two underground lines.
piece('Nature and rock', 'ground', 'Sunflower', { h: num(5.5, 3.5, 9, 0.5) }, (k, { h }) => {
  k.off(0.6, h, 0.6, leaf, 0, 0, 0);
  for (const s of both) {
    beam(k, [0, h * 0.34 + s * 0.53, 0], [s * 1.71, h * 0.34 + s * 0.53 + 0.72, 0], 0.34, '#6aa83b', {}, 0.86);
    k.deco(1.04, 0.28, 0.81, '#8fc43f', s * 1.83, h * 0.34 + s * 0.53 + 0.6, 0);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    k.deco(
      1.55,
      0.82,
      0.52,
      i % 2 ? gold : '#ffdf2b',
      1.53 * Math.cos(a),
      h + 1.53 * Math.sin(a) - 0.41,
      i % 2 ? 0.04 : -0.04,
      { rz: a },
    );
  }
  k.off(1.84, 1.84, 0.84, '#804331', 0, h - 0.92, 0, { emit: 'blossom' });
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      k.deco(0.3, 0.28, 0.91, i * j ? '#a5592b' : '#542834', i * 0.53, h + j * 0.53 - 0.14, 0);
    }
});

piece('Cover and props', 'ground', 'Flower market', { canvas: colour(rose) }, (k, { canvas }) => {
  k.off(7.5, 3.42, 0.41, jade, 0, 0, -1.9);
  k.off(7.74, 0.26, 4.88, iron, 0, 3.36, 0);
  for (const s of both) {
    k.off(0.35, 3.54, 0.35, iron, s * 3.42, 0, 1.82);
    k.hang(2.65 * s, 3.36, 1.75, 0.62);
    bed(k, 1.95 * s, 0, 1.68, 3, 1.04, canvas);
    k.deco(0.11, 1.89, 0.13, shell, s * 3.46, 0.71, -2.13);
  }
  for (let i = -4; i <= 4; i++) {
    const c = i % 2 ? canvas : shell;
    k.deco(0.91, 0.28, 5.49, c, i * 0.91, 3.56, 0.13, { rx: 0.16 });
    k.deco(0.91, 0.42, 0.12, c, i * 0.91, 2.95, 2.79);
  }
  word(k, 'BLOOMS', 0, 2.23, -1.66, 0.19, shell);
  word(k, 'BLOOMS', 0, 1.92, -2.14, 0.21, sun, -1);
  for (let i = -2; i <= 2; i++) {
    const t = i / 2;
    k.deco(0.69, 0.83, 0.69, '#b25b44', i * 1.23, 0, -1.23);
    k.deco(0.77, 0.17, 0.77, stone, i * 1.23, 0.7, -1.23);
    k.deco(0.82, 0.44, 0.82, leaf, i * 1.23, 0.86, -1.23);
    k.deco(0.42, 0.32, 0.45, i % 2 ? sun : canvas, i * 1.23 + 0.14 * t, 1.23, -1.23);
  }
});

piece('Terrain and water', 'ground', 'Garden walk', { w: num(6, 2, 16, 2), l: num(32, 2, 118, 2) }, (k, { w, l }) => {
  for (let x = -w / 2; x < w / 2; x++)
    for (let z = -l / 2; z < l / 2; z++) {
      const edge = Math.abs(x + 0.5) === w / 2 - 0.5;
      const c = edge ? (z % 4 ? '#c19476' : '#9b705e') : hash(x, z) < 0.5 ? '#e3caa2' : '#e9d4ae';
      k.tint(x, z, x + 1, z + 1, c);
    }
});

// Follow the coloured pipes back to the red or blue side. The arrows sit just before the two ladder shafts.
piece('Mine and sewer dressing', 'underground', 'Garden station', {}, k => {
  for (const s of both) {
    const c = s < 0 ? '#ff6242' : '#478cff';
    for (const t of both) {
      if (s !== t) {
        k.deco(7, 0.12, 0.09, c, s * 9.5, 1.14, t * 1.95, glow);
        k.deco(7, 0.08, 0.09, shell, s * 9.5, 0.99, t * 1.95);
        k.deco(4.31, 1.07, 0.12, iron, s * 9, 1.77, t * 1.88);
        word(k, 'UP', s * 9 - t * 0.49, 2.31, t * 1.8, 0.13, sun, -t, glow);
        const x = s * 9 + t * 0.57;
        for (const v of both) beam(k, [x, 2.66, t * 1.79], [x + v * 0.32, 2.34, t * 1.79], 0.12, sun, glow);
        k.deco(0.12, 0.58, 0.11, sun, x, 2, t * 1.79, glow);
      }
      k.deco(0.1, 0.14, 20, c, s * 16.94, 1.12, t * 12, glow);
      k.deco(0.1, 0.08, 20, shell, s * 16.94, 0.96, t * 12);
      k.deco(0.1, 0.14, 20, c, s * 13.06, 1.12, t * 12, glow);
      // A pair of columns by each end of the long hall. Keep the central lane open.
      k.off(0.88, 2.65, 0.83, iron, s * 3, 0, t * 2.42);
      k.deco(0.95, 1.37, 0.91, jade, s * 3, 0.47, t * 2.42);
      k.deco(1, 0.12, 1, gold, s * 3, 1.84, t * 2.42);
      k.deco(5.31, 1.41, 0.15, iron, s * 3, 0.81, t * 4.93);
      word(k, s < 0 ? 'RED' : 'BLUE', s * 3, 1.53, t * 4.81, 0.19, c, -t, glow);
    }
  }
});
