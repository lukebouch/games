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
  { name: 'Bison Meadow', x: 2, z: -132, y: 7.5, rim: [7, 7, 7, 7], cleared: [[9.5, -144], [-8.5, -144], [-3, -145.5], [-8, -139.5], [-0.5, -141.5], [4.5, -140], [9.5, -136], [5, -135], [-8.5, -133.5], [-3.5, -134.5], [0.5, -134], [11, -131], [0.5, -129.5], [16, -131], [-5, -129], [-9, -128.5], [5.5, -128], [16, -126.5], [-8.5, -124.5], [5.5, -123.5], [9.5, -123], [2.5, -122.5], [14, -122.5], [18.5, -119.5], [13.5, -116.5], [18, -115], [14, -113]] },
  { name: 'Larkspur Meadow', x: 72, z: -89, y: 9, rim: [0, 7, 7, 1], cleared: [[66.5, -100], [81, -98], [88, -100.5], [66.5, -96], [74, -96.5], [62, -93.5], [88, -92.5], [71, -92], [75.5, -91], [62, -87.5], [66.5, -88.5], [67, -83.5], [71, -84], [78.5, -83], [84, -81], [71, -80], [80, -76.5], [60, -75.5], [73, -74], [87, -74.5], [66, -73.5], [76.5, -72.5], [81, -72.5], [68.5, -69.5]] },
  { name: 'Huckleberry Flat', x: -61, z: -128, y: 16.5, rim: [2, 7, 0, 7], cleared: [[-76.5, -140.5], [-65.5, -140.5], [-57, -141.5], [-48.5, -143], [-43, -143], [-70, -138], [-58, -137], [-53, -139], [-47.5, -137], [-52, -135], [-70, -132], [-65, -131], [-57.5, -131.5], [-74.5, -130], [-70.5, -128], [-78, -128.5], [-61.5, -127.5], [-47, -127], [-54.5, -126], [-63, -122], [-58.5, -123], [-75.5, -122.5], [-69, -122.5], [-48.5, -122], [-55, -118.5], [-73, -117.5], [-66, -118], [-60.5, -117.5]] },
  { name: 'Elk Glade', x: -15, z: -91, y: 13, rim: [7, 5, 1, 0], cleared: [[-3, -109], [-4, -104.5], [-12.5, -104], [-24.5, -104.5], [-18, -104.5], [-16.5, -100.5], [-7, -100.5], [-1.5, -100], [-25.5, -98], [-2, -96.5], [-21, -96], [-13.5, -95.5], [-8, -96.5], [-27, -93], [-17.5, -93.5], [0.5, -92], [-8, -92.5], [-22.5, -91], [-3.5, -90.5], [-28, -87.5], [-13.5, -89.5], [-23, -87.5], [-17.5, -87], [-8, -86.5], [-25.5, -81.5], [-14, -82.5], [-21.5, -82.5], [-12.5, -78.5], [-9.5, -79], [-18, -78]] },
  { name: 'Sandpiper Strand', x: -141, z: 214, y: 1.5, rim: [2, 1, 0, 1], bare: 'sand', cleared: [[-143, 204], [-133, 200], [-142.5, 211.5], [-149, 216], [-132.5, 216.5], [-141, 222], [-148.5, 222.5]] },
  { name: 'Cricket Green', x: 41, z: -167, y: 14, rim: [7, 0, 1, 2], cleared: [[51, -183.5], [45, -179.5], [36, -179], [49, -176], [32, -175], [38, -175], [53.5, -175.5], [44.5, -173], [52, -171], [37, -171], [34, -170.5], [34.5, -166], [40.5, -167], [49, -166.5], [44.5, -167], [53, -167], [53.5, -162.5], [34.5, -161.5], [38.5, -162], [43.5, -162], [47.5, -162], [44, -158.5]] },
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
