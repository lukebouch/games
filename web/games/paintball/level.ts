// Builds Paintball's levels, out of its own pieces and with what lives and moves about on each.
import { buildLevel as build, type Level } from '../../engine/level.ts';
import type { World } from '../../engine/world.ts';
import { defenseAt, placeSides } from './maps/defense.ts';
import { DECOR } from './maps/decor.ts';
import { catalogue } from './pieces/index.ts';

export function buildLevel(l: Level): World {
  const w = build(l, catalogue);
  const decor = DECOR[l.name];
  if (decor) w.decor = decor;
  const site = defenseAt(w.name);
  if (site) placeSides(w, site);
  return w;
}
