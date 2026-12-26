// Somebody has lit the Lost Temple: a lamp on every edge of it, lanterns on lines from its top to the trees, and paper
// ones that go up over it all night long. It can be seen from anywhere, and so can whoever climbs it.
import type { Kit } from '../../../../engine/kit.ts';
import {
  CREAM,
  GOLD,
  INK,
  NAVY,
  PINK,
  PLANK,
  RED,
  TEAL,
  TIMBER,
  WHITE,
  both,
  rod,
  sagging,
  type P3,
} from '../../visitors/models/parts.ts';
import { chance, type Chance, type Ground, type State } from '../state.ts';
import { gong } from '../sounds.ts';

const X = -277;
const Z = -142;
const STONE = '#9ca18f';
const FLAME = '#ffb43c';
const HOT = '#ffe9a0';
const AMBER = '#ff9a3c';
/** Each step of it: how high its floor is, and how far out from the middle its edge is to every side. */
const TIERS: readonly (readonly [y: number, r: number, n: number])[] = [
  [17, 10.25, 11],
  [19.5, 7.25, 8],
  [22, 4.25, 5],
];
/** Where the lines come down to, and what the pole in the middle of the roof is as high as. */
const POLES: readonly (readonly [x: number, z: number, h: number])[] = [
  [-287.8, -124.4, 13],
  [-265.4, -126.6, 12.2],
  [-289, -153.4, 5.4],
  [-263.8, -152.4, 5.4],
];
const TOP: P3 = [X, 31.4, Z];
const GONG: P3 = [-284.4, 14.5, -128.6];

/** A clay dish with a wick in it. */
const dish = (k: Kit, x: number, y: number, z: number, s = 1.35) => {
  k.deco(0.42 * s, 0.14 * s, 0.42 * s, '#b5623a', x, y, z);
  k.deco(0.3 * s, 0.05, 0.3 * s, '#5c3320', x, y + 0.13 * s, z);
  k.deco(0.24 * s, 0.34 * s, 0.24 * s, FLAME, x, y + 0.15 * s, z, { glow: true });
  k.deco(0.13 * s, 0.34 * s, 0.13 * s, HOT, x, y + 0.3 * s, z, { glow: true });
};
/** Paper, on a line. `c` is what it is painted, and `s` how big. */
const lantern = (k: Kit, [x, y, z]: P3, c: string, s: number, ry: number) => {
  const f = { ry, breeze: 0.25 };
  k.deco(0.5 * s, 0.62 * s, 0.5 * s, c, x, y - 0.74 * s, z, { ...f, glow: true });
  k.deco(0.62 * s, 0.36 * s, 0.62 * s, c, x, y - 0.61 * s, z, { ...f, glow: true });
  for (const d of [0.12, 0.8]) k.deco(0.36 * s, 0.08 * s, 0.36 * s, INK, x, y - d * s, z, f);
  k.deco(0.07 * s, 0.34 * s, 0.07 * s, RED, x, y - 1.14 * s, z, f);
};
const PAPER = ['#ff8a4a', '#ffc65a', '#ff6f6a', '#ffd98a', '#ff9fb0'];

/**
 * A carp made of paper on a frame, `long` metres of it, lit from within and swimming towards +x or -x (`f`), its middle
 * at x, y, z.
 */
function carp(k: Kit, [x, y, z]: P3, facing: number, c: string, c2: string) {
  const lit = { glow: true, breeze: 0.3 } as const;
  const part = (w: number, h: number, t: number, col: string, u: number, v: number, o = 0, m: object = lit) =>
    k.deco(w, h, t, col, x + u * facing, y + v - h / 2, z + o, m);
  (
    [
      [1.9, 0.9, 0.8, c2],
      [1.3, 1.25, 1.1, c],
      [0.6, 1.45, 1.25, WHITE],
      [-0.1, 1.45, 1.25, c],
      [-0.8, 1.25, 1.05, WHITE],
      [-1.45, 1, 0.8, c],
      [-2, 0.7, 0.55, c2],
    ] as const
  ).forEach(([u, h, t, col]) => {
    part(0.72, h, t, col, u, 0);
  });
  // The frame it is on shows through, and round every ring of it.
  for (const [u, h, t] of [
    [0.95, 1.36, 1.2],
    [0.25, 1.5, 1.3],
    [-0.45, 1.38, 1.18],
    [-1.12, 1.12, 0.92],
    [1.62, 1.06, 0.94],
  ] as const)
    part(0.05, h, t, '#8a3b1c', u, 0, 0, { breeze: 0.3 });
  for (const side of both) {
    part(0.3, 0.34, 0.06, WHITE, 1.7, 0.16, side * 0.42);
    part(0.16, 0.18, 0.08, INK, 1.76, 0.16, side * 0.43, { breeze: 0.3 });
    part(0.7, 0.42, 0.06, c2, 0.5, -0.45, side * 0.75, { ...lit, rz: -0.5 * facing });
    part(0.95, 0.34, 0.08, c, -2.62, side * 0.34, 0, { ...lit, rz: -side * 0.6 * facing });
    part(0.08, 0.5, 0.08, c2, 2.22, -0.4, side * 0.2, { ...lit, rz: 0.4 * facing });
  }
  part(1.5, 0.42, 0.08, c2, 0.1, 0.86);
}

/** Along the edges, all four sides of all three steps, but for where the stairs come up on the south. */
function dishes(k: Kit) {
  for (const [y, r, n] of TIERS) {
    for (let i = 0; i <= n; i++) {
      const u = -r + 0.35 + ((2 * r - 0.7) * i) / n;
      if (Math.abs(u) > 2.4) dish(k, X + u, y, Z + r - 0.32);
      dish(k, X + u, y, Z - r + 0.32);
      if (i && i < n) {
        for (const side of both) dish(k, X + side * (r - 0.32), y, Z + u);
      }
    }
  }
  for (let i = 0; i < 5; i++) {
    for (const side of both) dish(k, X + side * 2.32, 14.5, Z + 11.4 + i * 1.5, 1.2);
  }
}

/** What all of those light up. */
function templeLights(k: Kit) {
  for (const side of both) {
    for (const t of both) k.lamps.push({ x: X + side * 7, y: 21, z: Z + t * 7, i: 30, night: true });
  }
  for (const side of both) k.lamps.push({ x: X + side * 3.4, y: 19.4, z: Z + 11.8, i: 22, night: true });
  k.lamps.push({ x: X, y: 24, z: Z + 5, i: 20, night: true });
}

/** The mast, and lines of lanterns down from it to poles with more on them. */
function mast(k: Kit, ground: Ground) {
  k.off(0.3, 5.4, 0.3, PLANK, X, 26.5, Z);
  k.deco(0.8, 0.2, 0.8, GOLD, X, 31.7, Z);
  k.deco(0.5, 0.5, 0.5, GOLD, X, 31.9, Z, { ry: 0.785 });
  POLES.forEach(([x, z, h], j) => {
    const foot = ground(x, z);
    const top: P3 = [x, foot + h, z];
    k.off(0.22, h + 0.3, 0.22, PLANK, x, foot, z);
    k.deco(0.6, 0.12, 0.6, RED, x, foot + h + 0.3, z);
    for (let i = 0; i < 3; i++) k.deco(0.26, 0.12, 0.26, i % 2 ? GOLD : RED, x, foot + 1 + i * 0.5, z);
    const line = sagging(TOP, top, 13, 2.2);
    for (let i = 0; i < 13; i++) {
      rod(k, line[i], line[i + 1], 0.05, TIMBER);
      if (i) lantern(k, line[i], PAPER[(i + j) % 5], 1.3 + (i % 3) * 0.3, i);
    }
    k.lamps.push({ x: x + (X - x) * 0.25, y: foot + h - 1, z: z + (Z - z) * 0.25, i: 20, night: true });
  });
}

/** Two carp swim over the way up, on a line of their own. */
function carpLine(k: Kit, ground: Ground) {
  const west: P3 = [POLES[0][0], ground(POLES[0][0], POLES[0][1]) + POLES[0][2], POLES[0][1]];
  const east: P3 = [POLES[1][0], ground(POLES[1][0], POLES[1][1]) + POLES[1][2], POLES[1][1]];
  const line = sagging(west, east, 10, 0.7);
  for (let i = 0; i < 10; i++) rod(k, line[i], line[i + 1], 0.06, TIMBER);
  for (const [i, facing, body, fins] of [
    [3, 1, '#ff7a3c', '#ffb35a'],
    [7, -1, '#ff5f6a', '#ffa3a0'],
  ] as const) {
    const [x, y, z] = line[i];
    carp(k, [x, y - 1.35, z], facing, body, fins);
    for (const side of both) k.deco(0.04, 0.7, 0.04, TIMBER, x + side * 0.8, y - 0.65, z);
  }
  for (const i of [1, 5, 9]) lantern(k, line[i], PAPER[i % 5], 1.1, i);
}

/**
 * Paper screens in front, taller than anybody, with a light behind each: something to be behind, and to be seen
 * against.
 */
function screens(k: Kit, ground: Ground) {
  for (const [x, z, turn, ink] of [
    [-271.2, -127.3, 0, TEAL],
    [-267.2, -130.2, 1, RED],
    [-282.2, -125.6, 0, NAVY],
    [-290, -134.5, 1, RED],
    [-290, -147, 1, TEAL],
    [-264.6, -141.5, 1, NAVY],
  ] as const) {
    const y = Math.min(ground(x - 1, z), ground(x + 1, z), ground(x, z));
    k.placed(x, y, z, turn, () => {
      for (let i = 0; i < 3; i++) {
        const u = -1.05 + i * 1.05;
        k.off(1, 2.1, 0.12, '#ffdf9e', u, 0.25, 0, { glow: true });
        for (const side of both) k.deco(0.07, 2.35, 0.16, TIMBER, u + side * 0.5, 0.1, 0);
        for (const h of [0.2, 0.85, 1.55, 2.3]) k.deco(1, 0.06, 0.15, TIMBER, u, h, 0);
      }
      k.off(3.3, 0.12, 0.3, TIMBER, 0, 0.1, 0);
      // What is painted on it: bamboo, or a hill and the moon.
      for (const side of both) {
        if (ink === NAVY) {
          k.deco(0.62, 0.62, 0.02, WHITE, 0.95, 1.55, side * 0.075);
          k.deco(1.5, 0.5, 0.02, ink, -0.5, 0.4, side * 0.075);
          k.deco(0.8, 0.4, 0.02, ink, -0.55, 0.85, side * 0.075);
        } else {
          for (const u of [-1.1, -0.75, 0.6]) {
            k.deco(0.09, 1.7, 0.02, ink, u, 0.35, side * 0.075, { rz: 0.05 });
            for (const v of [1, 1.45, 1.8]) k.deco(0.4, 0.09, 0.02, ink, u + 0.18, v, side * 0.078, { rz: 0.5 });
          }
        }
      }
    });
  }
}

/** A pattern in petals at the foot of the stairs. */
function petals(k: Kit) {
  for (let ring = 0; ring < 4; ring++) {
    const round = 8 + ring * 4;
    const r = 0.35 + ring * 0.42;
    const c = [GOLD, RED, PINK, CREAM][ring];
    for (let i = 0; i < round; i++) {
      const angle = (i * 6.2832) / round;
      k.deco(0.34, 0.03, 0.2, c, X + Math.cos(angle) * r, 14.5, Z + 15.4 + Math.sin(angle) * r, { ry: -angle });
    }
  }
  dish(k, X, 14.52, Z + 15.4, 1.6);
}

/** A way of them up to it. */
function trail(k: Kit, rnd: Chance, ground: Ground) {
  for (let i = 0; i < 46; i++) {
    const u = rnd();
    const z = -124.6 + u * 14;
    const x = X + rnd(-1.6, 1.6) + u * u * 6;
    k.deco(0.16, 0.025, 0.12, [GOLD, RED, PINK][i % 3], x, ground(x, z), z, { ry: i });
  }
}

/** Flowers on a string, across the front of every step. */
function garlands(k: Kit) {
  for (const [y, r] of TIERS) {
    for (const side of both) {
      const flowers = Math.round((r - 2.4) / 0.32);
      for (let i = 0; i < flowers; i++) {
        const u = i / (flowers - 1);
        k.deco(
          0.22,
          0.2,
          0.16,
          [GOLD, AMBER, '#fff3dc'][i % 3],
          X + side * (2.5 + u * (r - 2.7)),
          y - 0.35 - 0.8 * u * (1 - u),
          Z + r + 0.08,
        );
      }
    }
  }
}

/** The gong, which is what all of them were waiting for. */
function gongFrame(k: Kit) {
  k.placed(GONG[0], GONG[1], GONG[2], 0, () => {
    for (const side of both) {
      k.off(0.24, 3.1, 0.3, RED, side * 1.35, 0, 0);
      k.off(0.5, 0.25, 0.9, INK, side * 1.35, 0, 0);
    }
    k.off(3.5, 0.26, 0.36, RED, 0, 2.95, 0);
    for (const side of both) k.deco(0.5, 0.2, 0.4, GOLD, side * 1.75, 3.1, 0, { rz: side * 0.35 });
    k.deco(1.2, 0.3, 1.2, STONE, 1.9, 0, 0.9);
    k.deco(0.12, 1.1, 0.12, PLANK, 1.9, 0.3, 0.9, { rz: 0.4 });
    k.deco(0.36, 0.36, 0.36, CREAM, 1.7, 1.25, 0.9, { rz: 0.4 });
  });
}

function build(k: Kit, ground: Ground) {
  const rnd = chance(101);
  dishes(k);
  templeLights(k);
  mast(k, ground);
  carpLine(k, ground);
  screens(k, ground);
  petals(k);
  trail(k, rnd, ground);
  garlands(k);
  gongFrame(k);
}

export const lamps: State = {
  id: 'lamps',
  at: [X, 17, Z],
  r: 31.5,
  build,
  on(d) {
    if (d.weather === 'storm') return 0;
    if (d.weather === 'rain') return 0.4;
    if (d.hour === 'night') return 3;
    return d.hour === 'dusk' ? 2 : 0.8;
  },
  finds: [
    [X + 2.4, 22, Z + 3.7, ['goldRifle', 'goldMachine', 'goldSniper']],
    [-286, 14.5, -127.4, ['smoke', 'grenades', 'smock']],
    [-265.6, 14.5, -146, ['smoke', 'tent', 'radar']],
  ],
  answers: [{ at: [GONG[0], GONG[1] + 1.7, GONG[2]], r: 1.5, sound: gong, lasts: 5 }],
  draw(r, t, since, [ex, , ez], shine) {
    const rung = since(0);
    const near = Math.hypot(ex - X, ez - Z) < 60;
    // The gong itself, which swings for a while after.
    r.push()
      .move(GONG[0], GONG[1] + 2.85, GONG[2])
      .rx(rung < 5 ? Math.sin(rung * 5) * 0.35 * (1 - rung / 5) : Math.sin(t * 0.8) * 0.02);
    for (const side of both) r.box(0.05, 0.4, 0.05, CREAM, side * 0.45, -0.1, 0);
    r.box(1.7, 1.7, 0.12, '#c8892e', 0, -1.15, 0)
      .box(2.1, 1.1, 0.11, '#c8892e', 0, -1.15, 0)
      .box(1.1, 2.1, 0.11, '#c8892e', 0, -1.15, 0)
      .box(1.2, 1.2, 0.18, '#e0a63e', 0, -1.15, 0)
      .box(0.56, 0.56, 0.3, GOLD, 0, -1.15, 0)
      .pop();
    // Up they go, a few more of them whenever it is struck, and away over the sea.
    shine(true);
    for (let i = 0; i < 34; i++) {
      const u = (t * (0.016 + 0.008 * ((i * 0.618) % 1)) + i * 0.0797) % 1;
      const a = i * 2.4;
      const w = 2 + u * 17;
      const s = (0.9 + 0.5 * ((i * 0.37) % 1)) * Math.min(1, u * 14, (1 - u) * 6);
      if (s < 0.05) continue;
      const x = X + Math.cos(a) * w * 0.7 - u * 20 + Math.sin(t * 0.4 + i) * 0.8;
      const y = 23 + u * 52;
      const z = Z + Math.sin(a) * w + u * 9;
      r.push()
        .move(x, y, z)
        .ry(a)
        .scale(s)
        .box(0.95, 1.15, 0.95, PAPER[i % 5], 0, 0, 0)
        .box(0.72, 0.24, 0.72, '#ffe9b8', 0, 0.66, 0)
        .box(0.6, 0.16, 0.6, HOT, 0, -0.6, 0);
      r.pop();
    }
    // Every wick near enough to be seen to flicker.
    if (near) {
      for (let i = 0; i < 26; i++) {
        const [y, q] = TIERS[i % 3];
        const a = Math.floor(t * 5 + i * 1.7) * 2.4 + i;
        const u = Math.max(-1, Math.min(1, Math.sin(a) * 1.3)) * (q - 0.4);
        const side = i % 4;
        const x = side < 2 ? X + u : X + (side === 2 ? 1 : -1) * (q - 0.32);
        const z = side < 2 ? Z + (side ? 1 : -1) * (q - 0.32) : Z + u;
        r.push()
          .move(x, y + 0.55 + ((t * 0.9 + i * 0.3) % 1) * 0.9, z)
          .box(0.05, 0.05, 0.05, AMBER)
          .pop();
      }
    }
    shine(false);
  },
};
