// Each island is built on the server the first time a room chooses it.
import { buildLevel } from './level.ts';
import { type IslandLevel, chartOf } from './chart.ts';
import { lieAt, type World } from '../../engine/world.ts';
import { ISLAND, CINDER, PARROT } from './maps.ts';
import { cleared } from './visitors/grounds.ts';
import home from './levels/island.json' with { type: 'json' };
import cinder from './levels/cinder.json' with { type: 'json' };
import parrot from './levels/parrot.json' with { type: 'json' };

const levels = { [ISLAND]: home, [CINDER]: cinder, [PARROT]: parrot } as unknown as Record<number, IslandLevel>;
const built: World[] = [];
/** Whether a world is the island, without building it to find out. */
export const isIsland = (w: World) => w === built[ISLAND];
export const isPlayable = (w: World) => built.includes(w);
/** Never change it. */
export function island(map = ISLAND): World {
  if (built[map]) return built[map];
  const level = levels[map];
  const w = buildLevel(map === ISLAND ? cleared(level) : level, level);
  const { ashore, loot, home } = chartOf(w);
  // Robots with nothing better to do go between these.
  w.scattered = [
    ...w.scattered,
    ...(home ? ashore : []).map(p => ({ x: p.x, y: lieAt(w, p.x, p.z), z: p.z, yaw: 0 })),
    ...loot.map(([x, y, z]) => ({ x, y, z, yaw: 0 })),
  ];
  return (built[map] = w);
}
