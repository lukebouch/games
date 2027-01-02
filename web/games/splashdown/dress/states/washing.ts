// Washing day at Stilt Town. All of the town's washing is out at once: sheets across the walks to go from one to the
// next behind, and lines from every roof to the mast in the middle, which can be climbed, and one of them ridden down
// to the beach.
import type { Kit } from '../../../../engine/kit.ts';
import {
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
  rod,
  type P3,
} from '../../visitors/models/parts.ts';
import { chance, type Chance, LINEN, type State } from '../state.ts';
import { froth, hanging, shade, strung, type Hung } from '../shapes.ts';
import { flap, gurgle, wail } from '../sounds.ts';

/** The decks, the walk down the middle and where the mast stands, beside it. */
const DECK = 0.9;
const X = -95;
const MAST: P3 = [-93.35, DECK, 227.4];
const NEST = 8.6;
const TUB: P3 = [-101.6, DECK, 225];
const PEG = '#c98d4b';

/** Two pegs `w` apart. */
const pegged = (g: Hung, w: number) => {
  for (const side of both) g(0.05, 0.16, PEG, (side * w) / 2, -0.06, 0, {});
};
const shirt = (g: Hung, c: string, stripe?: string, k = 1) => {
  g(0.82 * k, 0.95 * k, c);
  for (const side of both) g(0.3 * k, 0.62 * k, c, side * 0.55 * k, 0.02, 0, { tilt: side * 0.5 });
  if (stripe) {
    for (let i = 0; i < 3; i++) g(0.84 * k, 0.09 * k, stripe, 0, (0.24 + i * 0.24) * k, 0, { rx: 0 });
  }
  g(0.26 * k, 0.09 * k, shade(c, -0.25), 0, 0, 0.02);
  pegged(g, 0.6 * k);
};
const johns = (g: Hung, c: string) => {
  g(0.74, 0.8, c);
  for (const side of both) {
    g(0.3, 1.15, c, side * 0.21, 0.78, 0, { tilt: side * 0.05 });
    g(0.32, 0.1, CREAM, side * 0.24, 1.86);
    g(0.26, 0.7, c, side * 0.48, 0.02, 0, { tilt: side * 0.4 });
  }
  for (let i = 0; i < 4; i++) g(0.07, 0.07, CREAM, 0, 0.12 + i * 0.17, 0.03);
  g(0.42, 0.34, shade(c, -0.14), 0, 0.72, -0.03);
  pegged(g, 0.5);
};
const sock = (g: Hung, c: string, band: string, u: number) => {
  g(0.22, 0.62, c, u);
  g(0.4, 0.2, c, u + 0.09, 0.6);
  g(0.23, 0.12, band, u, 0.04, 0.005);
  g(0.13, 0.2, band, u + 0.25, 0.6, 0.005);
  g(0.05, 0.14, PEG, u, -0.06);
};
const trousers = (g: Hung, c: string) => {
  g(0.7, 0.36, c);
  for (const side of both) g(0.31, 1, c, side * 0.19, 0.34, 0, { tilt: side * 0.04 });
  g(0.72, 0.09, TIMBER, 0, 0.02, 0.005);
  g(0.1, 0.1, GOLD, 0, 0.015, 0.02);
  pegged(g, 0.5);
};
const bloomers = (g: Hung) => {
  g(1.25, 0.55, WHITE);
  for (const side of both) {
    g(0.6, 0.55, WHITE, side * 0.33, 0.5);
    g(0.66, 0.1, PINK, side * 0.33, 1.02);
  }
  for (let i = 0; i < 7; i++) g(0.13, 0.13, RED, -0.48 + (i % 4) * 0.32, 0.16 + (i & 1) * 0.36, 0.02);
  pegged(g, 1);
};
const towel = (g: Hung, c: string, stripe: string) => {
  g(0.8, 1.3, c);
  for (const d of [0.12, 0.98]) g(0.82, 0.14, stripe, 0, d, 0.005);
  pegged(g, 0.6);
};
/** Whoever this is for has eight arms. */
const jumper = (g: Hung) => {
  g(1.5, 1.35, '#7a57b8');
  g(0.5, 0.16, '#5e3f96', 0, 0, 0.02);
  for (let i = 0; i < 4; i++) g(1.52, 0.12, i % 2 ? GOLD : PINK, 0, 0.3 + i * 0.27, 0.005);
  for (let i = 0; i < 4; i++) {
    for (const side of both) {
      g(0.24, 1, '#7a57b8', side * (0.98 + 0.05 * i), 0.02 + i * 0.3, 0, { tilt: side * (1.15 - i * 0.24) });
      g(0.27, 0.13, GOLD, side * (1.4 - i * 0.06), 0.3 + i * 0.42, 0.005, { tilt: side * (1.15 - i * 0.24) });
    }
  }
  pegged(g, 1.2);
};
const cape = (g: Hung) => {
  g(0.7, 0.2, RED);
  g(0.95, 0.75, RED, 0, 0.18);
  g(1.2, 0.7, shade(RED, -0.08), 0, 0.9);
  g(0.42, 0.42, GOLD, 0, 0.55, 0.04, { rz: Math.PI / 4 });
  pegged(g, 0.5);
};

type Sheet = {
  width: number;
  /** Whether it hangs along the x axis, and not the z axis. */
  across: boolean;
  /** How high the line is. */
  line: number;
  colour: string;
  pattern?: 'stripes' | 'spots' | 'check';
  height?: number;
};
/** A sheet to go through and be behind. Nobody sees through it, robots included. */
function sheet(k: Kit, x: number, z: number, { width, across, line, colour, pattern, height = 2.15 }: Sheet) {
  const hang = hanging(k, [x, line, z], across ? 0 : Math.PI / 2, 0.05);
  const strips = Math.max(3, Math.round(width / 0.42));
  const each = width / strips;
  for (let i = 0; i < strips; i++) {
    const along = -width / 2 + (i + 0.5) * each;
    const fold = i % 2 ? 0.05 : -0.05;
    const own = pattern === 'stripes' && i % 2 ? RED : pattern === 'check' && i % 2 ? '#bcd8ee' : colour;
    hang(each + 0.03, height - (i % 3) * 0.05, i % 2 ? own : shade(own, -0.05), along, 0, fold);
    if (pattern === 'check') {
      for (let j = 0; j < 3; j++)
        hang(each + 0.03, 0.3, i % 2 ? '#8db8de' : '#bcd8ee', along, 0.25 + j * 0.65, fold + 0.004);
    }
    if (pattern === 'spots') hang(0.24, 0.24, i % 2 ? SKY : TEAL, along, 0.3 + ((i * 7) % 5) * 0.34, fold + 0.03);
  }
  for (let i = 0; i <= 3; i++) hang(0.05, 0.17, PEG, -width / 2 + 0.1 + (i * (width - 0.2)) / 3, -0.07, 0);
  // Cloth is too thin to be made out by what robots look through, so what hides people is as thick as they are.
  if (across) k.veil(width, height, 0.85, colour, x, line - height, z, { hide: true });
  else k.veil(0.85, height, width, colour, x, line - height, z, { hide: true });
}

const pole = (k: Kit, x: number, z: number, top: number, from = -2) => {
  k.off(0.16, top - from, 0.16, PLANK, x, from, z);
  k.deco(0.26, 0.1, 0.26, RED, x, top, z);
};

const LINE = DECK + 2.32;
const ROOFS: readonly (readonly [to: P3, sag: number])[] = [
  [[-98.2, 4.55, 219.4], 0.5],
  [[-82.9, 4.7, 223.4], 0.7],
  [[-77.3, 4.7, 234.6], 0.9],
  [[-91.4, 4.7, 239.9], 0.6],
  [[-107.6, 4.6, 219.2], 0.9],
  [[-90.4, 4.7, 221.4], 0.3],
];
const WASH: ((g: Hung) => void)[] = [
  g => shirt(g, WHITE, NAVY),
  g => johns(g, RED),
  g => trousers(g, SKY),
  g => towel(g, GOLD, RED),
  g => shirt(g, TEAL),
  g => bloomers(g),
  g => {
    sock(g, GOLD, RED, -0.35);
    sock(g, TEAL, GOLD, 0.25);
  },
  g => shirt(g, WHITE, RED),
  g => trousers(g, '#8a5a3c'),
  g => cape(g),
  g => towel(g, SKY, WHITE),
  g => shirt(g, GOLD),
  g => johns(g, '#f3e3c4'),
];
// Somebody has washed a red sock with the whites. They get pinker the nearer to it they hung.
const PINKS = ['#fdf8ee', '#fbe6e4', '#f9d2d6', '#f7bac6', '#f59fb3', '#f283a0'];

/** Sheets across the walk and beside it, one after another from the beach to the far house. */
function walkSheets(k: Kit) {
  (
    [
      [209.2, LINEN, 'stripes'],
      [212.6, LINEN, undefined],
      [229.4, '#bfe0f2', 'spots'],
      [235.4, LINEN, 'check'],
      [238.2, '#ffe39a', undefined],
    ] as const
  ).forEach(([z, c, how]) => {
    for (const side of both) pole(k, X + side * 1.45, z, LINE + 0.1);
    rod(k, [X - 1.45, LINE, z], [X + 1.45, LINE, z], 0.05, CREAM);
    sheet(k, X, z, { width: 2.5, across: true, line: LINE, colour: c, pattern: how });
  });
}

/** Down one side of the walk, where the shore looks in. The gap is where the walk to the west comes in. */
function shoreSheets(k: Kit) {
  (
    [
      [216.6, 2.1, '#f4b8c4', undefined],
      [231.6, 3, LINEN, 'stripes'],
    ] as const
  ).forEach(([z, w, c, how]) =>
    sheet(k, X + 1.42, z, { width: w, across: false, line: LINE, colour: c, pattern: how }),
  );
  rod(k, [X + 1.42, LINE, 214.9], [X + 1.42, LINE, 218.4], 0.05, CREAM);
  for (const z of [214.9, 218.4]) pole(k, X + 1.42, z, LINE + 0.1, 0);
  rod(k, [X + 1.45, LINE, 229.4], [X + 1.45, LINE, 233.6], 0.05, CREAM);
}

/** The walks to the west and the east, crossways. */
function crossSheets(k: Kit) {
  for (const [x, z, c, how] of [
    [-105.9, 214, '#ffe39a', 'spots'],
    [-88.4, 230, LINEN, undefined],
    [-82.6, 230, '#f4b8c4', 'check'],
  ] as const) {
    for (const side of both) pole(k, x, z + side * 1.15, LINE + 0.1);
    rod(k, [x, LINE, z - 1.15], [x, LINE, z + 1.15], 0.05, CREAM);
    sheet(k, x, z, { width: 2, across: false, line: LINE, colour: c, pattern: how });
  }
}

/** The mast, with somewhere to stand at the top of it, and a line from there to every roof. */
function mast(k: Kit) {
  k.off(0.34, NEST + 3.9, 0.34, '#d9b98a', MAST[0], -2.4, MAST[2]);
  for (let y = 1.6; y < NEST - 0.4; y += 1.1) k.deco(0.37, 0.3, 0.37, RED, MAST[0], y, MAST[2]);
  k.box(2.2, 0.16, 2.2, PLANK, MAST[0] + 0.4, NEST - 0.16, MAST[2], {});
  for (const [dx, dz] of [
    [-0.6, -1],
    [-0.6, 1],
    [1.4, -1],
    [1.4, 1],
  ]) {
    k.deco(0.1, 0.9, 0.1, TIMBER, MAST[0] + dx, NEST, MAST[2] + dz);
    rod(k, [MAST[0], NEST - 1.3, MAST[2]], [MAST[0] + dx, NEST - 0.16, MAST[2] + dz], 0.09, TIMBER);
  }
  for (const dz of both) k.deco(2, 0.08, 0.08, TIMBER, MAST[0] + 0.4, NEST + 0.84, MAST[2] + dz);
  k.deco(0.42, 0.42, 0.42, GOLD, MAST[0], NEST + 1.5, MAST[2]);
  k.flag(MAST[0], NEST + 1.9, MAST[2], SKY);
  // Its ladder comes up from the walk, on the side away from the way through.
  k.ladder(MAST[0] - 0.72 + 0.02, MAST[2], DECK, NEST, 'w', TIMBER);
}

/** A line from the mast to every roof, with the wash on it. */
function roofLines(k: Kit, rnd: Chance) {
  let n = 0;
  for (const [to, sag] of ROOFS) {
    const from: P3 = [MAST[0], NEST + 1.3, MAST[2]];
    const s = strung(k, from, to, sag);
    const many = Math.max(1, Math.floor((s.long - 3) / 2.15));
    for (let i = 0; i < many; i++) {
      WASH[n++ % WASH.length](hanging(k, s.at((2.3 + i * 2.15 + rnd(0, 0.3)) / s.long), s.turn, 0.07, 1.35));
    }
  }
}

/** The whites, and the sock at the end of them. */
function pinkRow(k: Kit) {
  const row = strung(k, [-108.4, 4.3, 212.6], [-96.5, 4.55, 218.2], 0.35);
  PINKS.forEach((c, i) => {
    shirt(hanging(k, row.at(0.1 + i * 0.145), row.turn), c, undefined, 1.15);
  });
  sock(hanging(k, row.at(0.95), row.turn), RED, '#b3271f', 0);
}

/** Sheets on poles in the shallows, for whoever comes by water. */
function shallows(k: Kit) {
  (
    [
      [-113.2, 226.6, 4],
      [-110.4, 231.4, 4],
      [-112.6, 236.4, 4],
    ] as const
  ).forEach(([x0, z, many], j) => {
    for (let i = 0; i <= many; i += 2) pole(k, x0 + i * 2.75, z, 2.95);
    if (many % 2) pole(k, x0 + many * 2.75, z, 2.95);
    rod(k, [x0, 2.8, z], [x0 + many * 2.75, 2.8, z], 0.05, CREAM);
    for (let i = 0; i < many; i++)
      sheet(k, x0 + 1.375 + i * 2.75, z, {
        width: 2.35,
        across: true,
        line: 2.78,
        colour: [LINEN, '#bfe0f2', '#f4b8c4', '#ffe39a'][(i + j) % 4],
        pattern: (['stripes', undefined, 'spots', 'check'] as const)[(i * 3 + j) % 4],
        height: 2.6,
      });
  });
}

/** Quilts put out to dry on every roof. */
function quilts(k: Kit) {
  for (const [x, z, turn, across, c] of [
    [-100.8, 222, 0, 5, [RED, CREAM, GOLD]],
    [-89.2, 218, 2, 4, [SKY, WHITE, PINK]],
    [-92, 243.5, 2, 6, [CREAM, TEAL, WHITE, GOLD]],
    [-112, 219.5, 2, 4, [WHITE, SKY]],
    [-108, 208.5, 0, 5, [GOLD, PINK, WHITE, TEAL]],
    [-75, 235.5, 2, 6, [PINK, CREAM, RED, SKY]],
    [-79, 224.5, 0, 5, [WHITE, RED]],
  ] as const) {
    const s = turn ? 1 : -1;
    const left = x + s * 1.2 - across * 0.4;
    const ridge = z + s * 1.5;
    for (let i = 0; i < across; i++) {
      for (const e of both) {
        for (let j = 0; j < 4; j++) {
          const top = 3.6 + j * 0.4 + 0.42;
          const out = 3.3 - j * 0.8;
          const cloth = c[(i + j) % c.length];
          const hem = c[(i + j + 1) % c.length];
          const along = left + (i + 0.5) * 0.8;
          if (!j && i % 2)
            k.deco(0.8, 0.5, 0.05, hem, along, top - 0.46, ridge + e * (out + 0.04), { breeze: [0.5, 0] });
          k.deco(0.8, 0.05, j < 3 ? 0.84 : 0.9, cloth, along, top, ridge + e * (out - (j < 3 ? 0.4 : 0.45)));
          if (j) k.deco(0.8, 0.42, 0.05, hem, along, top - 0.38, ridge + e * (out + 0.02));
        }
      }
    }
  }
}

/** The big jumper has a line to itself, over the water, where it shows from the beach. */
function bigJumper(k: Kit) {
  const big = strung(k, [-84.6, 4.6, 215.2], [-79.5, 4.3, 204.2], 0.3);
  jumper(hanging(k, big.at(0.42), big.turn));
  bloomers(hanging(k, big.at(0.8), big.turn));
}

const SUDS = ['#ffffff', '#eef8ff', '#e2f1fb', '#fdf0f6'];
/** The tub it is all being done in, on the first house's deck, with more suds than it can hold. */
function tub(k: Kit, rnd: Chance) {
  const [tx, ty, tz] = TUB;
  k.off(1.7, 0.75, 1.1, PLANK, tx, ty, tz);
  k.off(1.2, 0.75, 1.55, PLANK, tx, ty, tz);
  for (const y of [0.14, 0.52]) {
    k.deco(1.76, 0.09, 1.16, '#8d97a8', tx, ty + y, tz);
    k.deco(1.26, 0.09, 1.61, '#8d97a8', tx, ty + y, tz);
  }
  froth(k, [tx, ty + 0.72, tz], { r: 0.95, tall: 0.62, n: 34, colours: SUDS }, rnd);
  froth(k, [tx + 1, ty + 0.05, tz + 0.75], { r: 0.7, tall: 0.2, n: 14, colours: SUDS.slice(0, 3) }, rnd);
  k.deco(0.6, 0.95, 0.08, PLANK, tx - 0.35, ty + 0.55, tz + 0.55, { rx: -0.35 });
  for (let i = 0; i < 6; i++)
    k.deco(0.46, 0.05, 0.05, '#c9d3dc', tx - 0.35, ty + 0.72 + i * 0.1, tz + 0.63 - i * 0.035, { rx: -0.35 });
}

/** Two baskets of what is still to be hung. */
function baskets(k: Kit) {
  for (const [x, z, c] of [
    [-103.6, 225.4, SKY],
    [-91.9, 215.2, GOLD],
  ] as const) {
    k.off(0.95, 0.42, 0.7, '#d6a868', x, DECK, z);
    for (let i = 0; i < 3; i++) k.deco(1, 0.05, 0.75, '#b98a4e', x, DECK + 0.08 + i * 0.13, z);
    for (let i = 0; i < 6; i++)
      k.deco(
        0.4,
        0.22,
        0.34,
        [c, WHITE, PINK, WHITE, TEAL, CREAM][i],
        x + ((i % 3) - 1) * 0.26,
        DECK + 0.36 + (i > 2 ? 0.1 : 0),
        z + (i > 2 ? 0.14 : -0.14),
        { ry: i },
      );
  }
}

/** Down from the mast to the hill behind the town, along the longest line of all. */
function zip(k: Kit) {
  k.mark('zip', MAST[0] + 1.1, NEST, MAST[2], { to: [-101, 4, 176] });
  k.off(0.2, 3.4, 0.2, PLANK, -101.2, 3.4, 175.4);
}

function build(k: Kit) {
  const rnd = chance(4711);
  walkSheets(k);
  shoreSheets(k);
  crossSheets(k);
  mast(k);
  roofLines(k, rnd);
  pinkRow(k);
  shallows(k);
  quilts(k);
  bigJumper(k);
  tub(k, rnd);
  baskets(k);
  zip(k);
}

export const washing: State = {
  id: 'washing',
  on(d) {
    if (d.weather === 'snow' || d.weather === 'rain' || d.weather === 'storm') return 0;
    return d.season === 'winter' ? 0.2 : 1;
  },
  at: [-93, 1, 222],
  r: 47,
  build,
  finds: [
    [-98.6, DECK, 225.4, ['smock', 'smock', 'boots']],
    [MAST[0] + 1, NEST, MAST[2] - 0.7, ['sniper', 'climbers', 'hook'], 'up'],
    [-90.5, DECK, 214.9, ['smock', 'grenades', 'bush']],
  ],
  answers: [
    { at: [TUB[0], TUB[1] + 0.8, TUB[2]], r: 1.5, sound: gurgle, lasts: 2 },
    { at: [-91, 2.2, 224.6], r: 1.4, sound: wail, lasts: 3 },
  ],
  hums: [
    { at: [-95, 3, 212], every: [1.4, 3.6], far: 26, sound: flap },
    { at: [-95, 4, 231], every: [1.2, 3.8], far: 28, sound: flap },
    { at: TUB, every: [2.5, 5], far: 16, loud: 0.6, sound: gurgle },
  ],
  draw(r, t, since) {
    const [tx, ty, tz] = TUB;
    const burst = since(0);
    // Bubbles from the tub, and a great many of them once it has been hit.
    const many = burst < 3 ? 26 : 9;
    for (let i = 0; i < many; i++) {
      const u = burst < 3 ? burst / 3 : (t * 0.13 + i * 0.111) % 1;
      const a = i * 2.4;
      const s = (0.1 + 0.05 * (i % 4)) * (u > 0.9 ? (1 - u) * 10 : Math.min(1, u * 8));
      const wide = burst < 3 ? 2.6 : 1.3;
      r.push()
        .move(
          tx + Math.cos(a + u * 3) * (0.3 + u * wide),
          ty + 1.1 + u * (3 + (i % 5) * 0.5),
          tz + Math.sin(a + u * 3) * (0.3 + u * wide),
        )
        .ry(a + t)
        .rx(0.6)
        .box(s, s, s, i % 3 ? '#e6f6ff' : '#ffd9ec')
        .pop();
    }
    ghost(r, t, since(1));
  },
};

/** One of the sheets on the far deck isn't one. */
function ghost(r: Parameters<NonNullable<State['draw']>>[0], t: number, since: number) {
  const up = since < 2.4 ? Math.sin((since / 2.4) * Math.PI) : 0;
  const spin = since < 2.4 ? since * 5 * up : 0;
  r.push()
    .move(-91, 1.02 + 0.16 * Math.sin(t * 1.3) + up * 2.2, 224.6)
    .ry(-2.3 + 0.25 * Math.sin(t * 0.7) + spin);
  for (let i = 0; i < 5; i++) {
    const w = 0.11 * Math.sin(t * 2.6 + i * 1.4) * (1 + up);
    r.box(
      0.3,
      1.5 - (i % 2) * 0.12,
      0.62 + 0.06 * (i % 2),
      i % 2 ? '#fbf7f0' : '#ece7de',
      (i - 2) * 0.24,
      0.95,
      w * 0.5,
    );
    r.box(0.26, 0.24, 0.5, i % 2 ? '#fbf7f0' : '#ece7de', (i - 2) * 0.25, 0.14 + 0.05 * Math.sin(t * 3 + i), w);
  }
  r.box(1, 0.36, 0.6, '#fbf7f0', 0, 1.78, 0).box(0.66, 0.2, 0.48, '#fbf7f0', 0, 2.02, 0);
  for (const side of both) {
    r.box(0.17, up ? 0.3 : 0.24, 0.05, INK, side * 0.2, 1.68, 0.33);
    r.push()
      .move(side * 0.66, 1.25, 0.05)
      .rz(side * (0.5 + 0.9 * up + 0.12 * Math.sin(t * 2)))
      .box(0.34, 0.62, 0.3, '#f3eee5', 0, -0.16, 0)
      .pop();
  }
  r.pop();
}
