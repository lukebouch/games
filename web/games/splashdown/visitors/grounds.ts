// The show grounds: level clearings in the woods and on the beach, where visitors set up. The island as it is drawn has nowhere level and open enough, so they are cut out of it as it is loaded, by the server and browsers alike.
import { pack, unpack } from '../../paintball/pieces/country.ts';
import type { Level, Placed } from '../../paintball/level.ts';

/** Its middle, how high it is levelled to, how far beyond its edge the land is eased up or down to it to the north, east, south and west, in metres, whether it is sand, and the pieces cleared off it, by where they stand. */
export type Ground = { name: string; x: number; z: number; y: number; rim: readonly [n: number, e: number, s: number, w: number]; bare?: string; cleared: readonly (readonly [x: number, z: number])[] };
/** How wide each is, both ways, in metres. */
export const WIDE = 22;
/** Pieces that may be cleared off one: what grows, what lies about, and where nobody starts in Splashdown anyway. */
export const LOOSE: ReadonlySet<string> = new Set(['fir', 'thicket', 'bracken', 'birch', 'maple', 'tree', 'sagebrush', 'boulder', 'larch', 'stump', 'snag', 'ivy', 'dwarf-pine', 'stone-pine', 'italian-cypress', 'flower-meadow', 'tall-stalks', 'cactus', 'fallen-log', 'twisted-tree', 'cottonwood', 'coconut-palm', 'beach-umbrella', 'willow', 'boulder-pile', 'log-pile', 'sakura', 'free-for-all-spawn']);
/** Mown grass, in stripes, and raked sand. Neither is a colour anything grows on. */
const MOWN = ['#86c353', '#92cc5e'], RAKED = ['#eed7a0', '#f1dba6'];

/** Written by scripts/splashdown-island/grounds.ts, so run it again after moving anything on the island. */
export const GROUNDS: readonly Ground[] = [
  { name: 'Bison Meadow', x: 2, z: -134, y: 7.5, rim: [7, 7, 7, 7], cleared: [[-15.5, -153], [-9, -144.5], [-4, -145], [0.5, -144], [4, -144], [10, -144], [4.5, -139.5], [-8.5, -140.5], [-0.5, -140], [9, -140.5], [-9, -137], [-4, -136], [-0.5, -135.5], [8, -135.5], [3.5, -135.5], [-9.5, -131.5], [-2.5, -131], [3, -130.5], [8, -131], [9, -126.5], [14.5, -127], [1, -125.5], [-8, -123.5], [15.5, -123], [0.5, -122.5], [8, -122.5], [4.5, -121.5], [16, -119.5]] },
  { name: 'Larkspur Meadow', x: 56, z: 42, y: 1.5, rim: [1, 7, 3, 7], cleared: [[62.5, 30.5], [64.5, 35.5], [69, 33.5], [53, 41], [58, 46.5], [66.5, 49], [50.5, 53]] },
  { name: 'Huckleberry Flat', x: -61, z: -127, y: 16.5, rim: [3, 7, 0, 7], cleared: [[-79, -140], [-74.5, -136.5], [-70.5, -137], [-64, -140.5], [-63.5, -136.5], [-59, -137], [-56, -141.5], [-53.5, -137], [-48, -140.5], [-47.5, -136], [-58.5, -132.5], [-66, -132.5], [-71, -130.5], [-50.5, -131], [-47, -127.5], [-61.5, -126.5], [-56.5, -126.5], [-66, -126], [-51, -126.5], [-74.5, -122.5], [-49, -122.5], [-60.5, -122.5], [-67.5, -122], [-55.5, -119], [-66, -117.5], [-59.5, -118], [-51, -118], [-47, -117.5], [-75, -115.5]] },
  { name: 'Elk Glade', x: -16, z: -92, y: 13.5, rim: [7, 6, 2, 3], cleared: [[-8.5, -105.5], [-3.5, -105.5], [0.5, -104], [-15, -105], [-22.5, -106], [-27.5, -101], [-21.5, -100], [-8.5, -101.5], [-13, -100], [-27.5, -96.5], [-17, -97], [0, -97], [-9, -95.5], [-4, -96], [-22, -95.5], [-12.5, -94.5], [-28.5, -92], [0, -92], [-23, -91.5], [-18, -91], [-8, -88], [3.5, -93], [-2.5, -87.5], [-26, -87], [-17.5, -87], [-12.5, -87.5], [-10.5, -83], [-21, -84], [-15, -83], [-27, -80.5], [-9, -78]] },
  { name: 'Cricket Green', x: 107, z: 192, y: 3.5, rim: [7, 1, 0, 7], cleared: [[104.5, 181.5], [98, 185], [105.5, 187], [101.5, 186.5], [111, 187.5], [94, 192], [112.5, 193], [88, 196], [106.5, 200.5], [92.5, 201.5]] },
  { name: 'Sandpiper Strand', x: -190, z: 176, y: 1.5, rim: [0, 0, 5, 7], bare: 'sand', cleared: [[-189.5, 167], [-194.5, 168], [-181.5, 167.5], [-190.5, 174.5], [-178, 177.5], [-203, 182], [-193, 184], [-181.5, 188]] },
  { name: 'Foxglove Bank', x: 66, z: 114, y: 5, rim: [7, 0, 3, 4], cleared: [[55.5, 105.5], [61.5, 108], [72.5, 114.5], [61, 113], [56, 114.5], [67, 115], [62.5, 118.5], [57, 121.5], [69, 119.5], [66.5, 124.5]] },
  { name: 'Pelican Sands', x: -141, z: 214, y: 1.5, rim: [2, 1, 0, 1], bare: 'sand', cleared: [[-130, 201.5], [-134, 208.5], [-156.5, 206.5], [-145, 212], [-138, 223], [-133, 222], [-149.5, 224.5]] },
  { name: 'Juniper Flat', x: 42, z: -169, y: 14.5, rim: [7, 0, 3, 3], cleared: [[48, -185.5], [53.5, -186], [53.5, -181.5], [44, -182], [49, -180], [36, -181], [40, -179], [44.5, -177], [34, -175.5], [53, -175.5], [40, -171.5], [44.5, -170.5], [35, -170.5], [49, -169.5], [54, -167.5], [31.5, -168], [36, -167], [45, -166.5], [40, -167], [49, -163], [37, -163], [32, -163.5], [41.5, -162], [51, -159], [35.5, -159.5], [40, -158.5]] },
  { name: 'Marmot Green', x: 82, z: -92, y: 8, rim: [7, 0, 5, 0], cleared: [[78.5, -104.5], [72.5, -105], [90.5, -101.5], [80, -100], [75.5, -97.5], [78.5, -96.5], [84, -91], [70, -86.5], [91.5, -83.5], [79, -83], [92, -79.5], [73.5, -79]] },
];

/** Eases a height toward a ground's level, `d` columns out from its edge: half a metre a column at the most. Both in half metres. */
export const eased = (h: number, y: number, d: number) => Math.max(y - d, Math.min(y + d, h));
/** How many columns beyond a ground's edge a column is, by its northwest corner: 0 on it, and Infinity past its rim. */
export function beyond({ x: X, z: Z, rim: [n, e, s, w] }: Pick<Ground, 'x' | 'z' | 'rim'>, x: number, z: number) {
  const r = WIDE / 2, i = Math.max(X - r - x, x - (X + r - 1)), k = Math.max(Z - r - z, z - (Z + r - 1));
  return i > (x < X ? w : e) || k > (z < Z ? n : s) ? Infinity : Math.max(0, i, k);
}

/** The level with its show grounds cleared and levelled. */
export function cleared(l: Level, grounds: readonly Ground[] = GROUNDS): Level {
  const land = l.pieces.find(p => p.piece === 'drawn-land');
  if (!land || !grounds.length) return l;
  const set = land.set as { w: number; heights: string[]; cover: string[]; colours: string[] }, { w } = set, d = set.heights.length;
  const h = unpack(set.heights, w), cover = unpack(set.cover, w), colours = [...set.colours], paint = [...MOWN, ...RAKED].map(c => colours.push(c));
  for (const g of grounds) {
    const r = WIDE / 2 + Math.max(...g.rim);
    for (let z = g.z - r; z < g.z + r; z++) for (let x = g.x - r; x < g.x + r; x++) {
      const c = (z + d / 2) * w + x + w / 2, out = beyond(g, x, z);
      if (out === Infinity) continue;
      h[c] = eased(h[c], g.y * 2, out);
      if (!out) cover[c] = paint[(g.bare ? 2 : 0) + ((x >> 1) & 1)];
    }
  }
  const rows = (a: Int16Array) => pack(Array.from({ length: d }, (_, k) => a.subarray(k * w, (k + 1) * w))), gone = new Set(grounds.flatMap(g => g.cleared.map(p => p.join())));
  const pieces: Placed[] = l.pieces.filter(p => !(LOOSE.has(p.piece) && gone.has(`${p.x},${p.z}`)));
  pieces[pieces.indexOf(land)] = { ...land, set: { ...land.set, heights: rows(h), cover: rows(cover), colours } };
  return { ...l, pieces };
}
