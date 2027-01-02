// A castle of snow round the igloo on Thunder Peaks, turned out of buckets by somebody who had been told to stay
// indoors. It has walls to walk along, snowmen to guard it, and a line down off the tallest tower but one.
import type { Kit } from '../../../../engine/kit.ts';
import { word } from '../../../../engine/pieces/parts.ts';
import {
  CREAM,
  GOLD,
  GAY,
  INK,
  PINK,
  PLANK,
  RED,
  SKY,
  TEAL,
  TIMBER,
  WHITE,
  both,
  disc,
  pennants,
  rod,
  turned,
  type P3,
} from '../../visitors/models/parts.ts';
import type { Ground, State } from '../state.ts';
import { clank, flump } from '../sounds.ts';

const SNOW = '#f8fcff';
const PACK = '#e6f0f8';
const BLUE = '#cfe2f1';
const ICE = '#8fd0ee';
/** The middles of its walls, how high it is to walk along them, and how thick they are. */
const W = -196.2;
const E = -184.6;
const N = -132.9;
const S = -119.6;
const WALK = 27.8;
const THICK = 1.5;
/** Its towers, by where each is and how high its floor is. The third has the line down. */
const TOWERS: readonly (readonly [x: number, z: number, y: number])[] = [
  [W, N, 30],
  [E, N, 33.2],
  [E, S, 30],
  [W, S, 29.4],
];
const [towerX, towerZ, towerY] = TOWERS[2];
const DOWN: P3 = [-152, 11.5, -112];
/** Kept clear when the trees on Thunder Peaks are planted, even for days without the castle. */
export const winterLine = [
  { x: towerX, y: towerY, z: towerZ },
  { x: DOWN[0], y: DOWN[1], z: DOWN[2] },
] as const;
const GUARDS: readonly P3[] = [
  [-192.6, 25, -116.9],
  [-187.6, 24.5, -116.9],
];

/** Nothing more settles on what has been patted flat. */
const packed = (k: Kit, from: number) => {
  for (const b of k.boxes.slice(from)) {
    if (b.c === SNOW || b.c === PACK || b.c === BLUE) b.top = SNOW;
  }
};
type Corner = readonly [x: number, z: number];

/**
 * Blocks along a wall from a to b, in courses, each a little in or out of line. It is walked along on top, behind a row
 * of teeth, but where it is `bare`.
 */
function wall(
  k: Kit,
  [x0, z0]: Corner,
  [x1, z1]: Corner,
  out: 1 | -1,
  foot: number,
  { gap, bare }: { gap?: readonly [number, number]; bare?: readonly [number, number] } = {},
) {
  const along = z0 === z1;
  const a0 = along ? x0 : z0;
  const a1 = along ? x1 : z1;
  const at = along ? z0 : x0;
  const put = (a: number, b: number, y0: number, y1: number, shift: number, c: string) => {
    const half = THICK / 2;
    if (along) k.span(a, y0, at - half + shift, b, y1, at + half + shift, c);
    else k.span(at - half + shift, y0, a, at + half + shift, y1, b, c);
  };
  const runs: [number, number, number][] = gap
    ? [
        [a0, gap[0], foot],
        [gap[1], a1, foot],
        [gap[0], gap[1], WALK - 0.55],
      ]
    : [[a0, a1, foot]];
  for (const [a, b, from] of runs) {
    let y = WALK;
    let row = 0;
    while (y > from + 0.01) {
      const low = Math.max(from, y - 0.7);
      const blocks = Math.max(1, Math.round((b - a) / 1.5));
      for (let i = 0; i < blocks; i++)
        put(
          a + ((b - a) * i) / blocks,
          a + ((b - a) * (i + 1)) / blocks,
          low,
          y,
          (((i * 7 + row * 5) % 3) - 1) * 0.035,
          [SNOW, PACK, SNOW, BLUE][(i + row * 2) % 4],
        );
      y = low;
      row++;
    }
  }
  const teeth = Math.floor((a1 - a0) / 1.25);
  for (let i = 0; i < teeth; i++) {
    const a = a0 + ((i + 0.5) * (a1 - a0)) / teeth;
    const outer = at + out * (THICK / 2 - 0.2);
    if (bare && a > bare[0] && a < bare[1]) continue;
    if (along) k.off(0.72, 0.75, 0.4, i % 2 ? SNOW : PACK, a, WALK, outer);
    else k.off(0.4, 0.75, 0.72, i % 2 ? SNOW : PACK, outer, WALK, a);
  }
}

/** What comes out of a bucket if it is tapped: narrower at the top, with a rim, and teeth round that. */
function tower(k: Kit, x: number, z: number, y: number, foot: number) {
  const height = y - foot;
  for (const [up, radius, c] of [
    [0, 1.95, BLUE],
    [0.34, 1.85, PACK],
    [0.67, 1.75, SNOW],
  ] as const)
    disc(k, x, foot + height * up, z, radius, height / 3, c, {});
  disc(k, x, y - 0.55, z, 1.98, 0.3, SNOW, { deco: true });
  // Its teeth, with a gap at the top of the ladder.
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const s = x < -190 ? 1 : -1;
    if (Math.cos(a) * s > 0.9) continue;
    k.off(0.55, 0.8, 0.55, i % 2 ? SNOW : PACK, x + Math.cos(a) * 1.55, y, z + Math.sin(a) * 1.55);
  }
  // Panes of ice, with a light on behind each.
  for (const side of both) {
    k.deco(0.5, 0.95, 0.12, ICE, x, y - 2, z + side * 1.78, { glow: true });
    k.deco(0.12, 0.95, 0.5, ICE, x + side * 1.78, y - 2, z, { glow: true });
    k.deco(0.7, 0.14, 0.16, BLUE, x, y - 2.12, z + side * 1.8);
    k.deco(0.16, 0.14, 0.7, BLUE, x + side * 1.8, y - 2.12, z);
  }
}

/** One of the guard: a colander, a scarf and a broom, held properly. */
function guard(k: Kit, [x, y, z]: P3, scarf: string, side: number) {
  k.placed(x, y, z, 0, () => {
    const first = k.boxes.length;
    k.off(1.15, 0.95, 1.15, SNOW, 0, 0, 0);
    k.off(0.92, 0.78, 0.92, SNOW, 0, 0.9, 0);
    k.off(0.66, 0.6, 0.66, SNOW, 0, 1.64, 0);
    packed(k, first);
    k.deco(0.12, 0.12, 0.42, '#ff8a2e', 0, 1.86, 0.48);
    for (const side of both) {
      k.deco(0.1, 0.11, 0.04, INK, side * 0.15, 2.02, 0.34);
      k.deco(0.26, 0.05, 0.05, INK, side * 0.16, 2.14, 0.34, { rz: side * -0.3 });
    }
    for (let i = 0; i < 3; i++) k.deco(0.1, 0.1, 0.05, INK, 0, 1.02 + i * 0.22, 0.47);
    k.deco(0.96, 0.2, 0.96, scarf, 0, 1.56, 0);
    k.deco(0.22, 0.62, 0.08, scarf, -0.3, 1.02, 0.5);
    disc(k, 0, 2.14, 0, 0.5, 0.14, '#9aa0ac', { deco: true });
    disc(k, 0, 2.26, 0, 0.36, 0.26, '#b4bac6', { deco: true });
    for (const side of both) k.deco(0.2, 0.06, 0.3, '#9aa0ac', side * 0.56, 2.2, 0);
    for (let i = 0; i < 6; i++) k.deco(0.05, 0.05, 0.03, INK, -0.25 + i * 0.1, 2.36 - (i % 2) * 0.08, 0.37);
    rod(k, [side * 0.42, 1.3, 0.1], [side * 0.95, 1.35, 0.35], 0.08, TIMBER);
    k.deco(0.08, 2.7, 0.08, PLANK, side * 0.95, 0, 0.38);
    k.deco(0.5, 0.6, 0.18, '#d9b24c', side * 0.95, 2.6, 0.38);
    k.deco(0.3, 0.1, 0.2, RED, side * 0.95, 2.62, 0.38);
  });
}

/** The middle of the way in, in the south wall. */
const GATE_X = -190;

/** The walls and the towers, all of it snow. */
function ramparts(k: Kit) {
  const first = k.boxes.length;
  wall(k, [W, N], [E, N], -1, 24.6);
  wall(k, [W, S], [E, S], 1, 23, { gap: [GATE_X - 1.25, GATE_X + 1.25] });
  wall(k, [W, N], [W, S], -1, 24.6, { bare: [-128, -124] });
  wall(k, [E, N], [E, S], 1, 21.4, { gap: [-127.6, -125.4] });
  for (const [x, z, y] of TOWERS) tower(k, x, z, y, 21.2);
  // A cliff comes close behind it, with a drift up from there to the wall, so whoever built it has forgotten one side.
  k.box(0.7, 0.75, 3.4, SNOW, W - 1.05, 26.45, -126, {});
  k.box(0.5, 0.35, 2.2, PACK, W - 1.55, 26.45, -126, {});
  packed(k, first);
}

/** Up onto the walls from inside, and from there up the towers. */
function ladders(k: Kit, ground: Ground) {
  k.ladder(-193.2, N + THICK / 2 + 0.02, 25, WALK, 's', PLANK);
  k.ladder(-187.2, S - THICK / 2 - 0.02, ground(-187.2, S - 1.2), WALK, 'n', PLANK);
  TOWERS.forEach(([x, z, y]) => {
    const s = x < -190 ? 1 : -1;
    k.ladder(x + s * 1.98, z, WALK, y + 0.04, s > 0 ? 'e' : 'w', RED);
  });
}

/** The gate: skis crossed over it, a wreath of mittens, and rules. */
function gate(k: Kit) {
  for (const side of both) {
    rod(
      k,
      [GATE_X - side * 1.5, WALK + 0.2, S + 0.85],
      [GATE_X + side * 1.3, WALK + 2.5, S + 0.85],
      0.2,
      side > 0 ? RED : TEAL,
      {},
      0.07,
    );
    k.deco(0.3, 0.2, 0.09, GOLD, GATE_X, WALK + 1.25, S + 0.9);
    k.lamps.push({ x: GATE_X + side * 2, y: WALK - 0.4, z: S + 1.4, i: 9, night: true });
    k.deco(0.34, 0.5, 0.34, '#ffd98a', GATE_X + side * 1.75, WALK - 1.15, S + 1, { glow: true });
    k.deco(0.42, 0.08, 0.42, INK, GATE_X + side * 1.75, WALK - 0.65, S + 1);
  }
  k.deco(2.7, 0.62, 0.08, PLANK, GATE_X, WALK - 0.62, S + 0.86);
  word(k, 'NO GROWN UPS', GATE_X, WALK - 0.27, S + 0.93, 0.05, CREAM);
}

/** Flags, as far as there were any: a sock, a tea towel, a pair of long johns. */
function flags(k: Kit) {
  const [poleX, poleZ, poleY] = TOWERS[1];
  k.off(0.12, 4.2, 0.12, PLANK, poleX, poleY, poleZ);
  k.deco(1.9, 1.15, 0.05, RED, poleX + 1, poleY + 2.95, poleZ, { breeze: 0.6 });
  k.deco(0.5, 0.5, 0.06, WHITE, poleX + 1, poleY + 3.27, poleZ, { breeze: 0.6, rz: 0.785 });
  k.deco(0.26, 0.26, 0.26, GOLD, poleX, poleY + 4.2, poleZ);
  for (const [i, c] of [
    [0, TEAL],
    [2, PINK],
    [3, GOLD],
  ] as const) {
    const [x, z, y] = TOWERS[i];
    k.off(0.1, 2.6, 0.1, PLANK, x - 0.9, y, z - 0.9);
    k.deco(0.36, 0.95, 0.05, c, x - 0.68, y + 1.6, z - 0.9, { breeze: 0.6 });
    k.deco(0.75, 0.32, 0.05, c, x - 0.48, y + 1.5, z - 0.9, { breeze: 0.7 });
    k.deco(0.38, 0.14, 0.06, WHITE, x - 0.68, y + 2.4, z - 0.9, { breeze: 0.4 });
  }
  pennants(k, [W + 1.2, 31, N], [E - 1.2, 32.6, N], 1, 0.9);
  pennants(k, [E, 32, N + 1.6], [E, 31.2, S - 1.6], 0.9, 0.9);
}

/** What it was made with, which nobody has taken in, */
function bucket(k: Kit, ground: Ground) {
  const bucketX = -180.6;
  const bucketZ = -118.4;
  const bucketY = ground(bucketX, bucketZ) - 0.2;
  turned(
    k,
    bucketX,
    bucketY,
    bucketZ,
    [
      [0.98, 0.4, SKY],
      [1.1, 0.7, SKY],
      [1.24, 0.7, SKY],
      [1.38, 0.18, '#2f6fc4'],
    ],
    SKY,
  );
  disc(k, bucketX, bucketY + 1.96, bucketZ, 1.12, 0.1, SNOW, { deco: true });
  k.deco(0.9, 0.7, 0.06, GOLD, bucketX, bucketY + 0.75, bucketZ + 1.17, { rz: 0.785 });
  for (const side of both)
    rod(k, [bucketX + side * 1.4, bucketY + 1.9, bucketZ], [bucketX + side * 1.1, bucketY + 2.9, bucketZ], 0.12, WHITE);
  rod(k, [bucketX - 1.1, bucketY + 2.9, bucketZ], [bucketX + 1.1, bucketY + 2.9, bucketZ], 0.12, WHITE);
}

/** And a spade, stuck in the ground. */
function spade(k: Kit, ground: Ground) {
  const spadeX = -198.6;
  const spadeZ = -118.2;
  const spadeY = ground(spadeX, spadeZ);
  k.off(0.95, 1.2, 0.16, RED, spadeX, spadeY - 0.5, spadeZ);
  k.deco(1.05, 0.7, 0.2, RED, spadeX, spadeY + 0.1, spadeZ);
  k.off(0.22, 1.9, 0.22, PLANK, spadeX, spadeY + 0.7, spadeZ);
  k.off(0.85, 0.2, 0.24, RED, spadeX, spadeY + 2.55, spadeZ);
}

/** Ammunition, piled as cannon balls are. */
function snowballs(k: Kit, ground: Ground) {
  const first = k.boxes.length;
  for (const [x, z] of [
    [-194, -121.8],
    [-186.5, -131],
    [-194.2, -130.4],
  ] as const) {
    const y = ground(x, z);
    for (const [row, l] of [
      [3, 0],
      [2, 1],
      [1, 2],
    ] as const) {
      for (let i = 0; i < row; i++) {
        for (let j = 0; j < row; j++)
          k.off(
            0.42,
            0.42,
            0.42,
            (i + j) % 2 ? SNOW : BLUE,
            x + (i - (row - 1) / 2) * 0.46,
            y + l * 0.38,
            z + (j - (row - 1) / 2) * 0.46,
          );
      }
    }
  }
  packed(k, first);
}

/** The line down, and where it comes in. */
function zip(k: Kit) {
  k.off(0.16, 2.9, 0.16, RED, towerX - 0.5, towerY, towerZ - 0.5);
  k.off(0.16, 3, 0.16, RED, DOWN[0] + 0.5, DOWN[1], DOWN[2] + 0.5);
  k.deco(0.7, 0.7, 0.05, GAY[0], DOWN[0] + 0.5, DOWN[1] + 2, DOWN[2] + 0.6, { rz: 0.785 });
  k.mark('zip', towerX, towerY, towerZ, { to: [...DOWN] });
}

function build(k: Kit, ground: Ground) {
  ramparts(k);
  ladders(k, ground);
  gate(k);
  GUARDS.forEach((g, i) => guard(k, [g[0], ground(g[0], g[2]), g[2]], i ? TEAL : RED, i ? 1 : -1));
  flags(k);
  bucket(k, ground);
  spade(k, ground);
  snowballs(k, ground);
  zip(k);
}

export const castle: State = {
  id: 'castle',
  at: [-190, 25, -126],
  r: 39,
  build,
  on: d => (d.season === 'winter' ? (d.white ?? 0) + 0.8 : 0),
  finds: [
    [TOWERS[1][0] + 0.3, TOWERS[1][2] + 0.05, TOWERS[1][1] + 0.7, ['sniper', 'goldSniper', 'climbers'], 'up'],
    [-194.6, 25, -126.5, ['smock', 'tent', 'smoke']],
    [-186.6, 25, -122.2, ['grenades', 'boots', 'hook']],
  ],
  answers: GUARDS.map(([x, y, z]) => ({ at: [x, y + 1.7, z] as P3, r: 1.2, sound: clank, lasts: 1.2 })),
  hums: [{ at: [-190, 28, -126], every: [6, 14], far: 26, loud: 0.5, sound: flump }],
  draw(r, t, since) {
    // Whichever of the guard is hit has his helmet rung for him, and birds to show for it.
    GUARDS.forEach(([x, y, z], i) => {
      const s = since(i);
      if (s < 1.2) {
        for (let j = 0; j < 4; j++) {
          const a = s * 7 + j * 1.571;
          r.push()
            .move(x + Math.cos(a) * 0.75, y + 2.75 + Math.sin(s * 9 + j) * 0.08, z + Math.sin(a) * 0.75)
            .ry(-a)
            .box(0.18, 0.18, 0.05, GOLD)
            .rz(0.785)
            .box(0.18, 0.18, 0.05, GOLD)
            .pop();
        }
      }
    });
    // Loose snow blows off the tops of the walls.
    for (let i = 0; i < 22; i++) {
      const u = (t * 0.22 + i * 0.137) % 1;
      const side = i % 4;
      const v = (i * 0.618) % 1;
      const x = side < 2 ? W + (E - W) * v : side === 2 ? W : E;
      const z = side < 2 ? (side ? S : N) : N + (S - N) * v;
      const s = 0.13 * Math.min(1, u * 8, (1 - u) * 3);
      r.push()
        .move(x + u * 3.4, 28.5 + Math.sin(u * 5 + i) * 0.5 - u * 0.8, z + u * 1.2)
        .ry(i + u * 4)
        .box(s, s, s, WHITE)
        .pop();
    }
  },
};
