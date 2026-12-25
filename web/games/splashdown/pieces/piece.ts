// Splashdown's pieces: its own, on top of those any game may use.
import { COMMON } from '../../../engine/pieces/index.ts';
import { Catalogue } from '../../../engine/pieces/piece.ts';

export const PIECES = new Catalogue(COMMON);
export const piece = PIECES.piece;
