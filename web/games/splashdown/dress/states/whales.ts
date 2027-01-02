// The children who are staying at Lighthouse Point have been let loose on the lighthouse with every tin of paint there
// was. There are whales all round it, the scaffold is still up, and that is a new way to the roof.
import type { Kit } from '../../../../engine/kit.ts';
import { word } from '../../../../engine/pieces/parts.ts';
import type { Rig } from '../../../../kit/three/rig.ts';
import {
  CREAM,
  GOLD,
  INK,
  LIME,
  NAVY,
  PINK,
  PLANK,
  RED,
  SKY,
  TEAL,
  TIMBER,
  WHITE,
  both,
  rod,
  turned,
  type P3,
} from '../../visitors/models/parts.ts';
import type { State } from '../state.ts';
import { chance } from '../state.ts';
import { giggle, splosh } from '../sounds.ts';

/**
 * The ground it stands on, its middle, and how far out its walls are. Its windows are in the middle of each side, one
 * to a storey.
 */
const GROUND = 8.5;
const X = 289;
const Z = 19;
const WALL = 3.8;
const STEEL = '#9aa0ac';
type Side = 'n' | 'e' | 's' | 'w';
/**
 * Paints on one side of it, seen from outside: `u` metres to the right of the middle and `v` up from the ground, to the
 * middle of each patch.
 */
type Brush = (w: number, h: number, c: string, u: number, v: number, turn?: number, coat?: number) => void;
const on =
  (k: Kit, s: Side): Brush =>
  (w, h, c, u, v, turn = 0, coat = 1) => {
    const out = WALL + 0.06 + coat * 0.012;
    const t = 0.06;
    if (s === 's') k.deco(w, h, t, c, X + u, GROUND + v - h / 2, Z + out, { rz: turn });
    else if (s === 'n') k.deco(w, h, t, c, X - u, GROUND + v - h / 2, Z - out, { rz: -turn });
    else if (s === 'e') k.deco(t, h, w, c, X + out, GROUND + v - h / 2, Z - u, { rx: -turn });
    else k.deco(t, h, w, c, X - out, GROUND + v - h / 2, Z + u, { rx: turn });
  };
type Whale = {
  size: number;
  /** 1 if it swims to the right, and -1 if to the left. */
  way: 1 | -1;
  c: string;
  belly: string;
  spots?: string;
};
/** A whale as a child sees one. */
function whale(b: Brush, u: number, v: number, { size, way, c, belly, spots }: Whale) {
  const p = (w: number, h: number, col: string, x: number, y: number, turn = 0, coat = 1) =>
    b(w * size, h * size, col, u + x * size * way, v + y * size, turn * way, coat);
  p(3, 1.5, c, 0.1, 0.05);
  p(2.4, 1.85, c, 0.35, 0.05);
  p(0.9, 1, c, 1.7, 0.05);
  p(1.1, 0.95, c, -1.6, -0.05);
  p(0.8, 0.55, c, -2.2, 0.2);
  p(0.42, 1, c, -2.6, 0.75, 0.5);
  p(0.42, 1, c, -2.75, 0.1, 1.2);
  p(2.3, 0.4, belly, 0.7, -0.68, 0, 2);
  p(1.4, 0.3, belly, 1.1, -0.42, 0, 2);
  p(0.34, 0.36, WHITE, 1.25, 0.4, 0, 2);
  p(0.18, 0.2, INK, 1.32, 0.38, 0, 3);
  p(0.7, 0.1, INK, 1.75, -0.2, 0.2, 3);
  p(0.75, 0.36, c, 0.1, -1.05, 0.7, 3);
  if (spots) {
    for (const [x, y] of [
      [-0.9, 0.4],
      [-0.3, 0.65],
      [0.4, 0.55],
      [-0.5, 0.1],
    ])
      p(0.26, 0.26, spots, x, y, 0.4, 2);
  }
  // What it blows out goes up and over, both ways.
  for (const s of both) {
    p(0.14, 0.7, SKY, 0.75 + s * 0.12, 1.35, -s * 0.2, 1);
    p(0.14, 0.5, SKY, 0.75 + s * 0.42, 1.75, -s * 1, 1);
    p(0.18, 0.3, SKY, 0.75 + s * 0.68, 1.6, 0, 1);
  }
}
const fish = (b: Brush, u: number, v: number, c: string, f = 1, s = 1) => {
  b(0.7 * s, 0.4 * s, c, u, v);
  b(0.3 * s, 0.3 * s, c, u - f * 0.45 * s, v, 0.78);
  b(0.1 * s, 0.1 * s, INK, u + f * 0.2 * s, v + 0.05, 0, 3);
};
const star = (b: Brush, u: number, v: number, c: string, s = 1) => {
  for (const t of [0, 1.05, 2.1]) b(0.85 * s, 0.24 * s, c, u, v, t, t);
};
const hand = (b: Brush, u: number, v: number, c: string) => {
  b(0.26, 0.24, c, u, v);
  for (let i = 0; i < 4; i++) b(0.055, 0.2, c, u - 0.1 + i * 0.068, v + 0.2, (1.5 - i) * 0.12);
  b(0.06, 0.16, c, u + 0.18, v + 0.03, -0.8);
};
/** A row of waves right across, with drips where there was too much on the brush. */
const waves = (b: Brush, v: number, c: string, c2: string) => {
  for (let i = 0; i < 7; i++) {
    b(0.8, 0.8, c, -3.2 + i * 1.06, v - 0.15, 0.78, 1);
  }
  b(7.3, 0.8, c, 0, v - 0.75, 0, 2);
  b(7.3, 0.32, c2, 0, v - 1, 0, 3);
  for (const [u, l] of [
    [-2.7, 0.6],
    [-1.3, 0.35],
    [0.9, 0.75],
    [2.2, 0.4],
    [3.1, 0.55],
  ])
    b(0.13, l, c, u, v - 1.1 - l / 2, 0, 2);
};

/** West, which everybody sees first: the big blue one, and its child. */
function westSide(k: Kit) {
  const b = on(k, 'w');
  waves(b, 2, SKY, '#2f6fc4');
  whale(b, 0.1, 9.85, { size: 1.18, way: 1, c: '#3f86dc', belly: '#cfe6ff' });
  whale(b, -1.95, 6.5, { size: 0.5, way: 1, c: '#6aa8ee', belly: '#e4f1ff' });
  b(0.9, 0.9, GOLD, 2.6, 6.7);
  for (let i = 0; i < 8; i++)
    b(0.1, 0.42, GOLD, 2.6 + Math.sin(i * 0.785) * 0.8, 6.7 + Math.cos(i * 0.785) * 0.8, -i * 0.785);
  fish(b, -2.4, 3.4, RED);
  fish(b, 2.1, 3.9, GOLD, -1);
  fish(b, 1.7, 2.95, PINK, 1, 0.7);
}
/** South: a pink one, with spots, and a boat that has not been told which way up it goes. */
function southSide(k: Kit) {
  const b = on(k, 's');
  waves(b, 1.9, TEAL, '#177d7a');
  whale(b, -0.2, 9.9, { size: 1.12, way: -1, c: '#f07fa8', belly: '#ffe0ea', spots: RED });
  fish(b, -2.3, 5.2, LIME);
  fish(b, 2.4, 3.9, GOLD, -1, 1.2);
  b(1.7, 0.42, RED, 2.1, 7);
  b(1.2, 0.3, RED, 2.1, 7.3);
  b(0.08, 1, TIMBER, 2.1, 6.4);
  b(0.55, 0.55, CREAM, 2.36, 6.35, 0.78);
  star(b, -2.6, 7, GOLD);
  star(b, -2.1, 3.9, PINK, 0.8);
}
/** East, to the sea: one the wrong green, and a sea serpent that didn't fit. */
function eastSide(k: Kit) {
  const b = on(k, 'e');
  waves(b, 2, SKY, '#2f6fc4');
  whale(b, 0.2, 9.85, { size: 1.1, way: 1, c: '#5fb85a', belly: '#def5d2', spots: GOLD });
  for (const [u, v] of [
    [-2.6, 6.4],
    [-1.5, 6.9],
    [1.5, 6.9],
    [2.6, 6.4],
  ]) {
    b(0.75, 0.75, '#7a57b8', u, v, 0.78);
    b(0.5, 0.5, WHITE, u, v - 0.42, 0.78, 2);
  }
  fish(b, 2.2, 3.6, PINK, -1);
  fish(b, -2.4, 3.9, RED);
}
/** North: whoever was youngest. */
function northSide(k: Kit) {
  const b = on(k, 'n');
  waves(b, 1.9, TEAL, '#177d7a');
  whale(b, 0, 9.8, { size: 1.05, way: -1, c: GOLD, belly: '#fff2c4', spots: RED });
  for (const [u, v, c] of [
    [-2.7, 7, RED],
    [-1.9, 6.3, SKY],
    [2.2, 6.8, LIME],
    [2.8, 6, PINK],
    [2, 3.7, RED],
    [-2.2, 4.1, '#7a57b8'],
  ] as const) {
    b(0.8, 0.12, c, u, v, 0.5);
    b(0.8, 0.12, c, u, v, -0.6);
    b(0.12, 0.8, c, u, v, 0.1);
  }
}
/** Hands, as high as hands go. */
function hands(k: Kit) {
  for (const s of ['n', 'e', 's', 'w'] as const) {
    const h = on(k, s);
    [
      [-3.2, 1.1, RED],
      [-2.6, 1.35, GOLD],
      [2.5, 1.2, PINK],
      [3.15, 1.45, WHITE],
      [2.9, 0.7, LIME],
    ].forEach(([u, v, c]) => hand(h, u as number, v as number, c as string));
  }
}
/** A tin of paint, large, with its lid off and more down the side than in it. */
const tin = (k: Kit, x: number, z: number, c: string, s: number) => {
  turned(
    k,
    x,
    GROUND,
    z,
    [
      [0.62 * s, 1.1 * s, STEEL],
      [0.67 * s, 0.08 * s, '#c9ced6'],
    ],
    STEEL,
  );
  k.deco(1 * s, 0.07 * s, 1 * s, c, x, GROUND + 1.15 * s, z);
  k.deco(1.26 * s, 0.5 * s, 0.9 * s, CREAM, x, GROUND + 0.35 * s, z);
  k.deco(1.27 * s, 0.3 * s, 0.6 * s, c, x, GROUND + 0.45 * s, z);
  for (const [a, l] of [
    [-0.3, 0.7],
    [0.1, 0.95],
    [0.32, 0.45],
  ]) {
    k.deco(0.17 * s, l * s, 0.06, c, x + a * s, GROUND + (1.14 - l) * s, z + 0.64 * s);
    k.deco(0.06, l * 0.8 * s, 0.16 * s, c, x - 0.64 * s, GROUND + (1.14 - l * 0.8) * s, z + a * s);
  }
};
/** What ran down it, and lies round its foot. */
const spill = (k: Kit, x: number, z: number, c: string, s: number) => {
  for (const [a, b, w, d] of [
    [0, 0, 1.5, 1.1],
    [0.5, 0.4, 1, 1],
    [-0.6, 0.2, 0.7, 0.6],
    [0.9, -0.3, 0.4, 0.3],
    [-0.9, -0.4, 0.3, 0.3],
  ])
    k.deco(w * s, 0.03, d * s, c, x + a * s, GROUND, z + b * s, { ry: a });
};
/** How high each storey of the scaffold is, and how far west its two rows of poles stand. */
const STOREYS: readonly number[] = [3, 6, 9.2];
const OUTSIDE = X - WALL - 2.1;
const INSIDE = X - WALL - 0.35;
/** The scaffold, against the west side, a storey at a time, up to where the wall round the roof can be got over. */
function scaffold(k: Kit) {
  for (const x of [OUTSIDE, INSIDE]) {
    for (const z of [Z - 3.6, Z, Z + 3.6]) {
      k.off(0.12, 13, 0.12, STEEL, x, GROUND, z);
      k.deco(0.3, 0.08, 0.3, PLANK, x, GROUND, z);
    }
  }
  for (const [i, y] of STOREYS.entries()) {
    // Each has a gap for the ladder at the other end from the last.
    const n = i % 2 ? -1 : 1;
    k.box(1.95, 0.12, 5.6, PLANK, (OUTSIDE + INSIDE) / 2, GROUND + y - 0.12, Z - n * 0.85);
    for (const q of [-0.5, 0, 0.5])
      k.deco(0.03, 0.02, 5.6, TIMBER, (OUTSIDE + INSIDE) / 2 + q, GROUND + y, Z - n * 0.85);
    for (const h of [0.55, 1.05]) k.off(0.08, 0.08, 7.3, STEEL, OUTSIDE, GROUND + y + h, Z);
    for (const s of both) {
      for (const h of [0.55, 1.05]) k.off(1.75, 0.08, 0.08, STEEL, (OUTSIDE + INSIDE) / 2, GROUND + y + h, Z + s * 3.6);
    }
    k.ladder(
      (OUTSIDE + INSIDE) / 2,
      Z + n * 2.25,
      GROUND + (i ? STOREYS[i - 1] : 0),
      GROUND + y,
      n > 0 ? 's' : 'n',
      RED,
    );
    for (const s of both) rod(k, [OUTSIDE, GROUND + y - 2.9, Z + s * 3.6], [OUTSIDE, GROUND + y - 0.2, Z], 0.06, STEEL);
  }
}
/** The way over the wall at the top, and what was left up there. */
function overTheWall(k: Kit) {
  k.box(1.2, 0.5, 1.2, PLANK, X - WALL - 0.95, GROUND + 9.2, Z - 0.6);
  k.box(1, 1, 1.2, PLANK, X - WALL - 0.7, GROUND + 9.2, Z - 1.8);
  k.box(1.1, 1.55, 1.2, PLANK, X - WALL - 0.75, GROUND + 9.2, Z - 3);
  k.box(1.6, 0.12, 1, PLANK, X - WALL - 0.1, GROUND + 13.1, Z - 2.9);
  k.ladder(X - WALL - 0.4, Z - 2.9, GROUND + 10.75, GROUND + 13.2, 'w', RED);
  for (const [y, z, c] of [
    [3, 1.3, SKY],
    [6, 2.4, PINK],
    [9.2, 1.4, '#3f86dc'],
  ] as const) {
    k.deco(0.42, 0.4, 0.42, STEEL, OUTSIDE + 0.5, GROUND + y, Z + z);
    k.deco(0.34, 0.03, 0.34, c, OUTSIDE + 0.5, GROUND + y + 0.4, Z + z);
    k.deco(0.09, 0.45, 0.1, PLANK, OUTSIDE + 0.55, GROUND + y + 0.3, Z + z, { rz: 0.4 });
  }
  // Sheets over the rails, which were meant to catch it.
  k.deco(0.06, 1.3, 2, CREAM, OUTSIDE - 0.06, GROUND + 5.7, Z + 1.7, { breeze: [0.7, 0] });
  for (const [a, b, c] of [
    [5.9, 1.2, SKY],
    [6.3, 2.2, PINK],
    [6.5, 1.6, GOLD],
  ] as const)
    k.deco(0.07, 0.3, 0.32, c, OUTSIDE - 0.07, GROUND + a, Z + b, { breeze: 0.4 });
}
/** Five tins, and what ran down each. */
function tins(k: Kit) {
  for (const [x, z, c, s] of [
    [280.4, 16.6, SKY, 1.5],
    [281.4, 21.9, PINK, 1.15],
    [295.9, 24.6, TEAL, 1.4],
    [294.7, 13.2, GOLD, 1.2],
    [291.6, 27, RED, 1],
  ] as const) {
    tin(k, x, z, c, s);
    spill(k, x + 0.25 * s, z + 0.55 * s, c, 0.9 * s);
  }
}
/** Off home, in paint. */
function footprints(k: Kit) {
  const rnd = chance(88);
  for (let i = 0; i < 9; i++) {
    for (const s of both)
      k.deco(
        0.12,
        0.025,
        0.26,
        i < 5 ? SKY : '#8fbdf0',
        279.6 - i * 0.55 + rnd(-0.05, 0.05),
        GROUND,
        18.4 + i * 0.12 + s * 0.14 + (i % 2) * 0.05,
        { ry: 1.4 },
      );
  }
}
/** The plan, as agreed with the keeper: one small whale, by the door. */
function plan(k: Kit) {
  k.placed(284.4, GROUND, 25.2, 0, () => {
    for (const s of both) rod(k, [s * 0.55, 0, 0.25], [s * 0.15, 1.7, 0], 0.08, PLANK);
    rod(k, [0, 0, -0.5], [0, 1.6, 0], 0.08, PLANK);
    k.deco(1.2, 0.9, 0.06, WHITE, 0, 0.75, 0.14);
    k.deco(0.5, 0.2, 0.03, '#cfd4dc', 0, 0.85, 0.18);
    k.deco(0.12, 0.5, 0.03, '#cfd4dc', 0, 1.05, 0.18);
    k.deco(0.24, 0.11, 0.03, SKY, 0.32, 0.92, 0.19);
    word(k, 'PLAN', 0, 1.53, 0.19, 0.045, NAVY);
  });
}
function build(k: Kit) {
  westSide(k);
  southSide(k);
  eastSide(k);
  northSide(k);
  hands(k);
  scaffold(k);
  overTheWall(k);
  tins(k);
  footprints(k);
  plan(k);
}
/** One of the children, and where they stand. */
type Painter = { at: P3; yaw: number; skin: string; hair: string; smock: string; brush: string };
/**
 * One of them, feet at the rig and looking along -z, in a smock that was white. `reach` is how high the arm with the
 * brush is.
 */
function child(r: Rig, { skin, hair, smock, brush }: Painter, reach: number, jump: number) {
  r.push().move(0, jump, 0);
  for (const s of both) r.up(0.13, 0.32, 0.14, NAVY, s * 0.1, 0, 0).up(0.15, 0.08, 0.22, RED, s * 0.1, 0, -0.03);
  r.up(0.46, 0.5, 0.32, smock, 0, 0.3, 0)
    .up(0.1, 0.12, 0.03, brush, 0.08, 0.5, -0.17)
    .up(0.12, 0.1, 0.03, GOLD, -0.1, 0.4, -0.17)
    .up(0.32, 0.32, 0.3, skin, 0, 0.8, 0)
    .up(0.36, 0.14, 0.34, hair, 0, 1.04, 0.01)
    .up(0.36, 0.26, 0.1, hair, 0, 0.84, 0.14);
  for (const s of both) r.up(0.05, 0.06, 0.03, INK, s * 0.08, 0.94, -0.15);
  r.up(0.1, 0.05, 0.03, brush, 0.1, 0.87, -0.155);
  r.push()
    .move(0.25, 0.74, 0)
    .rx(reach)
    .box(0.11, 0.11, 0.42, skin, 0, 0, -0.2)
    .box(0.05, 0.05, 0.36, PLANK, 0, 0, -0.52)
    .box(0.13, 0.13, 0.14, brush, 0, 0, -0.74)
    .pop();
  r.push().move(-0.25, 0.74, 0).rx(-0.9).box(0.11, 0.11, 0.36, skin, 0, 0, -0.18).pop();
  r.pop();
}
const WHO: readonly Painter[] = [
  {
    at: [X - WALL - 1.05, GROUND + 3, Z + 2.5],
    yaw: -1.57,
    skin: '#e8b48c',
    hair: '#5a3a24',
    smock: WHITE,
    brush: SKY,
  },
  { at: [X - WALL - 1.05, GROUND + 6, Z - 1.3], yaw: -1.57, skin: '#8a5a3c', hair: INK, smock: '#fff6d8', brush: PINK },
  {
    at: [X - WALL - 1.05, GROUND + 9.2, Z + 1.3],
    yaw: -1.57,
    skin: '#f3c9a4',
    hair: '#d98a3a',
    smock: WHITE,
    brush: '#3f86dc',
  },
  { at: [X + 1.7, GROUND, Z + WALL + 0.95], yaw: 0, skin: '#c98d63', hair: '#3a2a20', smock: '#e8f3ff', brush: RED },
];
function drawPainters(r: Rig, t: number) {
  WHO.forEach((who, i) => {
    const [x, y, z] = who.at;
    const q = t * (1.6 + i * 0.3) + i * 1.7;
    const hop = Math.max(0, Math.sin(q * 0.4) - 0.7) * Math.abs(Math.sin(t * 9)) * 0.7;
    r.push().move(x, y, z).ry(who.yaw);
    child(r, who, 0.35 + Math.sin(q * 2) * 0.45, hop);
    r.pop();
  });
}
/** The two tins that answer: where, how high their paint is, and its colour. */
const SPLASHED = [
  [280.4, 1.75, 16.6, SKY],
  [295.9, 1.6, 24.6, TEAL],
] as const;
/** Straight up out of the tin, and back into most of it, `s` seconds after it was splatted. */
function drawSplash(r: Rig, [x, h, z, c]: (typeof SPLASHED)[number], s: number) {
  if (s >= 1) return;
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4;
    const v = 0.5 + (i % 4) * 0.3;
    const y = GROUND + h + s * (6 + (i % 3)) - 9 * s * s;
    if (y <= GROUND) continue;
    r.push()
      .move(x + Math.cos(a) * v * s * 1.6, y, z + Math.sin(a) * v * s * 1.6)
      .ry(a)
      .box(0.24, 0.3, 0.24, c)
      .pop();
  }
}
export const whales: State = {
  id: 'whales',
  at: [X, GROUND, Z],
  r: 20,
  build,
  on(d) {
    if (d.weather === 'storm' || d.hour === 'night') return 0;
    if (d.season === 'winter') return 0.3;
    return d.weather === 'rain' ? 0.5 : 1;
  },
  finds: [
    [X - WALL - 1.3, GROUND + 6, Z + 0.6, ['hook', 'sniper', 'climbers'], 'up'],
    [280.2, GROUND, 14.4, ['paint', 'grenades', 'sprinkler']],
    [297, GROUND + 0.5, 23, ['paint', 'smock', 'grenades']],
  ],
  answers: [
    { at: [280.4, GROUND + 1.4, 16.6], r: 1.6, sound: splosh, lasts: 1 },
    { at: [295.9, GROUND + 1.3, 24.6], r: 1.6, sound: splosh, lasts: 1 },
  ],
  hums: [{ at: [X - WALL - 1, GROUND + 6, Z], every: [4, 9], far: 30, loud: 0.6, sound: giggle }],
  draw(r, t, since) {
    drawPainters(r, t);
    SPLASHED.forEach((tin, n) => drawSplash(r, tin, since(n)));
  },
};
