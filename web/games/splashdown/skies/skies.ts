// The server's side of the days: it picks one for the match and when its weather turns, and how far off robots can make
// anyone out in it.
import { clamp } from '../../../kit/math.ts';
import type { Host, Part } from '../parts.ts';
import { DAYS } from './days.ts';
import type { Flight } from '../flight.ts';
import { DOWNWIND, dayAt, type Told } from './today.ts';

/** What a room's last match was played on. The music is the one thing that is the same for all of a room's matches. */
const last = new WeakMap<object, number>();
/** Which of DAYS to play on: the one asked for, or any but the last. */
export function pick(wanted: number, rnd: () => number, room?: object): number {
  const was = room && last.get(room);
  const n = DAYS[wanted] ? wanted : anyBut(was, rnd);
  if (room) last.set(room, n);
  return n;
}
const anyBut = (was: number | undefined, rnd: () => number) =>
  was === undefined ? Math.floor(rnd() * DAYS.length) : (was + 1 + Math.floor(rnd() * (DAYS.length - 1))) % DAYS.length;
/**
 * The weather turns once people are down and about, but before there are only a few of them left to see it: how much of
 * the match is still to go, at the most and the least.
 */
const EARLY = 0.76;
const LATE = 0.62;
/**
 * How far off anyone can be made out, as a share of how far on a clear day: what is hidden from people by the weather
 * or the dark is hidden from robots too.
 */
export function sight([n, turns]: Told['sky'], left: number): number {
  const { look, turns: to, hour } = DAYS[n];
  const u = dayAt([n, turns], left).turned;
  const at = (f: (l: typeof look) => number) => f(look) + (to ? f({ ...look, ...to.look }) - f(look) : 0) * u;
  // Fog that lies higher than their heads.
  const bank = at(l => (l.bank && l.bank[0] > 5 ? l.bank[1] : 0));
  const far = at(l => l.far ?? 1050);
  return Math.max(0.3, clamp(far / 600, 0.3, 1) * (1 - Math.min(0.5, bank * 14)) * (hour === 'night' ? 0.8 : 1));
}

/**
 * What the wind does to a canopy as the match begins, in metres a second: nothing in a breeze, and never as fast as it
 * glides.
 */
export function windOf(n: number): Flight['wind'] {
  const blow = Math.min(3.2, ((DAYS[n].look.wind ?? 1) - 1.2) * 1.9);
  const r = (v: number) => Math.round(v * blow * 100) / 100;
  return blow > 0.3 ? [r(DOWNWIND[0]), r(DOWNWIND[1])] : undefined;
}

/**
 * `whole` is how many seconds of play there are in a match, and `room` something that is the same for all of a room's
 * matches.
 */
export function skies(h: Host, wanted: number, whole: number, room?: object): Part & { wind: Flight['wind'] } {
  const n = pick(wanted, h.rnd, room);
  const told: Told = { sky: [n, DAYS[n].turns ? Math.round(whole * (LATE + (EARLY - LATE) * h.rnd())) : 0] };
  return { wind: windOf(n), view: () => told, sight: () => sight(told.sky, h.played ? h.left : Infinity) };
}
