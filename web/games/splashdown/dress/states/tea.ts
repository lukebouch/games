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
import { chance, type Chance, type State } from '../state.ts';
import { chime, snore } from '../sounds.ts';

/** The ground in there, the middle of it, the top of the books and where the pot's spout ends. */
const GROUND = 8;
const X = -198;
const Z = 226;
const BOOKS: P3 = [-195, GROUND + 2.45, 222.85];
const TIP: P3 = [-197.1, GROUND + 5.5, 224.95];
const TABLE = { x: -197.9, z: 229.05, w: 5, y: GROUND + 0.78 };
/** The books under the pot, from the bottom up. */
const BOOK_HEAP = [
  { w: 2.5, h: 0.72, d: 2.2, c: '#8c3b4a', title: 'JAM', dx: 0 },
  { w: 2.2, h: 0.55, d: 2, c: '#2f6f73', title: 'MORE JAM', dx: 0.06 },
  { w: 2.35, h: 0.62, d: 1.95, c: '#c98a2c', title: 'HEDGES', dx: -0.05 },
  { w: 1.95, h: 0.56, d: 1.8, c: NAVY, title: 'TEA', dx: 0.05 },
];
/** The pot stands on top of them. */
const [POT_X, POT_Y, POT_Z] = [BOOKS[0] + 0.3, BOOK_HEAP.reduce((y, book) => y + book.h, GROUND), BOOKS[2] - 0.3];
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
  const forward = c.asleep ? 0.26 : 0;
  const headY = c.asleep ? 0.86 : 1.18;
  const headZ = forward + 0.06;
  k.deco(0.56, 0.66, 0.44, coat, 0, 0.5, forward * 0.4);
  k.deco(0.36, 0.5, 0.1, belly, 0, 0.55, 0.2 + forward * 0.4);
  k.deco(0.5, 0.44, 0.46, fur, 0, headY, headZ);
  k.deco(0.3, 0.24, 0.2, face, 0, headY + 0.02, headZ + 0.28);
  k.deco(0.12, 0.09, 0.06, c.bill ?? INK, 0, headY + 0.16, headZ + 0.4);
  if (c.bill) k.deco(0.34, 0.1, 0.34, c.bill, 0, headY + 0.08, headZ + 0.36);
  for (const side of both) {
    if (c.asleep) {
      k.deco(0.11, 0.03, 0.03, INK, side * 0.14, headY + 0.26, headZ + 0.235);
    } else {
      k.deco(0.09, 0.12, 0.03, INK, side * 0.14, headY + 0.23, headZ + 0.235);
      k.deco(0.03, 0.04, 0.02, WHITE, side * 0.14 + 0.02, headY + 0.3, headZ + 0.25);
    }
    if (c.ears === 'long') {
      k.deco(0.13, 0.52, 0.08, fur, side * 0.13, headY + 0.42, headZ, { rz: -side * 0.12 });
      k.deco(0.07, 0.38, 0.03, PINK, side * 0.13, headY + 0.48, headZ + 0.05, { rz: -side * 0.12 });
    }
    if (c.ears === 'round') k.deco(0.16, 0.16, 0.08, face, side * 0.22, headY + 0.36, headZ);
    if (c.ears === 'small') k.deco(0.12, 0.14, 0.08, fur, side * 0.2, headY + 0.4, headZ);
    if (c.stripe) k.deco(0.1, 0.4, 0.05, c.stripe, side * 0.14, headY + 0.04, headZ + 0.225);
    k.deco(0.15, 0.15, 0.44, coat, side * 0.32, 0.88 - (c.asleep ? 0.06 : 0), 0.22 + forward, {
      rx: c.asleep ? 0 : 0.3,
    });
    k.deco(0.17, 0.4, 0.2, fur, side * 0.16, 0.12, 0.26);
    k.deco(0.2, 0.1, 0.34, fur, side * 0.16, 0.02, 0.32);
  }
}

function chair(k: Kit, c: string, how: 'tall' | 'arms' | 'stool') {
  k.off(0.56, 0.08, 0.54, c, 0, 0.42, 0);
  for (const a of both) {
    for (const b of both) k.deco(0.07, 0.42, 0.07, c, a * 0.22, 0, b * 0.21);
  }
  if (how === 'stool') return;
  const h = how === 'tall' ? 1.35 : 0.85;
  for (const side of both) k.deco(0.08, h, 0.07, c, side * 0.24, 0.5, -0.24);
  for (let i = 0; i < 3; i++) k.deco(0.42, 0.09, 0.05, c, 0, 0.5 + h * (0.3 + i * 0.29), -0.24);
  if (how === 'arms') {
    for (const side of both) k.deco(0.07, 0.07, 0.46, c, side * 0.27, 0.78, 0);
  } else {
    k.deco(0.2, 0.2, 0.06, GOLD, 0, 0.5 + h, -0.24, { rz: Math.PI / 4 });
  }
}

/** A cup on its saucer, `s` times as big as they come, with tea in it or not. */
const cup = (k: Kit, [x, y, z]: P3, c: string, { tea = true, s = 1 } = {}) => {
  k.deco(0.3 * s, 0.03 * s, 0.3 * s, c, x, y, z);
  k.deco(0.17 * s, 0.15 * s, 0.17 * s, c, x, y + 0.03 * s, z);
  if (tea) k.deco(0.13 * s, 0.02 * s, 0.13 * s, TEA, x, y + 0.165 * s, z);
  k.deco(0.07 * s, 0.08 * s, 0.03 * s, c, x + 0.12 * s, y + 0.07 * s, z);
};

const POT_SIZE = 1.45;
const BUNTING_TOP: P3 = [POT_X, POT_Y + 4.1, POT_Z];
const fromPot = (d: number, h: number): P3 => [POT_X - d, POT_Y + h, POT_Z + d];

/** The books, over one of the flower pots, each a different size. They were never read. */
function books(k: Kit) {
  let y = GROUND;
  for (const { w, h, d, c, title, dx } of BOOK_HEAP) {
    k.off(w - 0.1, h - 0.14, d - 0.12, BONE, BOOKS[0] + dx, y + 0.07, BOOKS[2] - 0.02);
    k.off(w, 0.08, d, c, BOOKS[0] + dx, y, BOOKS[2]);
    k.off(w, 0.08, d, c, BOOKS[0] + dx, y + h - 0.08, BOOKS[2]);
    k.off(w, h - 0.02, 0.1, c, BOOKS[0] + dx, y + 0.01, BOOKS[2] + d / 2 - 0.03);
    for (const side of both) k.deco(0.07, h, 0.14, GOLD, BOOKS[0] + dx + side * w * 0.4, y, BOOKS[2] + d / 2 - 0.03);
    word(k, title, BOOKS[0] + dx, y + h / 2 - 0.02, BOOKS[2] + d / 2 + 0.03, 0.055, GOLD);
    for (let i = 0; i < 3; i++)
      k.deco(0.02, 0.02, d - 0.2, '#cfc4a8', BOOKS[0] + dx - w / 2 + 0.05, y + 0.18 + i * 0.13, BOOKS[2]);
    y += h;
  }
}

function pot(k: Kit) {
  turned(
    k,
    POT_X,
    POT_Y,
    POT_Z,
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
    ).map(([r, h, c]) => [r * POT_SIZE, h * POT_SIZE, c] as const),
    WHITE,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.39;
    const x = POT_X + Math.cos(a) * 1.4 * POT_SIZE;
    const z = POT_Z + Math.sin(a) * 1.4 * POT_SIZE;
    const ry = -a;
    k.deco(0.12, 0.46, 0.46, RED, x, POT_Y + 1.25, z, { ry });
    k.deco(0.18, 0.24, 0.24, PINK, x, POT_Y + 1.36, z, { ry });
    for (const side of both) k.deco(0.1, 0.17, 0.34, '#4c9a48', x, POT_Y + 1.22, z, { ry, rx: side * 0.6 });
  }
}

/** Its spout and its handle, and the steam from its lid. */
function spout(k: Kit) {
  rod(k, fromPot(0.9, 1.1), fromPot(1.55, 1.6), 0.85, WHITE);
  rod(k, fromPot(1.5, 1.55), fromPot(2.1, 2.5), 0.66, WHITE);
  rod(k, fromPot(2.05, 2.45), TIP, 0.5, WHITE);
  rod(k, [TIP[0] + 0.08, TIP[1] + 0.02, TIP[2] - 0.08], TIP, 0.6, GOLD);
  const handle = [fromPot(-1.1, 2.5), fromPot(-2, 2.5), fromPot(-2.15, 1.5), fromPot(-1.3, 0.85)];
  for (let i = 0; i < 3; i++) rod(k, handle[i], handle[i + 1], 0.34, i === 1 ? GOLD : WHITE);
  k.deco(0.2, 0.2, 0.2, WHITE, POT_X, POT_Y + 4.4, POT_Z, { emit: 'smoke' });
}

/** Its fountain is full of tea, with sugar, and somebody afloat in a cup. */
function fountain(k: Kit) {
  k.deco(1.56, 0.06, 1.56, TEA, X, GROUND + 1.03, Z);
  for (const [a, b, r] of [
    [0.5, 0.45, 0.3],
    [-0.55, 0.3, 0.9],
    [0.1, -0.62, 0.2],
  ])
    k.deco(0.18, 0.16, 0.18, WHITE, X + a, GROUND + 1.04, Z + b, { ry: r });
}

/** The table. Its cloth is too long at one end and too short at the other. */
function table(k: Kit) {
  k.off(TABLE.w, 0.1, 0.92, PLANK, TABLE.x, TABLE.y - 0.1, TABLE.z);
  for (const side of both) {
    for (const e of both)
      k.off(0.12, 0.7, 0.12, TIMBER, TABLE.x + side * (TABLE.w / 2 - 0.2), GROUND, TABLE.z + e * 0.33);
  }
  k.deco(TABLE.w - 0.4, 0.03, 0.96, WHITE, TABLE.x + 0.24, TABLE.y, TABLE.z);
  for (const side of both) {
    for (let i = 0; i < 11; i++)
      k.deco(
        0.44,
        0.28 + 0.07 * (i % 2) + i * 0.012,
        0.03,
        i % 2 ? PINKISH : WHITE,
        TABLE.x - TABLE.w / 2 + 0.52 + i * 0.44,
        TABLE.y - 0.27 - 0.07 * (i % 2) - i * 0.012,
        TABLE.z + side * 0.49,
        { breeze: [0.25, 0] },
      );
  }
  k.deco(0.03, 0.62, 0.94, WHITE, TABLE.x + TABLE.w / 2 + 0.05, TABLE.y - 0.58, TABLE.z, { breeze: [0.3, 0] });
}

/** A stand of cakes, in three tiers. */
function cakeStand(k: Kit) {
  const x = TABLE.x - 0.55;
  const plate = TABLE.y + 0.03;
  k.deco(0.05, 0.75, 0.05, GOLD, x, plate, TABLE.z);
  [
    [0.62, 0.04],
    [0.46, 0.3],
    [0.3, 0.56],
  ].forEach(([r, h], j) => {
    k.deco(r, 0.03, r, WHITE, x, plate + h, TABLE.z);
    for (let i = 0; i < 6 - j; i++) {
      const a = i * 1.05 + j;
      k.deco(
        0.11,
        0.1,
        0.11,
        [PINK, GOLD, '#8a5a3c', RED][(i + j) % 4],
        x + Math.cos(a) * r * 0.36,
        plate + h + 0.03,
        TABLE.z + Math.sin(a) * r * 0.36,
      );
      k.deco(
        0.05,
        0.05,
        0.05,
        j ? RED : WHITE,
        x + Math.cos(a) * r * 0.36,
        plate + h + 0.13,
        TABLE.z + Math.sin(a) * r * 0.36,
      );
    }
  });
}
/** A cake with a slice gone. */
function slicedCake(k: Kit) {
  const x = TABLE.x + 0.75;
  const plate = TABLE.y + 0.03;
  for (const [h, c, r] of [
    [0, '#8a5a3c', 0.3],
    [0.1, CREAM, 0.31],
    [0.14, '#8a5a3c', 0.3],
    [0.24, PINK, 0.32],
  ] as const) {
    k.deco(r * 2, c === CREAM ? 0.04 : 0.1, r, c, x, plate + h, TABLE.z - r / 2);
    k.deco(r, c === CREAM ? 0.04 : 0.1, r, c, x - r / 2, plate + h, TABLE.z + r / 2);
  }
  for (let i = 0; i < 5; i++)
    k.deco(0.06, 0.07, 0.06, RED, x - 0.22 + (i % 3) * 0.2, plate + 0.34, TABLE.z - 0.2 + (i > 2 ? 0.28 : 0));
}
function tarts(k: Kit) {
  for (let i = 0; i < 6; i++) {
    k.deco(
      0.15,
      0.05,
      0.15,
      '#d9a45a',
      TABLE.x + 1.85 + (i % 3) * 0.17,
      TABLE.y + 0.03 + (i > 2 ? 0.05 : 0),
      TABLE.z + (i > 2 ? 0.02 : -0.12),
    );
    k.deco(
      0.09,
      0.03,
      0.09,
      i % 2 ? RED : GOLD,
      TABLE.x + 1.85 + (i % 3) * 0.17,
      TABLE.y + 0.07 + (i > 2 ? 0.05 : 0),
      TABLE.z + (i > 2 ? 0.02 : -0.12),
    );
  }
}
/** Cups all round, and what there is to eat. */
function spread(k: Kit) {
  for (const [dx, dz, c] of [
    [-2, 0.28, SKY],
    [-1.05, 0.3, PINK],
    [0.15, 0.3, GOLD],
    [1.3, 0.3, TEAL],
    [-1.5, -0.3, WHITE],
    [-0.1, -0.3, RED],
    [1.4, -0.3, SKY],
  ] as const)
    cup(k, [TABLE.x + dx, TABLE.y + 0.03, TABLE.z + dz], c);
  cakeStand(k);
  slicedCake(k);
  tarts(k);
  // A card at the empty place, and toast.
  k.deco(0.3, 0.2, 0.03, WHITE, TABLE.x - 1.5, TABLE.y + 0.03, TABLE.z - 0.08, { rx: 0.3 });
  word(k, 'YOU', TABLE.x - 1.5, TABLE.y + 0.14, TABLE.z - 0.1, 0.022, INK, -1, { rx: 0.3 }, 0.02);
  for (let i = 0; i < 3; i++)
    k.deco(0.13, 0.13, 0.03, '#d9a45a', TABLE.x + 0.42, TABLE.y + 0.05, TABLE.z + 0.18 + i * 0.06, { rx: 0.15 });
}
/**
 * Who came. They sit with their backs to the hedge, and one place across from them is laid for whoever turns up.
 */
function guests(k: Kit) {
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
        for (const side of both) {
          rod(k, [side * 0.16, 1.2, 0.3], [side * 0.42, 1.55, 0.3], 0.08, BONE);
          rod(k, [side * 0.42, 1.55, 0.3], [side * 0.36, 1.85, 0.3], 0.07, BONE);
          rod(k, [side * 0.42, 1.55, 0.3], [side * 0.66, 1.72, 0.3], 0.07, BONE);
        }
        cup(k, [0.6, 1.72, 0.3], GOLD, { tea: false, s: 0.9 });
      },
      'arms',
      '#c98a2c',
    ],
  ];
  for (const [dx, who, how, c] of seats)
    k.placed(TABLE.x + dx, GROUND, TABLE.z + 0.86, 2, () => {
      chair(k, c, how);
      who();
    });
}

/** The places across from them. */
function emptySeats(k: Kit) {
  for (const [dx, how, c] of [
    [-1.5, 'tall', GOLD],
    [-0.1, 'stool', RED],
    [1.5, 'arms', SKY],
  ] as const)
    k.placed(TABLE.x + dx, GROUND, TABLE.z - 0.8, 0, () => chair(k, c, how));
}

/** Bunting from the hedges to the pot, with lights for after dark. */
function bunting(k: Kit) {
  for (const [x, z] of [
    [-202.6, 222],
    [-202.6, 230.6],
    [-193.3, 230.4],
  ] as const) {
    k.off(0.12, 1.5, 0.12, TIMBER, x, GROUND + 2.4, z);
    k.deco(0.24, 0.24, 0.24, GOLD, x, GROUND + 3.9, z);
    pennants(k, [x, GROUND + 3.8, z], BUNTING_TOP, 0.7, 0.8);
  }
  bulbs(k, [-202.6, GROUND + 3.6, 230.6], [-193.3, GROUND + 3.6, 230.4], 0.7, 0.9, [BULB, '#ffc2d4', '#bfe8ff']);
  k.lamps.push(
    { x: TABLE.x - 1.3, y: GROUND + 2.7, z: TABLE.z, i: 7, night: true },
    { x: TABLE.x + 1.6, y: GROUND + 2.7, z: TABLE.z, i: 7, night: true },
  );
}

/** Signs that don't agree. */
function signs(k: Kit) {
  for (const [x, z, a, turn] of [
    [-201.8, 212.7, 'TEA', 0],
    [-194.5, 239, 'TEA', 2],
  ] as const)
    k.placed(x, GROUND - 0.5, z, turn, () => {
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
}

/** Two of the pack keep each way in. */
function pack(k: Kit) {
  for (const [x, z, turn, red, pip] of [
    [-206.8, 213.6, 2, true, 0],
    [-201.9, 213.6, 2, false, 1],
    [-200.2, 238.4, 0, false, 2],
    [-195.6, 238.4, 0, true, 3],
  ] as const)
    k.placed(x, GROUND - 0.3, z, turn, () => {
      const c = red ? RED : INK;
      k.off(1.15, 1.75, 0.1, WHITE, 0, 0.5, 0);
      k.deco(1.01, 1.61, 0.12, '#f1e6d0', 0, 0.57, 0);
      for (const side of both) {
        k.deco(0.12, 0.55, 0.12, c, side * 0.3, 0, 0);
        k.deco(0.18, 0.1, 0.3, c, side * 0.3, 0, 0.1);
        k.deco(0.1, 0.1, 0.5, c, side * 0.62, 1.3, 0.2, { rx: -0.3 });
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
      for (const side of both) k.deco(0.05, 0.07, 0.03, INK, side * 0.08, 2.42, 0.16);
      k.deco(0.4, 0.14, 0.36, GOLD, 0, 2.56, 0);
      for (let i = 0; i < 3; i++) k.deco(0.08, 0.14, 0.08, GOLD, -0.14 + i * 0.14, 2.7, 0.12);
      rod(k, [0.62, 0.3, 0.44], [0.62, 2.7, 0.44], 0.06, PLANK);
      k.deco(0.22, 0.36, 0.05, c, 0.62, 2.6, 0.44, { rz: Math.PI / 4 });
    });
}

function jellies(k: Kit) {
  for (const [x, z, is, up] of JELLIES) {
    k.off(1.7, 0.84, 1.7, WHITE, x, GROUND, z, { hide: true });
    k.box(1.5, 0.1, 1.5, WHITE, x, GROUND + 0.85, z, { hide: true });
    k.deco(2.3, 0.05, 2.3, WHITE, x, GROUND, z);
    k.deco(2, 0.03, 2, SKY, x, GROUND + 0.05, z);
    k.mark('bounce', x, GROUND + 0.95, z, { n: up, is });
  }
}

/** Toadstools in the corners. */
function toadstools(k: Kit, rnd: Chance) {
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
    k.deco(0.12 * s, 0.4 * s, 0.12 * s, CREAM, x, GROUND, z);
    k.deco(0.5 * s, 0.16 * s, 0.5 * s, i % 2 ? RED : '#9a55c8', x, GROUND + 0.36 * s, z);
    k.deco(0.3 * s, 0.1 * s, 0.3 * s, i % 2 ? RED : '#9a55c8', x, GROUND + 0.5 * s, z);
    k.deco(0.1 * s, 0.03, 0.1 * s, CREAM, x + 0.12 * s, GROUND + 0.52 * s, z + 0.1 * s);
  }
}

function build(k: Kit) {
  const rnd = chance(1865);
  books(k);
  pot(k);
  spout(k);
  fountain(k);
  table(k);
  spread(k);
  guests(k);
  emptySeats(k);
  bunting(k);
  signs(k);
  pack(k);
  jellies(k);
  toadstools(k, rnd);
}

export const tea: State = {
  id: 'tea',
  on: d => (d.weather === 'storm' ? 0.4 : 1),
  at: [X, GROUND + 1, Z],
  r: 15,
  build,
  alters: b => (b.emit === 'spray' || b.c === '#6fd3e0' ? null : b),
  finds: [
    [-200.1, GROUND, 227.4, ['smoke', 'pad', 'duck']],
    [-195.9, GROUND, 227.2, ['smock', 'blunderbuss', 'bubbles']],
    [-194.6, GROUND + 2.5, 236.9, ['boots', 'climbers', 'jets'], 'up'],
  ],
  answers: [
    { at: [BOOKS[0], GROUND + 4.2, BOOKS[2]], r: 2.6, sound: chime, lasts: 1.2 },
    { at: [X, GROUND + 1.4, Z], r: 1, sound: snore, lasts: 2.6 },
  ],
  hums: [
    { at: [TABLE.x - 2, GROUND + 1.2, TABLE.z + 0.6], every: [3.4, 4.2], far: 20, loud: 0.8, sound: snore },
    { at: [X, GROUND + 2, Z], every: [5, 11], far: 30, loud: 0.5, sound: chime },
  ],
  draw(r, t, since) {
    // Tea, all the way down, and the ring it makes where it lands.
    const [x0, y0, z0] = TIP;
    const x1 = X + 0.42;
    const z1 = Z - 0.42;
    const y1 = GROUND + 1.08;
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
      .move(X - Math.cos(a) * 0.55, GROUND + 1.12 + 0.03 * Math.sin(t * 2), Z + Math.sin(a) * 0.55)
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
          .move(TABLE.x + dx + 0.25 + 0.25 * Math.sin(u * 5), GROUND + 1.7 + u * 1.3, TABLE.z + 0.4)
          .scale(q * Math.min(1, (1 - u) * 5));
        for (const y of [-0.9, 0.9]) r.box(1.8, 0.34, 0.3, WHITE, 0, y, 0);
        r.push().rz(-0.75).box(0.34, 1.9, 0.3, WHITE).pop();
        r.pop();
      }
    }
  },
};
