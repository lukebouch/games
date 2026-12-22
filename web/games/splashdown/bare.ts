// For tests only: a match with nothing about that the dice put there, so that whatever a test sets out is all there is in anybody's way.
import type { World } from '../paintball/world.ts';
import type { Splashdown } from './match.ts';
import type { Part } from './parts.ts';
import { Field, furnish } from './toys/toy.ts';

/** What each of those parts has that no other does: the toys, the animals and the great wave. */
const CHANCE = ['toys', 'herds', 'send'] as const;
/** `keep` is any of them to leave in. */
export function bare<M extends Splashdown>(m: M, keep?: typeof CHANCE[number]): M {
  const parts = m.parts as Part[];
  parts.splice(0, parts.length, ...parts.filter(p => !CHANCE.some(k => k !== keep && k in p)));
  if (keep !== 'toys') furnish((m as unknown as { land: World }).land, new Field());
  return m;
}
