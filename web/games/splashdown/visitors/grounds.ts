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
  { name: 'Bison Meadow', x: 2, z: -132, y: 7.5, rim: [7, 7, 7, 7], cleared: [[6.5, -145], [16, -144.5], [-11, -144.5], [-4.5, -144.5], [0, -145], [3, -142], [-7.5, -140.5], [9.5, -140.5], [-2.5, -139.5], [2.5, -137.5], [-9, -135.5], [14, -135.5], [9, -135], [0.5, -133.5], [-6, -131], [7, -130], [12.5, -129.5], [16.5, -130], [-10, -128], [0.5, -126.5], [-8.5, -124.5], [-4.5, -123.5], [11.5, -123], [8, -122.5], [15.5, -122.5], [-13, -120], [1.5, -119.5], [14, -118], [19, -118], [9, -118], [21, -114], [16.5, -114.5]] },
  { name: 'Sandpiper Strand', x: 76, z: 42, y: 0.5, rim: [0, 7, 3, 7], bare: 'sand', cleared: [[62.5, 30.5], [81.5, 32.5], [86, 31], [88.5, 36], [75, 40.5], [65.5, 43], [84.5, 44.5], [69, 49], [79, 48.5], [84, 53], [57, 53.5], [66.5, 54]] },
  { name: 'Pelican Sands', x: -194, z: 177, y: 1, rim: [0, 7, 3, 1], bare: 'sand', cleared: [[-205, 168], [-191, 167.5], [-184, 167], [-198, 169.5], [-179.5, 173], [-202.5, 174.5], [-206.5, 179], [-195, 177], [-185, 183.5], [-207, 184.5], [-179.5, 184.5], [-198.5, 189.5], [-175, 187], [-193, 191], [-189, 192]] },
  { name: 'Larkspur Meadow', x: -200, z: -38, y: 16.5, rim: [3, 2, 6, 7], cleared: [[-211, -51], [-206, -49.5], [-202, -52.5], [-188.5, -52.5], [-187, -48], [-193, -47], [-211.5, -46.5], [-197.5, -45], [-203, -44.5], [-186.5, -44.5], [-211.5, -42], [-190.5, -41.5], [-206, -40.5], [-195, -36.5], [-201.5, -35], [-206, -36], [-186.5, -34], [-194, -32], [-200.5, -31], [-213.5, -30.5], [-205, -30], [-190, -27.5], [-193.5, -26], [-185.5, -26.5], [-186, -21.5]] },
  { name: 'Huckleberry Flat', x: -61, z: -128, y: 16.5, rim: [2, 7, 0, 7], cleared: [[-74, -143.5], [-73, -137], [-65.5, -139.5], [-60.5, -140], [-48, -144], [-50.5, -139.5], [-43.5, -141.5], [-61, -135.5], [-56, -135], [-48, -135], [-65.5, -134.5], [-71, -131.5], [-65.5, -131], [-60.5, -131], [-50, -131], [-56.5, -130], [-76, -129.5], [-60.5, -127.5], [-72, -126.5], [-47.5, -126.5], [-65.5, -126.5], [-56.5, -123.5], [-74.5, -122], [-67.5, -122], [-63.5, -122.5], [-52.5, -123], [-48.5, -122], [-50.5, -118], [-44.5, -119], [-56.5, -118.5], [-67, -116.5]] },
  { name: 'Elk Glade', x: 64, z: -88, y: 9.5, rim: [0, 7, 1, 0], cleared: [[58.5, -95.5], [65, -97], [72.5, -100], [74, -96], [53.5, -95.5], [66, -93], [55, -91.5], [73, -90.5], [68, -88], [72, -87], [69.5, -82], [74.5, -82.5], [56.5, -83.5], [66, -82.5], [59.5, -79.5], [80, -80], [68.5, -78], [79, -75.5], [60, -75.5]] },
  { name: 'Cricket Green', x: -15, z: -91, y: 13, rim: [7, 5, 1, 0], cleared: [[-8.5, -105], [-3, -105], [1.5, -104.5], [-13.5, -104.5], [-26.5, -105], [-22, -100], [-21.5, -104], [-3.5, -101], [-14.5, -100], [-6, -96.5], [-26, -95.5], [-10, -96.5], [-1.5, -95], [-15.5, -95.5], [-20.5, -93], [-1.5, -91.5], [-8.5, -92], [-24.5, -91.5], [-16, -88], [-12, -88.5], [-20.5, -87], [-7.5, -87.5], [-28, -84], [-9, -84.5], [-19.5, -83], [-15.5, -83.5], [-23, -82.5], [-9, -80], [-21.5, -78], [-18, -78], [-13, -78.5]] },
  { name: 'Driftwood Strand', x: -225, z: 217, y: 1, rim: [0, 3, 0, 0], bare: 'sand', cleared: [[-238, 206], [-226.5, 207.5], [-222, 212], [-218, 215], [-236, 221], [-216, 222], [-227, 225]] },
  { name: 'Foxglove Bank', x: 41, z: -167, y: 14, rim: [7, 0, 1, 2], cleared: [[50, -183.5], [54.5, -185.5], [45, -184], [40.5, -179.5], [48.5, -179], [53.5, -177], [33, -179], [42.5, -175], [48.5, -175], [36, -175.5], [53, -172], [45.5, -170.5], [35, -170.5], [32, -166.5], [38.5, -167], [49, -166], [43, -166], [32.5, -162], [38.5, -163], [44.5, -161.5], [48, -160.5], [38, -158.5]] },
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
