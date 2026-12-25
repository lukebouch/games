// What every four-legged pal is made of, in each of its coats, and the colours of what they wear.
import type { Build } from './body.ts';
import { DOGS } from './coats/dogs.ts';
import { FOXES } from './coats/foxes.ts';
import { GOATS } from './coats/goats.ts';
import { PIGLETS } from './coats/piglets.ts';
import { RACCOONS } from './coats/raccoons.ts';

/** By kind (kinds.ts), those on four legs, and then by coat. */
export const BUILDS: readonly (readonly Build[] | null)[] = [DOGS, null, null, FOXES, RACCOONS, PIGLETS, GOATS, null];
/** Collars, scarves and boots. */
export const TRIMS = ['#e6483c', '#2f8fd8', '#ffc22e', '#3fb06a', '#9a5fd0', '#ff7bb0'] as const;
