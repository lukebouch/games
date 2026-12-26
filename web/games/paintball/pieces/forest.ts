// What only Paintball's maps have, besides what engine/pieces/forest.ts has for any.
import { C, type Rect, door, win } from '../../../engine/kit.ts';
import { RED, SLATE, TIMBER } from '../../../engine/pieces/forest.ts';
import { hatch } from '../../../engine/pieces/parts.ts';
import { colour } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

/** Set over the end of a tunnel. Cut through both its roof and the cabin floor. */
piece('Connectors', 'both', 'Ranger cabin', { roof: colour(RED) }, (k, v) => {
  const hole: Rect = [-1, -1, 1, 1];
  k.house(0, 0, 8, 6, {
    c: '#b97a46',
    rc: v.roof,
    n: [door(0, 1.8)],
    s: [win(-2), door(1.6)],
    e: [win()],
    w: [door()],
    inner: false,
  });
  k.unroof(...hole);
  hatch(k, hole);
  k.ladder(-1, 0, -3, 0, 'e');
  for (const z of [-1.1, 1.1]) k.off(2.2, 0.6, 0.16, TIMBER, 0, 0, z);
  k.lamp(0, 2.8, 0, 5);
});

/** A walk between the trees runs through the lower deck. The cabin above looks over the fort. */
piece('Landmarks', 'ground', 'Fire lookout', {}, k => {
  for (const x of [-2.4, 2.4]) {
    for (const z of [-1.9, 1.9]) {
      k.off(0.44, 4, 0.44, TIMBER, x, 0, z);
      k.off(0.75, 0.6, 0.75, C.stone2, x, 0, z);
      k.off(0.32, 2.9, 0.32, TIMBER, x, 4.3, z);
    }
  }
  k.box(8, 0.3, 8, C.wood, 0, 4, 0);
  k.railing(
    [-4, -4, 4, 4],
    4.3,
    [
      ['s', 0, 1.8],
      ['w', 0, 2.2],
      ['e', 0, 2.2],
    ],
    0.85,
    TIMBER,
  );
  k.ladder(0, 4, 0, 4.3, 's');
  k.hang(0, 4, 0);
  k.box(6, 0.3, 5, C.wood, 0, 7.2, 0);
  k.ladder(0, -2.5, 4.3, 7.5, 'n');
  k.railing([-3, -2.5, 3, 2.5], 7.5, [['n', 0, 1.8]], 1, RED, 0.3);
  // Carry the north railing's ladder opening through its cap.
  k.deco(6.1, 0.12, 0.4, C.cream, 0, 8.5, 2.35);
  for (const s of [-1, 1]) {
    k.deco(2.15, 0.12, 0.4, C.cream, s * 1.975, 8.5, -2.35);
    k.deco(0.4, 0.12, 4.3, C.cream, s * 2.85, 8.5, 0);
    for (const x of [-2.85, -1.25, 1.25, 2.85]) k.off(0.22, 1.85, 0.22, C.cream, x, 8.5, s * 2.35);
    k.hang(s * 1.8, 7.2, 0);
  }
  k.hang(0, 10.35, 0);
  k.off(7.4, 0.25, 6.4, SLATE, 0, 10.35, 0);
  for (let i = 0; i < 4; i++) k.off(7 - i * 1.6, 0.4, 6 - i * 1.6, RED, 0, 10.6 + 0.4 * i, 0);
  k.flag(0, 12.2, 0, C.yellow);
});

/** A covered crossing over a ten metre creek, with a second way through in the water. */
piece('Getting about', 'ground', 'Covered bridge', {}, k => {
  k.bridge('z', 0, 1.5, 0, 12, 5, RED);
  k.stairs(0, 0, 7.5, 4, 3, 'n', C.wood);
  k.stairs(0, 0, -7.5, 4, 3, 's', C.wood);
  for (const s of [-1, 1]) {
    const x = 2.3 * s;
    for (const z of [-5.7, -1.9, 1.9, 5.7]) k.off(0.4, 3.2, 0.4, RED, x, 1.5, z);
    for (const z of [-3.8, 0, 3.8]) {
      k.deco(0.24, 0.25, 4.25, TIMBER, x, 3.14, z, { rx: (z ? 1 : -1) * 0.55 });
    }
    for (const z of [-5.6, 5.6]) k.off(0.7, 2.5, 0.7, C.stone2, x, -1.3, z);
    k.deco(0.44, 0.13, 12.1, C.cream, x, 2.2, 0);
    k.off(5, 0.4, 0.4, RED, 0, 4.3, s * 5.7);
    k.hang(0, 4.7, s * 4.5, 0.7);
  }
  for (let i = 0; i < 5; i++) k.off(6.2 - i * 1.2, 0.36, 13, SLATE, 0, 4.7 + i * 0.36, 0);
});

/** On a log, nose towards the water. */
piece('Nature and rock', 'ground', 'Beaver', {}, k => {
  k.deco(0.46, 0.1, 0.68, '#533937', 0, 0, -0.68);
  k.deco(0.72, 0.52, 0.86, TIMBER, 0, 0.08, -0.05);
  k.deco(0.6, 0.5, 0.5, C.trunk, 0, 0.34, 0.37);
  k.deco(0.36, 0.16, 0.16, C.wood, 0, 0.4, 0.68);
  k.deco(0.16, 0.09, 0.12, C.ink, 0, 0.53, 0.73);
  for (const s of [-1, 1]) {
    k.deco(0.14, 0.15, 0.12, TIMBER, s * 0.22, 0.8, 0.25);
    k.deco(0.08, 0.08, 0.04, C.ink, s * 0.18, 0.62, 0.63);
    k.deco(0.08, 0.15, 0.06, C.cream, s * 0.05, 0.28, 0.72);
    k.deco(0.2, 0.1, 0.26, TIMBER, s * 0.24, 0, 0.29);
  }
});

/** Short rows of ripe wheat following each step of the meadow. */
piece('Nature and rock', 'ground', 'Wheat patch', {}, k => {
  for (let row = -1; row <= 1; row++) {
    for (let i = -5; i <= 5; i++) {
      const x = i * 0.5;
      const z = row * 0.65;
      const y = k.surface(x, z);
      const h = 0.19 + ((i + 5 + 3 * row) ** 2 % 5) * 0.035;
      k.deco(0.43, h, 0.26, '#c5993e', x, y, z);
      k.deco(0.38, 0.15, 0.23, (i + row) % 2 ? '#f0c34c' : '#ffe084', x, y + h, z, { breeze: 0.45 });
    }
  }
});
