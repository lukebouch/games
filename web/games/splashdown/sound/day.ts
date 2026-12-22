// What the hour, the season and the weather are, for the music and for what is heard outdoors. The one place that says so: once the skies are in (skies/today.ts), `dayOf` is `today`.
import type { View } from '../protocol.ts';

/** `rain`, `snow` and `storm` are how much of each there is, 0 to 1. */
export type Day = { season: 'spring' | 'summer' | 'autumn' | 'winter'; hour: 'dawn' | 'day' | 'golden' | 'dusk' | 'night'; weather: 'clear' | 'cloud' | 'fog' | 'rain' | 'storm' | 'snow'; rain: number; snow: number; storm: number };
export const FINE: Day = { season: 'summer', hour: 'day', weather: 'clear', rain: 0, snow: 0, storm: 0 };
export const dayOf = (_view: View | null): Day | null => FINE;
