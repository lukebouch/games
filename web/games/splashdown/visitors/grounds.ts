// The show grounds: level clearings in the woods and on the beach, where visitors set up. The island as it is drawn has
// nowhere level and open enough, so they are cut out of it as it is loaded, by the server and browsers alike.
import { pack, unpack } from '../pieces/country.ts';
import type { Level, Placed } from '../../../engine/level.ts';

export type Ground = {
  name: string;
  /** Its middle, and how high it is levelled to. */
  x: number;
  z: number;
  y: number;
  /** How far beyond its edge the land is eased up or down to it to the north, east, south and west, in metres. */
  rim: readonly [n: number, e: number, s: number, w: number];
  /** Whether it is sand. */
  bare?: string;
  /** The pieces cleared off it, by where they stand. */
  cleared: readonly (readonly [x: number, z: number])[];
};
/** How wide each is, both ways, in metres. */
export const WIDE = 22;
/** Pieces that may be cleared off one: what grows, what lies about, and where nobody starts in Splashdown anyway. */
export const LOOSE: ReadonlySet<string> = new Set([
  'fir',
  'thicket',
  'bracken',
  'birch',
  'maple',
  'tree',
  'sagebrush',
  'boulder',
  'larch',
  'stump',
  'snag',
  'ivy',
  'dwarf-pine',
  'stone-pine',
  'italian-cypress',
  'flower-meadow',
  'tall-stalks',
  'cactus',
  'fallen-log',
  'twisted-tree',
  'cottonwood',
  'coconut-palm',
  'beach-umbrella',
  'willow',
  'boulder-pile',
  'log-pile',
  'sakura',
  'free-for-all-spawn',
]);
/** Mown grass, in stripes, and raked sand. Nothing grows on either. */
const MOWN = ['#86c353', '#92cc5e'];
const RAKED = ['#eed7a0', '#f1dba6'];

/** Written by scripts/splashdown-island/grounds.ts, so run it again after moving anything on the island. */
export const GROUNDS: readonly Ground[] = [
  {
    name: 'Bison Meadow',
    x: 2,
    z: -134,
    y: 7.5,
    rim: [7, 7, 7, 7],
    cleared: [
      [-6.5, -144],
      [-3, -147.5],
      [7, -144.5],
      [10, -144.5],
      [-11, -141.5],
      [-2.5, -139.5],
      [8, -139.5],
      [11.5, -137],
      [-9, -136.5],
      [8.5, -131.5],
      [2.5, -131.5],
      [-8.5, -130.5],
      [-1.5, -130.5],
      [13.5, -128.5],
      [6, -127.5],
      [-6, -126.5],
      [0.5, -126.5],
      [10, -126],
      [-3, -122],
      [12.5, -122.5],
    ],
  },
  {
    name: 'Sandpiper Strand',
    x: 153,
    z: 236,
    y: 1,
    rim: [7, 1, 0, 7],
    bare: 'sand',
    cleared: [
      [160, 231],
      [141, 233],
      [150, 241],
      [157, 245],
    ],
  },
  {
    name: 'Larkspur Meadow',
    x: -63,
    z: -127,
    y: 16.5,
    rim: [7, 7, 6, 7],
    cleared: [
      [-80, -143.5],
      [-74.5, -142],
      [-68.5, -140],
      [-79, -137.5],
      [-73.5, -137],
      [-64.5, -135.5],
      [-64, -139.5],
      [-60, -140],
      [-56, -135.5],
      [-48.5, -135],
      [-68.5, -132.5],
      [-73.5, -134],
      [-56.5, -131.5],
      [-51, -131],
      [-61, -129.5],
      [-72, -126.5],
      [-78.5, -130],
      [-65.5, -126.5],
      [-77.5, -124],
      [-61, -124],
      [-49, -126],
      [-57.5, -122.5],
      [-71, -119.5],
      [-52.5, -118.5],
      [-75.5, -118],
      [-65, -119],
      [-59.5, -118],
      [-69.5, -112],
      [-74, -113],
      [-57.5, -114],
      [-65, -111.5],
    ],
  },
  {
    name: 'Huckleberry Flat',
    x: 56,
    z: 42,
    y: 1.5,
    rim: [2, 1, 3, 7],
    cleared: [
      [70, 30],
      [49, 32],
      [65, 32],
      [66.5, 37.5],
      [42, 40.5],
      [60, 40],
      [53, 40],
      [62, 47],
    ],
  },
  {
    name: 'Elk Glade',
    x: 66,
    z: 114,
    y: 5,
    rim: [7, 7, 3, 7],
    cleared: [
      [56.5, 102],
      [62, 105.5],
      [60.5, 110.5],
      [66, 110],
      [63, 115],
      [68, 115.5],
      [57.5, 119],
      [53, 119.5],
      [75, 120],
    ],
  },
  {
    name: 'Cricket Green',
    x: 71,
    z: -89,
    y: 9,
    rim: [0, 7, 7, 0],
    cleared: [
      [74.5, -100.5],
      [69.5, -96],
      [78, -96],
      [74, -95],
      [62, -93],
      [83, -92.5],
      [78, -91],
      [70, -86.5],
      [63, -83],
      [80, -83.5],
      [85.5, -79.5],
      [71.5, -79],
      [75.5, -78],
      [62, -75],
      [84.5, -75],
    ],
  },
  {
    name: 'Foxglove Bank',
    x: 104,
    z: 192,
    y: 4,
    rim: [7, 7, 1, 7],
    cleared: [
      [113, 177],
      [108.5, 180.5],
      [102.5, 188.5],
      [112.5, 193],
      [100.5, 195],
      [104.5, 198],
      [114.5, 201.5],
      [92.5, 201.5],
      [102.5, 203],
    ],
  },
  {
    name: 'Pelican Sands',
    x: -190,
    z: 176,
    y: 1.5,
    rim: [0, 0, 5, 7],
    bare: 'sand',
    cleared: [
      [-198, 165],
      [-188, 166],
      [-193.5, 171.5],
      [-188.5, 172.5],
      [-182.5, 172.5],
      [-193, 175],
      [-182, 182],
      [-196, 185],
      [-178, 187.5],
      [-193, 191.5],
      [-188, 192],
    ],
  },
  {
    name: 'Driftwood Strand',
    x: -141,
    z: 214,
    y: 1.5,
    rim: [2, 1, 0, 1],
    bare: 'sand',
    cleared: [
      [-129, 202],
      [-148, 206.5],
      [-135, 209],
      [-154, 210],
      [-144, 218],
      [-131, 218.5],
      [-154, 220],
    ],
  },
  {
    name: 'Juniper Flat',
    x: 134,
    z: -152,
    y: 14,
    rim: [7, 5, 5, 7],
    cleared: [
      [129.5, -163],
      [134, -162],
      [125, -158.5],
      [141, -160.5],
      [137, -159.5],
      [130, -157],
      [137.5, -155],
      [142, -156],
      [148.5, -154],
      [141.5, -152],
      [132, -153],
      [146, -149.5],
      [132, -147.5],
      [137, -149],
      [127.5, -146],
      [146.5, -144.5],
      [141.5, -143],
      [132, -140.5],
      [125.5, -140],
      [137, -139.5],
      [145.5, -139.5],
      [118, -139.5],
    ],
  },
  {
    name: 'Marmot Green',
    x: 41,
    z: -167,
    y: 14,
    rim: [1, 1, 1, 2],
    cleared: [
      [41.5, -179],
      [48, -179],
      [34, -174.5],
      [39, -174.5],
      [45.5, -173.5],
      [51.5, -173],
      [36, -171.5],
      [42, -171.5],
      [43.5, -167],
      [49, -169],
      [53, -168],
      [39.5, -166.5],
      [49.5, -163.5],
      [33, -163.5],
      [53.5, -163],
      [38, -161.5],
      [42, -161.5],
      [47, -159],
      [52, -159],
    ],
  },
  {
    name: 'Tern Beach',
    x: -223,
    z: 217,
    y: 1.5,
    rim: [0, 1, 5, 0],
    bare: 'sand',
    cleared: [
      [-232.5, 205],
      [-227.5, 208.5],
      [-222, 212],
      [-222, 217],
      [-228.5, 217],
      [-216, 222],
      [-232, 225],
      [-214, 234],
    ],
  },
  {
    name: 'Bluebell Clearing',
    x: -137,
    z: 74,
    y: 12,
    rim: [3, 0, 0, 0],
    cleared: [
      [-148, 63],
      [-133.5, 58.5],
      [-144, 65],
      [-139, 63],
      [-133.5, 64.5],
      [-128, 62],
      [-128, 66],
      [-149.5, 66.5],
      [-138, 69.5],
      [-127, 70],
      [-148.5, 71],
      [-144, 70.5],
      [-144.5, 76],
      [-140, 75],
      [-127.5, 75.5],
      [-149.5, 76],
      [-146.5, 80],
      [-142.5, 80],
      [-131.5, 80.5],
      [-128.5, 82],
      [-144.5, 84.5],
    ],
  },
  {
    name: 'Quail Hollow',
    x: 26,
    z: -97,
    y: 11.5,
    rim: [7, 7, 1, 7],
    cleared: [
      [12.5, -108.5],
      [23.5, -108],
      [27, -110],
      [30.5, -110],
      [12, -104.5],
      [18, -104.5],
      [31, -105.5],
      [35, -101.5],
      [31, -100.5],
      [13.5, -100],
      [26, -96],
      [33.5, -95],
      [14.5, -95.5],
      [21, -95.5],
      [39.5, -92.5],
      [27, -92.5],
      [31, -91.5],
      [20.5, -89],
      [26.5, -88.5],
      [42, -87.5],
    ],
  },
];

/**
 * Eases a height toward a ground's level, `d` columns out from its edge: half a metre a column at the most. Both in
 * half metres.
 */
export const eased = (h: number, y: number, d: number) => Math.max(y - d, Math.min(y + d, h));
/** How many columns beyond a ground's edge a column is, by its northwest corner: 0 on it, and Infinity past its rim. */
export function beyond({ x: X, z: Z, rim: [n, e, s, w] }: Pick<Ground, 'x' | 'z' | 'rim'>, x: number, z: number) {
  const r = WIDE / 2;
  const i = Math.max(X - r - x, x - (X + r - 1));
  const k = Math.max(Z - r - z, z - (Z + r - 1));
  return i > (x < X ? w : e) || k > (z < Z ? n : s) ? Infinity : Math.max(0, i, k);
}

/** The level with its show grounds cleared and levelled. */
export function cleared(l: Level, grounds: readonly Ground[] = GROUNDS): Level {
  const land = l.pieces.find(p => p.piece === 'drawn-land');
  if (!land || !grounds.length) return l;
  const set = land.set as { w: number; heights: string[]; cover: string[]; colours: string[] };
  const { w } = set;
  const d = set.heights.length;
  const h = unpack(set.heights, w);
  const cover = unpack(set.cover, w);
  const colours = [...set.colours];
  const paint = (stripes: readonly string[]) => stripes.map(c => colours.push(c));
  const mown = paint(MOWN);
  const raked = paint(RAKED);
  for (const g of grounds) {
    const r = WIDE / 2 + Math.max(...g.rim);
    for (let z = g.z - r; z < g.z + r; z++) {
      for (let x = g.x - r; x < g.x + r; x++) {
        const c = (z + d / 2) * w + x + w / 2;
        const out = beyond(g, x, z);
        if (out === Infinity) continue;
        h[c] = eased(h[c], g.y * 2, out);
        if (!out) cover[c] = (g.bare ? raked : mown)[(x >> 1) & 1];
      }
    }
  }
  const rows = (a: Int16Array) => pack(Array.from({ length: d }, (_, k) => a.subarray(k * w, (k + 1) * w)));
  const gone = new Set(grounds.flatMap(g => g.cleared.map(p => p.join())));
  const pieces: Placed[] = l.pieces.filter(p => !(LOOSE.has(p.piece) && gone.has(`${p.x},${p.z}`)));
  pieces[pieces.indexOf(land)] = { ...land, set: { ...land.set, heights: rows(h), cover: rows(cover), colours } };
  if (!l.undergrowth) return { ...l, pieces };
  // No habitat of undergrowth.ts, so nothing comes up on it, but the seasons know it for grass (skies/dress.ts).
  const lawn = Object.fromEntries(MOWN.map(c => [c, 'lawn']));
  return { ...l, pieces, undergrowth: { ...l.undergrowth, ...lawn } };
}
