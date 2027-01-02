// The keeper of Lighthouse Point has had a lot of long evenings, and the lighthouse has a hat and scarf. One end of the
// scarf hangs down to the grass, and can be climbed.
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
  columns,
  rod,
  sagging,
  type P3,
} from '../../visitors/models/parts.ts';
import { shade } from '../shapes.ts';
import type { State } from '../state.ts';
import { bleat } from '../sounds.ts';

const GROUND = 8.5;
const X = 289;
const Z = 19;
const WALL = 3.8;
const WOOL = [RED, CREAM, TEAL, GOLD] as const;
/**
 * Where the scarf goes round, between two rows of windows, how thick it is, and how far north of the middle of the west
 * side the long end hangs.
 */
const LOW = 8.3;
const HIGH = 10;
const THICK = 0.42;
const END = -2.45;
const WIDE = 1.7;
/** The foot and the top of the part that goes round. */
const FOOT = GROUND + LOW;
const TOP = GROUND + HIGH;
/** What was left over, and the sheep it came off. */
const BALL: P3 = [279.2, GROUND, 13.6];
const SHEEP: readonly P3[] = [
  [282.4, GROUND, 24.2],
  [283.8, GROUND, 26.2],
];

/** A length of knitting along one side of the tower, its ribs standing out: `first` is the colour of its first stripe. */
function knit(
  k: Kit,
  along: 'x' | 'z',
  [from, to]: readonly [number, number],
  at: number,
  face: 1 | -1,
  first: number,
) {
  const n = Math.round(Math.abs(to - from) / 0.95);
  const w = (to - from) / n;
  for (let i = 0; i < n; i++) {
    const a = from + i * w;
    const c = WOOL[(first + i) % 4];
    const out = THICK - (i % 2) * 0.04;
    const lo = Math.min(at, at + face * out);
    const hi = Math.max(at, at + face * out);
    if (along === 'x') k.span(a, FOOT, lo, a + w, TOP, hi, c, { off: true });
    else k.span(lo, FOOT, a, hi, TOP, a + w, c, { off: true });
    for (const u of [0.3, 0.7]) {
      for (let v = FOOT + 0.08; v < TOP - 0.2; v += 0.34) {
        for (const s of both) {
          const p = at + face * (out + 0.02);
          const q = a + w * u + s * 0.085;
          if (along === 'x') k.deco(0.13, 0.28, 0.06, shade(c, -0.12), q, v, p, { rz: s * 0.5 });
          else k.deco(0.06, 0.28, 0.13, shade(c, -0.12), p, v, q, { rx: -s * 0.5 });
        }
      }
    }
  }
}
function tassels(k: Kit, x: number, y: number, z: number, along: 'x' | 'z', w: number) {
  for (let i = 0; i < 6; i++) {
    const u = -w / 2 + ((i + 0.5) * w) / 6;
    k.deco(
      along === 'x' ? 0.15 : 0.2,
      0.7,
      along === 'x' ? 0.2 : 0.15,
      WOOL[i % 4],
      x + (along === 'x' ? u : 0),
      y - 0.7,
      z + (along === 'z' ? u : 0),
      { breeze: [0.6, 0.1] },
    );
  }
}
function round(k: Kit) {
  const out = WALL + THICK;
  knit(k, 'x', [X - out, X + out], Z - WALL, -1, 0);
  knit(k, 'x', [X - out, X + out], Z + WALL, 1, 1);
  knit(k, 'z', [Z - WALL, Z + WALL], X - WALL, -1, 2);
  knit(k, 'z', [Z - WALL, Z + WALL], X + WALL, 1, 3);
}
/** The long end comes up from the grass, under the part that goes round, and in over the wall at the top. */
function longEnd(k: Kit) {
  const x = X - WALL;
  const z = Z + END;
  const lengths = 14;
  const long = 13.15 / lengths;
  for (let i = 0; i < lengths; i++) {
    const c = WOOL[(i + 1) % 4];
    const over = GROUND + i * long > TOP - 0.6 || GROUND + (i + 1) * long < FOOT + 0.3 ? 0 : THICK;
    k.span(
      x - THICK - over - 0.06,
      GROUND + i * long,
      z - WIDE / 2,
      x - over,
      GROUND + (i + 1) * long,
      z + WIDE / 2,
      c,
      { off: true },
    );
    for (let j = 0; j < 5; j++) {
      for (const s of both) {
        for (const v of [0.1, 0.5])
          k.deco(
            0.05,
            0.3,
            0.12,
            shade(c, -0.12),
            x - THICK - over - 0.08,
            GROUND + i * long + v,
            z - WIDE / 2 + 0.17 + j * 0.34 + s * 0.08,
            { rx: -s * 0.5 },
          );
      }
    }
  }
  k.ladder(x - THICK * 2 - 0.05, z, GROUND, GROUND + 13.2, 'w', shade(CREAM, -0.08));
  k.box(1.3, 0.2, WIDE, WOOL[3], x + 0.1, GROUND + 13.1, z);
  k.deco(0.42, 1, WIDE, WOOL[0], x + 0.55, GROUND + 12.1, z);
  tassels(k, x + 0.62, GROUND + 12.15, z, 'z', WIDE);
  // Where it lies on the grass, and there is a good deal of it.
  let bx = x - THICK - 0.1;
  for (let i = 0; i < 4; i++) {
    k.box(0.95, 0.24, WIDE, WOOL[(4 - i) % 4], bx - 0.45, GROUND, z - i * 0.12);
    bx -= 0.95;
  }
  for (let i = 0; i < 6; i++)
    k.deco(0.5, 0.12, 0.15, WOOL[i % 4], bx - 0.2, GROUND + 0.04, z - 0.4 - WIDE / 2 + 0.15 + i * 0.28);
}
/** The short end, on the south, is thrown over its shoulder. */
function shortEnd(k: Kit) {
  const sx = X + 2.55;
  for (let i = 0; i < 5; i++) {
    const c = WOOL[(i + 2) % 4];
    k.off(WIDE, 1, THICK, c, sx, TOP - 0.4 - (i + 1) * 0.95, Z + WALL + THICK * (i ? 1.3 : 1.5));
    for (let j = 0; j < 5; j++) {
      for (const s of both) {
        for (const v of [0.12, 0.52])
          k.deco(
            0.12,
            0.3,
            0.05,
            shade(c, -0.12),
            sx - WIDE / 2 + 0.17 + j * 0.34 + s * 0.08,
            TOP - 0.4 - (i + 1) * 0.95 + v,
            Z + WALL + THICK * (i ? 1.8 : 2) + 0.02,
            { rz: s * 0.5 },
          );
      }
    }
  }
  tassels(k, sx, TOP - 0.4 - 4.75, Z + WALL + THICK * 1.3, 'x', WIDE);
}
/** Snowflakes all round the hat, as well as wool allows. */
function snowflakes(k: Kit, y: number) {
  for (let i = -1; i < 2; i++) {
    for (const s of both) {
      for (const t of [0, 0.785, 1.571, 2.356]) {
        k.deco(0.6, 0.09, 0.08, WHITE, X + i * 1.05, y, Z + s * (i ? 1.65 : 2.07), { rz: t });
        k.deco(0.08, 0.09, 0.6, WHITE, X + s * (i ? 1.65 : 2.07), y, Z + i * 1.05, { rx: t });
      }
    }
  }
}
function hat(k: Kit) {
  // Over the lamp, which still shines out from under it.
  const y = 22.35;
  for (let i = 0; i < 9; i++) {
    for (const s of both) {
      const u = -2.24 + i * 0.56;
      const c = i % 2 ? CREAM : '#e9dcc0';
      const t = i % 2 ? 0.5 : 0.42;
      k.deco(0.56, 1.15, t, c, X + u, y, Z + s * 2.25);
      k.deco(t, 1.15, 0.56, c, X + s * 2.25, y, Z + u);
    }
  }
  k.off(4.6, 1.05, 4.6, CREAM, X, y + 0.05, Z);
  let top = y + 1.05;
  (
    [
      [2.1, 0.55, RED],
      [2.1, 0.32, WHITE],
      [2.05, 0.95, NAVY],
      [1.98, 0.32, WHITE],
      [1.85, 0.6, RED],
      [1.6, 0.55, RED],
      [1.25, 0.45, RED],
      [0.8, 0.35, RED],
    ] as const
  ).forEach(([r, h, c]) => {
    for (const [a, b] of [
      [1.56, 1.56],
      [2, 1],
      [1, 2],
    ])
      k.off(r * a, h, r * b, c, X, top, Z);
    top += h;
  });
  snowflakes(k, y + 2.35);
  for (const [w, h, dy] of [
    [1.7, 1.2, 0.2],
    [1.2, 1.7, -0.05],
  ]) {
    k.off(w, h, w, CREAM, X, top + dy, Z);
    k.deco(w * 1.18, h * 0.62, w * 0.6, WHITE, X, top + dy + h * 0.19, Z);
    k.deco(w * 0.6, h * 0.62, w * 1.18, WHITE, X, top + dy + h * 0.19, Z);
  }
}
function wool(k: Kit) {
  const [x, y, z] = BALL;
  const r = 1.75;
  const s = 0.5;
  // Wound a different way in every place, as it is round something that is round.
  for (let j = 0; j < 7; j++) {
    const v = -1.5 + j * s;
    const q = Math.sqrt(Math.max(0.2, r * r - v * v));
    columns(
      k,
      r,
      s,
      (a, b) => (a * a + b * b < q * q ? [j % 2 ? RED : '#cf3d33', y + j * s, y + (j + 1) * s] : null),
      { off: true, panel: { x0: x - r, y0: y, z0: z - r, x1: x + r, y1: y + 3.5, z1: z + r } },
      x,
      z,
    );
  }
  for (let i = 0; i < 15; i++) {
    const a = i * 0.42;
    for (const [tilt, way] of [
      [0.7, 1],
      [-0.5, -1],
    ])
      k.deco(
        0.75,
        0.13,
        0.13,
        i % 2 ? '#f06a5e' : '#ee5a4e',
        x + Math.cos(a) * r * 1.0,
        y + 1.75 + Math.sin(a * way) * tilt,
        z + Math.sin(a) * r * 1.0,
        { ry: -a + Math.PI / 2, rz: tilt * way * 0.5 },
      );
  }
  // Two needles, that would do for oars.
  rod(k, [x - 2.6, y + 0.25, z - 1.4], [x + 2.4, y + 4.9, z + 1.1], 0.24, '#e6c088');
  rod(k, [x + 2.5, y + 0.3, z - 1.2], [x - 2.3, y + 4.7, z + 1.3], 0.24, '#e6c088');
  k.deco(0.6, 0.6, 0.6, TEAL, x + 2.45, y + 4.75, z + 1.12);
  k.deco(0.6, 0.6, 0.6, GOLD, x - 2.35, y + 4.55, z + 1.32);
  const l = sagging([x + 1.2, y + 0.3, z + 1.3], [X - WALL - 4, GROUND + 0.15, Z + END - 0.5], 9, 0.1);
  for (let i = 0; i < 9; i++)
    rod(
      k,
      [l[i][0], GROUND + 0.05, l[i][2] + Math.sin(i * 1.4) * 0.35],
      [l[i + 1][0], GROUND + 0.05, l[i + 1][2] + Math.sin(i * 1.4 + 1.4) * 0.35],
      0.13,
      RED,
    );
}
/** The keeper's chair, where the keeper was until the wool ran out. */
function chair(k: Kit) {
  k.placed(281.6, GROUND, 15.4, 3, () => {
    k.box(0.9, 0.12, 0.8, PLANK, 0, 0.42, 0);
    k.off(0.9, 0.9, 0.1, PLANK, 0, 0.5, -0.36);
    for (const s of both) {
      k.off(0.08, 0.42, 0.08, TIMBER, s * 0.4, 0.05, 0.3);
      k.deco(0.1, 0.1, 1.2, TIMBER, s * 0.4, 0, 0);
      k.deco(0.08, 0.3, 0.08, TIMBER, s * 0.42, 0.54, 0.3);
      k.deco(0.1, 0.06, 0.75, TIMBER, s * 0.42, 0.82, 0);
    }
    k.deco(0.7, 0.14, 0.6, PINK, 0, 0.54, 0);
    k.deco(0.5, 0.05, 0.4, CREAM, 0.05, 0.68, 0.05, { ry: 0.3 });
  });
}
/** What is left of a sheep. `c` is its jumper, if it has been given one. */
function sheep(k: Kit, [x, y, z]: P3, turn: number, c?: string) {
  k.placed(x, y, z, turn, () => {
    const n = k.boxes.length;
    k.off(0.55, 0.5, 1.15, c ?? '#f3d9cf', 0, 0.5, 0);
    for (const s of both) {
      for (const d of both) k.deco(0.11, 0.52, 0.11, INK, s * 0.17, 0, d * 0.4);
    }
    k.boxes[n].voice = 'baa';
    k.deco(0.34, 0.4, 0.44, INK, 0, 0.88, 0.72);
    k.deco(0.42, 0.24, 0.32, CREAM, 0, 1.22, 0.62);
    for (const s of both) {
      k.deco(0.22, 0.09, 0.12, INK, s * 0.27, 1.12, 0.62, { rz: s * -0.4 });
      k.deco(0.06, 0.08, 0.04, WHITE, s * 0.1, 1.08, 0.95);
    }
    if (c) {
      k.deco(0.58, 0.12, 0.2, CREAM, 0, 0.7, 0.2);
      k.deco(0.58, 0.12, 0.2, CREAM, 0, 0.7, -0.25);
      k.deco(0.42, 0.34, 0.16, c, 0, 0.78, 0.55);
      for (const s of both) k.deco(0.17, 0.28, 0.17, c, s * 0.17, 0.28, 0.4);
    } else {
      for (const [a, b, d] of [
        [0.1, 0.99, 0.2],
        [-0.12, 0.98, -0.3],
        [0, 0.99, -0.05],
      ])
        k.deco(0.14, 0.05, 0.16, CREAM, a, b, d);
      k.deco(0.2, 0.22, 0.2, CREAM, 0, 0.75, -0.6);
    }
  });
}
export const scarf: State = {
  id: 'scarf',
  on: d => (d.season === 'winter' ? 2 : d.season === 'autumn' ? 0.35 : 0),
  at: [X, GROUND, Z],
  r: 19,
  build(k) {
    round(k);
    longEnd(k);
    shortEnd(k);
    hat(k);
    wool(k);
    chair(k);
    sheep(k, SHEEP[0], 1);
    sheep(k, SHEEP[1], 0, TEAL);
  },
  finds: [
    [X - 2, 20.5, Z + 1, ['sniper', 'hook', 'climbers']],
    [BALL[0] - 2.4, GROUND, BALL[2] + 1.6, ['smock', 'tent', 'boots']],
  ],
  answers: [
    { at: [SHEEP[0][0], GROUND + 0.9, SHEEP[0][2]], r: 1.1, sound: bleat, lasts: 0.8 },
    { at: [SHEEP[1][0], GROUND + 0.9, SHEEP[1][2]], r: 1.1, sound: bleat, lasts: 0.8 },
  ],
};
