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
      [-17.5, -150.5],
      [-2, -147],
      [3, -146],
      [9.5, -144.5],
      [-2, -141.5],
      [-6, -140.5],
      [9.5, -139.5],
      [-11.5, -140],
      [-8, -136.5],
      [3, -137.5],
      [-2.5, -136],
      [9, -135],
      [-9, -131.5],
      [1, -132],
      [10, -129],
      [14, -130.5],
      [-4, -129.5],
      [-9, -127.5],
      [0.5, -127.5],
      [4.5, -126.5],
      [15, -126.5],
      [10.5, -125.5],
      [0, -122],
      [8.5, -122],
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
      [148, 241],
      [154, 244],
      [142.5, 242.5],
    ],
  },
  {
    name: 'Larkspur Meadow',
    x: -63,
    z: -127,
    y: 16.5,
    rim: [7, 7, 6, 7],
    cleared: [
      [-77.5, -145],
      [-77, -141.5],
      [-72.5, -141],
      [-68.5, -141],
      [-66, -136],
      [-63.5, -140.5],
      [-54.5, -136.5],
      [-49, -139.5],
      [-70.5, -135],
      [-61, -135],
      [-50.5, -131],
      [-66.5, -131],
      [-59.5, -130],
      [-71, -131],
      [-52, -127],
      [-74.5, -127],
      [-62, -124.5],
      [-57, -125],
      [-72.5, -122.5],
      [-67, -123.5],
      [-52, -122],
      [-77.5, -120.5],
      [-65.5, -119],
      [-71, -117.5],
      [-60, -117.5],
      [-55.5, -114.5],
      [-66, -113.5],
      [-50.5, -113.5],
      [-70.5, -113],
    ],
  },
  {
    name: 'Huckleberry Flat',
    x: 72,
    z: -89,
    y: 9,
    rim: [0, 7, 7, 7],
    cleared: [
      [66.5, -100],
      [70.5, -101],
      [75.5, -100],
      [78.5, -100],
      [79.5, -93.5],
      [64.5, -95],
      [68, -95.5],
      [74, -96],
      [62.5, -90],
      [70, -86.5],
      [77.5, -86.5],
      [62.5, -83.5],
      [76, -78.5],
      [79.5, -79.5],
      [66.5, -79],
      [84, -78],
      [57.5, -76.5],
      [90, -78.5],
      [62, -74],
      [80.5, -74],
      [92, -72],
      [58, -72],
    ],
  },
  {
    name: 'Elk Glade',
    x: 56,
    z: 42,
    y: 1.5,
    rim: [2, 1, 3, 7],
    cleared: [
      [69, 30],
      [65.5, 33],
      [59, 34],
      [45, 40],
      [50, 41],
      [63, 44],
    ],
  },
  {
    name: 'Cricket Green',
    x: 66,
    z: 114,
    y: 5,
    rim: [7, 7, 3, 7],
    cleared: [
      [61, 104.5],
      [54.5, 109],
      [72, 111.5],
      [54, 113],
      [67.5, 113.5],
      [77, 116],
      [52, 117.5],
      [57.5, 118.5],
      [63.5, 124.5],
      [80, 127],
    ],
  },
  {
    name: 'Foxglove Bank',
    x: 104,
    z: 192,
    y: 4,
    rim: [7, 7, 1, 7],
    cleared: [
      [109.5, 182.5],
      [92.5, 187],
      [112.5, 188],
      [97, 191],
      [112.5, 193],
      [91.5, 193],
      [108.5, 194],
      [113, 201.5],
      [92.5, 201.5],
      [106, 205],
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
      [-176, 166],
      [-202, 170],
      [-197, 170],
      [-183, 171.5],
      [-194.5, 176],
      [-179, 177],
      [-204, 182],
      [-187, 182],
      [-184, 189],
      [-189, 192],
      [-192.5, 192],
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
      [-144, 202],
      [-132, 209],
      [-144, 209],
      [-134, 214.5],
      [-139.5, 219.5],
      [-150.5, 219.5],
      [-149, 223.5],
      [-144, 222.5],
    ],
  },
  {
    name: 'Juniper Flat',
    x: 134,
    z: -152,
    y: 14,
    rim: [7, 5, 6, 1],
    cleared: [
      [127, -162],
      [137, -162.5],
      [127.5, -158],
      [132, -157.5],
      [141.5, -157.5],
      [146.5, -153],
      [136.5, -154],
      [141.5, -153],
      [127.5, -153],
      [132.5, -153.5],
      [128, -149],
      [137.5, -149],
      [132.5, -148],
      [141.5, -146.5],
      [146, -145.5],
      [137.5, -145],
      [132, -141.5],
      [145.5, -139.5],
      [127, -141.5],
      [137.5, -141.5],
      [124.5, -137],
      [131, -137],
      [138.5, -137.5],
    ],
  },
  {
    name: 'Marmot Green',
    x: 41,
    z: -167,
    y: 14,
    rim: [1, 1, 1, 2],
    cleared: [
      [43.5, -179],
      [49.5, -177.5],
      [36.5, -175],
      [46.5, -173],
      [36, -171.5],
      [52.5, -172.5],
      [32.5, -170.5],
      [41.5, -170.5],
      [47, -167.5],
      [51.5, -166.5],
      [34.5, -166],
      [39.5, -166.5],
      [34.5, -161.5],
      [43, -162.5],
      [46.5, -163],
      [51, -162],
      [44.5, -158.5],
      [40, -158],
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
      [-226, 207.5],
      [-235, 209.5],
      [-222, 212],
      [-234.5, 217],
      [-223, 219.5],
      [-216, 222],
      [-234, 223],
      [-221, 227.5],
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
      [-140, 61.5],
      [-131, 62],
      [-125.5, 60.5],
      [-148.5, 66.5],
      [-141, 67],
      [-136, 66.5],
      [-130, 67],
      [-126, 69.5],
      [-136, 70.5],
      [-131.5, 72],
      [-148, 73.5],
      [-126.5, 74],
      [-130, 75.5],
      [-143, 76],
      [-135, 77.5],
      [-143.5, 80],
      [-126.5, 80],
      [-145.5, 85.5],
      [-139, 86],
    ],
  },
  {
    name: 'Quail Hollow',
    x: 26,
    z: -97,
    y: 11.5,
    rim: [7, 7, 0, 7],
    cleared: [
      [15, -110.5],
      [18.5, -110],
      [23.5, -109],
      [28, -108.5],
      [33.5, -106.5],
      [17, -105.5],
      [21.5, -105.5],
      [36, -102],
      [28, -103.5],
      [14, -100],
      [20, -100],
      [40, -98],
      [24, -97.5],
      [34.5, -97.5],
      [18, -94],
      [13, -93.5],
      [22.5, -91.5],
      [33.5, -91.5],
      [38, -91],
      [27, -89.5],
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
