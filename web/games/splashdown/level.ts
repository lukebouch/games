// Builds Splashdown's levels, out of its own pieces.
import { buildLevel as build, type Level } from '../../engine/level.ts';
import { catalogue } from './pieces/index.ts';

export const buildLevel = (l: Level) => build(l, catalogue);
