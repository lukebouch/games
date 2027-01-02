// For tests only: a match with nothing about that the dice put there, so that whatever a test sets out is all there is
// in anybody's way.
import type { World } from '../../engine/world.ts';
import type { Splashdown } from './match.ts';
import type { Part } from './parts.ts';
import { bulky, type fleet } from './fleet/fleet.ts';
import { pylonsOf } from './rides/lines.ts';
import { Field, furnish } from './toys/toy.ts';

/**
 * What each of those parts has that no other does: the island event, the toys, the wild animals, those to ride, the great wave, the
 * people who live there, what grows wild, the twister, the avalanche, the balloons, what there is to play and sit on,
 * what is buried, and the small animals that take to people. The carpet belongs to the craft, which stay.
 */
const CHANCE = [
  'signature',
  'toys',
  'herds',
  'only',
  'send',
  'folk',
  'plants',
  'strike',
  'crack',
  'balloons',
  'sits',
  'caches',
  'take',
] as const;
/** `keep` is any of them to leave in. */
export function bare<M extends Splashdown>(m: M, keep?: (typeof CHANCE)[number]): M {
  const parts = m.parts as Part[];
  parts.splice(0, parts.length, ...parts.filter(p => !CHANCE.some(k => k !== keep && k in p)));
  const { land } = m as unknown as { land: World };
  if (keep !== 'balloons') bulky.delete(land);
  for (const p of parts) if ('rollUp' in p) (p as ReturnType<typeof fleet>).rollUp();
  if (keep !== 'toys') {
    furnish(land, new Field());
    m.world.posts = land.posts = pylonsOf(land);
  }
  return m;
}
