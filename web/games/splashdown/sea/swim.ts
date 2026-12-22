// Swimming and diving, a tick at a time. The server and browsers both run it.
import type { Way } from '../jumper.ts';

/** How they swim, while they are out of their depth: `under` once their head is below the surface. */
export type Swim = { under?: true };

/** In water over their depth. */
export const swim: Way = () => null;
