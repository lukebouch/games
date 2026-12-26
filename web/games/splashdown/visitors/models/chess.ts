// A giant game of chess, part played: two of the castles have an inside and a way up, one of the pawns is a duck, and
// the black king falls over in a huff.
import type { Kit } from '../../../../engine/kit.ts';
import { word } from '../../../../engine/pieces/parts.ts';
import type { Rig } from '../../../../kit/three/rig.ts';
import {
  BULB,
  CREAM,
  DARK,
  GOLD,
  INK,
  IRON,
  PINK,
  PLANK,
  RED,
  TIMBER,
  WHITE,
  ball,
  both,
  disc,
  glow,
  pennants,
  picnic,
  rod,
  turned,
  type Visitor,
} from './parts.ts';

/** How wide a square is. */
const SQUARE = 2;
const IVORY = '#f3e6c8';
const IVORY2 = '#dcc9a0';
const EBONY = '#3a3550';
const EBONY2 = '#55507a';
/** The top of the board. */
const BASE = 0.25;
/** The middle of a square, counted from the northwest corner, 0 to 7 each way. */
const at = (i: number, j: number): [number, number] => [(i - 3.5) * SQUARE - 1.6, (j - 3.5) * SQUARE - 0.6];
/** The colour a side's pieces are, and that of their rings. */
type Side = { c: string; d: string };
const PALE: Side = { c: IVORY, d: IVORY2 };
const DEEP: Side = { c: EBONY, d: EBONY2 };
/** What every piece stands on. Gives its top. */
const foot = (k: Kit, x: number, z: number, { c, d }: Side) =>
  turned(
    k,
    x,
    BASE,
    z,
    [
      [0.82, 0.26],
      [0.88, 0.1, d],
      [0.7, 0.2],
      [0.52, 0.2],
    ],
    c,
  );
function pawn(k: Kit, i: number, j: number, s: Side) {
  const [x, z] = at(i, j);
  const y = turned(
    k,
    x,
    foot(k, x, z, s),
    z,
    [
      [0.34, 0.5],
      [0.56, 0.12, s.d],
    ],
    s.c,
  );
  ball(k, x, y + 0.34, z, 0.44, 0.22, () => s.c);
}
function bishop(k: Kit, i: number, j: number, s: Side) {
  const [x, z] = at(i, j);
  const y = turned(
    k,
    x,
    foot(k, x, z, s),
    z,
    [
      [0.4, 0.5],
      [0.32, 1.1],
      [0.62, 0.14, s.d],
      [0.44, 0.12],
    ],
    s.c,
  );
  const t = turned(
    k,
    x,
    y,
    z,
    [
      [0.44, 0.24],
      [0.54, 0.42],
      [0.44, 0.3],
      [0.28, 0.26],
      [0.14, 0.24, GOLD],
    ],
    s.c,
  );
  k.deco(0.12, 0.8, 1.2, s.d, x + 0.26, t - 1.1, z, { rz: -0.5 });
}
function queen(k: Kit, i: number, j: number, s: Side) {
  const [x, z] = at(i, j);
  const y = turned(
    k,
    x,
    foot(k, x, z, s),
    z,
    [
      [0.44, 0.5],
      [0.34, 1.6],
      [0.66, 0.14, s.d],
      [0.42, 0.14],
      [0.5, 0.3],
      [0.62, 0.24],
    ],
    s.c,
  );
  for (let n = 0; n < 8; n++) {
    const a = (n * Math.PI) / 4;
    k.deco(0.2, 0.36, 0.2, s.c, x + Math.cos(a) * 0.52, y, z + Math.sin(a) * 0.52);
    k.deco(0.14, 0.14, 0.14, GOLD, x + Math.cos(a) * 0.52, y + 0.36, z + Math.sin(a) * 0.52);
  }
  ball(k, x, y + 0.24, z, 0.3, 0.15, () => GOLD);
}
function knight(k: Kit, i: number, j: number, s: Side, turn: number) {
  const [x, z] = at(i, j);
  const y = foot(k, x, z, s);
  k.placed(x, y, z, turn, () => {
    k.off(0.8, 0.6, 1, s.c, 0, 0, 0.05);
    k.off(0.66, 1.1, 0.7, s.c, 0, 0.5, 0.14);
    k.deco(0.6, 1.1, 0.62, s.c, 0, 0.9, -0.08, { rx: -0.3 });
    k.off(0.6, 0.62, 0.8, s.c, 0, 1.55, -0.1);
    k.deco(0.5, 0.46, 0.9, s.c, 0, 1.4, -0.55, { rx: -0.35 });
    k.deco(0.44, 0.3, 0.2, s.d, 0, 1.24, -0.98, { rx: -0.35 });
    for (const e of both) {
      k.deco(0.14, 0.34, 0.16, s.c, e * 0.2, 2.12, 0.05);
      k.deco(0.06, 0.16, 0.16, GOLD, e * 0.31, 1.8, -0.3);
      k.deco(0.05, 0.07, 0.07, s.d, e * 0.27, 1.42, -0.95);
    }
    // Its mane, in curls down the back.
    for (let n = 0; n < 6; n++)
      k.deco(0.24, 0.3, 0.24, s.d, 0, 2 - n * 0.3, 0.38 + Math.sin(n * 0.6) * 0.12, { rx: 0.5 });
  });
}
/** Big enough to go into, with a ladder inside up to its top. `door` is quarters round from south. */
function rook(k: Kit, x: number, z: number, s: Side, door: number) {
  const h = 3.6;
  k.placed(x, 0, z, door, () => {
    k.deco(2.9, 0.3, 2.9, s.d, 0, 0, 0);
    k.box(2.5, 0.06, 2.5, s.c, 0, BASE, 0);
    // Round on the outside, square within.
    for (const [a, b, l, ax] of [
      [0, -1.2, 2.6, 'x'],
      [-1.2, 0, 2.2, 'z'],
      [1.2, 0, 2.2, 'z'],
    ] as const)
      k.wall(ax, a, b, l, h, [[0, 0.44, 1.5, 2.3]], s.c, BASE, 0.3, s.d);
    k.wall('x', 0, 1.2, 2.6, h, [[0, 1.1, 0, 2.2]], s.c, BASE, 0.3, s.d);
    for (const [y, t, e] of [
      [BASE, 0.45, 0.24],
      [BASE + 0.45, 0.14, 0.32],
      [h - 0.5, 0.16, 0.3],
    ] as const) {
      const c = y > 0.5 ? s.d : s.c;
      for (const q of both) {
        k.deco(2.7 + e, t, 0.12 + e / 2, c, 0, y, -1.38);
        k.deco(0.12 + e / 2, t, 2.7 + e, c, q * 1.38, y, 0);
        if (y > 1) k.deco(2.7 + e, t, 0.12 + e / 2, s.d, 0, y, 1.38);
        else k.deco(0.7, t, 0.12 + e / 2, c, q * 1, y, 1.38);
      }
    }
    k.slab([-1.55, -1.55, 1.55, 1.55], h + BASE, s.c, [[-1.05, -1.05, -0.05, 0]]);
    k.ladder(-0.55, 0, BASE, h + BASE, 'n', GOLD);
    for (const a of [-1.2, 0, 1.2]) {
      for (const q of both) {
        k.off(0.7, 0.75, 0.3, s.c, a, h + BASE, q * 1.42);
        if (a === 0) k.off(0.3, 0.75, 0.7, s.c, q * 1.42, h + BASE, 0);
        else k.off(0.3, 0.75, 0.5, s.c, q * 1.42, h + BASE, a * 0.85);
      }
    }
  });
}
/** The corners of the board, and its middle east and west. */
const [X0, Z0] = at(-0.5, -0.5);
const [X1, Z1] = at(7.5, 7.5);
const MX = (X0 + X1) / 2;
/** Where black's king stands, and the duck. */
const KING = at(4, 1);
const DUCK = at(2, 4);
/** The clock they play against, and the high chair whoever keeps the rules sits in. */
const CX = 8.9;
const CZ = 3.2;
function clock(k: Kit) {
  k.off(1.1, 2.4, 4.6, RED, CX, 0, CZ);
  k.deco(1.3, 0.3, 4.8, DARK, CX, 0, CZ);
  k.deco(1.24, 0.2, 4.74, GOLD, CX, 2.3, CZ);
  for (const s of both) {
    for (const [r, c, d] of [
      [0.92, GOLD, 0.04],
      [0.8, WHITE, 0.07],
    ] as const) {
      k.deco(d * 2, r * 1.5, r * 1.5, c, CX - 0.55, 1.25 - r * 0.75, CZ + s * 1.1);
      k.deco(d * 2, r * 0.84, r * 2, c, CX - 0.55, 1.25 - r * 0.42, CZ + s * 1.1);
      k.deco(d * 2, r * 2, r * 0.84, c, CX - 0.55, 1.25 - r, CZ + s * 1.1);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      k.deco(
        0.04,
        i % 3 ? 0.08 : 0.16,
        0.06,
        INK,
        CX - 0.63,
        1.25 + Math.cos(a) * 0.68 - 0.06,
        CZ + s * 1.1 + Math.sin(a) * 0.68,
        { rx: a },
      );
    }
    k.off(0.5, 0.3, 0.5, IRON, CX, 2.5, CZ + s * 1.1);
  }
}
function umpire(k: Kit) {
  const x = 9.4;
  const z = -3.4;
  for (const i of both) {
    for (const j of both) rod(k, [x + i * 1.05, 0, z + j * 1.05], [x + i * 0.62, 2.5, z + j * 0.62], 0.16, WHITE);
  }
  for (const y of [0.8, 1.6]) {
    for (const s of both) {
      const q = 1.05 - y * 0.17;
      k.deco(q * 2, 0.08, 0.08, WHITE, x, y, z + s * q);
      k.deco(0.08, 0.08, q * 2, WHITE, x + s * q, y, z);
    }
  }
  k.off(1.3, 2.3, 1.3, WHITE, x, 0, z, { hide: true, see: true });
  k.box(1.7, 0.16, 1.7, PLANK, x, 2.4, z);
  k.off(0.12, 1, 1.5, WHITE, x + 0.75, 2.56, z);
  for (const s of both) k.off(1.5, 0.5, 0.1, WHITE, x, 2.56, z + s * 0.78);
  k.ladder(x - 0.85, z, 0, 2.56, 'w', GOLD);
  // Shade, and a plate of biscuits nobody has marked.
  k.deco(0.1, 2.9, 0.1, IRON, x + 0.62, 2.56, z + 0.6);
  for (let i = 0; i < 4; i++) disc(k, x, 5.3 + i * 0.16, z, 1.5 - i * 0.38, 0.17, i % 2 ? WHITE : RED, { deco: true });
}
/** The board: a pale slab, and its dark squares. */
function board(k: Kit) {
  k.deco(17.2, 0.16, 17.2, TIMBER, MX, 0, (Z0 + Z1) / 2);
  k.deco(16.6, 0.2, 16.6, GOLD, MX, 0, (Z0 + Z1) / 2);
  k.span(X0, 0, Z0, X1, BASE, Z1, IVORY);
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      if ((i + j) % 2 === 0) continue;
      const [x, z] = at(i, j);
      k.deco(SQUARE, 0.03, SQUARE, '#5a8a72', x, BASE, z);
    }
  }
}
function whiteKing(k: Kit) {
  const [x, z] = at(1, 7);
  const y = turned(
    k,
    x,
    foot(k, x, z, PALE),
    z,
    [
      [0.46, 0.5],
      [0.36, 1.9],
      [0.7, 0.16, IVORY2],
      [0.44, 0.14],
      [0.52, 0.3],
      [0.64, 0.3],
      [0.4, 0.2],
    ],
    IVORY,
  );
  k.off(0.18, 0.8, 0.18, GOLD, x, y, z);
  k.deco(0.56, 0.18, 0.18, GOLD, x, y + 0.36, z);
}
/** How the game stands, black at the top and to be mated in two. */
function pieces(k: Kit) {
  rook(k, -8.5, -7.5, DEEP, 0);
  rook(k, 5, 6, PALE, 1);
  queen(k, 6, 2, DEEP);
  bishop(k, 2, 0, DEEP);
  knight(k, 5, 3, DEEP, 2);
  pawn(k, 1, 2, DEEP);
  pawn(k, 3, 2, DEEP);
  pawn(k, 6, 0, DEEP);
  pawn(k, 7, 3, DEEP);
  queen(k, 3, 5, PALE);
  bishop(k, 1, 5, PALE);
  knight(k, 4, 6, PALE, 0);
  pawn(k, 0, 5, PALE);
  pawn(k, 5, 5, PALE);
  pawn(k, 6, 5, PALE);
  whiteKing(k);
}
const YELLOW = '#ffd23f';
/** The duck, sent on for a pawn that is poorly. */
function duck(k: Kit) {
  const [x, z] = DUCK;
  ball(k, x, 0.85, z, 0.72, 0.24, () => YELLOW);
  ball(k, x, 1.75, z - 0.28, 0.46, 0.23, () => YELLOW);
  k.deco(0.42, 0.14, 0.4, '#ff8a3c', x, 1.62, z - 0.86);
  k.deco(0.4, 0.3, 0.3, YELLOW, x, 1.1, z + 0.72, { rx: 0.6 });
  for (const s of both) {
    k.deco(0.14, 0.4, 0.7, '#f0b92e', x + s * 0.7, 0.75, z + 0.1);
    k.deco(0.05, 0.12, 0.12, INK, x + s * 0.32, 1.85, z - 0.6, { ry: s * -0.6 });
  }
}
/** The taken, in a heap by the board, one of them in a hat it was given. */
function taken(k: Kit) {
  for (const [x, z, s, ry] of [
    [9.4, 8.6, DEEP, 0.4],
    [8, 9.8, PALE, -0.5],
  ] as const) {
    rod(k, [x - 0.9, 0.36, z - ry], [x + 0.5, 0.36, z + ry], 0.55, s.c);
    k.deco(0.3, 1.3, 1.3, s.d, x - 1, 0, z - ry * 1.1, { ry: -ry });
    ball(k, x + 0.9, 0.46, z + ry * 1.3, 0.45, 0.225, () => s.c);
    k.off(1.9, 0.6, 0.7, s.c, x, 0, z, { hide: true });
  }
  k.deco(0.4, 0.2, 0.4, PINK, 8.9, 0.85, 9.2);
  k.deco(0.26, 0.2, 0.26, GOLD, 8.9, 1.05, 9.2);
  k.deco(0.12, 0.2, 0.12, PINK, 8.9, 1.25, 9.2);
}
/** Somewhere to watch from, with mugs and a pot. */
function tea(k: Kit) {
  picnic(k, -8.4, 9.9, 0, PLANK, RED);
  for (const [x, c] of [
    [-8.9, WHITE],
    [-8, '#7fb8d8'],
  ] as const) {
    k.deco(0.18, 0.16, 0.18, c, x, 0.87, 9.8);
  }
  k.deco(0.36, 0.3, 0.36, '#c9693f', -8.45, 0.87, 10);
}
/** Whose go it is. */
function sign(k: Kit) {
  k.off(4.4, 1.2, 0.14, TIMBER, 1.2, 1.1, 10.4);
  for (const s of both) k.off(0.16, 2.6, 0.16, DARK, 1.2 + s * 2, 0, 10.38);
  word(k, 'WHITE TO SOAK', 1.2, 1.7, 10.5, 0.072, CREAM);
}
/** Lamps on poles at the front, with pennants between them. */
function lamps(k: Kit) {
  for (const s of both) {
    const x = MX + s * 8.9;
    k.off(0.18, 4, 0.18, WHITE, x, 0, Z1 + 0.9);
    k.deco(0.3, 0.3, 0.3, BULB, x, 4, Z1 + 0.9, glow);
  }
  pennants(k, [MX - 8.9, 3.9, Z1 + 0.9], [MX + 8.9, 3.9, Z1 + 0.9], 0.9, 0.9, [EBONY2, WHITE]);
}
/** Black's king from his foot up: how far out each round is, how high, and its colour. */
const KING_ROUNDS = [
  [0.82, 0.26, EBONY],
  [0.88, 0.1, EBONY2],
  [0.7, 0.2, EBONY],
  [0.46, 0.7, EBONY],
  [0.36, 1.5, EBONY],
  [0.7, 0.16, EBONY2],
  [0.44, 0.14, EBONY],
  [0.54, 0.3, EBONY],
  [0.66, 0.3, EBONY],
  [0.4, 0.2, EBONY2],
] as const;
/** How far over he is, `s` seconds after he was splatted, 1 for flat out. */
function fallAt(s: number) {
  if (s < 0.6) return (s / 0.6) ** 2;
  if (s < 4) return 1;
  return s < 5.5 ? 1 - (s - 4) / 1.5 : 0;
}
/** The king topples when he is splatted, and gets up again once nobody is looking. */
function drawKing(r: Rig, s: number) {
  const fall = fallAt(s);
  const [x, z] = KING;
  r.push()
    .move(x, BASE, z + 0.6 * fall)
    .rx(fall * 1.45);
  let y = 0;
  for (const [q, h, c] of KING_ROUNDS) {
    r.box(q * 1.5, h, q * 1.5, c, 0, y + h / 2)
      .box(q * 2, h, q * 0.84, c, 0, y + h / 2)
      .box(q * 0.84, h, q * 2, c, 0, y + h / 2);
    y += h;
  }
  r.box(0.18, 0.8, 0.18, GOLD, 0, y + 0.4)
    .box(0.56, 0.18, 0.18, GOLD, 0, y + 0.45)
    .pop();
}
/** Two faces, and only one of them going. A splat changes which. */
function drawClock(r: Rig, t: number, s: number) {
  const on = s < 6 ? 1 : -1;
  for (const e of both) {
    for (const [l, w] of [
      [0.62, e === on ? t * 1.2 : 0.7],
      [0.4, e === on ? t * 0.1 : 2],
    ])
      r.push()
        .move(CX - 0.66, 1.25, CZ + e * 1.1)
        .rx(w)
        .box(0.05, l, 0.09, INK, 0, l / 2 - 0.05)
        .pop();
  }
  for (const e of both) r.box(0.36, 0.2, 0.36, GOLD, CX, e === on ? 2.84 : 2.96, CZ + e * 1.1);
}

export const chess: Visitor = {
  id: 'chess',
  name: 'Giant Chess',
  c: '#55507a',
  build(k) {
    board(k);
    pieces(k);
    // Where black's king stands. He is drawn as he moves.
    k.off(1.1, 3.6, 1.1, EBONY, KING[0], BASE, KING[1], { hide: true });
    duck(k);
    clock(k);
    umpire(k);
    taken(k);
    tea(k);
    sign(k);
    lamps(k);
  },
  finds: [
    [4.5, 3.85, 6.5, ['goldSniper', 'goldRifle']],
    [-8, 0.31, -7, ['smock', 'radar']],
    [9.3, 2.56, -3.4, ['sniper', 'boots']],
    [-6, 0, 9.6, ['paint', 'grenades']],
  ],
  answers: [
    { at: [KING[0], 2.2, KING[1]], r: 1.9, sound: 'clang' },
    { at: [DUCK[0], 1.2, DUCK[1]], r: 1.1, sound: 'squeak' },
    { at: [CX, 1.6, CZ], r: 2.5, sound: 'bell' },
  ],
  draw(r, t, since) {
    drawKing(r, since(0));
    drawClock(r, t, since(2));
  },
};
