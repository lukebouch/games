// How whatever moves about the field is lit when it isn't by where it is.
import type { Light } from '../../kit/three/boxes.ts';

/** In the open air, and under water. */
export const AIR: Light = [0, 0, 0, 1];
export const DIM: Light = [0.25, 0.2, 0.12, 0.5];
/** Brighter than all around: somebody who can't be hit, a sentry about to break, and what is only a suggestion. */
export const GLOW: Light = [0.5, 0.5, 0.5, 1];
