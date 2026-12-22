// The show grounds: level clearings in the woods and on the beach, where visitors set up. The island as it is drawn has nowhere level and open enough, so they are cut out of it as it is loaded, by the server and browsers alike.
import { pack, unpack } from '../../paintball/pieces/country.ts';
import type { Level, Placed } from '../../paintball/level.ts';

/** Its middle, how high it is levelled to, how far beyond its edge the land is eased up or down to it to the north, east, south and west, in metres, whether it is sand, and the pieces cleared off it, by where they stand. */
export type Ground = { name: string; x: number; z: number; y: number; rim: readonly [n: number, e: number, s: number, w: number]; bare?: string; cleared: readonly (readonly [x: number, z: number])[] };
/** How wide each is, both ways, in metres. */
export const WIDE = 22;
/** Pieces that may be cleared off one: what grows, what lies about, and where nobody starts in Splashdown anyway. */
export const LOOSE: ReadonlySet<string> = new Set(['fir', 'thicket', 'bracken', 'birch', 'maple', 'tree', 'sagebrush', 'boulder', 'larch', 'stump', 'snag', 'ivy', 'dwarf-pine', 'stone-pine', 'italian-cypress', 'flower-meadow', 'tall-stalks', 'cactus', 'fallen-log', 'twisted-tree', 'cottonwood', 'coconut-palm', 'beach-umbrella', 'willow', 'boulder-pile', 'log-pile', 'sakura', 'free-for-all-spawn']);
/** Mown grass, in stripes, and raked sand. Nothing grows on either. */
const MOWN = ['#86c353', '#92cc5e'], RAKED = ['#eed7a0', '#f1dba6'];

/** Written by scripts/splashdown-island/grounds.ts, so run it again after moving anything on the island. */
export const GROUNDS: readonly Ground[] = [
  { name: 'Bison Meadow', x: 2, z: -134, y: 7.5, rim: [7, 7, 7, 7], cleared: [[-17.5, -150.5], [-2, -147], [3, -146], [9.5, -144.5], [-2, -141.5], [-6, -140.5], [9.5, -139.5], [-11.5, -140], [-8, -136.5], [3, -137.5], [-2.5, -136], [9, -135], [4, -133], [8.5, -130.5], [13, -131], [-8.5, -128], [2, -128.5], [9, -126.5], [2, -122], [-5.5, -122], [8.5, -122.5], [13.5, -122.5]] },
  { name: 'Sandpiper Strand', x: 153, z: 236, y: 1, rim: [7, 1, 0, 7], bare: 'sand', cleared: [[160, 231], [141, 233], [156, 237], [147, 243]] },
  { name: 'Larkspur Meadow', x: -63, z: -127, y: 16.5, rim: [7, 7, 6, 7], cleared: [[-77.5, -145], [-77, -141.5], [-72.5, -141], [-68.5, -141], [-74, -135.5], [-63.5, -140.5], [-57, -136], [-49, -139.5], [-79, -134.5], [-66, -135], [-52, -135.5], [-64.5, -131], [-55.5, -131], [-72, -131], [-60.5, -129.5], [-68, -126.5], [-53, -123], [-74, -123.5], [-67.5, -122.5], [-62, -122.5], [-57, -123.5], [-74, -118.5], [-56.5, -118.5], [-64.5, -117.5], [-49.5, -118.5], [-60, -114.5], [-73.5, -113.5], [-52.5, -113.5], [-68, -111]] },
  { name: 'Huckleberry Flat', x: 72, z: -89, y: 9, rim: [0, 7, 7, 7], cleared: [[69.5, -102], [73.5, -98.5], [79, -100], [62.5, -96], [66.5, -96], [77.5, -95.5], [83.5, -94.5], [71, -93.5], [59, -92], [63, -89.5], [70, -86.5], [84, -87.5], [62, -84.5], [79.5, -83], [71, -79], [74.5, -79.5], [80, -79], [62.5, -78.5], [74.5, -75], [58, -73.5], [82.5, -74.5]] },
  { name: 'Elk Glade', x: 56, z: 42, y: 1.5, rim: [2, 1, 3, 7], cleared: [[68, 31], [46, 33], [52, 34], [62.5, 36], [57.5, 38.5], [48.5, 40.5], [64, 42], [59.5, 43.5], [54, 46], [62.5, 48.5], [48.5, 55.5]] },
  { name: 'Cricket Green', x: -16, z: -93, y: 13.5, rim: [7, 6, 3, 1], cleared: [[-5, -108], [-9.5, -107], [-14, -105.5], [-23, -104.5], [0.5, -104.5], [-22.5, -100], [-9, -101.5], [-26, -100], [-16, -100], [-2.5, -100], [-9, -97.5], [-24, -96], [-18.5, -96], [-30, -96.5], [-3, -95.5], [-9.5, -93], [-27, -91.5], [-20, -91.5], [-3.5, -91.5], [-18.5, -87.5], [-12, -87], [-3.5, -88], [-7.5, -86.5], [-25.5, -84.5], [-17, -84.5], [-13.5, -83], [-23.5, -80], [-8, -78]] },
  { name: 'Foxglove Bank', x: 66, z: 114, y: 5, rim: [7, 7, 3, 7], cleared: [[57, 102], [68, 109], [66.5, 113.5], [52.5, 114], [75, 117], [56, 118.5], [66, 121.5], [60, 122]] },
  { name: 'Juniper Flat', x: 107, z: 192, y: 3.5, rim: [7, 1, 0, 7], cleared: [[101, 183], [113, 183.5], [94, 185.5], [94, 189.5], [104.5, 188.5], [112.5, 193], [117.5, 196.5], [104.5, 201], [92.5, 201.5], [113, 202], [100, 206], [109, 203.5]] },
  { name: 'Pelican Sands', x: -190, z: 176, y: 1.5, rim: [0, 0, 5, 7], bare: 'sand', cleared: [[-182.5, 167], [-182, 173], [-200, 174], [-190, 175], [-176, 177], [-194.5, 182], [-178, 183], [-190, 184], [-197, 187.5], [-183.5, 189.5], [-194, 193]] },
  { name: 'Driftwood Strand', x: -141, z: 214, y: 1.5, rim: [2, 1, 0, 1], bare: 'sand', cleared: [[-144, 198.5], [-136.5, 201.5], [-131, 205], [-152, 207], [-141, 211], [-151, 213.5], [-132.5, 218.5], [-146, 221], [-150, 221.5], [-140.5, 222.5], [-134.5, 225.5]] },
  { name: 'Marmot Green', x: 134, z: -151, y: 14, rim: [7, 5, 5, 1], cleared: [[127, -162], [137, -162.5], [127.5, -158], [132, -157.5], [141.5, -157.5], [146.5, -153], [136.5, -154], [141.5, -153], [127.5, -153], [132.5, -153.5], [128, -149], [137.5, -149], [144.5, -147.5], [141, -147], [135, -145], [127, -141.5], [136, -140], [146, -140], [124.5, -137], [131, -137], [141.5, -137.5], [140, -133]] },
  { name: 'Bluebell Clearing', x: 42, z: -169, y: 14.5, rim: [7, 0, 3, 3], cleared: [[48, -184.5], [53.5, -183.5], [43.5, -179], [34, -179.5], [49.5, -177.5], [36.5, -175], [46.5, -173], [36, -171.5], [52.5, -172.5], [32.5, -170.5], [41.5, -170.5], [47, -167.5], [51.5, -166.5], [34.5, -166], [39.5, -166.5], [34.5, -161.5], [43, -162.5], [46.5, -163], [51, -162], [44.5, -158.5], [40, -158]] },
  { name: 'Tern Beach', x: -223, z: 217, y: 1.5, rim: [0, 1, 5, 0], bare: 'sand', cleared: [[-231, 208.5], [-222, 212], [-214, 215.5], [-219, 216], [-235, 221], [-216, 222], [-221.5, 227], [-216, 227.5], [-214, 234]] },
  { name: 'Quail Hollow', x: -137, z: 74, y: 12, rim: [3, 0, 0, 0], cleared: [[-140.5, 59], [-136.5, 63], [-132, 57], [-145, 63], [-131.5, 61.5], [-125, 66], [-125, 61], [-150.5, 67.5], [-131.5, 67], [-135.5, 67], [-136.5, 70.5], [-125, 71], [-144, 71], [-140, 71.5], [-130, 71.5], [-143, 76], [-144, 79], [-138.5, 79], [-149.5, 80.5], [-128.5, 82], [-143.5, 84.5], [-133.5, 85], [-139, 86]] },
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
  // No habitat of undergrowth.ts, so nothing comes up on it, but the seasons know it for grass (skies/dress.ts).
  return { ...l, pieces, ...(l.undergrowth ? { undergrowth: { ...l.undergrowth, ...Object.fromEntries(MOWN.map(c => [c, 'lawn'])) } } : {}) };
}
