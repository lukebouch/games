import type { Manifest } from '../../shared/client/game.ts';
import info from './rules.ts?info';
import art from './art.svg';

export default {
  info,
  art,
  highlights: ['size', 'lives', 'time'],
  load: async () => (await import('./client.ts')).boomParty,
} satisfies Manifest;
