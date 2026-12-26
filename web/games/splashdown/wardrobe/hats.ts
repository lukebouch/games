// Every hat on the island, out of boxes. Each is drawn from the brow, where a cap sits, looking along -z, and has
// something on it in the colour of whoever wears it.
import { COMMON_HATS } from './hats/common.ts';
import type { Hat } from './hats/felt.ts';
import { RARE_HATS } from './hats/rare.ts';

/** A hat goes by its place in here. */
export const HATS = [...COMMON_HATS, ...RARE_HATS] as const;
export const hatOf = (n: number): Hat => HATS[n] ?? HATS[0];
export type HatName = (typeof HATS)[number]['name'];
export const hatNamed = (name: HatName) => HATS.findIndex(h => h.name === name);
/** Those anyone may start in, by their place in HATS. */
export const COMMON: readonly number[] = HATS.flatMap((h: Hat, i) => (h.rare ? [] : [i]));
