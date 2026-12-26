// The places people hid treasure on Splashdown's island.
import { choice } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { desert } from './desert-shrine.ts';
import { ice } from './ice-shrine.ts';
import { jungle } from './jungle-shrine.ts';

/**
 * An old stone shrine with a gilded chest under its roof. 9 m by 9, open to the south. Each has something odd about it
 * for whoever looks twice.
 */
piece('Landmarks', 'ground', 'Hidden shrine', { look: choice('jungle', 'jungle', 'ice', 'desert') }, (k, { look }) =>
  ({ jungle, ice, desert })[look](k),
);
