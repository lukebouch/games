// A tea party at the middle of The Maze. The pot stands on a heap of books over the hedges, where everybody can see it,
// and pours into the fountain. The guests came in fancy dress some time ago, and jellies in the dead ends throw whoever
// steps on one over the hedges.
import type { Kit } from '../../../../engine/kit.ts';
import { word } from '../../../../engine/pieces/parts.ts';
import {
  BONE,
  BULB,
  CREAM,
  GOLD,
  INK,
  NAVY,
  PINK,
  PLANK,
  RED,
  SKY,
  TEAL,
  TIMBER,
  WHITE,
  both,
  bulbs,
  pennants,
  rod,
  turned,
  type P3,
} from '../../visitors/models/parts.ts';
import { chance, type State } from '../state.ts';
import { chime, snore } from '../sounds.ts';

/** The ground in there, the middle of it, the top of the books and where the pot's spout ends. */
const G = 8;
const X = -198;
const Z = 226;
const BOOKS: P3 = [-195, G + 2.45, 222.85];
const TIP: P3 = [-197.1, G + 5.5, 224.95];
const TABLE = { x: -197.9, z: 229.05, w: 5, y: G + 0.78 };
const TEA = '#b8692c';
const PINKISH = '#f7c6d0';
/** Where the jellies are, each in a dead end or a corner off the way through, and how high each throws. */
const JELLIES: readonly (readonly [x: number, z: number, is: string, up: number])[] = [
  [-204.4, 220.2, 'strawberry', 4.6],
  [-191.5, 222.8, 'lime', 4.6],
  [-207.6, 236, 'orange', 4.6],
  [-188.3, 235.6, 'strawberry', 4.6],
];

/** Someone who came: facing south from 0, 0 with their seat at 0.5. */
function guest(
  k: Kit,
  c: {
    fur: string;
    face: string;
    belly: string;
    coat?: string;
    ears: 'long' | 'round' | 'small' | 'none';
    bill?: string;
    stripe?: string;
    asleep?: true;
  },
) {
  const { fur, face, belly, coat = fur } = c;
  const d = c.asleep ? 0.26 : 0;
  const hy = c.asleep ? 0.86 : 1.18;
  const hz = d + 0.06;
  k.deco(0.56, 0.66, 0.44, coat, 0, 0.5, d * 0.4);
  k.deco(0.36, 0.5, 0.1, belly, 0, 0.55, 0.2 + d * 0.4);
  k.deco(0.5, 0.44, 0.46, fur, 0, hy, hz);
  k.deco(0.3, 0.24, 0.2, face, 0, hy + 0.02, hz + 0.28);
  k.deco(0.12, 0.09, 0.06, c.bill ?? INK, 0, hy + 0.16, hz + 0.4);
  if (c.bill) k.deco(0.34, 0.1, 0.34, c.bill, 0, hy + 0.08, hz + 0.36);
  for (const s of both) {
    if (c.asleep) {
      k.deco(0.11, 0.03, 0.03, INK, s * 0.14, hy + 0.26, hz + 0.235);
    } else {
      k.deco(0.09, 0.12, 0.03, INK, s * 0.14, hy + 0.23, hz + 0.235);
      k.deco(0.03, 0.04, 0.02, WHITE, s * 0.14 + 0.02, hy + 0.3, hz + 0.25);
    }
    if (c.ears === 'long') {
      k.deco(0.13, 0.52, 0.08, fur, s * 0.13, hy + 0.42, hz, { rz: -s * 0.12 });
      k.deco(0.07, 0.38, 0.03, PINK, s * 0.13, hy + 0.48, hz + 0.05, { rz: -s * 0.12 });
    }
    if (c.ears === 'round') k.deco(0.16, 0.16, 0.08, face, s * 0.22, hy + 0.36, hz);
    if (c.ears === 'small') k.deco(0.12, 0.14, 0.08, fur, s * 0.2, hy + 0.4, hz);
    if (c.stripe) k.deco(0.1, 0.4, 0.05, c.stripe, s * 0.14, hy + 0.04, hz + 0.225);
    k.deco(0.15, 0.15, 0.44, coat, s * 0.32, 0.88 - (c.asleep ? 0.06 : 0), 0.22 + d, { rx: c.asleep ? 0 : 0.3 });
    k.deco(0.17, 0.4, 0.2, fur, s * 0.16, 0.12, 0.26);
    k.deco(0.2, 0.1, 0.34, fur, s * 0.16, 0.02, 0.32);
  }
}
function chair(k: Kit, c: string, how: 'tall' | 'arms' | 'stool') {
  k.off(0.56, 0.08, 0.54, c, 0, 0.42, 0);
  for (const a of both) {
    for (const b of both) k.deco(0.07, 0.42, 0.07, c, a * 0.22, 0, b * 0.21);
  }
  if (how === 'stool') return;
  const h = how === 'tall' ? 1.35 : 0.85;
  for (const s of both) k.deco(0.08, h, 0.07, c, s * 0.24, 0.5, -0.24);
  for (let i = 0; i < 3; i++) k.deco(0.42, 0.09, 0.05, c, 0, 0.5 + h * (0.3 + i * 0.29), -0.24);
  if (how === 'arms') {
    for (const s of both) k.deco(0.07, 0.07, 0.46, c, s * 0.27, 0.78, 0);
  } else {
    k.deco(0.2, 0.2, 0.06, GOLD, 0, 0.5 + h, -0.24, { rz: Math.PI / 4 });
  }
}
const cup = (k: Kit, x: number, y: number, z: number, c: string, tea = true, s = 1) => {
  k.deco(0.3 * s, 0.03 * s, 0.3 * s, c, x, y, z);
  k.deco(0.17 * s, 0.15 * s, 0.17 * s, c, x, y + 0.03 * s, z);
  if (tea) k.deco(0.13 * s, 0.02 * s, 0.13 * s, TEA, x, y + 0.165 * s, z);
  k.deco(0.07 * s, 0.08 * s, 0.03 * s, c, x + 0.12 * s, y + 0.07 * s, z);
};

function build(k: Kit) {
  const rnd = chance(1865);
  // ---- The books, over one of the flower pots, each a different size. They were never read.
  let y = G;
  for (const [w, h, d, c, title, dx] of [
    [2.5, 0.72, 2.2, '#8c3b4a', 'JAM', 0],
    [2.2, 0.55, 2, '#2f6f73', 'MORE JAM', 0.06],
    [2.35, 0.62, 1.95, '#c98a2c', 'HEDGES', -0.05],
    [1.95, 0.56, 1.8, NAVY, 'TEA', 0.05],
  ] as const) {
    k.off(w - 0.1, h - 0.14, d - 0.12, BONE, BOOKS[0] + dx, y + 0.07, BOOKS[2] - 0.02);
    k.off(w, 0.08, d, c, BOOKS[0] + dx, y, BOOKS[2]);
    k.off(w, 0.08, d, c, BOOKS[0] + dx, y + h - 0.08, BOOKS[2]);
    k.off(w, h - 0.02, 0.1, c, BOOKS[0] + dx, y + 0.01, BOOKS[2] + d / 2 - 0.03);
    for (const s of both) k.deco(0.07, h, 0.14, GOLD, BOOKS[0] + dx + s * w * 0.4, y, BOOKS[2] + d / 2 - 0.03);
    word(k, title, BOOKS[0] + dx, y + h / 2 - 0.02, BOOKS[2] + d / 2 + 0.03, 0.055, GOLD);
    for (let i = 0; i < 3; i++)
      k.deco(0.02, 0.02, d - 0.2, '#cfc4a8', BOOKS[0] + dx - w / 2 + 0.05, y + 0.18 + i * 0.13, BOOKS[2]);
    y += h;
  }
  // ---- The pot, in china, with roses on it. It leans to pour.
  const [px, py, pz] = [BOOKS[0] + 0.3, y, BOOKS[2] - 0.3];
  const B = 1.45;
  turned(
    k,
    px,
    py,
    pz,
    (
      [
        [0.68, 0.14, GOLD],
        [0.95, 0.24],
        [1.24, 0.4],
        [1.36, 0.5, PINKISH],
        [1.36, 0.36],
        [1.24, 0.34],
        [0.98, 0.22],
        [0.8, 0.1, GOLD],
        [0.72, 0.18],
        [0.46, 0.14],
        [0.17, 0.12, GOLD],
        [0.25, 0.22, GOLD],
      ] as const
    ).map(([r, h, c]) => [r * B, h * B, c] as const),
    WHITE,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.39;
    const x = px + Math.cos(a) * 1.4 * B;
    const z = pz + Math.sin(a) * 1.4 * B;
    const ry = -a;
    k.deco(0.12, 0.46, 0.46, RED, x, py + 1.25, z, { ry });
    k.deco(0.18, 0.24, 0.24, PINK, x, py + 1.36, z, { ry });
    for (const s of both) k.deco(0.1, 0.17, 0.34, '#4c9a48', x, py + 1.22, z, { ry, rx: s * 0.6 });
  }
  const at = (d: number, h: number): P3 => [px - d, py + h, pz + d];
  rod(k, at(0.9, 1.1), at(1.55, 1.6), 0.85, WHITE);
  rod(k, at(1.5, 1.55), at(2.1, 2.5), 0.66, WHITE);
  rod(k, at(2.05, 2.45), TIP, 0.5, WHITE);
  rod(k, [TIP[0] + 0.08, TIP[1] + 0.02, TIP[2] - 0.08], TIP, 0.6, GOLD);
  const back = [at(-1.1, 2.5), at(-2, 2.5), at(-2.15, 1.5), at(-1.3, 0.85)];
  for (let i = 0; i < 3; i++) rod(k, back[i], back[i + 1], 0.34, i === 1 ? GOLD : WHITE);
  k.deco(0.2, 0.2, 0.2, WHITE, px, py + 4.4, pz, { emit: 'smoke' });
  // Its fountain is full of tea, with sugar, and somebody afloat in a cup.
  k.deco(1.56, 0.06, 1.56, TEA, X, G + 1.03, Z);
  for (const [a, b, r] of [
    [0.5, 0.45, 0.3],
    [-0.55, 0.3, 0.9],
    [0.1, -0.62, 0.2],
  ])
    k.deco(0.18, 0.16, 0.18, WHITE, X + a, G + 1.04, Z + b, { ry: r });
  // ---- The table. Its cloth is too long at one end and too short at the other.
  const { x: tx, z: tz, w: tw, y: ty } = TABLE;
  k.off(tw, 0.1, 0.92, PLANK, tx, ty - 0.1, tz);
  for (const s of both) {
    for (const e of both) k.off(0.12, 0.7, 0.12, TIMBER, tx + s * (tw / 2 - 0.2), G, tz + e * 0.33);
  }
  k.deco(tw - 0.4, 0.03, 0.96, WHITE, tx + 0.24, ty, tz);
  for (const s of both) {
    for (let i = 0; i < 11; i++)
      k.deco(
        0.44,
        0.28 + 0.07 * (i % 2) + i * 0.012,
        0.03,
        i % 2 ? PINKISH : WHITE,
        tx - tw / 2 + 0.52 + i * 0.44,
        ty - 0.27 - 0.07 * (i % 2) - i * 0.012,
        tz + s * 0.49,
        { breeze: [0.25, 0] },
      );
  }
  k.deco(0.03, 0.62, 0.94, WHITE, tx + tw / 2 + 0.05, ty - 0.58, tz, { breeze: [0.3, 0] });
  for (const [dx, dz, c] of [
    [-2, 0.28, SKY],
    [-1.05, 0.3, PINK],
    [0.15, 0.3, GOLD],
    [1.3, 0.3, TEAL],
    [-1.5, -0.3, WHITE],
    [-0.1, -0.3, RED],
    [1.4, -0.3, SKY],
  ] as const)
    cup(k, tx + dx, ty + 0.03, tz + dz, c);
  // A stand of cakes, a cake with a slice gone, tarts, toast, a jelly nobody has dared to, and a card at the empty
  // place.
  {
    const x = tx - 0.55;
    const q = ty + 0.03;
    k.deco(0.05, 0.75, 0.05, GOLD, x, q, tz);
    [
      [0.62, 0.04],
      [0.46, 0.3],
      [0.3, 0.56],
    ].forEach(([r, h], j) => {
      k.deco(r, 0.03, r, WHITE, x, q + h, tz);
      for (let i = 0; i < 6 - j; i++) {
        const a = i * 1.05 + j;
        k.deco(
          0.11,
          0.1,
          0.11,
          [PINK, GOLD, '#8a5a3c', RED][(i + j) % 4],
          x + Math.cos(a) * r * 0.36,
          q + h + 0.03,
          tz + Math.sin(a) * r * 0.36,
        );
        k.deco(
          0.05,
          0.05,
          0.05,
          j ? RED : WHITE,
          x + Math.cos(a) * r * 0.36,
          q + h + 0.13,
          tz + Math.sin(a) * r * 0.36,
        );
      }
    });
  }
  {
    const x = tx + 0.75;
    const q = ty + 0.03;
    for (const [h, c, r] of [
      [0, '#8a5a3c', 0.3],
      [0.1, CREAM, 0.31],
      [0.14, '#8a5a3c', 0.3],
      [0.24, PINK, 0.32],
    ] as const) {
      k.deco(r * 2, c === CREAM ? 0.04 : 0.1, r, c, x, q + h, tz - r / 2);
      k.deco(r, c === CREAM ? 0.04 : 0.1, r, c, x - r / 2, q + h, tz + r / 2);
    }
    for (let i = 0; i < 5; i++)
      k.deco(0.06, 0.07, 0.06, RED, x - 0.22 + (i % 3) * 0.2, q + 0.34, tz - 0.2 + (i > 2 ? 0.28 : 0));
  }
  for (let i = 0; i < 6; i++) {
    k.deco(
      0.15,
      0.05,
      0.15,
      '#d9a45a',
      tx + 1.85 + (i % 3) * 0.17,
      ty + 0.03 + (i > 2 ? 0.05 : 0),
      tz + (i > 2 ? 0.02 : -0.12),
    );
    k.deco(
      0.09,
      0.03,
      0.09,
      i % 2 ? RED : GOLD,
      tx + 1.85 + (i % 3) * 0.17,
      ty + 0.07 + (i > 2 ? 0.05 : 0),
      tz + (i > 2 ? 0.02 : -0.12),
    );
  }
  k.deco(0.3, 0.2, 0.03, WHITE, tx - 1.5, ty + 0.03, tz - 0.08, { rx: 0.3 });
  word(k, 'YOU', tx - 1.5, ty + 0.14, tz - 0.1, 0.022, INK, -1, { rx: 0.3 }, 0.02);
  for (let i = 0; i < 3; i++)
    k.deco(0.13, 0.13, 0.03, '#d9a45a', tx + 0.42, ty + 0.05, tz + 0.18 + i * 0.06, { rx: 0.15 });
  // ---- Who came. They sit with their backs to the hedge, and one place across from them is laid for whoever turns up.
  const seats: [number, () => void, Parameters<typeof chair>[2], string][] = [
    [
      -2,
      () => {
        guest(k, {
          fur: '#5b6068',
          face: WHITE,
          belly: '#3a3d45',
          coat: '#3f4c63',
          ears: 'round',
          stripe: WHITE,
          asleep: true,
        });
        k.deco(0.6, 0.06, 0.56, INK, 0.06, 1.3, 0.3, { rz: 0.16 });
        k.deco(0.42, 0.42, 0.42, INK, 0.1, 1.35, 0.3, { rz: 0.16 });
        k.deco(0.44, 0.1, 0.44, RED, 0.08, 1.37, 0.3, { rz: 0.16 });
        k.deco(0.03, 0.16, 0.12, CREAM, 0.33, 1.44, 0.36, { rz: 0.16 });
      },
      'arms',
      TIMBER,
    ],
    [
      -0.7,
      () => {
        guest(k, { fur: '#e9dfd0', face: WHITE, belly: GOLD, coat: '#c0392f', ears: 'long' });
        k.deco(0.5, 0.05, 0.05, GOLD, 0.02, 0.86, 0.26, { rz: -0.2 });
        k.deco(0.2, 0.2, 0.05, GOLD, 0.34, 0.98, 0.46);
        k.deco(0.14, 0.14, 0.03, WHITE, 0.34, 1.01, 0.48);
      },
      'tall',
      '#7a57b8',
    ],
    [
      0.7,
      () => {
        guest(k, { fur: WHITE, face: WHITE, belly: WHITE, coat: WHITE, ears: 'none', bill: '#ff9a2e' });
        for (let i = 0; i < 5; i++)
          k.deco(0.09, 0.09, 0.09, PINK, -0.2 + i * 0.1, 1.08 - 0.04 * (2 - Math.abs(i - 2)), 0.3);
        k.deco(0.7, 0.05, 0.6, PINK, 0, 1.6, 0.06);
        k.deco(0.4, 0.16, 0.36, PINK, 0, 1.64, 0.06);
        k.deco(0.18, 0.18, 0.18, RED, 0.2, 1.72, 0.18);
      },
      'stool',
      TEAL,
    ],
    [
      2,
      () => {
        guest(k, { fur: '#7a5136', face: '#c9a27c', belly: '#c9a27c', coat: '#4c9a48', ears: 'small', asleep: true });
        for (const s of both) {
          rod(k, [s * 0.16, 1.2, 0.3], [s * 0.42, 1.55, 0.3], 0.08, BONE);
          rod(k, [s * 0.42, 1.55, 0.3], [s * 0.36, 1.85, 0.3], 0.07, BONE);
          rod(k, [s * 0.42, 1.55, 0.3], [s * 0.66, 1.72, 0.3], 0.07, BONE);
        }
        cup(k, 0.6, 1.72, 0.3, GOLD, false, 0.9);
      },
      'arms',
      '#c98a2c',
    ],
  ];
  for (const [dx, who, how, c] of seats)
    k.placed(tx + dx, G, tz + 0.86, 2, () => {
      chair(k, c, how);
      who();
    });
  for (const [dx, how, c] of [
    [-1.5, 'tall', GOLD],
    [-0.1, 'stool', RED],
    [1.5, 'arms', SKY],
  ] as const)
    k.placed(tx + dx, G, tz - 0.8, 0, () => chair(k, c, how));
  // ---- Bunting from the hedges to the pot, with lights for after dark, and signs that don't agree.
  const top: P3 = [px, py + 4.1, pz];
  for (const [x, z] of [
    [-202.6, 222],
    [-202.6, 230.6],
    [-193.3, 230.4],
  ] as const) {
    k.off(0.12, 1.5, 0.12, TIMBER, x, G + 2.4, z);
    k.deco(0.24, 0.24, 0.24, GOLD, x, G + 3.9, z);
    pennants(k, [x, G + 3.8, z], top, 0.7, 0.8);
  }
  bulbs(k, [-202.6, G + 3.6, 230.6], [-193.3, G + 3.6, 230.4], 0.7, 0.9, [BULB, '#ffc2d4', '#bfe8ff']);
  k.lamps.push(
    { x: tx - 1.3, y: G + 2.7, z: tz, i: 7, night: true },
    { x: tx + 1.6, y: G + 2.7, z: tz, i: 7, night: true },
  );
  for (const [x, z, a, turn] of [
    [-201.8, 212.7, 'TEA', 0],
    [-194.5, 239, 'TEA', 2],
  ] as const)
    k.placed(x, G - 0.5, z, turn, () => {
      k.off(0.16, 2.9, 0.16, TIMBER, 0, 0, 0);
      [
        [a, 2.35, GOLD, 0.5, 0.06],
        ['NOT TEA', 1.85, SKY, -0.4, -0.08],
        ['TEA', 1.35, PINK, 0.35, 0.05],
      ].forEach(([t, h, c, dx, tilt]) => {
        k.deco(t === 'NOT TEA' ? 1.75 : 1.15, 0.4, 0.09, c as string, dx as number, h as number, -0.12, {
          rz: tilt as number,
        });
        word(k, t as string, dx as number, (h as number) + 0.2, -0.18, 0.055, INK, -1);
      });
    });
  // ---- Two of the pack keep each way in, and there are toadstools in the corners.
  for (const [x, z, turn, red, pip] of [
    [-206.8, 213.6, 2, true, 0],
    [-201.9, 213.6, 2, false, 1],
    [-200.2, 238.4, 0, false, 2],
    [-195.6, 238.4, 0, true, 3],
  ] as const)
    k.placed(x, G - 0.3, z, turn, () => {
      const c = red ? RED : INK;
      k.off(1.15, 1.75, 0.1, WHITE, 0, 0.5, 0);
      k.deco(1.01, 1.61, 0.12, '#f1e6d0', 0, 0.57, 0);
      for (const s of both) {
        k.deco(0.12, 0.55, 0.12, c, s * 0.3, 0, 0);
        k.deco(0.18, 0.1, 0.3, c, s * 0.3, 0, 0.1);
        k.deco(0.1, 0.1, 0.5, c, s * 0.62, 1.3, 0.2, { rx: -0.3 });
      }
      for (const [a, b] of pip % 2
        ? [
            [-0.3, 0.75],
            [0.3, 0.75],
            [0, 1.2],
            [-0.3, 1.65],
            [0.3, 1.65],
          ]
        : [
            [0, 0.8],
            [0, 1.25],
            [0, 1.7],
          ]) {
        k.deco(0.17, 0.17, 0.14, c, a, b, 0, { rz: Math.PI / 4 });
        if (pip > 1) k.deco(0.06, 0.16, 0.14, c, a, b - 0.08, 0);
      }
      k.deco(0.34, 0.34, 0.3, PINKISH, 0, 2.25, 0);
      for (const s of both) k.deco(0.05, 0.07, 0.03, INK, s * 0.08, 2.42, 0.16);
      k.deco(0.4, 0.14, 0.36, GOLD, 0, 2.56, 0);
      for (let i = 0; i < 3; i++) k.deco(0.08, 0.14, 0.08, GOLD, -0.14 + i * 0.14, 2.7, 0.12);
      rod(k, [0.62, 0.3, 0.44], [0.62, 2.7, 0.44], 0.06, PLANK);
      k.deco(0.22, 0.36, 0.05, c, 0.62, 2.6, 0.44, { rz: Math.PI / 4 });
    });
  for (const [x, z, is, up] of JELLIES) {
    k.off(1.7, 0.84, 1.7, WHITE, x, G, z, { hide: true });
    k.box(1.5, 0.1, 1.5, WHITE, x, G + 0.85, z, { hide: true });
    k.deco(2.3, 0.05, 2.3, WHITE, x, G, z);
    k.deco(2, 0.03, 2, SKY, x, G + 0.05, z);
    k.mark('bounce', x, G + 0.95, z, { n: up, is });
  }
  for (let i = 0; i < 9; i++) {
    const [x, z] = [
      [-208, 217],
      [-207.6, 222.6],
      [-201.6, 216.6],
      [-188.4, 219.6],
      [-188.4, 225.5],
      [-191.6, 232.4],
      [-198, 235.6],
      [-204.4, 226.2],
      [-201, 232.6],
    ][i];
    const s = rnd(0.6, 1.1);
    k.deco(0.12 * s, 0.4 * s, 0.12 * s, CREAM, x, G, z);
    k.deco(0.5 * s, 0.16 * s, 0.5 * s, i % 2 ? RED : '#9a55c8', x, G + 0.36 * s, z);
    k.deco(0.3 * s, 0.1 * s, 0.3 * s, i % 2 ? RED : '#9a55c8', x, G + 0.5 * s, z);
    k.deco(0.1 * s, 0.03, 0.1 * s, CREAM, x + 0.12 * s, G + 0.52 * s, z + 0.1 * s);
  }
}
export const tea: State = {
  id: 'tea',
  on: d => (d.weather === 'storm' ? 0.4 : 1),
  at: [X, G + 1, Z],
  r: 15,
  build,
  alters: b => (b.emit === 'spray' || b.c === '#6fd3e0' ? null : b),
  finds: [
    [-200.1, G, 227.4, ['smoke', 'pad', 'duck']],
    [-195.9, G, 227.2, ['smock', 'blunderbuss', 'bubbles']],
    [-194.6, G + 2.5, 236.9, ['boots', 'wings', 'jets'], 'up'],
  ],
  answers: [
    { at: [BOOKS[0], G + 4.2, BOOKS[2]], r: 2.6, sound: chime, lasts: 1.2 },
    { at: [X, G + 1.4, Z], r: 1, sound: snore, lasts: 2.6 },
  ],
  hums: [
    { at: [TABLE.x - 2, G + 1.2, TABLE.z + 0.6], every: [3.4, 4.2], far: 20, loud: 0.8, sound: snore },
    { at: [X, G + 2, Z], every: [5, 11], far: 30, loud: 0.5, sound: chime },
  ],
  draw(r, t, since) {
    // Tea, all the way down, and the ring it makes where it lands.
    const [x0, y0, z0] = TIP;
    const x1 = X + 0.42;
    const z1 = Z - 0.42;
    const y1 = G + 1.08;
    const hit = since(0);
    const pour = hit < 1.2 ? 1.5 : 1;
    for (let i = 0; i < 9; i++) {
      const u = (i + ((t * 3.1) % 1)) / 9;
      const v = u * u;
      r.box(
        0.17 * pour,
        ((y0 - y1) / 8) * (0.35 + 1.3 * u),
        0.17 * pour,
        i % 3 ? TEA : '#d08a45',
        x0 + (x1 - x0) * u,
        y0 - (y0 - y1) * v,
        z0 + (z1 - z0) * u,
      );
    }
    for (let i = 0; i < 5; i++) {
      const u = (t * 1.6 + i * 0.2) % 1;
      r.box(
        0.08,
        0.08,
        0.08,
        '#d08a45',
        x1 + Math.cos(i * 2.4) * u * 0.4,
        y1 + u * (1 - u) * 1.3,
        z1 + Math.sin(i * 2.4) * u * 0.4,
      );
    }
    // Whoever lives in the cup: a dormouse, who looks out when it is quiet and jumps when it is not.
    const s = since(1);
    const a = 0.5 + t * 0.35;
    const up = s < 2.6 ? Math.abs(Math.sin(s * 5)) * (1 - s / 2.6) * 0.7 : 0;
    const peep = 0.5 + 0.5 * Math.sin(t * 0.8);
    r.push()
      .move(X - Math.cos(a) * 0.55, G + 1.12 + 0.03 * Math.sin(t * 2), Z + Math.sin(a) * 0.55)
      .ry(a)
      .rz(0.08 * Math.sin(t * 1.7));
    r.up(0.42, 0.07, 0.42, PINK)
      .up(0.5, 0.25, 0.5, WHITE, 0, 0.07, 0)
      .up(0.52, 0.05, 0.52, GOLD, 0, 0.3, 0)
      .box(0.06, 0.2, 0.14, WHITE, 0.32, 0.2, 0);
    r.move(0, 0.12 + 0.2 * Math.max(peep, up) + up, 0)
      .up(0.26, 0.26, 0.26, '#c99a63', 0, 0, 0)
      .box(0.14, 0.1, 0.08, CREAM, 0, 0.1, 0.15)
      .box(0.05, 0.05, 0.05, PINK, 0, 0.14, 0.2);
    for (const e of both)
      r.box(0.12, 0.14, 0.05, '#c99a63', e * 0.12, 0.31, 0).box(
        0.05,
        up ? 0.08 : 0.02,
        0.03,
        INK,
        e * 0.07,
        0.18,
        0.14,
      );
    r.pop();
    // Zs, from both of those who are asleep.
    for (const dx of [-2, 2]) {
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.28 + i / 3 + dx) % 1;
        const q = 0.07 + 0.12 * u;
        if (u < 0) continue;
        r.push()
          .move(TABLE.x + dx + 0.25 + 0.25 * Math.sin(u * 5), G + 1.7 + u * 1.3, TABLE.z + 0.4)
          .scale(q * Math.min(1, (1 - u) * 5));
        for (const y of [-0.9, 0.9]) r.box(1.8, 0.34, 0.3, WHITE, 0, y, 0);
        r.push().rz(-0.75).box(0.34, 1.9, 0.3, WHITE).pop();
        r.pop();
      }
    }
  },
};
