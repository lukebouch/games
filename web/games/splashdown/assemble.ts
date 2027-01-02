// Builds Splashdown's levels, out of its own pieces.
import { levelInSteps as steps } from '../../engine/level.ts';
import type { World } from '../../engine/world.ts';
import { finish } from '../../kit/steps.ts';
import { charted, type IslandLevel } from './chart.ts';
import { inOcean } from './horizon/ocean.ts';
import './pieces/standard.ts';
import { PIECES } from './pieces/piece.ts';

export const buildLevel = (l: IslandLevel, source = l) => finish(levelInSteps(l, source));
/** The same, a piece at a time. */
export function* levelInSteps(l: IslandLevel, source = l): Generator<void, World> {
  return charted(yield* steps(inOcean(l), PIECES), source);
}
