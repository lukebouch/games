// A flying saucer that has broken down: up on a jack at the side of the road, so to speak, with a warning triangle out,
// a tow truck come for it, and its family having a picnic while they wait.
import type { Kit } from '../../../../engine/kit.ts';
import { word } from '../../../../engine/pieces/parts.ts';
import type { Rig } from '../../../../kit/three/rig.ts';
import {
  BULB,
  CREAM,
  GOLD,
  INK,
  IRON,
  NAVY,
  PINK,
  PLANK,
  RED,
  SKY,
  STEEL,
  TEAL,
  WHITE,
  both,
  columns,
  disc,
  glow,
  off,
  picnic,
  rod,
  wheel,
  type Visitor,
} from './parts.ts';

const HULL = '#aeb9c9';
const HULL2 = '#8f9bb0';
const BELLY = '#6d7892';
const GLOW = '#8affc9';
const VIOLET = '#8d6fd1';
const SKIN = '#8fd66a';
/** The saucer's middle, how far out its rim is, and the height of its floor. */
const X = -2.2;
const Z = -2.6;
const R = 7;
const DECK = 2.6;
const CABIN = 3.1;
function hull(k: Kit) {
  const d = (x: number, z: number) => Math.hypot(x, z);
  const panel = (x: number, z: number, a: string, b: string) =>
    Math.floor((Math.atan2(z, x) / Math.PI + 1) * 8) & 1 ? a : b;
  // The way in: a hole in the belly at the front, that a ramp comes down out of.
  const way = (x: number, z: number) => Math.abs(x) < 1.1 && z > CABIN - 1.4 && z < R + 1;
  columns(
    k,
    R + 0.5,
    0.5,
    (x, z) => {
      const q = d(x, z);
      return q > 3.2 || way(x, z) ? null : [q < 1.6 ? BELLY : HULL2, 1.75, 2.05];
    },
    off,
    X,
    Z,
  );
  columns(
    k,
    R + 0.5,
    0.5,
    (x, z) => {
      const q = d(x, z);
      return q > 5 || way(x, z) ? null : [BELLY, 2.05, 2.35];
    },
    off,
    X,
    Z,
  );
  // The deck, and the rim to walk round on.
  columns(
    k,
    R + 0.5,
    0.5,
    (x, z) => {
      const q = d(x, z);
      return q > R || way(x, z)
        ? null
        : [q < CABIN ? '#dfe6ee' : q > R - 0.8 ? VIOLET : panel(x, z, HULL, HULL2), 2.35, DECK];
    },
    {},
    X,
    Z,
  );
  columns(
    k,
    R + 0.5,
    0.5,
    (x, z) => {
      const q = d(x, z);
      return q > 5.4 || q < CABIN || (Math.abs(x) < 1.1 && z > 0) || (Math.abs(z) < 0.8 && x > 0)
        ? null
        : [panel(x, z, HULL2, HULL), DECK, DECK + (q < 4 ? 0.7 : 0.35)];
    },
    {},
    X,
    Z,
  );
  // Lights all round the rim. Half of them have gone.
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    if (Math.abs(Math.sin(a) - 1) > 0.02)
      k.deco(
        0.34,
        0.24,
        0.34,
        i % 2 ? INK : GLOW,
        X + Math.cos(a) * (R - 0.1),
        2.3,
        Z + Math.sin(a) * (R - 0.1),
        i % 2 ? { ry: -a } : { ry: -a, ...glow },
      );
  }
  // The dome, of glass that balls go through, on a ring of it.
  columns(
    k,
    4,
    0.5,
    (x, z) => {
      const q = d(x, z);
      return q > CABIN + 0.3 || q < CABIN - 0.45 || (Math.abs(x) < 1.1 && z > 0) || (Math.abs(z) < 0.8 && x > 0)
        ? null
        : [VIOLET, DECK, DECK + 0.75];
    },
    off,
    X,
    Z,
  );
  for (const [r, y] of [
    [CABIN, 2.15],
    [2.6, 2.75],
    [1.8, 3.2],
  ]) {
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      k.deco(
        0.1,
        y > 3 ? 0.5 : 0.7,
        0.1,
        i % 4 ? WHITE : VIOLET,
        X + Math.cos(a) * r,
        DECK + y - (y > 3 ? 0.4 : 0.6),
        Z + Math.sin(a) * r,
        { rz: -Math.cos(a) * 0.55, rx: Math.sin(a) * 0.55 },
      );
    }
  }
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    if (Math.sin(a) < 0.8 && Math.cos(a) < 0.95)
      k.off(0.12, 1.9, 0.12, i % 4 ? WHITE : VIOLET, X + Math.cos(a) * CABIN, DECK, Z + Math.sin(a) * CABIN);
  }
  columns(
    k,
    4,
    0.5,
    (x, z) => {
      const q = d(x, z);
      return q > CABIN
        ? null
        : [
            q < 1.2 ? '#7de0f0' : '#9ae9f5',
            DECK + (q < 1.2 ? 3.15 : q < 2.2 ? 2.8 : 2.3),
            DECK + (q < 1.2 ? 3.3 : q < 2.2 ? 2.95 : 2.45),
          ];
    },
    off,
    X,
    Z,
  );
  disc(k, X, DECK + 3.3, Z, 0.36, 0.3, VIOLET, { deco: true });
  k.deco(0.08, 1.3, 0.08, STEEL, X, DECK + 3.6, Z);
  k.deco(0.34, 0.34, 0.34, GLOW, X, DECK + 4.8, Z, glow);
  // Inside: what steers it, two seats, and dice hung up where they would be.
  k.off(2.6, 0.8, 0.7, HULL2, X, DECK, Z - 2.1);
  k.deco(2.4, 0.1, 0.6, INK, X, DECK + 0.8, Z - 2.1);
  for (let i = 0; i < 8; i++)
    k.deco(
      0.16,
      0.08,
      0.14,
      [RED, GOLD, GLOW, SKY][i % 4],
      X - 1 + i * 0.28,
      DECK + 0.88,
      Z - 2.1 + (i % 2) * 0.2,
      glow,
    );
  for (const s of both) {
    k.box(0.7, 0.45, 0.7, PINK, X + s * 0.75, DECK, Z - 1);
    k.deco(0.7, 0.8, 0.14, PINK, X + s * 0.75, DECK + 0.45, Z - 0.7);
  }
  for (const [a, y] of [
    [-0.14, 1.75],
    [0.14, 1.6],
  ])
    k.deco(0.18, 0.18, 0.18, WHITE, X + a, DECK + y, Z - 2, { ry: 0.5 });
  k.deco(0.03, 0.6, 0.03, INK, X, DECK + 1.85, Z - 2);
  // The ramp, which has a handrail, as somebody complained.
  k.stairs(X, 0, Z + R + 0.55, 1.9, 5, 'n', HULL2, 0.52, 0.95);
  k.box(1.9, 0.26, 1.6, HULL2, X, DECK - 0.26, Z + 2.5);
  for (const s of both) {
    rod(k, [X + s * 1, 1, Z + R + 0.9], [X + s * 1, 3.5, Z + 2.9], 0.08, GOLD);
    k.deco(0.08, 1, 0.08, GOLD, X + s, 0, Z + R + 0.9);
  }
  // Two legs down, and a jack where the third ought to be, with the wheel off beside it.
  for (const [a, b] of [
    [-3.4, -2.6],
    [3.2, -3],
  ]) {
    rod(k, [X + a, 2.1, Z + b], [X + a * 1.3, 0.2, Z + b * 1.3], 0.34, STEEL);
    disc(k, X + a * 1.3, 0, Z + b * 1.3, 0.75, 0.24, IRON, off);
    k.off(0.5, 2, 0.5, STEEL, X + a * 1.12, 0, Z + b * 1.12, { hide: true });
  }
  for (const i of [0, 1, 2, 3])
    rod(
      k,
      [X - 4 + (i % 2) * 0.9, 0.2 + (i >> 1) * 0.8, Z + 2.2],
      [X - 3.1 - (i % 2) * 0.9, 1 + (i >> 1) * 0.8, Z + 2.2],
      0.14,
      RED,
    );
  k.deco(1.4, 0.2, 0.7, RED, X - 3.55, 0, Z + 2.2);
  k.deco(1, 0.16, 0.6, RED, X - 3.55, 1.85, Z + 2.2);
  k.off(0.9, 1.9, 0.5, RED, X - 3.55, 0, Z + 2.2, { hide: true });
  rod(k, [X - 3, 0.9, Z + 2.3], [X - 2.6, 0.9, Z + 3.4], 0.08, INK);
  k.placed(-8.6, 0, 5, 0, () => {
    disc(k, 0, 0, 0, 0.8, 0.34, INK, off);
    disc(k, 0, 0.34, 0, 0.5, 0.06, GLOW, { deco: true, ...glow });
  });
  k.deco(0.6, 0.3, 0.3, RED, -9.7, 0, 4);
  k.deco(0.12, 0.12, 0.7, STEEL, -7.6, 0, 4.2, { ry: 0.6 });
}
/** Nige, come to see what he can do. */
function tow(k: Kit) {
  k.placed(8.3, 0, -1.6, 3, () => {
    k.off(5.2, 0.4, 2.2, IRON, 0, 0.5, 0);
    k.off(1.9, 1.7, 2.2, GOLD, 1.7, 0.7, 0);
    k.deco(1.2, 0.7, 2.24, '#bfe4f2', 1.9, 1.5, 0);
    k.deco(1.7, 0.14, 2.1, GOLD, 1.7, 2.4, 0);
    k.deco(1.1, 0.8, 2, GOLD, 2.6, 0.7, 0);
    k.deco(0.12, 0.5, 1.4, INK, 3.16, 0.8, 0);
    for (const s of both) {
      k.deco(0.1, 0.26, 0.3, BULB, 3.17, 1.05, s * 0.86, glow);
      for (const x of [2, -1.7]) wheel(k, x, 0, s * 1.05, 0.5, INK, STEEL, 'z', 0.26);
    }
    k.box(2.9, 0.16, 2.2, STEEL, -1.1, 0.9, 0);
    for (const s of both) k.deco(2.9, 0.3, 0.08, GOLD, -1.1, 1.05, s * 1.06);
    for (let i = 0; i < 4; i++) k.deco(0.34, 0.31, 0.1, INK, -2.3 + i * 0.8, 1.05, 1.07);
    // Its arm, its winch and its hook, and lights that go round on top.
    rod(k, [0.2, 1.1, 0], [-3, 4.2, 0], 0.26, RED);
    rod(k, [-1.6, 1.1, 0], [-1.7, 2.8, 0], 0.18, RED);
    k.deco(0.5, 0.5, 0.8, IRON, 0.2, 1.1, 0);
    k.deco(0.05, 1.5, 0.05, INK, -3, 2.7, 0);
    k.deco(0.3, 0.12, 0.12, STEEL, -2.9, 2.55, 0);
    k.deco(0.12, 0.3, 0.12, STEEL, -2.78, 2.6, 0);
    k.deco(0.6, 0.14, 1.6, INK, 1.4, 2.52, 0);
    word(k, 'NIGE', -1.1, 0.72, 1.12, 0.08, NAVY);
  });
}
/** Three-eyed, in a sun hat. */
function alien(r: Rig, c: string, hat: string | null, look: number, wave: number) {
  for (const s of both) r.up(0.12, 0.34, 0.14, SKIN, s * 0.12, 0);
  r.up(0.46, 0.5, 0.32, c, 0, 0.3).up(0.18, 0.12, 0.18, SKIN, 0, 0.8);
  r.push().move(0, 0.92, 0).ry(look);
  r.up(0.7, 0.5, 0.56, SKIN).up(0.5, 0.14, 0.44, SKIN, 0, 0.5);
  for (const x of [-0.21, 0, 0.21])
    r.box(0.16, 0.2, 0.05, WHITE, x, 0.3 + (x ? 0 : 0.08), -0.28).box(
      0.08,
      0.1,
      0.06,
      INK,
      x,
      0.29 + (x ? 0 : 0.08),
      -0.29,
    );
  r.box(0.2, 0.05, 0.04, INK, 0, 0.1, -0.28);
  if (hat) {
    r.up(1, 0.06, 0.9, hat, 0, 0.62).up(0.5, 0.24, 0.46, hat, 0, 0.66);
  } else {
    for (const s of both) r.box(0.05, 0.4, 0.05, SKIN, s * 0.2, 0.8).box(0.14, 0.14, 0.14, GOLD, s * 0.2, 1.02);
  }
  r.pop();
  for (const s of both)
    r.push()
      .move(s * 0.28, 0.74, 0)
      .rx(s > 0 ? wave : 0.7)
      .box(0.1, 0.46, 0.1, SKIN, 0, -0.2)
      .pop();
}

export const saucer: Visitor = {
  id: 'saucer',
  name: 'Broken Saucer',
  c: '#8d6fd1',
  build(k) {
    hull(k);
    tow(k);
    // Out in front, as the law asks.
    for (const [a, b] of [
      [
        [4.1, 0.1],
        [5.7, 0.1],
      ],
      [
        [5.7, 0.1],
        [4.9, 1.5],
      ],
      [
        [4.9, 1.5],
        [4.1, 0.1],
      ],
    ] as const)
      rod(k, [a[0], a[1], 9.8], [b[0], b[1], 9.8], 0.2, RED);
    k.deco(0.12, 0.6, 0.08, INK, 4.9, 0.55, 9.8);
    k.deco(0.12, 0.12, 0.08, INK, 4.9, 0.32, 9.8);
    k.off(1.4, 1, 0.2, RED, 4.9, 0, 9.8, { hide: true, see: true });
    for (const [x, z] of [
      [-9.8, 9.6],
      [-6.4, 10.2],
      [1.4, 10.2],
      [9.6, 8.6],
      [10.2, 5],
    ]) {
      k.off(0.4, 0.85, 0.4, '#ff7a30', x, 0, z);
      k.deco(0.42, 0.2, 0.42, WHITE, x, 0.36, z);
      k.deco(0.7, 0.08, 0.7, '#ff7a30', x, 0, z);
    }
    // Lunch: a rug, a hamper, sandwiches, and a flask as big as a dustbin.
    picnic(k, 6, 5.8, 0, PLANK, TEAL);
    k.deco(0.5, 0.3, 0.4, '#c9a45c', 5.6, 0.87, 5.8);
    for (let i = 0; i < 3; i++)
      k.deco(0.24, 0.12, 0.2, i % 2 ? CREAM : '#dcae6a', 6.4, 0.87 + i * 0.12, 5.8, { ry: i * 0.4 });
    k.off(0.6, 1.2, 0.6, RED, 8, 0, 6.6);
    k.deco(0.62, 0.2, 0.62, CREAM, 8, 0.5, 6.6);
    k.deco(0.5, 0.3, 0.5, STEEL, 8, 1.2, 6.6);
    // The sign they have made. They are good at languages.
    k.off(3.2, 1.2, 0.14, CREAM, -7.4, 0.9, 8.4);
    for (const s of both) k.off(0.14, 2.2, 0.14, STEEL, -7.4 + s * 1.3, 0, 8.36);
    word(k, 'SORRY', -7.4, 1.76, 8.5, 0.075, VIOLET);
    word(k, 'WRONG PLANET', -7.4, 1.2, 8.5, 0.055, INK);
    // Scorched where it came down, and a crop of circles, for practice.
    columns(
      k,
      9,
      1,
      (x, z) => {
        const q = Math.hypot(x, z);
        return q < 5.5 || q > 7.6 || (Math.floor(x) * 3 + Math.floor(z) * 5) % 4 === 0 ? null : ['#6fa345', 0, 0.02];
      },
      { deco: true },
      X,
      Z,
    );
  },
  finds: [
    [X + 0.1, DECK, Z + 0.4, ['goldRifle', 'goldMachine', 'goldSniper']],
    [X, 0, Z - 4, ['jets', 'wings']],
    [8.9, 1.06, 0.2, ['smock', 'hook']],
    [2.6, 0, 7.4, ['paint', 'grenades']],
  ],
  answers: [
    { at: [X, DECK + 2.6, Z], r: 4.2, sound: 'chirp' },
    { at: [8.3, 1.6, -2.8], r: 2.4, sound: 'horn' },
  ],
  draw(r, t, since) {
    // What light it has left goes round and round under it, and all of it comes on when it is hit.
    const s = since(0);
    const on = s < 1.8;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + t * 0.9;
      if (on || i % 4 === 0)
        r.box(
          0.4,
          0.12,
          0.4,
          on ? [GLOW, PINK, GOLD, SKY][i % 4] : GLOW,
          X + Math.cos(a) * 2.4,
          1.7,
          Z + Math.sin(a) * 2.4,
        );
    }
    if (on) {
      for (let i = 0; i < 24; i += 2) {
        const a = ((i + 1) * Math.PI) / 12;
        r.box(
          0.4,
          0.3,
          0.4,
          Math.floor(s * 10 + i / 2) % 2 ? PINK : GLOW,
          X + Math.cos(a) * 6.95,
          2.42,
          Z + Math.sin(a) * 6.95,
        );
      }
    }
    // The lamp on the truck.
    r.push()
      .move(8.3, 2.78, -0.2)
      .ry(t * 5)
      .box(0.34, 0.22, 0.3, '#ff9a3c')
      .box(0.5, 0.12, 0.1, '#ffd9a0')
      .pop();
    // The family. The small one waves at everybody.
    r.push().move(5.4, 0.46, 6.65).ry(0.1);
    alien(r, SKY, '#e3c46a', Math.sin(t * 0.5) * 0.6, 0.7);
    r.pop();
    r.push().move(6.6, 0.46, 6.65).ry(-0.2);
    alien(r, PINK, null, Math.sin(t * 0.7 + 1) * 0.5, 0.9 + Math.sin(t * 2) * 0.2);
    r.pop();
    r.push()
      .move(3.4, Math.abs(Math.sin(t * 3)) * 0.12, 8.4)
      .ry(Math.PI)
      .scale(0.75);
    alien(r, GOLD, null, Math.sin(t * 0.9) * 0.3, 2.7 + Math.sin(t * 7) * 0.35);
    r.pop();
  },
};
