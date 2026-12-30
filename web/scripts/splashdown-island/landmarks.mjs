// A handful of blocks for features that have to keep their outline and colour from across the sea.
// The ground beneath them, orientation and position are those of the piece on the actual island.
import { spin } from '../../engine/kit/shapes.ts';

const { sin, cos, PI, round, ceil, abs, max } = Math;
function macaw(put) {
  const red = '#dd4632',
    gold = '#ffc53a',
    blue = '#2b78d6',
    beak = '#efe0bb',
    ink = '#2b2b36';
  put(0, 0, 0, 17, 6, 16, '#b87a49');
  put(0, 6, 0, 16, 20, 15, red);
  put(-2, 26, 0, 13, 13, 12, red);
  put(-2, 39, 0, 9, 3, 9, red);
  put(-10, 32, 0, 7, 6, 6, beak);
  put(-14, 29, 0, 4, 6, 5, beak);
  put(-14, 27, 0, 3, 2, 4, ink);
  for (const s of [-1, 1]) {
    put(-4, 30, 6 * s, 8, 7, 2, '#f8efdf');
    put(-5, 32, 7 * s, 3, 3, 1, ink);
    put(0, 21, 8 * s, 12, 6, 4, '#cf3d2c');
    put(2, 17, 9 * s, 13, 4, 4, gold);
    put(4, 11, 9 * s, 11, 6, 4, blue);
    put(7, 6, 8 * s, 7, 5, 3, '#1f4f9e');
  }
  for (let i = 0; i < 7; i++) put(10 + i * 4, 12 - i * 2, 0, 6, 5, 10 - i, i < 2 ? red : i < 3 ? gold : blue);
}

function hoop(put, broken) {
  for (let i = 0; i < 24; i++) {
    if (broken && i >= 2 && i <= 4) continue;
    const a = ((i + 0.5) * PI) / 12;
    const x = round(sin(a) * 12),
      y = round(cos(a) * 12);
    if (broken) put(x, y + 10, -4, 4, 4, 4, i % 3 ? '#403848' : '#bf7035');
    else put(x, y + 14, 0, 5, 5, 6, i % 3 ? '#efe8d4' : '#d6cdb2');
  }
  if (broken) {
    put(0, 0, 5, 12, 6, 8, '#372f36');
    put(0, 6, 5, 6, 3, 6, '#ff7027', true);
  } else {
    put(0, 0, 0, 33, 5, 11, '#b3aa8f');
    for (const s of [-1, 1]) put(s * 12, 5, 0, 6, 8, 8, '#d6cdb2');
  }
}

function conch(put) {
  for (let i = 0; i < 3; i++) {
    const w = 21 - 5 * i;
    put(0, i * 8, 0, w, 6, w, '#f7e6cf');
    put(1, i * 8 + 6, 0, w - 1, 2, w - 1, '#f29a8c');
  }
  put(0, 24, 0, 7, 4, 7, '#ffeb83', true);
  put(0, 28, 0, 9, 2, 9, '#d65a43');
}

function banyan(put) {
  put(0, 0, 0, 11, 17, 11, '#855339');
  put(0, 8, 0, 31, 2, 31, '#c18b47');
  for (let i = 0; i < 9; i++) {
    const a = (PI * 2 * i) / 9;
    const x = round(cos(a) * 16),
      z = round(sin(a) * 16);
    put(x, 0, z, 3, 17, 3, '#774831');
    if (i % 2) put(x, 10, z, 7, 5, 7, '#f0c16d');
    put(x, 15 + (i % 3), z, 13, 8, 14, i % 2 ? '#4a9947' : '#68b149');
  }
  put(0, 16, 0, 27, 10, 25, '#3e8d41');
  put(0, 26, 0, 15, 4, 14, '#71bb48');
}

function arch(put, { gap, l }) {
  for (const s of [-1, 1]) {
    put((s * (l + gap)) / 4, 0, 0, (l - gap) / 2, 13, 14, '#b59b79');
    put((s * gap) / 2, 8, 0, 7, 6, 12, '#bca486');
  }
  put(0, 12, 0, l, 4, 10, '#d5b581');
  put(0, 16, 0, 8, 5, 7, '#a9603c');
  put(0, 21, 0, 10, 3, 9, '#ecc85a');
}

function walk(put, { keys }) {
  for (let i = 1; i < keys.length; i++) {
    const [x, y, z] = keys[i - 1],
      [u, v, t] = keys[i];
    const n = ceil(max(abs(u - x), abs(t - z)) / 6);
    for (let j = 0; j < n; j++) {
      const f = (j + 0.5) / n;
      put(
        round(x + (u - x) * f),
        round(y + (v - y) * f),
        round(z + (t - z) * f),
        ceil(abs(u - x) / n) + 3,
        2,
        ceil(abs(t - z) / n) + 3,
        '#b5824b',
      );
    }
  }
}

const figures = {
  'macaw-rock': [34, 12, macaw],
  'banyan-town': [23, 23, banyan],
  'keyhole-arch': [25, 8, arch],
  skyforge: [16, 15, put => hoop(put, true)],
  'moon-gate': [16, 10, put => hoop(put, false)],
  'conch-light': [12, 12, conch],
  'island-walk': [0, 0, walk],
};

export function landmark({ piece, x, z, turn = 0, set }, floorAt, blocks, areas) {
  if (!figures[piece]) return;
  const [w, d, draw] = figures[piece];
  const side = turn % 2;
  const y = piece === 'keyhole-arch' ? 0 : max(1, floorAt(x, z));
  if (w) areas.push([x, z, side ? d : w, side ? w : d]);
  draw((a, b, c, l, h, t, colour, glow) => {
    const [u, v] = spin(a, c, turn);
    const block = [x + u, y + b, z + v, side ? t : l, h, side ? l : t, colour];
    if (glow) block.push(true);
    blocks.push(block);
  }, set);
}
