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
  known.set(w.terrain.h, index(level.chart ?? original, level.pieces));
  return w;
}

export const chartOf = (w: World | null) => (w && known.get(w.terrain.h)) ?? fallback;
