// The rest of the boardwalk, and what stands along the sands and about the town.
import { both, word } from '../../../../engine/pieces/parts.ts';
import { colour, num } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { support } from '../supports.ts';
import { BULB, bulbs, glow, GOLD, marquee, MIX, NAVY, PAINT, PLANK, RED, TEAL } from './paint.ts';

/**
 * A tall wooden slide with six lanes, up steps behind and down the front to the south, from a covered platform 8 m up.
 */
piece('Landmarks', 'ground', 'Giant slide', {}, k => {
  const H = 8;
  const L = 18;
  const n = 32;
  const w = 9.6;
  for (let i = 0; i < n; i++) {
    const top = H * (1 - (i + 1) / (n + 1));
    k.box(w, i > 20 ? top + 0.001 : 0.5, L / n, '#f0dcb4', 0, i > 20 ? 0 : top - 0.5, 2 + ((i + 0.5) * L) / n);
  }
  const l = Math.hypot(L, H);
  const a = Math.atan2(H, L);
  for (let i = 0; i < 6; i++) k.deco(1.5, 0.1, l, MIX[i], i * 1.6 - 4, H / 2 + 0.12, 2 + L / 2, { rx: a });
  for (let i = 0; i <= 6; i++) k.deco(0.16, 0.5, l, PAINT, i * 1.6 - 4.8, H / 2 + 0.02, 2 + L / 2, { rx: a });
  k.box(w + 0.8, 0.4, 5, PLANK, 0, H - 0.4, -0.5);
  k.railing(
    [-5.2, -3, 5.2, 2],
    H,
    [
      ['s', 0, 10],
      ['n', -3.6, 2.4],
      ['n', 3.6, 2.4],
    ],
    0.9,
    RED,
  );
  for (const side of both) {
    k.stairs(side * 3.6, 0, -3.2 - 15 * 0.55, 2.2, 16, 's', PLANK, 0.5, 0.55);
    for (const t of both)
      k.deco(0.12, 0.12, Math.hypot(8.8, 8), PAINT, side * 3.6 + t * 1.15, 4.7, -7.4, { rx: -Math.atan2(8, 8.8) });
    for (const z of [-2.8, 1.8, 6, 10]) {
      const h = z < 2 ? H - 0.4 : H * (1 - (z - 2) / L) - 0.7;
      if (h > 2.4) {
        k.off(0.45, h, 0.45, PAINT, side * 4.9, 0, z);
        if (z < 8) k.deco(0.14, 0.18, 5.2, PAINT, side * 4.9, h * 0.45, z + 2, { rx: 0.5 });
      }
    }
    for (const z of [-2.8, 1.8]) k.off(0.3, 3, 0.3, RED, side * 4.9, H, z);
  }
  for (let i = 0; i < 5; i++) k.off(11.4 - i * 2.2, 0.5, 6.2 - i * 0.9, i % 2 ? PAINT : RED, 0, H + 3 + i * 0.5, -0.5);
  for (const side of both) marquee(k, 'SLIDE', 0, H + 3.9, -0.5 + side * 2.6, 0.3, NAVY, side);
  k.hang(0, H + 3, -0.5, 0.5);
  k.flag(0, H + 5.4, -0.5, GOLD);
});

/** Chairs on chains that fly out round a painted tower. */
piece('Landmarks', 'ground', 'Swing ride', { c: colour(TEAL) }, (k, { c }) => {
  for (const [w, d] of [
    [6, 3],
    [5, 5],
    [3, 6],
  ])
    k.off(w, 0.5, d, NAVY, 0, 0, 0);
  k.off(1.9, 11, 1.9, PAINT, 0, 0.5, 0);
  for (let i = 0; i < 5; i++) {
    k.deco(2.1, 0.4, 2.1, i % 2 ? GOLD : RED, 0, 1 + i * 1.9, 0);
    bulbs(k, -0.8, 0.8, 1.7 + i * 1.9, 0.98, 0.5);
    bulbs(k, -0.8, 0.8, 1.7 + i * 1.9, -0.98, 0.5);
  }
  k.moving({ kind: 'carousel', x: 0, y: 0, z: 0, yaw: 0, bob: 0, lit: true }, () => {
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const box = (w: number, h: number, d: number, q: string, r: number, y: number, x = 0, f = {}) =>
        k.deco(w, h, d, q, Math.sin(a) * r + Math.cos(a) * x, y, Math.cos(a) * r - Math.sin(a) * x, { ry: a, ...f });
      // Adjacent radial panels overlap. Alternate the relief on both faces so their colours never fight for depth.
      const lip = i % 2 ? 0.035 : 0;
      box(2.6, 0.5 + 2 * lip, 4.8, i % 2 ? PAINT : c, 2.6, 11.2 - lip);
      box(2.8, 0.7, 0.3, i % 2 ? c : PAINT, 5, 10.9);
      box(0.3, 0.3, 0.2, BULB, 5.2, 11.1, 0, glow);
      box(1.4, 0.65 + 2 * lip, 2.6, i % 2 ? c : PAINT, 1.4, 11.65 - lip);
      for (const side of both) box(0.05, 6.34, 0.05, '#6d7280', 6.05, 4.94, side * 0.32, { rx: -0.34, xFirst: true });
      box(0.8, 0.14, 0.7, MIX[i % 6], 7.1, 5.1);
      box(0.8, 0.7, 0.12, MIX[i % 6], 6.75, 5.2);
    }
  });
  k.deco(1.4, 1.4, 1.4, GOLD, 0, 12.3, 0, glow);
  k.flag(0, 13.6, 0, RED);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    k.off(0.2, 1, 0.2, RED, 7.4 * Math.sin(a), 0, 7.4 * Math.cos(a));
    // Leave the south side open for boarding.
    if (i < 7) {
      const mid = a + Math.PI / 8;
      const r = 7.4 * Math.cos(Math.PI / 8);
      k.deco(2 * 7.4 * Math.sin(Math.PI / 8), 0.1, 0.1, PAINT, r * Math.sin(mid), 0.8, r * Math.cos(mid), { ry: mid });
    }
  }
});

/** Bumper cars on a steel floor, their roof on posts and the crowd's rail round three sides of it. */
piece('Landmarks', 'ground', 'Bumper cars', {}, k => {
  const W = 18;
  const D = 13;
  k.deco(W, 0.06, D, '#59626f', 0, 0, 0);
  for (let x = -8; x <= 8; x += 2) k.deco(0.06, 0.02, D - 1, '#78828f', x, 0.06, 0);
  for (const side of both) {
    for (const x of [-8.8, -3, 3, 8.8]) k.off(0.4, 3.6, 0.4, RED, x, 0, side * 6.3);
    for (const [x, l] of [
      [-6, 5.2],
      [6, 5.2],
    ]) {
      k.off(l, 0.95, 0.3, PAINT, x, 0, side * 6.3);
      k.deco(l, 0.14, 0.36, RED, x, 0.95, side * 6.3);
    }
    k.off(0.3, 0.95, 8, PAINT, side * 8.8, 0, 0);
    k.deco(0.36, 0.14, 8, RED, side * 8.8, 0.95, 0);
  }
  [
    [-5.6, -2.6, 0],
    [-1.8, 1.4, 1],
    [2.4, -3, 1],
    [5.8, 1.6, 0],
    [-5.4, 3.4, 0],
    [1.6, 4, 0],
    [-1.6, -3.2, 0],
    [6.4, -3.4, 1],
  ].forEach(([x, z, t], i) => {
    const w = t ? 1.5 : 2.3;
    const d = t ? 2.3 : 1.5;
    k.off(w, 0.75, d, MIX[i % 6], x, 0.15, z);
    k.off(t ? 1.3 : 0.7, 0.55, t ? 0.7 : 1.3, MIX[i % 6], x + (t ? 0 : -0.7), 0.9, z + (t ? -0.7 : 0));
    k.deco(w + 0.2, 0.4, d + 0.2, '#2b2f36', x, 0.06, z);
    k.deco(0.08, 2.6, 0.08, '#c4cad0', x + (t ? 0 : -1), 1, z + (t ? -1 : 0));
    k.deco(0.5, 0.2, 0.5, GOLD, x + (t ? 0 : 0.7), 0.9, z + (t ? 0.7 : 0), glow);
  });
  k.off(W + 1.4, 0.4, D + 1.4, NAVY, 0, 3.6, 0);
  for (let i = 0; i < 4; i++) k.off(W + 1 - i * 4, 0.45, D + 1 - i * 3, i % 2 ? PAINT : TEAL, 0, 4 + i * 0.45, 0);
  for (const side of both) {
    marquee(k, 'BUMPER CARS', 0, 3.9, side * (D / 2 + 0.85), 0.3, RED, side);
    bulbs(k, -9.4, 9.4, 3.66, side * (D / 2 + 0.75), 0.9);
    for (const x of [-4.5, 4.5]) k.lamp(x, 3.4, side * 2.5, 6);
  }
});

/** The way onto the boardwalk: two painted towers and its name in lights between them. */
piece('Landmarks', 'ground', 'Boardwalk gate', {}, k => {
  for (const side of both) {
    k.off(2.2, 8, 2.2, PAINT, side * 8.2, 0, 0);
    for (let i = 0; i < 4; i++) k.deco(2.34, 0.5, 2.34, MIX[i], side * 8.2, 1.2 + i * 1.8, 0);
    k.off(2.8, 0.5, 2.8, NAVY, side * 8.2, 8, 0);
    k.off(2, 0.8, 2, RED, side * 8.2, 8.5, 0);
    k.off(1.1, 0.9, 1.1, RED, side * 8.2, 9.3, 0);
    k.deco(0.6, 0.6, 0.6, BULB, side * 8.2, 10.2, 0, glow);
    for (const t of both) {
      bulbs(k, side * 8.2 - 0.9, side * 8.2 + 0.9, 7.6, t * 1.16, 0.45);
    }
    k.off(3, 1.3, 1.4, TEAL, side * 11.2, 0, 0);
    k.deco(3.2, 0.14, 1.6, PAINT, side * 11.2, 1.3, 0);
  }
  for (const side of both) marquee(k, 'BOARDWALK', 0, 5.4, side * 0.3, 0.36, RED, side);
  k.off(14.4, 0.5, 0.7, NAVY, 0, 4.85, 0);
});

/** A row of changing huts, one of them open. */
piece('Cover and props', 'ground', 'Beach huts', { n: num(4, 2, 6, 1), seed: num(0, 0, 5, 1) }, (k, { n, seed }) => {
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 2.5;
    const c = MIX[(i + seed) % 6];
    const open = i === 1;
    if (open) {
      k.off(2.1, 2.3, 0.16, c, x, 0, -1);
      for (const side of both) k.off(0.16, 2.3, 2.1, c, x + side * 0.97, 0, 0);
      k.deco(2, 0.06, 2.1, PLANK, x, 0, 0);
    } else {
      k.off(2.1, 2.3, 2.1, c, x, 0, 0);
    }
    if (!open) {
      k.deco(0.95, 1.9, 0.06, PAINT, x, 0.05, 1.07);
      k.deco(0.1, 0.1, 0.1, GOLD, x + 0.32, 0.95, 1.12);
    }
    for (const y of [0.55, 1.1, 1.65]) k.deco(2.16, 0.07, 2.16, PAINT, x, y, 0).z1 = open ? -0.9 : 1.08;
    for (let j = 0; j < 3; j++) k.off(2.5 - j * 0.8, 0.32, 2.5, j % 2 ? PAINT : c, x, 2.3 + j * 0.32, 0);
  }
});

/** A lifeguard's chair on stilts, up a ladder. */
piece('Cover and props', 'ground', 'Lifeguard tower', {}, k => {
  for (const x of both) {
    for (const z of both) support(k, 0.24, 2.4, 0.24, PAINT, x * 1.2, z * 1.2);
  }
  k.box(3, 0.25, 3, PLANK, 0, 2.25, 0);
  k.railing([-1.5, -1.5, 1.5, 1.5], 2.5, [['n', 0, 1.4]], 0.75, RED);
  k.ladder(0, -1.5, 0, 2.5, 'n');
  for (const x of both) {
    for (const z of both) k.off(0.14, 2.1, 0.14, PAINT, x * 1.36, 2.5, z * 1.36);
  }
  k.off(3.6, 0.22, 3.6, RED, 0, 4.6, 0);
  k.off(2, 0.24, 2, PAINT, 0, 4.82, 0);
  k.deco(2.2, 0.9, 0.16, PAINT, 0, 2.45, 1.53);
  k.deco(0.22, 0.72, 0.08, RED, 0, 2.54, 1.65);
  for (const side of both) k.deco(0.25, 0.22, 0.08, RED, side * 0.235, 2.79, 1.65);
  k.flag(1.3, 5, 1.3, RED);
});

/** A striped hut where rides are paid for. */
piece('Cover and props', 'ground', 'Ticket booth', { c: colour(RED) }, (k, { c }) => {
  k.off(2.2, 2.5, 2.2, PAINT, 0, 0, 0);
  for (const x of [-0.8, 0, 0.8]) k.deco(0.36, 2.5, 2.26, c, x, 0, 0);
  k.deco(1.2, 0.8, 2.34, NAVY, 0, 1.15, 0);
  for (let i = 0; i < 4; i++) k.off(3 - i * 0.7, 0.32, 3 - i * 0.7, i % 2 ? PAINT : c, 0, 2.5 + i * 0.32, 0);
  k.deco(0.4, 0.4, 0.4, BULB, 0, 3.78, 0, glow);
  for (const side of both) {
    k.deco(2.04, 0.48, 0.12, NAVY, 0, 1.96, side * 1.12);
    word(k, 'TICKETS', 0, 2.2, side * 1.2, 0.065, GOLD, side);
  }
});

/** A pier on piles, its deck at 0, with lamps down it and gaps in its rails. It runs north. */
piece('Getting about', 'ground', 'Pleasure pier', { l: num(24, 8, 40, 2), w: num(8, 4, 16, 1) }, (k, { l, w }) => {
  k.box(w, 0.35, l, PLANK, 0, -0.35, -l / 2);
  for (let z = -1; z > -l; z -= 1) k.deco(w - 0.4, 0.02, 0.07, '#9a6c3e', 0, 0, z);
  for (const side of both) k.deco(0.3, 0.5, l, PAINT, side * (w / 2 - 0.1), -0.7, -l / 2);
  for (let z = -1; z >= -l; z -= 4) {
    for (const side of both) {
      const foot = Math.min(-0.4, k.surface(side * (w / 2 - 0.5), z));
      k.off(0.45, -0.35 - foot + 0.1, 0.45, '#8a6844', side * (w / 2 - 0.5), foot - 0.1, z);
    }
  }
  for (const side of both)
    k.rail(
      'z',
      side * (w / 2 - 0.1),
      0,
      -l / 2,
      l,
      [
        [0, 2.4],
        [l / 2 - 3, 3],
      ],
      0.9,
      PAINT,
    );
  k.rail('x', 0, 0, -l + 0.1, w, [[0, 2.4]], 0.9, PAINT);
});

/** Main street's cars, parked. */
piece('Cover and props', 'ground', 'Station wagon', { c: colour('#6fb7c9') }, (k, { c }) => {
  k.off(4.8, 0.75, 2, c, 0, 0.4, 0);
  k.off(2.9, 0.65, 1.8, c, -0.6, 1.15, 0);
  k.deco(2.7, 0.44, 1.86, '#cfeaf5', -0.6, 1.24, 0);
  k.deco(3, 0.1, 1.9, PAINT, -0.6, 1.8, 0);
  k.deco(3.4, 0.36, 2.06, '#a06a3c', -0.6, 0.55, 0);
  for (const x of [-1.5, 1.5]) {
    for (const side of both) {
      k.off(0.75, 0.75, 0.24, '#2b2f36', x, 0, side * 0.95);
      k.deco(0.34, 0.34, 0.28, '#d5dadf', x, 0.2, side * 0.95);
    }
  }
  for (const side of both) {
    k.deco(0.1, 0.2, 0.36, BULB, 2.42, 0.8, side * 0.7, glow);
    k.deco(0.1, 0.2, 0.3, RED, -2.42, 0.75, side * 0.75);
    k.deco(0.16, 0.2, 2.1, '#c4cad0', side * 2.44, 0.42, 0);
  }
});

/** A dugout for a ball team: a bench under a roof, open to the south with a rail to lean on. */
piece('Buildings', 'ground', 'Dugout', { c: colour(RED) }, (k, { c }) => {
  k.tint(-6, -2, 6, 2, '#c2916a');
  k.off(11, 2.4, 0.4, c, 0, 0, -1.6);
  for (const side of both) {
    k.off(0.4, 1.2, 2.2, c, side * 5.3, 0, -0.5);
    k.off(3.4, 0.95, 0.16, PAINT, side * 3.2, 0, 1.6);
  }
  for (const x of [-5.3, -1.4, 1.4, 5.3]) k.off(0.24, 2.4, 0.24, PAINT, x, 0, 1.6);
  k.off(8, 0.5, 0.6, PLANK, 0, 0, -0.9);
  k.off(11.8, 0.3, 4.2, NAVY, 0, 2.4, 0);
  k.deco(11.9, 0.12, 4.3, PAINT, 0, 2.68, 0);
  for (const x of [-3, 3]) k.hang(x, 2.4, 0, 0.35);
  for (let i = 0; i < 5; i++) k.deco(0.09, 0.9, 0.09, '#d9b27c', -4.6 + i * 0.22, -0.01, -1.3, { rx: 0.2 });
});

/** The screen behind home plate, round a corner to its northwest. Paint and sight go through. */
piece('Walls and forts', 'ground', 'Backstop', {}, k => {
  for (const [l, x, z, t] of [
    [9, 0, -2.5, 0],
    [9, -4.5, 2, 1],
  ]) {
    const w = t ? 0.12 : l;
    const d = t ? l : 0.12;
    k.off(w, 5, d, '#fff', x, 0, z, { hide: true, see: true });
    support(k, t ? 0.3 : l, 1, t ? l : 0.3, '#2f7d4a', x, z);
    for (let y = 1.6; y < 5; y += 0.7) k.deco(t ? 0.05 : l, 0.05, t ? l : 0.05, '#c9d0d6', x, y, z);
    for (let u = -l / 2; u <= l / 2 + 0.01; u += 1.5)
      k.deco(0.12, 5, 0.12, '#2f7d4a', x + (t ? 0 : u), 0, z + (t ? u : 0));
  }
});

/** The scoreboard past the outfield, with a catwalk to climb to behind it. It faces south. */
piece('Landmarks', 'ground', 'Scoreboard', {}, k => {
  for (const x of [-5.4, 0, 5.4]) k.off(0.4, 8, 0.4, PAINT, x, 0, 0);
  k.off(12.4, 4.6, 0.5, '#24553a', 0, 3.4, 0);
  k.deco(12.8, 0.3, 0.7, PAINT, 0, 8, 0);
  k.deco(12.8, 0.3, 0.7, PAINT, 0, 3.2, 0);
  bulbs(k, -6, 6, 8.29, 0.2, 1);
  word(k, 'VISITOR', -2.9, 6.55, 0.27, 0.16, PAINT);
  word(k, 'HOME', -3.86, 4.7, 0.27, 0.16, PAINT);
  for (const [y, s] of [
    [6.55, '0203'],
    [4.7, '1041'],
  ] as const)
    [...s].forEach((c, i) => {
      k.deco(1, 1.2, 0.06, '#173a28', 0.9 + i * 1.35, y - 0.6, 0.27);
      word(k, c, 0.9 + i * 1.35, y, 0.31, 0.17, GOLD);
    });
  k.box(12.4, 0.25, 1.8, PLANK, 0, 3.35, -1.15);
  k.rail('x', 0, 3.6, -2, 12.4, [[0, 1.5]], 0.8, PAINT);
  for (const side of both) k.rail('z', side * 6.1, 3.6, -1.1, 1.7, [], 0.8, PAINT);
  k.ladder(0, -2.05, 0, 3.6, 'n');
  for (const x of [-5.4, 5.4]) k.off(0.3, 3.35, 0.3, PAINT, x, 0, -1.9);
});
