// What day it is on the island, and what its sky and weather are doing now: the one thing to ask for whoever goes by
// either. It is worked out from the day the server picked and its clock alone, so everyone in a match gets the same.
import { lerp } from '../../../kit/math.ts';
import { DAYS, type Day, type Hour, type Season, type Weather } from './days.ts';

/** `sky` is [which of DAYS, how many seconds of play are left when it starts to turn]. It never changes in a match. */
export type Told = { sky: [day: number, turns: number] };
export type Today = {
  name: string;
  season: Season;
  hour: Hour;
  /** The weather now. It is the new one from halfway through a change. */
  weather: Weather;
  /** How far it has turned from how the day began, 0 to 1. It stays at 0 on a day that keeps its weather. */
  turned: number;
  /** How hard it rains and snows now, and how close a thunderstorm is, each 0 to 1. */
  rain: number;
  snow: number;
  storm: number;
  /** How hard it blows: 1 is a breeze, 3 a gale. */
  wind: number;
};
/** The way the wind blows on every day, along the field's axes: the way the clouds go. */
export const DOWNWIND = [0.94, 0.34] as const;
/** How hard something of its weather goes on with the day turned as far as `u`, 0 to 1. */
export function amount(day: Day, k: 'rain' | 'snow' | 'drift' | 'bolts' | 'bow' | 'wind', u: number): number {
  const from = day.look[k] ?? (k === 'wind' ? 1 : 0);
  return lerp(from, day.turns?.look[k] ?? from, u);
}
/** How far a day has turned with so many seconds of play left, 0 to 1. */
export function turned(day: Day, turns: number, left: number) {
  const u = day.turns && turns ? Math.min(1, Math.max(0, (turns - left) / day.turns.over)) : 0;
  return u * u * (3 - 2 * u);
}
/** `left` is the seconds of play left, as in a view. */
export function dayAt([n, turns]: Told['sky'], left: number): Today {
  const day = DAYS[n] ?? DAYS[0];
  const u = turned(day, turns, left);
  return {
    name: day.name,
    season: day.season,
    hour: day.hour,
    weather: day.turns && u > 0.5 ? day.turns.weather : day.weather,
    turned: u,
    rain: amount(day, 'rain', u),
    snow: amount(day, 'snow', u),
    storm: amount(day, 'bolts', u),
    wind: amount(day, 'wind', u),
  };
}
/**
 * The day by a view, or null until there is one. Before play it is how the day begins, and once it is over how it
 * ended.
 */
export const today = (v: { sky: Told['sky']; phase: string; left: number } | null): Today | null =>
  v && dayAt(v.sky, v.phase === 'ready' ? Infinity : v.phase === 'play' ? v.left : 0);
export type { Hour, Season, Weather };
