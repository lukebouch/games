// Builds Splashdown's levels, out of its own pieces.
import { buildLevel as build } from '../../engine/level.ts';
import { charted, type IslandLevel } from './chart.ts';
import { inOcean } from './horizon/ocean.ts';
import './pieces/standard.ts';
import { PIECES } from './pieces/piece.ts';

export const buildLevel = (l: IslandLevel, source = l) => charted(build(inOcean(l), PIECES), source);
