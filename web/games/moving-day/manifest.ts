import type { Manifest } from '../../shared/client/game.ts';
import info from './rules.ts?info';
import art from './art.svg';
import { HOUSE_NAMES } from './houses/names.ts';

// npm run houses draws these with the same scene as a match.
const pictures = import.meta.glob<string>('./houses/pictures/*.webp', { eager: true, query: '?url', import: 'default' });
const first = {
  setting: 'house', ask: 'Which house?',
  about: {
    [-1]: 'A different job each time.',
    0: 'One way out. Mind the cat.',
    1: 'Long halls. A dog who plays fetch.',
    2: 'A narrow gangplank and a goose.',
    3: 'Split up and take a staircase each.',
  },
  pictures: Object.fromEntries(HOUSE_NAMES.map((_, i) => [i, pictures[`./houses/pictures/${i}.webp`]])),
} satisfies Manifest['first'];

export default { info, art, first, load: async () => (await import('./client.ts')).movingDay } satisfies Manifest;
