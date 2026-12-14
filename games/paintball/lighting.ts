import { LIGHTING, type Lighting } from '../../kit/three/quality.ts';
import { oneOf, preference } from '../../kit/input/store.ts';

export { LIGHTING, type Lighting };
export const lighting = preference<Lighting>('paintball:lighting', 'Auto', oneOf(...LIGHTING));
