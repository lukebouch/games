// The island, built once on the server.
import { buildLevel } from './level.ts';
import { type Level } from '../../engine/level.ts';
import { lieAt, type World } from '../../engine/world.ts';
import { ASHORE, LOOT } from './places.ts';
import { cleared } from './visitors/grounds.ts';
import level from './levels/island.json' with { type: 'json' };

let built: World | null = null;
/** Whether a world is the island, without building it to find out. */
export const isIsland = (w: World) => w === built;
/** Never change it. */
export function island(): World {
  if (built) return built;
  const w = buildLevel(cleared(level as unknown as Level));
  // Robots with nothing better to do go between these.
  w.scattered = [
    ...w.scattered,
    ...ASHORE.map(p => ({ x: p.x, y: lieAt(w, p.x, p.z), z: p.z, yaw: 0 })),
    ...LOOT.map(([x, y, z]) => ({ x, y, z, yaw: 0 })),
  ];
  return (built = w);
}
