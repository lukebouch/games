import type { Manifest } from '../../shared/client/game.ts';
import info from './rules.ts?info';
import art from './art.svg';

export default {
  info,
  art,
  first: {
    setting: 'mode',
    ask: 'How do you want to play?',
    about: ['Team up through 10 escalating missions against 9 enemy tank tiers.', 'Free-for-all tank battles on tabletop arenas.'],
  },
  load: async () => (await import('./client.ts')).tanksRebirth,
} satisfies Manifest;
