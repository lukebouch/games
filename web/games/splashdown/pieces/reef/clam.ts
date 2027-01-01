// A clam as big as a bed.
import { hash } from '../../../../engine/kit.ts';
import { num } from '../../../../engine/pieces/piece.ts';
import { home } from '../homes.ts';
import { piece } from '../piece.ts';
import { type Flags, LOOKS, pick, type Place, stag, tuft } from '../reef.ts';

/**
 * A clam as big as a bed, its lid slowly rising and sinking, and in its lips a pearl, with whatever lies before it. Its
 * mouth is to the south. 4 m by 3.
 */
piece('Nature and rock', 'ground', 'Giant clam', { seed: num(1, 0, 99, 1) }, (k, { seed }) => {
  const [lip, spots] = pick(
    [
      ['#7a4fe0', '#5cf2ff'],
      ['#12b3a4', '#fff27a'],
      ['#e0468f', '#8ff0ff'],
      ['#2f7be8', '#c8ff7a'],
    ] as const,
    hash(seed, 1, 231),
  );
  const SHELL = ['#f3e6d6', '#dcc6ba', '#c9b1ae'];
  const g = k.surface(0, 0);
  const HINGE = -0.95;
  // The lower half: a solid bowl inside seven broad flutes.
  k.off(2.1, 0.72, 1.7, SHELL[1], 0, g - 0.3, 0);
  k.deco(2.2, 0.12, 1.5, '#fdf3ea', 0, g + 0.38, -0.05);
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.36;
    const X = Math.sin(a);
    const Z = Math.cos(a);
    k.deco(0.72, 0.5, 1.3, SHELL[i & 1], X * 1.1, g - 0.08, Z * 1.1 + HINGE, { ry: a, rx: -0.12 });
    k.deco(0.56, 0.62, 0.34, SHELL[i & 1 ? 0 : 1], X * 1.78, g - 0.02, Z * 1.78 + HINGE, { ry: a, rx: 0.3 });
    // Its lips, frilled between the flutes and lit with spots.
    k.deco(0.68, i & 1 ? 0.23 : 0.25, 0.44, lip, X * 1.52, g + 0.44, Z * 1.52 + HINGE, {
      ry: a + (i & 1 ? 0.22 : -0.22),
    });
    for (const [q, d, s] of [
      [0.08, 1.56, 0.12],
      [-0.12, 1.43, 0.08],
    ])
      k.deco(s, 0.05, s, spots, Math.sin(a + q) * d, g + 0.67, Math.cos(a + q) * d + HINGE, { ry: a, glow: true });
  }
  k.deco(1.5, 0.5, 0.4, SHELL[2], 0, g - 0.02, HINGE - 0.12);
  // The pearl.
  for (const [w, h, d, c] of [
    [0.34, 0.34, 0.58, '#fff6fb'],
    [0.34, 0.58, 0.34, '#ffeaf6'],
    [0.58, 0.34, 0.34, '#fff6fb'],
    [0.46, 0.46, 0.34, '#f3f1ff'],
    [0.34, 0.46, 0.46, '#f3f1ff'],
    [0.46, 0.34, 0.46, '#ffeaf6'],
  ] as const)
    k.deco(w, h, d, c, 0, g + 0.78 - h / 2, -0.4, { ry: 0.4, glow: true });
  k.lamps.push({ x: 0, y: g + 1.1, z: 0.1, i: 7, halo: '#ffe3f4' });
  // The lid, hinged at the back.
  const open = 0.82;
  const y0 = g + 0.42;
  k.moving({ kind: 'rock', axis: 'along', x: 0, y: y0, z: HINGE, yaw: 0, swing: 0.13, rate: 0.5, phase: seed }, () => {
    const flap = (w: number, h: number, l: number, c: string, a: number, out: number, up: number, more: Flags = {}) => {
      const u = Math.sin(a) * out;
      const v = Math.cos(a) * out;
      k.deco(
        w,
        h,
        l,
        c,
        u,
        y0 + v * Math.sin(open) + up * Math.cos(open) - h / 2,
        HINGE + v * Math.cos(open) - up * Math.sin(open),
        { ry: a, rx: -open, ...more },
      );
    };
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.36;
      flap(0.74, 0.2 + i * 0.01, 1.5, SHELL[i & 1], a, 1, 0.2);
      flap(0.58, 0.3, 0.44, SHELL[i & 1 ? 0 : 1], a, 1.76, 0.12);
      flap(0.66, 0.2, 0.42, lip, a + 0.03, 1.52, 0);
      flap(0.12, 0.05, 0.12, spots, a + 0.06, 1.5, -0.12, { glow: true });
    }
    flap(1.9, 0.08, 1.3, '#fdf3ea', 0, 0.8, 0.09);
    flap(1.4, 0.3, 0.5, SHELL[2], 0, 0.1, 0.1);
  });
  // Weed and little corals about its foot.
  for (let i = 0; i < 5; i++) {
    const a = Math.PI + 0.2 + i * 0.68;
    const x = Math.cos(a) * 1.9;
    const z = Math.sin(a) * 1.45 - 0.1;
    const p: Place = {
      x,
      z,
      g: k.surface(x, z, 'point'),
      s: 0.6 + 0.2 * hash(i, seed, 232),
      c: pick(LOOKS.bright.coral, hash(i, seed, 233)),
      r: n => hash(n, i + seed, 234),
    };
    if (i % 2) stag(k, p, {}, 4);
    else tuft(k, p, LOOKS.bright.weed);
  }
  home(k, 'clam', 3, 1.5, 3);
  // Leave the pearl and the moving lip clear of the pickup's stand.
  k.mark('loot', 0, k.surface(0, 1.8, 'point'), 1.8);
});
