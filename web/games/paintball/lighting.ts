import { LIGHTING as standard } from '../../kit/three/quality.ts';
import { oneOf, preference } from '../../kit/input/store.ts';

export const LIGHTING = [...standard, 'Ultra'] as const;
export type Lighting = typeof LIGHTING[number];
export const lighting = preference<Lighting>('paintball:lighting', 'Auto', oneOf(...LIGHTING));
