// For tests only: a match with nothing about that the dice put there, so that whatever a test sets out is all there is in anybody's way.
import type { World } from '../paintball/world.ts';
import type { Splashdown } from './match.ts';
import type { Part } from './parts.ts';
import { Field, furnish } from './toys/toy.ts';

/** What each of those parts has that no other does: the toys, the animals and the great wave. */
const CHANCE = ['toys', 'herds', 'send'];
export function bare<M extends Splashdown>(m: M): M {
  const parts = m.parts as Part[];
  parts.splice(0, parts.length, ...parts.filter(p => !CHANCE.some(k => k in p)));
  furnish((m as unknown as { land: World }).land, new Field());
  return m;
}
