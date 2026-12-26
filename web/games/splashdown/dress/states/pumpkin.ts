// The biggest pumpkin in the world, in the middle of the corn at Harvest Farm. It has been hollowed out: in at its
// mouth or its back door, up a ladder to look out over the corn from its lid, and there is a candle in it that shows
// for miles after dark.
import { cut, type Kit, type Rect } from '../../../../engine/kit.ts';
import { word } from '../../../../engine/pieces/parts.ts';
import {
  CREAM,
  GOLD,
  INK,
  NAVY,
  PLANK,
  RED,
  SKY,
  TIMBER,
  WHITE,
  both,
  fling,
  rod,
} from '../../visitors/models/parts.ts';
import { chance, type Chance, type State } from '../state.ts';
import { cackle } from '../sounds.ts';

const GROUND = 3.5;
const X = 8;
const Z = -6;
/**
 * It is made of upright blocks this wide, as a pumpkin is of ribs, the tallest in the middle: how high each stands by
 * how far out its middle is, in blocks. Those over the room inside are only its roof.
 */
const RIB = 1.15;
const TOP = GROUND + 5.45;
const TALL: readonly (readonly [out: number, tall: number])[] = [
  [1.7, 5.45],
  [2.3, 5.3],
  [2.6, 5.05],
  [3, 4.85],
  [3.6, 4.4],
];
const tall = (out: number) => TALL.find(([within]) => out < within)?.[1] ?? 3.95;
const SKIN = ['#f0832a', '#de6c18'];
const FLESH = '#ffc860';
const VINE = '#4f8a35';
const LEAF = '#5d9e3f';
/**
 * What has been cut out of its front, seen flat on, each way from the middle: a grin with teeth in it, wide enough to
 * walk in at, and two eyes.
 */
const FACE: readonly Rect[] = [
  [0, 0, 0.85, 2.05],
  [0.85, 0.75, 1.15, 1.5],
  [1.15, 1.15, 1.5, 2.05],
  [1.5, 0.95, 1.95, 1.75],
  [1.95, 1.3, 2.25, 2.5],
  [0.5, 2.75, 1.95, 3.1],
  [0.8, 3.1, 1.75, 3.45],
  [1.1, 3.45, 1.45, 3.8],
];
const FRONT: Rect[] = FACE.flatMap(([x0, y0, x1, y1]): Rect[] => [
  [x0, y0, x1, y1],
  [-x1, y0, -x0, y1],
]);
const BACK: Rect[] = [[-0.9, 0, 0.9, 2.05]];

/** Its ribs, the way in and the way out, and its roof over the room inside. */
function skin(k: Kit) {
  for (let i = -3.5; i < 4; i++) {
    for (let j = -3.5; j < 4; j++) {
      const out = Math.sqrt(i * i + j * j);
      const x = X + i * RIB;
      const z = Z + j * RIB;
      const colour = SKIN[(i + j) & 1];
      const top = tall(out);
      if (out > 4.1) continue;
      // The way out through the top is on the west, over the ladder.
      if (out < 3) {
        if (i !== -1.5 || Math.abs(j) > 1) {
          const thick = out < 2.3 ? 0.6 : 1;
          k.off(RIB, thick, RIB, colour, x, GROUND + top - thick, z);
        }
        continue;
      }
      const low = out > 3.6 ? 0.55 : 0.35;
      const side = Math.abs(j) > 3 ? 1.05 : RIB;
      if (Math.abs(j) < 3) {
        k.off(RIB, top - low, RIB, colour, x, GROUND + low, z);
        continue;
      }
      for (const [x0, y0, x1, y1] of cut([(i - 0.5) * RIB, low, (i + 0.5) * RIB, top], j > 0 ? FRONT : BACK))
        k.span(X + x0, GROUND + y0, z - side / 2, X + x1, GROUND + y1, z + side / 2, colour, {
          off: true,
          panel: {
            x0: x - RIB / 2,
            y0: GROUND + low,
            z0: z - side / 2,
            x1: x + RIB / 2,
            y1: GROUND + top,
            z1: z + side / 2,
          },
        });
    }
  }
}

/** It sits on a narrower foot, and swells out over that. */
function foot(k: Kit) {
  for (const [w, d, holes] of [
    [4.2, 7.9, [...FRONT, ...BACK]],
    [7.9, 4.2, []],
    [6.4, 6.4, [...FRONT, ...BACK]],
  ] as const) {
    for (const side of both) {
      if (w <= d) {
        for (const [x0, y0, x1, y1] of cut([-w / 2, 0, w / 2, 0.6], holes as Rect[]))
          k.span(
            X + x0,
            GROUND + y0,
            Z + side * (d / 2 - 0.45) - 0.45,
            X + x1,
            GROUND + y1,
            Z + side * (d / 2 - 0.45) + 0.45,
            SKIN[1],
            { off: true },
          );
      }
      if (w >= d) k.off(0.9, 0.6, d, SKIN[1], X + side * (w / 2 - 0.45), GROUND, Z);
    }
  }
  k.deco(6.4, 0.05, 6.4, '#f0a848', X, GROUND, Z);
}

/** Its flesh, round all that has been cut. The candle is behind it after dark. */
function flesh(k: Kit) {
  const fleshZ = Z + 3.5 * RIB + 0.4;
  for (const [x0, y0, x1, y1] of FRONT) {
    const w = x1 - x0;
    const h = y1 - y0;
    const x = X + (x0 + x1) / 2;
    const inner = (a: number, b: number) =>
      FRONT.some(hole => a > hole[0] && a < hole[2] && b > hole[1] && b < hole[3]);
    if (!inner((x0 + x1) / 2, y1 + 0.02)) k.deco(w, 0.1, 0.5, FLESH, x, GROUND + y1 - 0.06, fleshZ, { glow: true });
    if (y0 > 0 && !inner((x0 + x1) / 2, y0 - 0.02))
      k.deco(w, 0.1, 0.5, FLESH, x, GROUND + y0 - 0.04, fleshZ, { glow: true });
    for (const [edge, beyond] of [
      [x0, -0.02],
      [x1, 0.02],
    ]) {
      if (!inner(edge + beyond, (y0 + y1) / 2) && Math.abs(edge) > 0.01)
        k.deco(0.1, h, 0.5, FLESH, X + edge, GROUND + y0, fleshZ, { glow: true });
    }
  }
  for (const side of both) k.deco(0.12, 2.05, 0.6, FLESH, X + side * 0.88, GROUND, Z - 3.5 * RIB);
  k.deco(1.8, 0.12, 0.6, FLESH, X, GROUND + 1.99, Z - 3.5 * RIB);
}

/** The candle, and what is left of the inside, hanging about. */
function candle(k: Kit) {
  k.off(1.1, 0.3, 1.1, CREAM, X + 0.6, GROUND, Z);
  k.off(0.72, 1.25, 0.72, WHITE, X + 0.6, GROUND + 0.3, Z);
  for (const [a, b, h] of [
    [0.36, 0.1, 0.7],
    [-0.36, -0.12, 0.45],
    [0.08, 0.37, 0.85],
    [-0.1, -0.37, 0.55],
  ])
    k.deco(0.16, h, 0.16, WHITE, X + 0.6 + a, GROUND + 1.55 - h, Z + b);
  k.deco(0.07, 0.2, 0.07, '#3a2a20', X + 0.6, GROUND + 1.55, Z);
  k.lamps.push(
    { x: X + 0.6, y: GROUND + 2.6, z: Z, i: 34, night: true },
    { x: X, y: GROUND + 1.6, z: Z + 5.6, i: 12, night: true },
  );
}

/** Strings of its inside that were missed, with seeds on. */
function strings(k: Kit, rnd: Chance) {
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4;
    const r = 1.1 + 1.6 * rnd();
    const long = rnd(0.35, 1.1);
    const x = X + Math.cos(a) * r;
    const z = Z + Math.sin(a) * r;
    if (x < X - 0.6 && Math.abs(z - Z) < 1.4) continue;
    k.deco(0.06, long, 0.06, FLESH, x, TOP - 0.6 - long, z, { breeze: [0.4, 0] });
    k.deco(0.14, 0.22, 0.06, CREAM, x, TOP - 0.78 - long, z, { breeze: 0.4 });
  }
}

/** Bales to stand on, to see out of its eyes. */
function bales(k: Kit) {
  for (const side of both) {
    k.box(1.2, 1.15, 0.8, '#d9b24c', X + side * 1.75, GROUND, Z + 3);
    k.box(1, 0.6, 1, '#d9b24c', X + side * 2.4, GROUND, Z + 2.05);
    for (const y of [0.2, 0.8]) k.deco(1.23, 0.05, 0.83, '#a9803a', X + side * 1.75, GROUND + y, Z + 3);
  }
  k.ladder(X - 2.3, Z, GROUND, TOP, 'e', PLANK);
}

/** The lid, pushed over to one side, with its stalk. */
function lid(k: Kit) {
  const lidX = X + 0.85;
  const lidY = TOP;
  for (const [r, h, c] of [
    [1.7, 0.26, SKIN[1]],
    [1.35, 0.2, SKIN[0]],
    [0.8, 0.14, '#7c9a3a'],
  ] as const) {
    const y = lidY + (r === 1.7 ? 0 : r === 1.35 ? 0.26 : 0.46);
    k.box(r * 1.5, h, r * 1.5, c, lidX, y, Z, {});
    k.box(r * 2, h, r * 0.84, c, lidX, y, Z, {});
    k.box(r * 0.84, h, r * 2, c, lidX, y, Z, {});
  }
  k.off(0.62, 0.7, 0.62, VINE, lidX, lidY + 0.6, Z);
  k.off(0.5, 0.6, 0.5, VINE, lidX + 0.12, lidY + 1.3, Z + 0.05);
  k.off(0.42, 0.5, 0.42, LEAF, lidX + 0.34, lidY + 1.8, Z + 0.1);
  k.deco(0.7, 0.4, 0.46, VINE, lidX + 0.62, lidY + 2.1, Z + 0.12, { rz: 0.3 });
}

/** One arm of the vine, with its leaves and pumpkins that came to nothing. */
function vineArm(k: Kit, points: readonly (readonly [x: number, z: number])[], rnd: Chance, seed: number) {
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1];
    const [bx, bz] = points[i];
    const hop = i === 1 ? 1.1 : 0.42;
    rod(
      k,
      [X + ax, GROUND + (i === 1 ? 1.4 : 0.16), Z + az],
      [X + (ax + bx) / 2, GROUND + hop, Z + (az + bz) / 2],
      0.3,
      VINE,
    );
    rod(k, [X + (ax + bx) / 2, GROUND + hop, Z + (az + bz) / 2], [X + bx, GROUND + 0.16, Z + bz], 0.28, VINE);
    const up = 1.9 + 0.5 * rnd();
    const leafX = X + bx;
    const leafZ = Z + bz;
    k.deco(0.12, up, 0.12, VINE, leafX, GROUND, leafZ);
    for (const [w, d, dy] of [
      [1.7, 1.1, 0],
      [1.1, 1.7, 0.02],
      [0.7, 0.7, 0.1],
    ])
      k.veil(w, 0.14, d, dy ? '#74b84e' : LEAF, leafX, GROUND + up + dy, leafZ, {
        ry: seed + i,
        rx: 0.14,
        breeze: 0.5,
      });
    if (i % 2) {
      const px = X + bx + 0.9;
      const pz = Z + bz + 0.6;
      const r = 0.42 + 0.14 * rnd();
      k.deco(r * 2, r * 1.4, r * 1.5, SKIN[0], px, GROUND, pz);
      k.deco(r * 1.5, r * 1.4, r * 2, SKIN[1], px, GROUND, pz);
      k.deco(0.12, 0.2, 0.12, VINE, px, GROUND + r * 1.4, pz);
    }
  }
}

/** Its vine, right across the corn, with leaves to match, and the small ones it left no room for. */
function vine(k: Kit, rnd: Chance) {
  for (const [points, seed] of [
    [
      [
        [4.2, -1],
        [6.4, -2.6],
        [9, -2.2],
        [11.6, -4.4],
        [14.6, -4],
      ],
      1,
    ],
    [
      [
        [-3.9, 1.6],
        [-6, 3.2],
        [-8.8, 2.6],
        [-11.4, 4.6],
        [-13.6, 4],
      ],
      2,
    ],
    [
      [
        [-3.4, -2.8],
        [-5.4, -5],
        [-8.4, -4.6],
        [-10.6, -7.6],
      ],
      3,
    ],
    [
      [
        [2.6, 3.8],
        [5, 5.6],
        [8.2, 5],
        [10.4, 7.6],
      ],
      4,
    ],
  ] as const) {
    vineArm(k, points, rnd, seed);
  }
}

/** First prize, by a little way. */
function firstPrize(k: Kit) {
  const rosetteX = X - 2.88;
  const rosetteY = GROUND + 3.05;
  const rosetteZ = Z + 3.5;
  k.deco(0.95, 0.95, 0.1, SKY, rosetteX, rosetteY, rosetteZ);
  k.deco(0.95, 0.95, 0.09, NAVY, rosetteX, rosetteY, rosetteZ, { rz: Math.PI / 4 });
  k.deco(0.6, 0.6, 0.16, WHITE, rosetteX, rosetteY + 0.17, rosetteZ);
  word(k, '1', rosetteX, rosetteY + 0.47, rosetteZ + 0.1, 0.09, NAVY);
  for (const side of both)
    k.deco(0.26, 0.95, 0.05, SKY, rosetteX + side * 0.2, rosetteY - 0.75, rosetteZ, { rz: side * 0.18 });
}

/** Second prize, on a crate of its own. */
function secondPrize(k: Kit) {
  k.off(0.9, 0.55, 0.9, PLANK, X + 3.6, GROUND, Z + 4.7);
  k.deco(0.96, 0.06, 0.96, TIMBER, X + 3.6, GROUND + 0.55, Z + 4.7);
  k.deco(0.32, 0.22, 0.24, SKIN[0], X + 3.6, GROUND + 0.61, Z + 4.7);
  k.deco(0.24, 0.22, 0.32, SKIN[1], X + 3.6, GROUND + 0.61, Z + 4.7);
  k.deco(0.05, 0.09, 0.05, VINE, X + 3.6, GROUND + 0.83, Z + 4.7);
  k.deco(0.6, 0.26, 0.04, RED, X + 3.6, GROUND + 0.16, Z + 5.17);
  word(k, '2', X + 3.6, GROUND + 0.29, Z + 5.2, 0.035, WHITE);
}

/** Somebody has measured round it, and has run out of tape. */
function tape(k: Kit) {
  for (let i = 0; i < 4; i++)
    k.deco(0.04, 0.2, RIB, i % 2 ? GOLD : '#ffe08a', X + 4 * RIB + 0.02, GROUND + 2.3, Z + (i - 1.5) * RIB);
  for (const side of both) k.deco(0.04, 0.2, 1.1, GOLD, X + 3 * RIB + 0.03, GROUND + 2.3, Z + side * 2.86);
  for (let i = 0; i < 8; i++) k.deco(0.05, 0.1, 0.03, INK, X + 4 * RIB + 0.02, GROUND + 2.4, Z + ((i - 3.5) * RIB) / 2);
  k.deco(0.2, 0.2, 0.5, RED, X + 4 * RIB, GROUND + 2.3, Z + 2.5);
}

function build(k: Kit) {
  const rnd = chance(31);
  skin(k);
  foot(k);
  flesh(k);
  candle(k);
  strings(k, rnd);
  bales(k);
  lid(k);
  vine(k, rnd);
  firstPrize(k);
  secondPrize(k);
  tape(k);
}

export const pumpkin: State = {
  id: 'pumpkin',
  on: d => (d.season === 'autumn' ? 3 : 0),
  at: [X, GROUND + 2, Z],
  r: 17,
  build,
  finds: [
    [X - 0.6, GROUND, Z - 1.8, ['smoke', 'grenades', 'duck']],
    [X + 1.9, GROUND, Z - 1.1, ['blunderbuss', 'smock', 'bouncer']],
    [X - 1, GROUND + 5.45, Z + 2, ['sniper', 'radar', 'boots'], 'up'],
  ],
  answers: [{ at: [X, GROUND + 2.4, Z + 4.2], r: 2.6, sound: cackle, lasts: 1.6 }],
  draw(r, t, since) {
    const s = since(0);
    const wild = s < 1.6 ? 1 + 1.4 * (1 - s / 1.6) : 1;
    const f = 1 + 0.12 * Math.sin(t * 11) + 0.08 * Math.sin(t * 17.3);
    r.push()
      .move(X + 0.6, GROUND + 1.7, Z)
      .rz(0.08 * Math.sin(t * 5))
      .scale(wild)
      .up(0.3, 0.5 * f, 0.3, '#ff9a2e')
      .up(0.2, 0.72 * f, 0.2, '#ffd34d')
      .up(0.1, 0.4, 0.1, '#fff6d0', 0, 0.04, 0)
      .pop();
    if (s < 1.6) {
      for (let i = 0; i < 22; i++) {
        const [a, b, c] = fling(i, s, 7, 6);
        const k = 0.16 * (1 - s / 1.7);
        r.push()
          .move(X + a * 0.5, GROUND + 1.4 + b, Z + 4.6 + Math.abs(c))
          .ry(i + s * 9)
          .rx(s * 7 + i)
          .box(k * 0.7, k * 1.5, k * 0.4, i % 3 ? CREAM : FLESH)
          .pop();
      }
    }
  },
};
