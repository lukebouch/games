// Puts what the island's people say into words: which line it is, with the whereabouts and names in it filled in.
import { PLACES } from '../places.ts';
import { nearest } from '../finale/trip.ts';
import { FAVOURS } from './favours.ts';
import { ASK, THANKS, linesOf } from './lines.ts';
import { FOLK } from './people.ts';

/**
 * What one of them would like done, or would swap, as told (told.ts Told.wares): which it is, of what kind, where in
 * metres, which toy, person or place it is about, and who has it.
 */
export type Ware = { favour: number; kind: number; x: number; y: number; z: number; on: number; has: number };
/** Whereabouts something is, to somebody standing at `from`. */
function whereabouts(x: number, z: number, from: { x: number; z: number }, places: typeof PLACES): string {
  const there = nearest(x, z, places);
  return there === nearest(from.x, from.z, places) ? 'just over there' : `by ${there}`;
}
/** A place's name in the middle of a sentence. */
export const placeOf = (i: number, places = PLACES) => (places[i]?.name ?? 'the beach').replace(/^The /, 'the ');
const named = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * What person `p` of FOLK says for a line as told: a cue times 64 and which it is. `who` is each of those about, by
 * number in FOLK, and `toy` the name of a toy by its number.
 */
export function saying(
  p: number,
  line: number,
  ware: Ware,
  at: { x: number; z: number },
  who: readonly number[],
  toy: (i: number) => string,
  places = PLACES,
): string {
  const cue = Math.floor(line / 64);
  const n = line % 64;
  const v = FAVOURS[n];
  if (cue === THANKS) return v?.thanks ?? '';
  const raw = cue === ASK ? v?.ask : linesOf(p, cue)[n];
  if (!raw) return '';
  return named(
    raw
      .replace('{at}', () => whereabouts(ware.x, ware.z, at, places))
      .replace('{to}', () => FOLK[who[ware.on]]?.short ?? 'a friend')
      .replace('{toy}', () => toy(ware.on))
      .replace('{place}', () => placeOf(ware.on, places)),
  );
}
