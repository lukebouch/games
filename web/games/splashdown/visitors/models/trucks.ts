// Six food trucks round a ring of tables under strings of lights, each with what it sells on its roof, big enough to be
// seen from the plane. One of them sells salad.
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
  SKY,
  STEEL,
  TEAL,
  TIMBER,
  WHITE,
  ball,
  both,
  bulbs,
  columns,
  disc,
  glow,
  picnic,
  rod,
  turned,
  wheel,
  type Visitor,
} from './parts.ts';

const FLOOR = 0.5;
const ROOF = 2.75;
/** What is on a truck's roof, that is `y` high. */
type Top = (k: Kit, y: number) => void;
/** Where a truck stands, how many quarters round, its colours, its name in letters `size` big, and what it sells. */
type Truck = {
  x: number;
  z: number;
  turn: number;
  c: string;
  trim: string;
  name: string;
  size: number;
  top: Top;
  ladder?: boolean;
};
/** One truck, its counter to the south, built round 0, 0: 5 m long, with its back doors open to the west. */
function truck(k: Kit, it: Truck) {
  k.placed(it.x, 0, it.z, it.turn, () => {
    van(k, it);
    cab(k, it);
    counter(k, it);
    kitchen(k, it);
    if (it.ladder) k.ladder(1, -1.25, 0, ROOF, 'n', GOLD);
    it.top(k, ROOF);
  });
}
function van(k: Kit, { c, trim }: Truck) {
  k.box(4, 0.18, 2.3, IRON, -0.5, FLOOR - 0.18, 0);
  k.deco(3.9, 0.03, 2.1, '#c9cfd8', -0.5, FLOOR, 0);
  const h = ROOF - FLOOR - 0.2;
  k.wall('x', -0.5, 1.12, 4, h, [[-0.1, 2.5, 0.85, 1.8]], c, FLOOR, 0.14, trim);
  k.wall('x', -0.5, -1.12, 4, h, [], c, FLOOR, 0.14, trim);
  k.wall('z', 1.43, 0, 2.1, h, [], c, FLOOR, 0.14, trim);
  k.box(4.2, 0.2, 2.5, WHITE, -0.5, ROOF - 0.2, 0);
  k.deco(4.3, 0.12, 2.6, trim, -0.5, ROOF - 0.26, 0);
  for (const s of both) {
    k.deco(4.02, 0.22, 0.04, trim, -0.5, FLOOR + 0.2, s * 1.2);
    k.deco(4.02, 0.08, 0.05, CREAM, -0.5, FLOOR + 0.5, s * 1.2);
  }
}
/** The cab, with a face to it, and the wheels and back doors. */
function cab(k: Kit, { c, trim }: Truck) {
  k.off(1.3, 1.5, 2.2, c, 2.1, 0.4, 0);
  k.deco(1.1, 0.72, 2.24, '#bfe4f2', 2.2, 1.12, 0);
  k.deco(1.2, 0.12, 2.26, WHITE, 2.1, 1.88, 0);
  k.deco(0.14, 0.26, 2.3, trim, 2.78, 0.4, 0);
  k.deco(0.06, 0.3, 1, INK, 2.78, 0.7, 0);
  for (const s of both) {
    k.deco(0.08, 0.28, 0.32, BULB, 2.78, 0.76, s * 0.8, glow);
    wheel(k, 1.9, 0, s * 1.05, 0.42, INK, STEEL, 'z', 0.24);
    wheel(k, -1.6, 0, s * 1.05, 0.42, INK, STEEL, 'z', 0.24);
    k.deco(0.9, 1.9, 0.08, c, -2.9, FLOOR, s * 1.3, { ry: s * 0.5 });
  }
}
/** The hatch is its awning, striped, and there is a shelf under it with a bell and pots. */
function counter(k: Kit, { trim, name, size }: Truck) {
  for (let i = 0; i < 6; i++) k.deco(0.45, 0.08, 1.2, i % 2 ? CREAM : trim, -1.72 + i * 0.45, 2.42, 1.72, { rx: 0.22 });
  for (const s of both) rod(k, [-0.6 + s * 1.3, 1.6, 1.2], [-0.6 + s * 1.3, 2.3, 2.2], 0.05, STEEL);
  k.off(2.7, 0.1, 0.42, PLANK, -0.6, FLOOR + 0.75, 1.36);
  for (const [i, q] of [
    [-0.9, RED],
    [-0.7, GOLD],
    [0.6, WHITE],
  ] as const)
    k.deco(0.12, 0.26, 0.12, q, -0.6 + i, FLOOR + 0.85, 1.4);
  k.deco(name.length * 4 * size + 0.2, size * 5 + 0.2, 0.06, INK, -0.6, FLOOR + 0.12, 1.24);
  word(k, name, -0.6, FLOOR + 0.22 + size * 2, 1.3, size, CREAM);
}
function kitchen(k: Kit, { trim }: Truck) {
  k.off(2.2, 0.9, 0.5, STEEL, -0.2, FLOOR, -0.8);
  k.deco(0.8, 0.05, 0.4, INK, -0.6, FLOOR + 0.9, -0.8);
  k.deco(0.34, 0.24, 0.34, trim, 0.4, FLOOR + 0.9, -0.8);
  k.box(0.5, 0.25, 1.3, PLANK, -2.75, 0, 0);
}
const BUN = '#dc9a4a';
const BUN2 = '#c47f35';
const hotdog: Top = (k, y) => {
  for (const s of both) {
    k.off(3.6, 0.62, 0.62, BUN, -0.5, y + 0.15, s * 0.5);
    k.deco(3.2, 0.2, 0.5, BUN2, -0.5, y, s * 0.5);
    k.deco(3.3, 0.16, 0.4, '#e8ae62', -0.5, y + 0.75, s * 0.5);
  }
  k.off(4.3, 0.62, 0.62, '#c8493a', -0.5, y + 0.45, 0);
  for (const s of both) k.deco(0.3, 0.42, 0.42, '#a93a2e', -0.5 + s * 2.25, y + 0.55, 0);
  for (let i = 0; i < 9; i++) k.deco(0.5, 0.12, 0.16, GOLD, -2.3 + i * 0.45, y + 1.05, 0, { ry: i % 2 ? 0.9 : -0.9 });
};
const cone: Top = (k, y) => {
  turned(
    k,
    -0.5,
    y,
    0,
    [
      [0.3, 0.3],
      [0.44, 0.35, '#c98d4d'],
      [0.58, 0.35],
      [0.72, 0.35, '#c98d4d'],
      [0.88, 0.3],
    ],
    '#e0a861',
  );
  ball(k, -0.5, y + 2.1, 0, 0.98, 0.33, (_, v) => (v < -0.3 ? '#f9b8c8' : PINK));
  ball(k, -0.5, y + 3.2, 0, 0.72, 0.24, () => '#fff3dc');
  ball(k, -0.5, y + 4.05, 0, 0.28, 0.14, () => RED);
  k.deco(0.06, 0.4, 0.06, '#3f9148', -0.4, y + 4.2, 0, { rz: -0.4 });
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785;
    k.deco(
      0.24,
      0.06,
      0.08,
      [SKY, GOLD, TEAL, WHITE][i % 4],
      -0.5 + Math.cos(a) * 0.86,
      y + 2.3 + (i % 3) * 0.2,
      Math.sin(a) * 0.86,
      { ry: a, rz: 0.5 },
    );
  }
  k.deco(0.24, 1.5, 0.4, '#7a4a2c', 0.3, y + 3.1, 0.3, { rz: -0.4 });
};
const taco: Top = (k, y) => {
  // Two shells, each cut round, and what falls out between them.
  for (const s of both) {
    for (let i = 0; i < 4; i++) {
      const w = 3.6 * Math.sqrt(1 - (i / 4.3) ** 2);
      k.off(w, 0.42, 0.2, '#f0c04e', -0.5, y + 0.1 + i * 0.42, s * (0.3 + i * 0.12));
      if (!(i % 2)) k.deco(w * 0.8, 0.1, 0.03, '#d9a436', -0.5, y + 0.3 + i * 0.42, s * (0.42 + i * 0.12));
    }
  }
  for (let i = 0; i < 7; i++) {
    const x = -1.9 + i * 0.47;
    const h = 1.5 * Math.sqrt(1 - ((x + 0.5) / 1.8) ** 2) + 0.35;
    k.deco(0.5, 0.3, 0.8, i % 2 ? '#6fbf4a' : '#5aa83c', x, y + h, 0, { rz: i * 0.7 });
    k.deco(0.3, 0.26, 0.5, i % 2 ? RED : '#8a4b2c', x + 0.2, y + h + 0.12, 0.1, { ry: i });
  }
};
const burger: Top = (k, y) => {
  turned(
    k,
    -1.25,
    y,
    0,
    [
      [1.15, 0.4, BUN],
      [1.3, 0.14, '#6fbf4a'],
      [1.18, 0.34, '#6b3d26'],
      [1.26, 0.1, '#ffc83d'],
      [1.12, 0.16, '#e2483d'],
      [1.22, 0.34, BUN],
      [1.05, 0.26, BUN],
      [0.7, 0.18, BUN],
    ],
    BUN,
  );
  for (const [a, b] of [
    [-0.4, 0.3],
    [0.3, 0.4],
    [0, -0.3],
    [0.5, -0.3],
    [-0.6, -0.35],
    [0.1, 0.05],
  ])
    k.deco(0.16, 0.06, 0.1, CREAM, -1.25 + a, y + (Math.hypot(a, b) < 0.5 ? 1.92 : 1.74), b, { ry: a * 5 });
  k.deco(0.5, 0.05, 0.5, '#ffc83d', -0.25, y + 0.85, 0.75, { ry: 0.8, rx: 0.3 });
};
const cup: Top = (k, y) => {
  turned(
    k,
    -0.5,
    y,
    0,
    [
      [0.62, 0.5, WHITE],
      [0.72, 0.5, WHITE],
      [0.84, 0.7, '#8a5a34'],
      [0.88, 0.4, WHITE],
      [1.02, 0.18, INK],
      [0.86, 0.2, INK],
    ],
    WHITE,
  );
  k.deco(0.5, 0.5, 0.06, CREAM, -0.5, y + 1.1, 0.86);
  k.deco(0.26, 0.26, 0.08, '#8a5a34', -0.5, y + 1.22, 0.88, { rz: 0.78 });
};
/** One lettuce. It has made an effort. */
const salad: Top = (k, y) => {
  ball(k, -0.5, y + 0.9, 0, 0.95, 0.38, (x, _, z) =>
    (Math.floor(x * 3) + Math.floor(z * 3)) & 1 ? '#8fcf5a' : '#7abf48',
  );
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785;
    k.deco(
      0.9,
      0.7,
      0.12,
      i & 1 ? '#a5dc6e' : '#6fb23f',
      -0.5 + Math.cos(a) * 0.95,
      y + 0.1 + (i & 1) * 0.25,
      Math.sin(a) * 0.95,
      { ry: Math.PI / 2 - a, rx: -0.25 },
    );
  }
  for (const s of both) {
    k.deco(0.22, 0.26, 0.06, WHITE, -0.5 + s * 0.3, y + 1, 1);
    k.deco(0.1, 0.12, 0.08, INK, -0.5 + s * 0.3, y + 1, 1.01);
    k.deco(0.3, 0.07, 0.07, DARK, -0.5 + s * 0.3, y + 1.32, 1, { rz: s * -0.4 });
  }
  k.deco(0.4, 0.08, 0.07, DARK, -0.5, y + 0.72, 1.02);
  for (const s of both) k.deco(0.08, 0.12, 0.07, DARK, -0.5 + s * 0.22, y + 0.64, 1.02);
};
/** How high the pole in the middle is, that all the lights hang from, with a sign that turns. */
const POLE = 6.2;
/** Where the ice-cream truck's horn is, and the hot dog. */
const ICE = [0, 4.6, -8.8] as const;
const DOG = [-7.6, 3.4, -8.6] as const;
/** A ring doughnut, its middle at 0, 0, facing south. */
function doughnut(r: Rig) {
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    r.push()
      .rz(a)
      .box(0.62, 0.6, 0.5, BUN, 0, 0.72)
      .box(0.6, 0.5, 0.56, PINK, 0, 0.76)
      .box(0.07, 0.2, 0.6, [WHITE, SKY, GOLD][i % 3], 0.1, 0.8 - (i % 2) * 0.12)
      .pop();
  }
}
/** Everybody else has a queue. The salad has a chair, a book, and a cobweb. */
function queues(k: Kit) {
  k.off(0.5, 0.45, 0.5, PLANK, -4.6, 0, 6.6);
  k.deco(0.5, 0.6, 0.08, PLANK, -4.6, 0.45, 6.84);
  k.deco(0.3, 0.06, 0.22, SKY, -4.6, 0.46, 6.6, { ry: 0.4 });
  for (const a of [0, 0.5, 1]) k.deco(0.7, 0.02, 0.02, WHITE, -5.7, 2.2, 7.5, { rz: a });
  for (const [x, z] of [
    [-6.9, -6],
    [-5.9, -5.8],
    [-4.9, -5.7],
    [0.2, -6.4],
    [1.2, -6.2],
    [2.2, -6.1],
    [3.2, -6.1],
  ]) {
    disc(k, x, 0, z, 0.3, 0.02, '#8f949c', { deco: true });
    k.deco(0.14, 0.03, 0.3, INK, x - 0.1, 0, z);
    k.deco(0.14, 0.03, 0.3, INK, x + 0.12, 0, z);
  }
}
/** Lights, from the pole in the middle to every roof. */
function lights(k: Kit) {
  k.off(0.24, POLE, 0.24, WHITE, 0, 0, 0);
  disc(k, 0, 0, 0, 0.9, 0.45, PLANK, {});
  for (const [x, z, y] of [
    [-7, -7.6, 2.9],
    [0.5, -8, 2.9],
    [7, -7.6, 2.9],
    [-7.4, 1, 2.9],
    [8.1, 1, 2.9],
    [-6, 7.8, 2.9],
    [6, 8.4, 3.4],
  ])
    bulbs(k, [0, POLE - 0.3, 0], [x, y, z], 0.7, 1.1);
  k.off(0.18, 3.4, 0.18, WHITE, 6, 0, 8.4);
}
/** A ring of tables, with something left on each. */
function tables(k: Kit) {
  for (const [x, z, t, c] of [
    [-3.6, -2.6, 0, RED],
    [3.6, -2.6, 1, SKY],
    [-3.4, 3, 1, GOLD],
    [3.4, 3.2, 0, TEAL],
    [0, 5.4, 0, PINK],
  ] as const) {
    picnic(k, x, z, t, PLANK, c);
    k.deco(0.2, 0.05, 0.2, WHITE, x + 0.3, 0.87, z);
    k.deco(0.12, 0.26, 0.12, c, x - 0.3, 0.87, z + 0.1);
  }
}
/** Parasols over two of the tables. */
function parasols(k: Kit) {
  for (const [x, z, c] of [
    [-3.6, -2.6, RED],
    [3.4, 3.2, TEAL],
  ] as const) {
    k.deco(0.08, 2.6, 0.08, WHITE, x, 0.2, z);
    for (let i = 0; i < 3; i++) disc(k, x, 2.4 + i * 0.16, z, 1.5 - i * 0.45, 0.17, i % 2 ? CREAM : c, { deco: true });
  }
}
/** Bins with their lids up, bottles of gas, and a gull with somebody's chips. */
function bins(k: Kit) {
  for (const [x, z, c] of [
    [-4.2, -8.4, '#3f9148'],
    [4, -8.4, SKY],
    [8.8, 5.2, GOLD],
  ] as const) {
    k.off(0.7, 1.05, 0.7, c, x, 0, z);
    k.deco(0.78, 0.1, 0.78, INK, x, 1.05, z);
  }
  for (const x of [3.3, 3.75]) k.deco(0.32, 0.9, 0.32, RED, x, 0, -10.4);
  k.deco(0.24, 0.3, 0.2, RED, 8.75, 1.15, 5.2);
  for (let i = 0; i < 4; i++)
    k.deco(0.05, 0.3, 0.05, GOLD, 8.68 + i * 0.05, 1.35, 5.2 + (i % 2) * 0.06, { rz: (i - 1.5) * 0.2 });
}
/** The menu, for all of them. */
function menu(k: Kit) {
  k.off(2.8, 1.8, 0.14, INK, 7.6, 0.5, 9.4);
  k.deco(3, 0.14, 0.3, TIMBER, 7.6, 2.3, 9.4);
  for (const s of both) k.off(0.16, 2.4, 0.2, TIMBER, 7.6 + s * 1.4, 0, 9.4);
  word(k, 'TODAY', 7.6, 1.9, 9.5, 0.08, GOLD);
  word(k, 'CHIPS', 7.6, 1.4, 9.5, 0.06, WHITE);
  word(k, 'MORE CHIPS', 7.6, 0.96, 9.5, 0.055, WHITE);
}
/** Paving under the tables, in checks. */
function paving(k: Kit) {
  columns(
    k,
    6.4,
    0.8,
    (x, z) => {
      const d = Math.hypot(x, z);
      return d > 6.2 ? null : [(Math.floor(x / 0.8) + Math.floor(z / 0.8)) & 1 ? '#cbb894' : '#d6c4a2', 0, 0.025];
    },
    { deco: true },
  );
}
/** A doughnut that turns over the pole, and says there is food here to all of the island. */
function drawSign(r: Rig, t: number) {
  r.push()
    .move(0, POLE + 1.35, 0)
    .ry(t * 0.8)
    .scale(1.25);
  doughnut(r);
  r.pop();
}
/** Steam off the coffee. */
function drawSteam(r: Rig, t: number) {
  for (let i = 0; i < 4; i++) {
    const u = (t * 0.3 + i / 4) % 1;
    r.box(
      0.3 * (1 - u) + 0.1,
      0.3,
      0.3 * (1 - u) + 0.1,
      WHITE,
      9.4 + Math.sin(u * 7 + i) * 0.2,
      ROOF + 2.6 + u * 1.8,
      0.7,
    );
  }
}
/** Mustard, out of the hot dog, `s` seconds after it was splatted. */
function drawMustard(r: Rig, s: number) {
  if (s >= 1.6) return;
  for (let i = 0; i < 16; i++) {
    const u = s - i * 0.03;
    const v = 4 + (i % 4) * 0.7;
    const y = 0.9 + v * u - 5 * u * u;
    if (u > 0 && y > -3.2)
      r.box(0.18, 0.18, 0.18, GOLD, -7.5 + ((i % 5) - 2) * 0.5 * (1 + u), ROOF + y, -8.8 + u * (1.5 + (i % 3)));
  }
}
/** Notes from the ice-cream truck, `s` seconds after it was splatted. */
function drawNotes(r: Rig, s: number) {
  if (s >= 3) return;
  const swing = Math.sin(s * 14) * 0.2 * (1 - s / 3);
  r.push()
    .move(0, ROOF + 4.8, -9.2)
    .rz(swing);
  for (let i = 0; i < 3; i++) {
    const up = (s * 1.4 + i * 0.4) % 1.4;
    r.box(0.14, 0.14, 0.14, INK, -0.8 + i * 0.8, 0.5 + up, 0).box(0.05, 0.4, 0.05, INK, -0.74 + i * 0.8, 0.7 + up, 0);
  }
  r.pop();
}

export const trucks: Visitor = {
  id: 'trucks',
  name: 'Food Trucks',
  c: '#f58fa6',
  build(k) {
    truck(k, { x: -7, z: -8.8, turn: 0, c: '#e2483d', trim: GOLD, name: 'HOT DOGS', size: 0.066, top: hotdog });
    truck(k, { x: 0.5, z: -9.2, turn: 0, c: '#7fc8e8', trim: PINK, name: 'ICES', size: 0.1, top: cone });
    truck(k, { x: 7.8, z: -8.8, turn: 0, c: '#3f9148', trim: '#f0c04e', name: 'TACOS', size: 0.1, top: taco });
    truck(k, {
      x: -8.5,
      z: 0.8,
      turn: 3,
      c: '#ffb03a',
      trim: RED,
      name: 'BURGERS',
      size: 0.075,
      top: burger,
      ladder: true,
    });
    truck(k, { x: 9.4, z: 1.2, turn: 1, c: '#5a4536', trim: CREAM, name: 'COFFEE', size: 0.085, top: cup });
    truck(k, { x: -7.4, z: 9, turn: 2, c: '#dfe9d2', trim: '#6fb23f', name: 'SALAD', size: 0.1, top: salad });
    queues(k);
    lights(k);
    tables(k);
    parasols(k);
    bins(k);
    menu(k);
    paving(k);
  },
  finds: [
    [-8.5, ROOF, 0, ['goldMachine', 'goldRifle']],
    [0.2, FLOOR, -9, ['smock', 'boots']],
    [-6.6, FLOOR, 9, ['radar', 'hook']],
    [3, 0, 0.4, ['paint', 'grenades']],
  ],
  answers: [
    { at: ICE, r: 2.6, sound: 'jingle' },
    { at: DOG, r: 2.3, sound: 'squeak' },
  ],
  draw(r, t, since) {
    drawSign(r, t);
    drawSteam(r, t);
    drawMustard(r, since(1));
    drawNotes(r, since(0));
  },
};
