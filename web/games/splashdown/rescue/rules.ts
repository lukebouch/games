// Going down and being helped up again. With sides, whoever is soaked through isn't out while a friend of theirs is
// still up: they are floored, and crawl about until a friend has dried them off or their time is up.
import { ticks } from '../../../engine/numbers.ts';

/** Seconds that someone floored has, the first time and each time after, the last of them from then on. */
const LASTS = [30, 20, 12] as const;
/** The same in ticks, `times` being how often they have been soaked through by now. */
export const lastsFor = (times: number) => ticks(LASTS[Math.min(Math.max(times, 1), LASTS.length) - 1]);
/** Ticks that drying somebody off takes. Their own time stands still for it. */
export const TOWEL = ticks(4);
/** How near a friend has to be for it, in metres along the ground, and up or down. */
export const BESIDE = 2;
export const LEVEL = 1.5;
/** How wet someone is as they go down, and as they get up. Down, they don't dry, and at 1 they are out. */
export const DAMP = 0.5;
/** How fast they crawl, as a share of how fast anyone creeps, and swim. */
export const CRAWL = 0.7;
/** Seconds for which someone is told that they are down, and by whom. */
export const TOLD = 3;
/** `floored` in View: three numbers each, their id, the seconds they have left, and how dry they are, in hundredths. */
export const FLOORED = 3;
