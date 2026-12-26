// Splashdown's pieces: its own, on top of those any game may use.
import { COMMON } from '../../../engine/pieces/index.ts';
import { Catalogue } from '../../../engine/pieces/piece.ts';

export const PIECES = new Catalogue(COMMON);
export const piece = PIECES.piece;
/** What a level has chosen for each of a piece's fields. */
export type Values<F extends Record<string, { is: unknown }>> = { [K in keyof F]: F[K]['is'] };
