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
  { name: 'Bison Meadow', x: 2, z: -134, y: 7.5, rim: [7, 7, 7, 7], cleared: [[-15.5, -153], [-9, -144.5], [-4, -145], [4, -144], [10, -144], [0.5, -142.5], [8, -141], [-4.5, -140], [5, -136.5], [-9, -137], [12, -137], [-5, -135.5], [0.5, -131.5], [4.5, -132.5], [-8.5, -131], [-4, -131], [9.5, -130.5], [15.5, -126.5], [0.5, -126], [5, -126], [9.5, -126.5], [-4.5, -124.5], [0, -121.5], [5, -122], [9.5, -120.5], [-8.5, -119.5]] },
  { name: 'Sandpiper Strand', x: 153, z: 236, y: 1, rim: [7, 1, 0, 7], bare: 'sand', cleared: [[149, 230], [160, 231], [141, 233], [158, 239], [141, 240.5], [148, 243], [163, 242]] },
  { name: 'Larkspur Meadow', x: 56, z: 42, y: 1.5, rim: [1, 7, 3, 7], cleared: [[64.5, 32], [69, 30.5], [52, 35], [49, 40.5], [58, 45], [68.5, 51]] },
  { name: 'Huckleberry Flat', x: -61, z: -127, y: 16.5, rim: [3, 7, 0, 7], cleared: [[-78, -142], [-72.5, -138], [-76.5, -136.5], [-65.5, -140.5], [-59, -136.5], [-53, -140], [-47.5, -135.5], [-68, -135.5], [-51.5, -135], [-55, -133], [-60.5, -132], [-69.5, -131], [-65, -132], [-48, -131.5], [-74, -129], [-64, -127.5], [-56.5, -127], [-48, -127], [-70, -126.5], [-74, -123], [-63.5, -122.5], [-53, -122], [-48.5, -122.5], [-70, -120.5], [-66, -118], [-56, -117.5], [-48.5, -115]] },
  { name: 'Elk Glade', x: -16, z: -92, y: 13.5, rim: [7, 6, 2, 3], cleared: [[-3.5, -106.5], [-8.5, -105], [-13.5, -104.5], [-26.5, -104.5], [-22, -104.5], [-17.5, -104], [-10, -101.5], [-4, -102], [-18, -99], [-25.5, -96], [-13, -97], [-8, -96], [-1.5, -91.5], [-26, -90.5], [-21, -92.5], [-17.5, -91], [-12.5, -92], [-8.5, -92], [-13.5, -87.5], [-3, -87.5], [-15, -84], [-9.5, -86.5], [-26, -84.5], [-21.5, -84], [-10, -82.5], [-26, -79.5], [-17, -78.5]] },
  { name: 'Pelican Sands', x: -190, z: 176, y: 1.5, rim: [0, 0, 5, 7], bare: 'sand', cleared: [[-198, 165], [-188, 166], [-193.5, 171.5], [-188.5, 172.5], [-182.5, 172.5], [-193, 175], [-182, 182], [-183.5, 189.5], [-192.5, 192]] },
  { name: 'Cricket Green', x: 66, z: 114, y: 5, rim: [7, 0, 3, 4], cleared: [[65, 109], [54, 112], [71, 116], [76.5, 116.5], [54.5, 118], [50, 118.5], [60.5, 121], [69, 127], [76.5, 127]] },
  { name: 'Foxglove Bank', x: 42, z: -169, y: 14.5, rim: [7, 0, 3, 3], cleared: [[48, -185.5], [53.5, -186], [53.5, -181.5], [44, -182], [49, -180], [36, -181], [40, -179], [44.5, -177], [34, -175.5], [53, -175.5], [40, -171.5], [44.5, -170.5], [35, -170.5], [49, -169.5], [54, -167.5], [31.5, -168], [36, -167], [45, -166.5], [40, -167], [49, -163], [37, -163], [32, -163.5], [41.5, -162], [51, -159], [35.5, -159.5], [40, -158.5]] },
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
