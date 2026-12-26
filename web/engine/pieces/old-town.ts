// Old Town's market, the lanes leading to it and the gardens behind their walls.
import { both } from './parts.ts';
import { num, piece } from './piece.ts';

export const LEMON = '#ffdc35';
export const PINE = '#195f50';
export const OAK = '#8a4929';

// Tall spires along the lanes. Keep the trunks bare at eye level and the lines tied
// to the trees inside the foliage, even where the street steps down.
piece('Nature and rock', 'ground', 'Italian cypress', { h: num(8, 6, 12) }, (k, { h }) => {
  k.off(0.68, 3.5, 0.68, OAK, 0, -0.5, 0);
  const crown = h - 2.4;
  for (const [y, w, l, c] of [
    [0, 1.2, 0.35, PINE],
    [0.12, 1.68, 0.38, '#206a4a'],
    [0.46, 1.32, 0.28, '#287951'],
    [0.72, 0.88, 0.2, '#308759'],
    [0.9, 0.4, 0.1, '#549c56'],
  ] as const) {
    k.off(w, l * crown, w, c, 0, 2.4 + y * crown, 0, { breeze: y * 0.45 });
    if (y < 0.9) k.deco(w * 0.55, l * crown, w + 0.32, c, 0.09, 2.54 + y * crown, 0, { breeze: y * 0.45 });
  }
});

// Stone pines spread out like parasols over the market.
piece('Nature and rock', 'ground', 'Stone pine', { h: num(7, 5, 10) }, (k, { h }) => {
  // Root the trunk a full terrain step down, except above the thin sewer roof.
  const depth = k.height(0, 0) < -2 ? 0.2 : 0.5;
  k.off(0.68, h + depth, 0.68, '#8b5039', 0, -depth, 0);
  for (const s of both) {
    k.deco(0.39, 3.3, 0.42, OAK, s * 1.02, h - 2.62, 0, { rz: -s * 0.78 });
    k.deco(0.34, 2.7, 0.34, OAK, 0, h - 2.18, s * 0.9, { rx: s * 0.84 });
  }
  k.off(4.9, 1, 3.6, PINE, 0, h - 0.42, 0, { breeze: 0.12 });
  for (const [x, z, w, y] of [
    [-2, 0.35, 2.7, 0],
    [1.8, -0.3, 2.9, 0.16],
    [-0.3, -1.6, 2.6, 0.23],
    [0.6, 1.6, 2.5, 0.1],
    [-0.3, 0, 3.2, 0.72],
  ]) {
    k.deco(w, 0.94, w * 0.87, '#328154', x, h + y, z, { breeze: 0.24 });
    k.deco(w * 0.8, 0.44, w * 0.7, '#6aaa48', x, h + y + 0.91, z, { breeze: 0.4 });
  }
});
