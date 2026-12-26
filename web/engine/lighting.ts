import { LIGHTING as standard } from '../kit/three/quality.ts';

/** How much is spent on light, for a player to choose from. */
export const LIGHTING = [...standard, 'Ultra'] as const;
export type Lighting = (typeof LIGHTING)[number];
