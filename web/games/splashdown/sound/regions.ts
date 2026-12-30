// The islands by ear. The music and ambient sounds go by the district that surrounds the player.
import type { World } from '../../../engine/world.ts';
import { chartOf, original, type Chart } from '../chart.ts';
import { clamp } from '../../../kit/math.ts';

/** The parts of the island with music of their own (themes.ts). */
export const DISTRICTS = ['peaks', 'grove', 'lake', 'canyon', 'fair', 'coast', 'farm', 'temple', 'swamp'] as const;
export type District = (typeof DISTRICTS)[number];
/** Its middle and how far its music is all there, in metres. */
export type Region = { is: District; x: number; z: number; r: number };
const all = (is: District, ...at: [x: number, z: number, r: number][]): Region[] =>
  at.map(([x, z, r]) => ({ is, x, z, r }));
/** Everywhere between belongs to whichever is nearest, only quieter. */
export const REGIONS: readonly Region[] = [
  // Thunder Peaks, Granite Valley, the ice cave, the fire lookout and the observatory.
  ...all('peaks', [-173, -161, 40], [-153.5, -90, 32], [-231, -161, 22], [-243, -62, 18], [12, -173, 14]),
  // Giant Grove, the west wood, Fern Gorge with the crashed aeroplane, Mushroom Hollow, and the standing stones.
  ...all('grove', [-210.5, 13.5, 42], [-205, 68, 28], [78, -146, 34], [-82, -233, 20], [134, -177, 16]),
  // Mirror Lake, the campground, the ranger station, and the cabin and chapel on the way east.
  ...all('lake', [-73, -52.5, 48], [18, -72, 24], [-30, 64, 18], [207, -146, 16]),
  // Geyser Basin, Red Canyon, Dry Gulch, the old mine and what came down beside it.
  ...all('canyon', [-98, 54, 36], [-30, 138, 52], [6, 186.5, 24], [-14, 220, 26], [58, 239, 12]),
  // Boardwalk Park and the main street.
  ...all('fair', [186, 172, 70], [76, 82, 32]),
  // Lighthouse Point, Sea Fort, Smugglers’ Cove, the gun battery, the wreck, the cape between them, and what is out at
  // sea.
  ...all(
    'coast',
    [284, 14, 32],
    [28, -204, 26],
    [-154, -221, 27],
    [234, -144, 16],
    [-282, 165, 22],
    [235, -50, 26],
    [174, 12, 26],
    [284, 240, 18],
    [284, -231, 20],
    [-236, 114, 16],
  ),
  // Harvest Farm, Maple Mill, the ball field, the covered bridge and the roadside.
  ...all('farm', [8, -21, 24], [170, -138.5, 32], [57, -23, 24], [35, 28, 14], [112, -110, 20]),
  ...all('temple', [-266, -126, 34]),
  // Stilt Town, The Maze and the swamp.
  ...all('swamp', [-92, 200, 46], [-185.5, 216, 36], [9, 30, 12]),
];
/** How far outside a region its music has thinned to its quietest, in metres. */
export const FADE = 42;
/**
 * How much further into another they must be than out of the last before the music changes, in metres, so that nobody
 * on a border hears it flip.
 */
export const SLACK = 14;

/** How far outside a region somewhere is, in metres, below 0 inside it. */
const beyond = (q: Region, x: number, z: number) => Math.hypot(x - q.x, z - q.z) - q.r;
/** How far outside the nearest of a district's regions somewhere is. */
export function distance(is: District, x: number, z: number, regions = REGIONS) {
  let d = Infinity;
  for (const q of regions) {
    if (q.is === is) d = Math.min(d, beyond(q, x, z));
  }
  return d;
}
/** The district somewhere belongs to: `was` until another is nearer by SLACK. */
export function districtAt(x: number, z: number, was?: District | null, regions = REGIONS): District {
  let best = regions[0].is;
  let d = Infinity;
  for (const q of regions) {
    const e = beyond(q, x, z) + (q.is === was ? -SLACK : 0);
    if (e < d) {
      d = e;
      best = q.is;
    }
  }
  return best;
}
/** How much of a district's music there is somewhere: 1 in its regions, down to 0 well outside them. */
export const nearness = (is: District, x: number, z: number, regions = REGIONS) =>
  clamp(1 - distance(is, x, z, regions) / FADE, 0, 1);

const charted = new WeakMap<Chart, readonly Region[]>();
/** The other shores have their own centres. Nearby villages, forests and peaks sound like their counterparts. */
export function regionsOf(w: World): readonly Region[] {
  const chart = chartOf(w);
  if (chart.home) return REGIONS;
  let regions = charted.get(chart);
  if (!regions) {
    regions = chart.places.map(({ x, z, r, like, sea }) => {
      const p = original.places.find(q => q.name === like);
      return { x, z, r, is: !p || sea ? 'coast' : districtAt(p.x, p.z) };
    });
    charted.set(chart, regions);
  }
  return regions;
}
