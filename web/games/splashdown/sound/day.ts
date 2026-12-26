// What the hour, the season and the weather are, for the music and for what is heard outdoors.
import type { Today } from '../skies/today.ts';

/**
 * As much of the day (skies/today.ts) as is heard. `rain`, `snow` and `storm` are how much of each there is, 0 to 1.
 */
export type Day = Pick<Today, 'season' | 'hour' | 'weather' | 'rain' | 'snow' | 'storm'>;
/** A summer's day, until it is known what day it is. */
export const FINE: Day = { season: 'summer', hour: 'day', weather: 'clear', rain: 0, snow: 0, storm: 0 };
