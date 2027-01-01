// What stands in a forest.
import { C } from '../kit.ts';
import { num, piece } from './piece.ts';

export const TIMBER = '#75462e';
export const RED = '#c74132';
export const SLATE = '#394a56';

/** A clear trunk below the boughs, even on a hillside. */
piece('Nature and rock', 'ground', 'Fir', { h: num(10, 6, 15) }, (k, { h }) => {
  const w = h * 0.1;
  k.footing(w, h * 0.8 + 1, w, TIMBER, 0, -1, 0);
  for (const [i, c] of ['#2a5f45', '#2f6b46', '#387a4c', '#43875a'].entries()) {
    const d = (4.6 - i) * w;
    k.off(d, h * 0.16, d, c, 0, h * (0.39 + i * 0.15), 0, { breeze: 0.15 + i * 0.28 });
  }
});

piece('Nature and rock', 'ground', 'Crystal outcrop', {}, k => {
  k.off(1.8, 0.55, 1.4, SLATE, 0, 0, 0);
  k.off(1.3, 0.35, 1, '#526276', 0, 0.55, -0.1);
  for (const [x, z, h, c] of [
    [0, -0.3, 1.35, '#59cfe5'],
    [-0.53, 0.1, 0.9, '#9483ed'],
    [0.46, 0.18, 0.7, '#5ce3c7'],
    [-0.1, 0.45, 0.55, '#79acf9'],
  ] as const) {
    k.off(0.38, h, 0.38, c, x, 0.55, z, { glow: true });
    k.deco(0.22, 0.16, 0.22, '#c2ffff', x, 0.55 + h, z, { glow: true });
  }
  k.lamps.push({ x: 0, y: 1.7, z: 0.6, i: 5 });
});

/** A low ring of stones with glowing embers. Set bright to cast light at night. */
piece('Nature and rock', 'ground', 'Campfire', { bright: num(0, 0, 20, 1) }, (k, v) => {
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI * i) / 5;
    k.deco(0.4, 0.22, 0.33, i % 2 ? C.stone : C.stone2, Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72, { ry: -a });
  }
  for (const s of [-1, 1]) k.deco(1.3, 0.16, 0.2, '#673c2c', 0, 0.05, 0, { ry: s * 0.75 });
  for (const [x, z, h] of [
    [-0.27, 0, 0.46],
    [0.24, -0.09, 0.55],
    [0, 0.12, 0.75],
  ]) {
    k.deco(0.26, h, 0.27, '#ff6827', x, 0.14, z, { glow: true, emit: x === 0 ? 'embers' : undefined });
    k.deco(0.28, h * 0.6, 0.29, '#ffbb33', x, 0.16, z, { glow: true });
  }
  if (v.bright > 0) k.lamps.push({ x: 0, y: 1, z: 0, i: v.bright, night: true });
});
