// How wet anyone gets. Nobody is out at the first hit here: each one soaks them some more, they dry off once left
// alone, and at 1 they are soaked through and out.
import { MACHINE, PISTOL, RIFLE, RPG, SNIPER, type Gun } from '../fight/numbers.ts';
import { ticks } from '../../../engine/numbers.ts';
import { BLUNDERBUSS, BOUNCER, BUBBLES, DROPS, SLINGSHOT } from '../arms/guns.ts';

/**
 * How much of the way to soaked one hit of each gun's takes someone. A balloon or a grenade does the same to everyone
 * in its reach.
 */
const HIT: Record<number, number> = {
  [RIFLE]: 0.2,
  [SNIPER]: 0.7,
  [PISTOL]: 0.2,
  [MACHINE]: 0.09,
  [RPG]: 0.8,
  [BLUNDERBUSS]: 0.25,
  [BOUNCER]: 0.34,
  [BUBBLES]: 0.3,
  [SLINGSHOT]: 0.55,
  [DROPS]: 0.35,
};
export const GRENADE_HIT = 0.6;
export const hitOf = (gun: Gun | undefined) => (gun === undefined ? GRENADE_HIT : HIT[gun]);
/**
 * Ticks without a hit before anyone starts to dry, and how much they dry each tick from then on: from soaked to dry in
 * 12 seconds.
 */
export const DRIPS = ticks(3);
export const DRIES = 1 / ticks(12);
/** How much a raincoat takes before it is wet through and gone. */
export const COAT = 0.6;
/** Standing in water, an empty tank fills in this many ticks, and what is carried to spare in this many. */
export const FILLS = ticks(2.5);
export const TOPS = ticks(6);
/** From here on it shows as a warning. */
export const SODDEN = 0.6;
/** `soaks` in View: two numbers each for everyone who is wet at all, their id and how wet, in hundredths. */
export const SOAK = 2;
