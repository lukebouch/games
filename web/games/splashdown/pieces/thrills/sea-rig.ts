// The rig out at sea.
import { num } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { rig } from '../rig/rig.ts';

/**
 * A drilling rig over deep water, its main deck at 0 and its legs down to the bed, with ladders up from the sea. Give
 * it about 9 m over the sea. 30 m by 26. A zip line goes from high on its derrick to a spot `x`, `y`, `z` from its
 * middle, if that is anywhere.
 */
piece('Landmarks', 'ground', 'Sea rig', { x: num(0, -400, 400), y: num(0, -60, 60), z: num(0, -400, 400) }, rig);
