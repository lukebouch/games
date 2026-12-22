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
  { name: 'Bison Meadow', x: 2, z: -134, y: 7.5, rim: [7, 7, 7, 7], cleared: [[-17, -154], [-9, -144.5], [-4, -145], [1.5, -145.5], [9, -145.5], [-8.5, -140.5], [12.5, -140.5], [-5, -139.5], [0.5, -139.5], [5, -139.5], [8, -139], [3, -135.5], [-9.5, -135.5], [-0.5, -135], [11, -135], [7, -133.5], [-8, -131], [2.5, -131], [9, -127], [13.5, -129.5], [0, -126], [4, -126.5], [-4.5, -124.5], [8, -123.5], [12, -122.5], [-11, -119], [16.5, -122]] },
  { name: 'Sandpiper Strand', x: 153, z: 236, y: 1, rim: [7, 1, 0, 7], bare: 'sand', cleared: [[160, 231], [141, 233], [151, 241], [156.5, 243.5], [161, 243]] },
  { name: 'Larkspur Meadow', x: -63, z: -127, y: 16.5, rim: [7, 7, 6, 7], cleared: [[-80, -144.5], [-81, -140], [-74.5, -140], [-70, -141], [-65.5, -140], [-70, -136], [-61.5, -140], [-61.5, -135.5], [-57, -136], [-57.5, -139.5], [-53, -139], [-53.5, -135], [-74, -135], [-74.5, -132], [-60, -131], [-67.5, -130.5], [-52.5, -126.5], [-73, -126.5], [-57, -126.5], [-78, -127], [-67.5, -124.5], [-72.5, -122], [-78, -122], [-53, -122], [-56.5, -120.5], [-68, -118.5], [-62, -119.5], [-52.5, -117], [-74, -114], [-58, -115.5], [-65, -114]] },
  { name: 'Huckleberry Flat', x: 56, z: 42, y: 1.5, rim: [2, 1, 3, 7], cleared: [[68, 31], [53, 33], [65, 36], [58.5, 44], [59, 50]] },
  { name: 'Elk Glade', x: 72, z: -89, y: 9, rim: [0, 7, 1, 7], cleared: [[67.5, -101], [72, -97], [76.5, -100], [83, -98.5], [62, -96], [66.5, -96], [76, -96], [80, -94], [85, -91], [62, -91.5], [70, -86.5], [78.5, -89.5], [60, -88], [79, -85.5], [62.5, -82.5], [64.5, -78.5], [73, -78], [76.5, -78.5], [81, -76.5]] },
  { name: 'Cricket Green', x: -16, z: -93, y: 13.5, rim: [7, 6, 3, 1], cleared: [[-8, -109], [-2, -105], [-26.5, -105], [-21.5, -102.5], [-8.5, -101], [-27, -100.5], [-4.5, -100], [-16, -100.5], [-30, -95.5], [-24, -96.5], [-8, -95.5], [-3.5, -96.5], [-12.5, -94], [-28, -91.5], [-16.5, -91.5], [-4.5, -92.5], [0, -91.5], [-22, -88], [-27, -87], [-14, -87], [-8.5, -87], [-4, -87.5], [-16, -82.5], [-23.5, -82.5], [-11, -82.5], [-30.5, -79.5], [-8.5, -78]] },
  { name: 'Foxglove Bank', x: 66, z: 114, y: 5, rim: [7, 7, 3, 7], cleared: [[54.5, 103.5], [72, 109.5], [61, 109], [74, 115], [51, 119], [65, 119.5], [61, 121], [55.5, 122], [67.5, 125], [76, 128.5]] },
  { name: 'Juniper Flat', x: 107, z: 192, y: 3.5, rim: [7, 1, 0, 7], cleared: [[103, 183.5], [106.5, 179.5], [92.5, 185], [112.5, 193], [103, 198], [92.5, 201.5], [112, 201.5]] },
  { name: 'Pelican Sands', x: -190, z: 176, y: 1.5, rim: [0, 0, 5, 7], bare: 'sand', cleared: [[-180.5, 166.5], [-189, 171], [-183.5, 173.5], [-199, 172.5], [-205, 173], [-195, 174], [-199.5, 182.5], [-188, 184], [-205, 183.5], [-186.5, 190], [-193, 191.5]] },
  { name: 'Driftwood Strand', x: -141, z: 214, y: 1.5, rim: [2, 1, 0, 1], bare: 'sand', cleared: [[-140, 204], [-133, 200.5], [-150, 204], [-144, 203], [-155, 206], [-128, 204], [-134, 212], [-143, 216], [-154, 217], [-132, 217.5], [-150, 224.5]] },
  { name: 'Marmot Green', x: 42, z: -169, y: 14.5, rim: [7, 0, 3, 3], cleared: [[48, -184.5], [53.5, -183.5], [43.5, -179], [34, -179.5], [49.5, -177.5], [36.5, -175], [46.5, -173], [36, -171.5], [52.5, -172.5], [41.5, -170.5], [47.5, -167.5], [31.5, -167], [40, -166], [52, -167], [49, -164], [54, -163], [37, -162], [42.5, -161.5], [32, -162], [49, -159.5], [53.5, -159.5]] },
  { name: 'Tern Beach', x: -223, z: 217, y: 1.5, rim: [0, 1, 5, 0], bare: 'sand', cleared: [[-226.5, 208], [-222, 212], [-233, 214], [-216, 222], [-236, 223], [-214, 234]] },
  { name: 'Bluebell Clearing', x: -137, z: 74, y: 12, rim: [3, 0, 0, 0], cleared: [[-144.5, 62.5], [-148.5, 63], [-133.5, 58], [-140, 65.5], [-128, 61], [-134.5, 65.5], [-125.5, 66.5], [-129.5, 66.5], [-144.5, 70], [-149.5, 71], [-136.5, 72.5], [-130.5, 72], [-146.5, 75], [-149.5, 80.5], [-130.5, 78.5], [-140.5, 81.5], [-145, 82.5]] },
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
