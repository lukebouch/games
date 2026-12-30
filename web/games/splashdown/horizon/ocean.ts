// One ocean, viewed from whichever island the match is on. The little profiles made by scripts/splashdown-island/
// coasts.mjs go into the existing horizon meshes at bake time. No other island is built, simulated or sent in views.
import type { Sight } from '../../../engine/surroundings.ts';
import type { IslandLevel } from '../chart.ts';
import { MAPS } from '../maps.ts';
import profiles from './coasts.json' with { type: 'json' };

type Coast = Omit<Extract<Sight, { kind: 'coast' }>, 'kind' | 'x' | 'z' | 'turn'>;
const coasts = profiles as unknown as Record<string, Coast>;

export function inOcean(l: IslandLevel): IslandLevel {
  const here = MAPS.find(m => m.name === l.name);
  const land = l.surroundings;
  if (!here || !land?.far) return l;
  const origin = { x: here.x, z: here.z };
  const seen = [...land.far.seen];
  for (const { file, x, z } of MAPS) {
    if (file === here.file || !coasts[file]) continue;
    // Keep north at the top, independent of the shore we're looking from.
    seen.push({ kind: 'coast', x, z, turn: -Math.atan2(-x, -z), ...coasts[file] });
  }
  return { ...l, surroundings: { ...land, far: { ...land.far, origin, seen } } };
}
