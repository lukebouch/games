import { LIGHTING, type Lighting } from '../../engine/lighting.ts';
import { oneOf, preference } from '../../kit/input/store.ts';

export const lighting = preference<Lighting>('paintball:lighting', 'Auto', oneOf(...LIGHTING));
