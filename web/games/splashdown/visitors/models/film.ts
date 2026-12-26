// The film crew: a street out west that is all front and no back, a star's trailer, a camera on a crane, and the foot
// of the monster that this turns out to be about.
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
  NAVY,
  PINK,
  PLANK,
  RED,
  SKY,
  STEEL,
  STRAW,
  TEAL,
  TIMBER,
  WHITE,
  ball,
  both,
  columns,
  glow,
  rod,
  wheel,
  type P3,
  type Visitor,
} from './parts.ts';

const FZ = -4.6;
const WALK = 3;
/** One front of the street: `x` its middle, `w` wide and `h` high, its name in letters `size` big, and its false top. */
type Front = {
  x: number;
  w: number;
  h: number;
  c: string;
  trim: string;
  name: string;
  size: number;
  top: 'step' | 'peak' | 'flat';
};
function front(k: Kit, { x, w, h, c, trim, name, size, top }: Front) {
  const boards = (y0: number, y1: number) => {
    for (let y = y0; y < y1; y += 0.42) k.deco(w - 0.1, 0.05, 0.03, trim, x, y, FZ + 0.17, { ry: 0 });
  };
  k.wall(
    'x',
    x,
    FZ,
    w,
    h,
    [
      [0, 1.6, 0, 2.4],
      [-w / 2 + 0.95, 1, 3.7, 5],
      [w / 2 - 0.95, 1, 3.7, 5],
    ],
    c,
    0,
    0.3,
    trim,
  );
  boards(2.7, 3.6);
  boards(5.2, h);
  // Its false top, higher than any building there would be.
  if (top === 'step') {
    k.off(w * 0.7, 0.7, 0.3, c, x, h, FZ);
    k.deco(w * 0.76, 0.2, 0.5, trim, x, h + 0.7, FZ);
    k.deco(w * 0.4, 0.4, 0.3, c, x, h + 0.9, FZ);
    k.deco(w * 0.46, 0.18, 0.5, trim, x, h + 1.3, FZ);
  }
  if (top === 'peak') {
    for (let i = 0; i < 4; i++) k.off(w - 0.4 - i * 1.05, 0.36, 0.3, c, x, h + i * 0.36, FZ);
    for (const s of both) rod(k, [x + (s * w) / 2, h + 0.05, FZ + 0.05], [x, h + 1.7, FZ + 0.05], 0.2, trim, {}, 0.5);
  }
  k.deco(w + 0.3, 0.24, 0.6, trim, x, h - 0.12, FZ + 0.06);
  for (const s of both) k.deco(0.24, h, 0.4, trim, x + s * (w / 2 - 0.08), 0, FZ);
  // The name, on a board.
  k.deco(name.length * 4 * size + 0.5, size * 5 + 0.4, 0.12, trim, x, 5.35, FZ + 0.24);
  k.deco(name.length * 4 * size + 0.3, size * 5 + 0.2, 0.14, INK, x, 5.45, FZ + 0.25);
  word(k, name, x, 5.55 + size * 2, FZ + 0.35, size, '#ffe9b0');
}
/** The boardwalk and its awning. */
function boardwalk(k: Kit) {
  k.box(14.8, 0.3, 1.7, PLANK, -3.3, 0, FZ + 1);
  for (let i = 0; i < 18; i++) k.deco(0.05, 0.02, 1.7, DARK, -10.3 + i * 0.83, 0.3, FZ + 1);
  k.off(14.8, 0.16, 1.9, '#8a4b32', -3.3, 2.75, FZ + 1.1);
  for (let i = 0; i < 30; i++) k.deco(0.1, 0.05, 1.96, '#a45f42', -10.5 + i * 0.5, 2.9, FZ + 1.1);
  for (let i = 0; i < 6; i++) {
    const x = -10.4 + i * 2.84;
    k.off(0.18, 2.6, 0.18, DARK, x, 0.3, FZ + 1.85);
    for (const s of both) {
      if (x + s * 0.4 > -10.7 && x + s * 0.4 < 4.1)
        rod(k, [x, 2.2, FZ + 1.85], [x + s * 0.5, 2.72, FZ + 1.85], 0.1, DARK);
    }
  }
}
function swingDoors(k: Kit) {
  for (const s of both)
    k.moving(
      { kind: 'rock', axis: 'up', swing: 0.34 * s, rate: 1.9, x: -3.2 + s * 0.76, y: 1.2, z: FZ, yaw: 0 },
      () => {
        k.deco(0.72, 1.1, 0.08, '#8a4b32', -3.2 + s * 0.4, 0.75, FZ);
        for (let i = 0; i < 4; i++) k.deco(0.56, 0.07, 0.12, '#b26a47', -3.2 + s * 0.4, 0.9 + i * 0.22, FZ);
      },
    );
}
/** Behind it all: bare timber, held up with props and bags of sand, and a walk along the upper windows. */
function backOfStreet(k: Kit) {
  k.box(14.4, 0.2, 1.7, PLANK, -3.3, WALK - 0.2, FZ - 1.15);
  k.rail('x', -3.3, WALK, FZ - 1.95, 14.4, [[-3.3, 1.2]], 0.75, TIMBER, 0.1);
  for (let i = 0; i < 6; i++) {
    const x = -10.2 + i * 2.76;
    k.off(0.16, WALK - 0.2, 0.16, TIMBER, x, 0, FZ - 1.9);
    rod(k, [x, 5.8, FZ - 0.2], [x, 0.1, FZ - 3.4], 0.14, STRAW);
    k.deco(0.16, 6, 0.14, STRAW, x, 0, FZ - 0.24);
    if (i % 2) {
      k.off(0.9, 0.3, 0.5, '#c9b385', x, 0, FZ - 3.5);
      k.deco(0.7, 0.24, 0.4, '#b8a274', x, 0.3, FZ - 3.5);
    } else {
      k.deco(0.6, 0.3, 0.5, '#c9b385', x, 0, FZ - 3.4);
    }
  }
  for (const y of [1.4, 5]) k.deco(14.2, 0.14, 0.08, STRAW, -3.3, y, FZ - 0.2);
  for (let i = 0; i < 5; i++) rod(k, [-10.2 + i * 2.76, 0.4, FZ - 1.9], [-7.44 + i * 2.76, 2.7, FZ - 1.9], 0.08, STRAW);
  word(k, 'WRONG SIDE', -3.2, 2.05, FZ - 0.19, 0.14, WHITE, -1);
  k.ladder(4.15, FZ - 1.15, 0, WALK, 'e', GOLD);
  k.stairs(-10.3, 0, FZ - 2.6, 0.9, 6, 'e', PLANK, 0.5, 0.55);
  k.box(1.1, 0.2, 1, PLANK, -6.6, WALK - 0.2, FZ - 2.5);
}
function street(k: Kit) {
  front(k, { x: -8.2, w: 4.8, h: 6.6, c: '#c9693f', trim: CREAM, name: 'BANK', size: 0.15, top: 'flat' });
  front(k, { x: -3.2, w: 5.2, h: 7, c: '#e0b45a', trim: DARK, name: 'SALOON', size: 0.15, top: 'step' });
  front(k, { x: 1.8, w: 4.8, h: 6.4, c: '#5f9ea0', trim: CREAM, name: 'HOTEL', size: 0.15, top: 'peak' });
  boardwalk(k);
  swingDoors(k);
  backOfStreet(k);
}
/** The monster's foot, on a crane's hook over a wagon it has been let down on. */
const MX = -6.4;
const MZ = 3.6;
const GREEN = '#5fae4d';
const DEEP = '#468a3c';
const BELLY = '#cfd98a';
/** Every fifth patch of its skin is darker. */
const skin = (x: number, z: number) => ((Math.floor(x * 1.7) * 7 + Math.floor(z * 1.7) * 13) % 5 === 0 ? DEEP : GREEN);
/** The leg as far as they built it, in rounds: how high each starts, how far out, and how far back. */
const LEG = [
  [2, 1.5, -0.5],
  [3, 1.35, -0.6],
  [4, 1.5, -0.6],
  [5, 1.7, -0.6],
] as const;
/** Its three toes: which one, and how far across from its middle. */
const TOES = [
  [-1, -1.35],
  [0, 0],
  [1, 1.35],
] as const;
/** How far forward its belly's plates stand at a height, following the leg. */
function plateOut(y: number) {
  if (y < 2) return 1.02;
  if (y < 3) return 0.95;
  return y < 4 ? 0.9 : 1.02;
}
/** The sole and instep, then the leg, hollow at the top. */
function leg(k: Kit) {
  columns(
    k,
    3,
    0.5,
    (x, z) => {
      const f = Math.hypot(x / 1.75, (z - 0.2) / 2.1);
      return f > 1 ? null : [skin(x, z), 0, z > 1 ? 1 : z > 0.3 ? 1.5 : 2];
    },
    { off: true },
    MX,
    MZ,
  );
  for (const [y, r, dz] of LEG)
    columns(
      k,
      2,
      0.5,
      (x, z) => {
        const d = Math.hypot(x, z);
        if (d > r) return null;
        return d < r - 0.75 && y === 5 ? ['#f2e2a0', y, y + 0.7] : [skin(x + y, z - y), y, y + 1];
      },
      { off: true },
      MX,
      MZ + dz,
    );
  for (let y = 1.5; y < 5.4; y += 0.62)
    k.deco(1.2 - (y > 3 && y < 4.4 ? 0.2 : 0), 0.44, 0.16, BELLY, MX, y, MZ + plateOut(y));
}
/** Its toes, with claws. */
function toes(k: Kit) {
  for (const [i, dx] of TOES) {
    const z = MZ + 2.7 - Math.abs(i) * 0.5;
    const x = MX + dx;
    k.off(1.2, 1.05, 2, GREEN, x, 0, z);
    k.off(1.06, 0.4, 1.2, DEEP, x, 1.05, z - 0.3);
    k.deco(1.24, 0.12, 0.3, DEEP, x, 0.7, z + 0.3);
    k.deco(1.24, 0.12, 0.3, DEEP, x, 0.7, z - 0.4);
    k.deco(0.86, 0.66, 0.6, CREAM, x, 0.06, z + 1.2);
    k.deco(0.62, 0.46, 0.5, WHITE, x, 0.03, z + 1.65);
    k.deco(0.34, 0.26, 0.4, WHITE, x, 0, z + 2);
  }
}
/** What is left of a wagon. */
function wagon(k: Kit) {
  k.deco(3.4, 0.16, 0.9, TIMBER, MX + 1.9, 0.05, MZ + 0.4, { ry: 0.3 });
  k.deco(0.12, 0.9, 0.7, PLANK, MX + 2.5, 0, MZ - 0.6, { rz: 0.5, ry: 0.4 });
  wheel(k, MX + 2.7, 0, MZ + 1.5, 0.5, DARK, PLANK, 'x', 0.12);
  k.deco(1.2, 0.08, 0.12, PLANK, MX + 2.4, 0.18, MZ + 0.9, { ry: -0.7 });
}
/** Where the tower of the crane that holds it stands, and the tip of its arm. */
const X = -10;
const Z = 7.6;
const TIP = [MX + 0.7, 10.6, MZ - 1.6] as const;
/** A place `q` of the way along one side of the arm. */
const alongArm = (q: number, side: number): P3 => [
  X + (TIP[0] - X) * q + side * 0.35,
  10.3,
  Z + (TIP[2] - Z) * q + side * 0.3,
];
function tower(k: Kit) {
  k.box(1.9, 0.5, 1.9, IRON, X, 0, Z);
  for (const s of both) k.deco(1.7, 0.4, 0.5, STEEL, X, 0.5, Z + s * 0.5);
  for (const i of both) {
    for (const j of both) k.off(0.14, 10, 0.14, GOLD, X + i * 0.5, 0.5, Z + j * 0.5);
  }
  for (let i = 0; i < 9; i++) {
    for (const s of both) {
      const y = 0.6 + i * 1.1;
      const a = i % 2 ? 1 : -1;
      rod(k, [X - 0.5 * a, y, Z + s * 0.5], [X + 0.5 * a, y + 1.1, Z + s * 0.5], 0.08, GOLD);
      rod(k, [X + s * 0.5, y, Z - 0.5 * a], [X + s * 0.5, y + 1.1, Z + 0.5 * a], 0.08, GOLD);
    }
  }
}
/** The arm, and the hook with the leg on it. */
function arm(k: Kit) {
  for (const s of both)
    rod(k, [X + s * 0.35, 10.3, Z + s * 0.3], [TIP[0] + s * 0.35, 10.3, TIP[2] + s * 0.3], 0.16, GOLD);
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1;
    rod(k, alongArm(i / 9, side), alongArm((i + 1) / 9, -side), 0.08, GOLD);
  }
  k.deco(1.2, 1, 1.2, RED, X, 9.9, Z);
  k.deco(0.9, 0.5, 0.9, WHITE, X, 10.9, Z);
  rod(k, [X, 11.3, Z], TIP, 0.05, IRON);
  for (const s of both) rod(k, [MX + s * 1.1, 5.9, MZ - 0.6], [MX, 8.2, MZ - 0.6], 0.06, IRON);
  k.deco(0.08, 2.1, 0.08, IRON, MX, 8.2, MZ - 0.6);
  k.deco(0.4, 0.4, 0.3, RED, MX, 8, MZ - 0.6);
}
function foot(k: Kit) {
  leg(k);
  toes(k);
  wagon(k);
  tower(k);
  arm(k);
}
/** Where the star waits to be called. */
const TX = 9.1;
const TZ = -3.4;
/** Its floor, how high its walls are, and what they are made of. */
const FLOOR = 0.45;
const WALLS = 2.35;
const SILVER = '#cfd8e2';
/** The star by the door, in lights, and a red carpet. */
function starDoor(k: Kit) {
  for (const a of [0, 0.628, 1.257, 1.885, 2.513])
    k.deco(0.06, 1.15, 0.24, GOLD, TX - 1.51, FLOOR + 0.95, TZ + 2.65, { rx: a });
  k.deco(0.06, 0.44, 0.44, BULB, TX - 1.55, FLOOR + 1.3, TZ + 2.65, { ...glow, rx: 0.4 });
  k.box(0.6, 0.24, 1.7, RED, TX - 1.85, 0, TZ + 0.9);
  k.deco(3.2, 0.03, 1.1, RED, TX - 3.6, 0, TZ + 0.9);
  for (const z of [0.1, 1.7]) {
    for (const x of [-2.6, -4.6]) {
      k.deco(0.1, 0.9, 0.1, GOLD, TX + x, 0, TZ + z);
      k.deco(0.18, 0.12, 0.18, GOLD, TX + x, 0.9, TZ + z);
    }
  }
  for (const z of [0.1, 1.7]) rod(k, [TX - 2.6, 0.72, TZ + z], [TX - 4.6, 0.72, TZ + z], 0.08, '#b23a48');
}
/** Inside: a mirror in lights, a couch, and far too many flowers. */
function dressingRoom(k: Kit) {
  k.deco(2.6, 0.03, 6.6, '#e6a5bd', TX, FLOOR, TZ);
  k.off(0.5, 0.75, 1.9, WHITE, TX + 1.05, FLOOR, TZ + 0.4);
  k.deco(0.06, 1, 1.7, '#bfe4f2', TX + 1.28, FLOOR + 0.85, TZ + 0.4);
  for (let i = 0; i < 5; i++) k.deco(0.1, 0.14, 0.14, BULB, TX + 1.24, FLOOR + 1.92, TZ - 0.3 + i * 0.35, glow);
  k.box(1, 0.45, 2.1, RED, TX + 0.7, FLOOR, TZ - 2.2);
  k.deco(0.25, 0.9, 2.1, '#b23a48', TX + 1.2, FLOOR, TZ - 2.2);
  for (const [x, z, c] of [
    [1, 2.9, PINK],
    [0.6, 3.05, GOLD],
    [0.2, 3, WHITE],
    [1.1, 2.4, RED],
  ] as const) {
    k.deco(0.24, 0.3, 0.24, TEAL, TX + x, FLOOR, TZ + z);
    k.deco(0.34, 0.3, 0.34, c, TX + x, FLOOR + 0.42, TZ + z);
    k.deco(0.06, 0.2, 0.06, '#3f9148', TX + x, FLOOR + 0.28, TZ + z);
  }
}
function trailer(k: Kit) {
  k.box(2.9, 0.2, 7, IRON, TX, FLOOR - 0.2, TZ);
  k.slab([TX - 1.6, TZ - 3.6, TX + 1.6, TZ + 3.6], FLOOR + WALLS + 0.2, WHITE);
  k.wall(
    'z',
    TX - 1.4,
    TZ,
    7,
    WALLS,
    [
      [0.9, 1.5, 0, 2.05],
      [-1.7, 1.9, 0.9, 1.8],
    ],
    SILVER,
    FLOOR,
    0.16,
    PINK,
  );
  k.wall(
    'z',
    TX + 1.4,
    TZ,
    7,
    WALLS,
    [
      [-1.2, 1.7, 0.9, 1.8],
      [1.9, 1.3, 0.9, 1.8],
    ],
    SILVER,
    FLOOR,
    0.16,
    PINK,
  );
  for (const s of both)
    k.wall('x', TX, TZ + s * 3.42, 2.7, WALLS, s > 0 ? [[0, 1.2, 0.9, 1.8]] : [], SILVER, FLOOR, 0.16, PINK);
  for (const s of both) {
    k.deco(0.04, 0.22, 7.02, PINK, TX + s * 1.5, FLOOR + 0.35, TZ);
    k.deco(0.05, 0.1, 7.02, GOLD, TX + s * 1.5, FLOOR + 0.2, TZ);
  }
  k.deco(3.3, 0.16, 7.3, PINK, TX, FLOOR + WALLS + 0.04, TZ);
  k.rail('z', TX + 1.5, FLOOR + WALLS + 0.2, TZ, 7, [], 0.5, GOLD, 0.08);
  for (const s of both) {
    wheel(k, TX + s * 1.5, 0, TZ - 0.9, 0.42, INK, STEEL, 'x', 0.16);
    wheel(k, TX + s * 1.5, 0, TZ - 1.9, 0.42, INK, STEEL, 'x', 0.16);
  }
  starDoor(k);
  dressingRoom(k);
  k.ladder(TX, TZ - 3.6, 0, FLOOR + WALLS + 0.2, 'n', GOLD);
}
/** Where the crane the camera is on stands. */
const CX = 4.2;
const CZ = 5.6;
/** What the crane the camera is on stands on, and its rails. */
function dolly(k: Kit) {
  for (const s of both) k.deco(11, 0.1, 0.12, STEEL, 3.6, 0.06, CZ + s * 0.6);
  for (let i = 0; i < 12; i++) k.deco(0.2, 0.06, 1.7, TIMBER, -1.6 + i * 0.95, 0, CZ);
  k.box(1.8, 0.35, 1.5, INK, CX, 0.2, CZ);
  for (const s of both) {
    for (const e of both) k.deco(0.4, 0.32, 0.14, STEEL, CX + s * 0.6, 0.05, CZ + e * 0.62);
  }
  k.off(0.5, 1.7, 0.5, IRON, CX, 0.55, CZ);
  k.deco(0.8, 0.3, 0.8, RED, CX, 2.1, CZ);
}
/** Up and down goes the arm, the camera and whoever should be in the seat. */
function cameraArm(k: Kit) {
  k.moving({ kind: 'rock', axis: 'up', swing: 0.35, rate: 0.35, x: CX, y: 2.5, z: CZ, yaw: 0 }, () => {
    rod(k, [CX + 1.7, 1.75, CZ + 1.6], [CX - 3, 4.5, CZ - 2.9], 0.3, NAVY);
    rod(k, [CX + 1.7, 2.15, CZ + 1.6], [CX - 3, 4.9, CZ - 2.9], 0.1, GOLD);
    k.deco(0.9, 0.8, 0.9, IRON, CX + 1.8, 1.3, CZ + 1.7, { ry: 0.76 });
    k.deco(1.1, 0.14, 1.1, INK, CX - 3.2, 4.5, CZ - 3.1, { ry: 0.76 });
    k.deco(0.7, 0.7, 1.1, INK, CX - 3.2, 4.7, CZ - 3.3);
    k.deco(0.44, 0.44, 0.4, STEEL, CX - 3.2, 4.82, CZ - 3.95);
    k.deco(0.34, 0.34, 0.06, SKY, CX - 3.2, 4.87, CZ - 4.16);
    for (const z of [-0.3, 0.32]) ball(k, CX - 3.2, 5.72, CZ - 3.3 + z, 0.34, 0.17, () => INK, { deco: true });
    k.deco(0.5, 0.1, 0.5, RED, CX - 2.7, 4.64, CZ - 2.5);
    k.deco(0.5, 0.6, 0.1, RED, CX - 2.7, 4.7, CZ - 2.25);
  });
}
/** Lights on stands, with doors to them. */
function lights(k: Kit) {
  for (const [x, z, ry] of [
    [-1.6, 8.6, 0.5],
    [7.7, 3, -0.7],
  ]) {
    k.off(0.12, 3.2, 0.12, IRON, x, 0, z);
    for (const a of [0, 2.09, 4.19])
      rod(k, [x, 0.8, z], [x + Math.cos(a) * 0.8, 0.03, z + Math.sin(a) * 0.8], 0.07, IRON);
    k.deco(1.1, 1, 0.7, INK, x, 3.1, z, { ry });
    k.deco(0.9, 0.8, 0.1, '#fff6d8', x - Math.sin(ry) * 0.36, 3.2, z - Math.cos(ry) * 0.36, { ry, ...glow });
    for (const s of both)
      k.deco(
        0.06,
        0.9,
        0.6,
        IRON,
        x + Math.cos(ry) * s * 0.66 - Math.sin(ry) * 0.55,
        3.15,
        z - Math.sin(ry) * s * 0.66 - Math.cos(ry) * 0.55,
        { ry: ry + s * 0.5 },
      );
  }
}
/** Three chairs. One is a good deal bigger than the rest. */
function chairs(k: Kit) {
  for (const [x, z, q, c, n] of [
    [0.8, 9.2, 0.8, RED, 'CAT'],
    [2.4, 9.4, 0.8, NAVY, 'BOB'],
    [7.6, 8.4, 1.9, GREEN, 'FOOT'],
  ] as const) {
    for (const s of both) {
      rod(k, [x - 0.4 * q, 0, z + s * 0.35 * q], [x + 0.4 * q, 0.62 * q, z + s * 0.35 * q], 0.07 * q, PLANK);
      rod(k, [x + 0.4 * q, 0, z + s * 0.35 * q], [x - 0.4 * q, 0.62 * q, z + s * 0.35 * q], 0.07 * q, PLANK);
    }
    for (const s of both) k.deco(0.08 * q, 1.3 * q, 0.08 * q, PLANK, x + s * 0.42 * q, 0.4 * q, z + 0.36 * q);
    k.box(0.9 * q, 0.1 * q, 0.75 * q, c, x, 0.55 * q, z);
    k.deco(0.92 * q, 0.42 * q, 0.06 * q, c, x, 1.2 * q, z + 0.38 * q);
    word(k, n, x, 1.41 * q, z + 0.44 * q, 0.045 * q, WHITE);
    k.off(0.8 * q, 0.5 * q, 0.6 * q, c, x, 0.02, z, { hide: true, see: true });
  }
}
/** The board that says which go this is. Splat it and it claps. */
function clapper(k: Kit) {
  k.off(3.4, 1.9, 0.16, INK, 4.9, 0.5, 10.4);
  for (const s of both) {
    k.off(0.14, 0.6, 0.5, TIMBER, 4.9 + s * 1.3, 0, 10.4);
  }
  word(k, 'MONSTER WEST', 4.9, 1.95, 10.5, 0.062, WHITE);
  k.deco(3.1, 0.04, 0.03, WHITE, 4.9, 1.72, 10.49);
  word(k, 'TAKE 947', 4.9, 1.22, 10.5, 0.088, GOLD);
  k.deco(3.1, 0.04, 0.03, WHITE, 4.9, 0.85, 10.49);
  word(k, 'MORE ROAR', 4.9, 0.66, 10.5, 0.045, WHITE);
  for (let i = 0; i < 6; i++) k.deco(0.56, 0.3, 0.2, i % 2 ? INK : WHITE, 3.48 + i * 0.567, 2.4, 10.4);
}
function crew(k: Kit) {
  dolly(k);
  cameraArm(k);
  lights(k);
  chairs(k);
  clapper(k);
}
/** The horse's coat, its mane, and the line its halves are on. */
const COAT = '#a86b3c';
const MANE = '#5a3a26';
const HZ = -0.9;
/** The front half, at its rail. */
function frontHalf(k: Kit) {
  const x = 1.3;
  k.rail('x', x + 0.2, 0, HZ - 1.1, 2.4, [], 0.95, TIMBER, 0.14);
  k.deco(2.6, 0.14, 0.2, PLANK, x + 0.2, 0.95, HZ - 1.1);
  k.off(0.9, 0.75, 0.7, COAT, x, 1, HZ);
  k.deco(0.12, 0.6, 0.55, CREAM, x + 0.46, 1.07, HZ);
  for (const s of both) {
    k.deco(0.24, 1, 0.24, COAT, x - 0.2, 0.1, HZ + s * 0.2);
    k.deco(0.42, 0.14, 0.24, RED, x - 0.28, 0, HZ + s * 0.2);
  }
  k.deco(0.5, 0.9, 0.45, COAT, x - 0.5, 1.45, HZ, { rz: 0.4 });
  k.deco(0.8, 0.45, 0.42, COAT, x - 0.95, 2.1, HZ);
  k.deco(0.22, 0.36, 0.44, CREAM, x - 1.3, 2.12, HZ);
  for (const s of both) {
    k.deco(0.12, 0.28, 0.1, MANE, x - 0.68, 2.55, HZ + s * 0.14);
    k.deco(0.12, 0.14, 0.04, WHITE, x - 0.95, 2.32, HZ + s * 0.22);
    k.deco(0.06, 0.09, 0.05, INK, x - 0.97, 2.33, HZ + s * 0.225);
  }
  k.deco(0.16, 0.9, 0.2, MANE, x - 0.32, 1.7, HZ, { rz: 0.4 });
}
/** The back half is having a sit down, on a crate with a cup of tea. */
function backHalf(k: Kit) {
  const x = 3.6;
  k.off(0.8, 0.5, 0.8, PLANK, x, 0, HZ);
  k.deco(0.8, 0.75, 0.7, COAT, x, 0.5, HZ);
  k.deco(0.12, 0.6, 0.55, CREAM, x - 0.4, 0.58, HZ);
  for (const s of both) {
    k.deco(0.7, 0.24, 0.24, COAT, x - 0.5, 0.42, HZ + s * 0.2);
    k.deco(0.24, 0.5, 0.24, COAT, x - 0.8, 0.1, HZ + s * 0.2);
    k.deco(0.42, 0.13, 0.24, RED, x - 0.9, 0, HZ + s * 0.2);
  }
  k.deco(0.12, 0.8, 0.12, MANE, x + 0.46, 0.4, HZ, { rz: 0.3 });
  k.deco(0.2, 0.2, 0.2, WHITE, x - 0.6, 0.66, HZ + 0.45);
  k.deco(0.12, 0.03, 0.12, '#8a5a34', x - 0.6, 0.86, HZ + 0.45);
}
/** A cactus of plywood, propped, and a barrel or two that are real. */
function cactus(k: Kit) {
  k.deco(0.6, 2.6, 0.1, '#4e9a58', -10.2, 0, -1.6);
  k.deco(1.5, 0.4, 0.1, '#4e9a58', -10.2, 1.1, -1.6);
  for (const s of both) k.deco(0.36, 0.8, 0.1, '#4e9a58', -10.2 + s * 0.6, 1.3 + s * 0.2, -1.6);
  rod(k, [-10.2, 1.8, -1.7], [-10.2, 0, -2.6], 0.08, STRAW);
  for (const [x, z] of [
    [-5.4, -2.2],
    [4.7, -2.3],
  ]) {
    k.off(0.7, 1, 0.7, '#a96f38', x, 0, z);
    for (const y of [0.14, 0.76]) k.deco(0.76, 0.1, 0.76, IRON, x, y, z);
  }
}
/** How far shut the clapper is, `s` seconds after it was splatted. */
function shutAt(s: number) {
  if (s < 0.12) return s / 0.12;
  if (s < 0.9) return 1;
  return s < 1.6 ? 1 - (s - 0.9) / 0.7 : 0;
}
/** The clapper, open until somebody splats it. */
function drawClapper(r: Rig, s: number) {
  const shut = shutAt(s);
  r.push()
    .move(3.24, 2.72, 10.4)
    .rz(0.42 * (1 - shut));
  for (let i = 0; i < 6; i++) r.box(0.56, 0.28, 0.2, i % 2 ? WHITE : INK, 0.26 + i * 0.567, 0.15, 0);
  r.pop();
}
/** Its toes curl, when it is tickled. */
function drawToes(r: Rig, s: number) {
  const curl = s < 1.4 ? Math.sin(s * 18) * (1 - s / 1.4) : 0;
  if (!curl) return;
  for (const [i, dx] of TOES)
    r.push()
      .move(MX + dx, 0.95, MZ + 2.2 - Math.abs(i) * 0.5)
      .rx(-0.35 - curl * 0.35)
      .box(1.22, 0.7, 1.9, GREEN, 0, 0.1, 0.5)
      .box(0.7, 0.5, 0.6, CREAM, 0, 0, 1.6)
      .pop();
}
/** Tumbleweed on a wire, there and back. */
function drawTumbleweed(r: Rig, t: number) {
  const x = -3.2 + 6.6 * Math.sin(t * 0.32);
  const a = (-6.6 * Math.sin(t * 0.32)) / 0.42;
  r.push().move(x, 0.45, 0.4).rz(a);
  for (let i = 0; i < 5; i++)
    r.push()
      .rz(i * 0.63)
      .ry(i * 1.1)
      .box(0.8, 0.09, 0.5, i & 1 ? '#c9a45c' : '#b08a48')
      .pop();
  r.pop();
}

export const film: Visitor = {
  id: 'film',
  name: 'Film Set',
  c: '#5fae4d',
  build(k) {
    k.deco(14.6, 0.03, 5.6, '#cfa468', -3.4, 0, -0.9);
    for (let i = 0; i < 2; i++) k.deco(14.6, 0.035, 0.16, '#b98d54', -3.4, 0, -1.6 + i * 1.3);
    street(k);
    foot(k);
    trailer(k);
    crew(k);
    frontHalf(k);
    backHalf(k);
    cactus(k);
  },
  finds: [
    [-1.4, WALK, FZ - 1.1, ['goldRifle', 'goldSniper', 'goldPistol']],
    [TX - 0.2, 0.45, TZ - 0.9, ['smock', 'radar']],
    [-8.2, 0, FZ - 1, ['paint', 'machine']],
    [6.2, 0, 6.6, ['grenades', 'sentry']],
  ],
  answers: [
    { at: [MX, 2.4, MZ + 0.6], r: 3.6, sound: 'squeak' },
    { at: [4.9, 1.6, 10.4], r: 1.8, sound: 'clang' },
  ],
  draw(r, t, since) {
    drawClapper(r, since(1));
    drawToes(r, since(0));
    drawTumbleweed(r, t);
  },
};
