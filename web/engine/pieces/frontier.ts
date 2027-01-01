// Paydirt, the false-fronted town of Gold Rush Gulch: its buildings, and what stands in and against them.
// A `look` changes colour and decoration, and what is solid is the same in every look, so twins across the gulch play
// alike, but for one thing:
// the office's strongroom is solid for the bank and the assay office and bars that let paint by for the sheriff and the
// store. Pair those like with like.
import { C, door, type Flags, FLOOR, type Kit, type Opening, type Side, win } from '../kit.ts';
import { chapel } from './frontier/chapel.ts';
import { front, posts, veranda } from './frontier/front.ts';
import { barberPole, bottles, counter, doors } from './frontier/furniture.ts';
import { office } from './frontier/office.ts';
import { CANDY, disc, RED, SACK, SKY } from './frontier/paint.ts';
import { saloon } from './frontier/saloon.ts';
import { BOARD, both, DARK, INK, IRON, TIMBER, WHITE, word } from './parts.ts';
import { choice, colour, gaps, num, openings, piece, upstairs, yes } from './piece.ts';

export { posts, veranda } from './frontier/front.ts';
export { poster, upright } from './frontier/furniture.ts';
export { IVORY, RED } from './frontier/paint.ts';

const WORDS = [
  'none',
  'BARBER',
  'GAZETTE',
  'DOC',
  'TELEGRAPH',
  'LIVERY',
  'SMITHY',
  'BATHS',
  'STORE',
  'HOTEL',
  'SALOON',
  'BANK',
  'SHERIFF',
  'ASSAY',
  'DEPOT',
] as const;

type Shop = {
  w: number;
  d: number;
  storeys: number;
  walls: string;
  trim: string;
  sign: string;
  porch: boolean;
  stair: Side | 'any';
  gaps: [Side, number, number][];
  n: Opening[];
  e: Opening[];
  s: Opening[];
  west: Opening[];
  upN: Opening[] | null;
  upE: Opening[] | null;
  upS: Opening[] | null;
  upWest: Opening[] | null;
};
const windowsOver = (below: Opening[]) => below.map(([at]) => win(at));
/** What a shop's openings upstairs are said to be. A balcony wants a door onto it. */
function shopUpstairs(v: Shop) {
  const up: Partial<Record<Side, Opening[]>> = {};
  if (v.upN) up.n = v.upN;
  if (v.upE) up.e = v.upE;
  if (v.upS) up.s = v.upS;
  else if (v.storeys > 1 && v.porch) up.s = [door(), ...both.filter(() => v.w >= 8).map(i => win(i * (v.w / 2 - 1.7)))];
  if (v.upWest) up.w = v.upWest;
  return up;
}
function shop(k: Kit, v: Shop) {
  const two = v.storeys > 1;
  const up = shopUpstairs(v);
  k.house(0, 0, v.w, v.d, {
    fl: v.storeys,
    r: 'flat',
    c: v.walls,
    n: v.n,
    e: v.e,
    s: v.s,
    w: v.west,
    up,
    stair: v.stair === 'any' ? undefined : v.stair,
    gaps: v.gaps,
    inner: false,
    deck: BOARD,
  });
  for (let f = 0; f < v.storeys; f++) k.lamp(0, f * FLOOR + (two && !f ? 2.6 : 2.5), 0, 5);
  const floors = [
    { s: v.s, e: v.e, w: v.west },
    { s: windowsOver(v.s), e: windowsOver(v.e), w: windowsOver(v.west), ...up },
  ].slice(0, v.storeys);
  front(k, { w: v.w, d: v.d, top: 1.8, c: v.walls, trim: v.trim, text: v.sign, floors, gaps: v.gaps });
  if (v.porch) {
    veranda(k, v.w, v.d / 2, 2, two ? 2.8 : 2.7, posts(v.w, v.s), v.trim, two, v.sign);
    if (!two && v.sign === 'BARBER') barberPole(k, v.w / 2 - 0.27, v.d / 2 + 1.76);
  }
}

/**
 * Any ordinary lot on Main Street. Its roof is somewhere to shoot from: over the shoulders of the false front, and
 * hidden behind its panel.
 */
piece(
  'Buildings',
  'ground',
  'Frontier shop',
  {
    w: num(10, 6, 16, 0.5),
    d: num(8, 6, 12, 0.5),
    storeys: num(1, 1, 2, 1),
    walls: colour('#a8e0c4'),
    trim: colour(WHITE),
    sign: choice('none', ...WORDS),
    porch: yes(),
    stair: choice<Side | 'any'>('any', 'any', 'n', 'e', 'w'),
    gaps: gaps(),
    n: openings(),
    e: openings(win()),
    s: openings(door(-2), win(1.4, 2)),
    west: openings(win()),
    upN: upstairs(),
    upE: upstairs(),
    upS: upstairs(),
    upWest: upstairs(),
  },
  shop,
);

/** The Lucky Horseshoe, and across the gulch the hotel: the tallest fronts in town, with a balcony over the hill. */
piece(
  'Buildings',
  'ground',
  'Saloon',
  { look: choice('saloon', 'saloon', 'hotel'), walls: colour('#f4a58c'), trim: colour(WHITE), gaps: gaps() },
  saloon,
);

/** The bank, assay office, sheriff's office and general store share a strongroom.
 * Centre a ladder shaft at local (0, -1) and turn it half a turn from the building
 * so the rungs come up on the open door's side of the hole. */
piece(
  'Buildings',
  'ground',
  'Frontier office',
  {
    look: choice('bank', 'bank', 'assay', 'sheriff', 'store'),
    walls: colour('#f6dc8a'),
    trim: colour(WHITE),
    gaps: gaps(),
  },
  office,
);

/**
 * The church that closes one end of the street and the stage depot that closes the other. The tower is the tallest
 * perch in town, and its bell rings when paint hits it.
 */
piece(
  'Buildings',
  'ground',
  'Chapel',
  { look: choice('church', 'church', 'depot'), walls: colour(WHITE), roof: colour('#6f8fb0') },
  chapel,
);

/** A lettered board, read from both sides. Hung, it sways and creaks. */
piece(
  'Building parts',
  'ground',
  'Shop sign',
  { text: choice('SALOON', ...WORDS.slice(1)), c: colour(INK), board: colour(WHITE), hung: yes(false) },
  (k, v) => {
    const size = 0.16;
    const w = (4 * v.text.length + 2) * size;
    const f: Flags = v.hung ? { breeze: 0.4 } : {};
    k.deco(w + 0.12, 7 * size + 0.12, 0.06, v.c, 0, -0.06, 0, v.hung ? { ...f, voice: 'creak' } : f);
    k.deco(w, 7 * size, 0.1, v.board, 0, 0, 0, f);
    for (const s of both) {
      word(k, v.text, 0, 3.5 * size, s * 0.05, size, v.c, s, f);
      if (v.hung) k.deco(0.04, 0.5, 0.04, C.ink, s * (w / 2 - 0.2), 7 * size, 0);
    }
  },
  3.3,
);
/**
 * Flags on a line that sags, `l` from end to end along x, for across a street; or a week's washing, left out. Its ends
 * are at the height it stands.
 */
piece(
  'Building parts',
  'ground',
  'Bunting',
  { l: num(12, 3, 30), look: choice('flags', 'flags', 'washing', 'long johns') },
  (k, { l, look }) => {
    const wash = look !== 'flags';
    const suit = look === 'long johns';
    const n = suit ? 2 * Math.floor(l / 2) + 1 : Math.max(2, Math.round(l / (wash ? 0.9 : 0.62)));
    // Leave bare cord at the supports, with extra room for long washing lines tied into trees.
    const ties = Math.min(wash ? 2 : 1, Math.floor(n / 5));
    const sag = (i: number) => (wash ? 0.12 : 0.05) * l * (((2 * i) / n - 1) ** 2 - 1);
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) * l) / n - l / 2;
      const y = (sag(i) + sag(i + 1)) / 2;
      const dy = sag(i + 1) - sag(i);
      const h = 0.5 + (i % 3) * 0.18;
      const rz = Math.atan2(dy, l / n);
      k.deco(Math.hypot(l / n, dy) + 0.02, 0.04, 0.06, INK, x, y, 0, { rz });
      if (i < ties || i >= n - ties) continue;
      // Measure down from the sloping cord. The two parts of a flag need the
      // same wind response at their shared edge and none at the cord.
      const cloth = (width: number, top: number, bottom: number, colour: string, sway: number) => {
        const half = (bottom - top) / 2;
        const mid = top + half;
        k.deco(width, bottom - top, 0.04, colour, x + mid * Math.sin(rz), y + 0.01 - mid * Math.cos(rz) - half, 0, {
          rz,
          breeze: [sway * bottom, sway * top],
        });
      };
      if (suit && i === (n - 1) / 2) {
        // Hang the outfit from the centre of the line so it follows the sag.
        k.deco(0.5, 0.58, 0.05, RED, x, y - 0.58, 0);
        k.deco(0.08, 0.32, 0.06, WHITE, x, y - 0.38, 0);
        for (const s of both) {
          k.deco(0.2, 0.48, 0.05, RED, x + 0.15 * s, y - 1.06, 0);
          k.deco(0.3, 0.18, 0.05, RED, x + 0.4 * s, y - 0.25, 0);
        }
      } else if (wash) {
        cloth(0.44 + ((i * 5) % 3) * 0.12, 0, h, [WHITE, RED, WHITE, SKY, SACK][i % 5], 0.5 / h);
      } else {
        cloth(0.4, 0, 0.2, CANDY[i % 5], 1.5);
        cloth(0.2, 0.2, 0.34, CANDY[i % 5], 1.5);
      }
    }
  },
  4.4,
);
piece('Building parts', 'ground', 'Swing doors', { w: num(2.4, 1.6, 3) }, (k, v) => doors(k, v.w));
/** Jump it, or shoot through it. */
piece('Cover and props', 'ground', 'Hitching rail', { l: num(4, 2, 8) }, (k, v) => {
  for (const s of both) {
    k.off(0.2, 1.15, 0.2, TIMBER, s * (v.l / 2 - 0.1), 0, 0);
    k.deco(0.26, 0.06, 0.26, DARK, s * (v.l / 2 - 0.1), 1.15, 0);
  }
  k.deco(v.l - 0.2, 0.12, 0.12, BOARD, 0, 0.92, 0);
  k.barrier(v.l - 0.4, 1.05, 0.12, 0, 0, 0);
  disc(k, v.l / 2 - 0.1, 0.8, 0.13, 0.19, 0.07, SACK);
  disc(k, v.l / 2 - 0.1, 0.8, 0.14, 0.1, 0.07, TIMBER);
});

/** Something to crouch behind, with a pump at one end. */
piece('Cover and props', 'ground', 'Horse trough', {}, k => {
  k.off(2.2, 0.7, 0.8, BOARD, 0, 0, 0);
  k.deco(2, 0.05, 0.6, '#52c3d2', 0, 0.66, 0);
  for (const s of both) k.deco(0.1, 0.72, 0.86, DARK, s * 0.8, 0, 0);
  k.deco(0.14, 1.2, 0.14, IRON, 1.25, 0, 0);
  k.deco(0.4, 0.1, 0.1, IRON, 1.05, 0.95, 0);
  k.deco(0.08, 0.08, 0.6, IRON, 1.25, 1.08, 0.2, { rx: 0.5 });
});
piece('Furniture', 'ground', 'Bar counter', { l: num(6, 2, 10) }, (k, v) => {
  counter(k, v.l);
  bottles(k, -v.l / 2 + 0.3, v.l / 2 - 0.3, 1.15, -0.15);
});
