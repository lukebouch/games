// Builds Paintball's levels, out of its own pieces and with what lives and moves about on each.
import { buildLevel as build, type Level } from '../../engine/level.ts';
import type { World } from '../../engine/world.ts';
import { defenseField } from './maps/defense.ts';
import { DEFENSE_ONLY } from './rules.ts';
import { DECOR } from './maps/decor.ts';
import { catalogue } from './pieces/index.ts';

export function buildLevel(l: Level): World {
  const w = build(l, catalogue);
  const decor = DECOR[l.name];
  if (decor) w.decor = decor;
  return DEFENSE_ONLY.has(w.name) ? defenseField(w) : w;
}
