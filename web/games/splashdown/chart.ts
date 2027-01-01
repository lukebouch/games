// Where things belong on a particular island. The heights stay the same through visitors, weather and changes of
// season, even though the world and its colours may be new. Rooms can play on different islands at the same time.
import type { Level, Placed } from '../../engine/level.ts';
import type { World } from '../../engine/world.ts';
import { PLACES, LOOT, CLEARINGS } from './places.ts';
import * as park from './parklife/stands.ts';

export type Place = (typeof PLACES)[number] & {
  /** A place of the same sort on Splashdown Island, for the things that grow or turn up there. */
  like?: string;
};
export type Spots = typeof LOOT;
export type Chart = {
  places: readonly Place[];
  loot: Spots;
  clearings: Spots;
  park: typeof park;
};
export type IslandLevel = Level & { chart?: Chart };

function index(chart: Chart, pieces: readonly Placed[]) {
  const { places, loot, clearings } = chart;
  return {
    ...chart,
    home: chart === original,
    pieces,
    ashore: places.filter(p => !p.sea),
    havens: [...loot, ...clearings],
  };
}
export const original: Chart = { places: PLACES, loot: LOOT, clearings: CLEARINGS, park };
const fallback = index(original, []);
const known = new WeakMap<World['terrain']['h'], ReturnType<typeof index>>();

/** The original island keeps its chart in places.ts and parklife/stands.ts. The others carry it in their level. */
export function charted(w: World, level: IslandLevel) {
  const chart = level.chart ?? original;
  known.set(w.terrain.h, index(chart, level.pieces));
  // The island builder surveys the ground before it assigns the park sites. Once assigned, keep those
  // patches clear even on days when the campsite or stall is packed away.
  if (chart.park) {
    const { SPRINGS, STALLS, FIRES, KITES, RODS, VIEWERS } = chart.park;
    const clear =
      (radius: number) =>
      ([x, y, z]: readonly [number, number, number, ...unknown[]]) =>
        [x, y, z, radius] as const;
    const mown = [
      ...SPRINGS.map(clear(2.8)),
      ...FIRES.map(clear(2.1)),
      ...STALLS.map(clear(1.9)),
      ...KITES.map(clear(1.1)),
      ...RODS.map(clear(1)),
      ...VIEWERS.map(clear(0.85)),
      ...chart.loot.map(clear(0.7)),
    ];
    for (const m of w.marks ?? []) {
      if (m.kind === 'loot' || m.kind === 'chest') mown.push([m.x, m.y, m.z, 0.7]);
    }
    w.mown = mown;
  }
  return w;
}

export const chartOf = (w: World | null) => (w && known.get(w.terrain.h)) ?? fallback;
