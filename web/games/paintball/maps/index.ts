import type { World } from '../../../engine/world.ts';
import { buildLevel } from '../level.ts';
import { type Level } from '../../../engine/level.ts';
import oldTown from '../levels/old-town.json' with { type: 'json' };
import fortPaintball from '../levels/fort-paintball.json' with { type: 'json' };
import millCreek from '../levels/mill-creek.json' with { type: 'json' };
import castleCreek from '../levels/castle-creek.json' with { type: 'json' };
import lakesideCamp from '../levels/lakeside-camp.json' with { type: 'json' };
import alpinePass from '../levels/alpine-pass.json' with { type: 'json' };
import harbourTown from '../levels/harbour-town.json' with { type: 'json' };
import pirateCove from '../levels/pirate-cove.json' with { type: 'json' };
import adventureIsland from '../levels/adventure-island.json' with { type: 'json' };
import lanternExpress from '../levels/lantern-express.json' with { type: 'json' };
import goldRushGulch from '../levels/gold-rush-gulch.json' with { type: 'json' };
import dragonsKeep from '../levels/dragons-keep.json' with { type: 'json' };
import operationSandcastle from '../levels/operation-sandcastle.json' with { type: 'json' };
import blastOff from '../levels/blast-off.json' with { type: 'json' };
import deepFreeze from '../levels/deep-freeze.json' with { type: 'json' };
import soundcheck from '../levels/soundcheck.json' with { type: 'json' };
import skylineGardens from '../levels/skyline-gardens.json' with { type: 'json' };

// JSON imports widen the block tuples to arrays. The level tests check the files against the schema.
import gumballGrove from '../levels/gumball-grove.json' with { type: 'json' };
const levels: (Omit<Level, 'surroundings'> & { surroundings?: unknown })[] = [
  oldTown,
  fortPaintball,
  millCreek,
  castleCreek,
  lakesideCamp,
  alpinePass,
  harbourTown,
  pirateCove,
  adventureIsland,
  lanternExpress,
  goldRushGulch,
  dragonsKeep,
  operationSandcastle,
  blastOff,
  deepFreeze,
  soundcheck,
  skylineGardens,
  gumballGrove,
];

/**
 * An id, as used in View.map and the `map` setting, is a place in this list. Its names are in the order of MAP_NAMES.
 */
export const MAPS: { name: string; level: Level }[] = (levels as Level[]).map(level => ({ name: level.name, level }));
const built = new Map<number, World>();
/** The finished map, built once. Never change it. */
export function worldOf(id: number): World {
  const w = built.get(id) ?? buildLevel(MAPS[id].level);
  built.set(id, w);
  return w;
}
