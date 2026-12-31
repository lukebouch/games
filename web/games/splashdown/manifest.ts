import type { Manifest } from '../../shared/client/game.ts';
import info from './rules.ts?info';
import art from './art.svg';
import { MAPS } from './maps.ts';

// From the air, drawn with scripts/splashdown-island/pictures.ts. The lobby uses these without building a level.
const pictures = import.meta.glob<string>('./pictures/*.webp', { eager: true, query: '?url', import: 'default' });
const about = {
  island: 'Ride the Sky Saucer for a prize and watch the fireworks at Boardwalk Park’s carnival.',
  cinder: 'When the volcano erupts, ride a giant geyser over the roads cut off by lava.',
  parrot: 'At low tide, cross the sandbars and follow the gold crosses to treasure in hidden caves.',
};
const showcase = {
  setting: 'map',
  choices: Object.fromEntries(
    MAPS.map(({ file }, i) => [i, { picture: pictures[`./pictures/${file}.webp`], about: about[file] }]),
  ),
};
export default {
  info,
  art,
  showcase,
  preview:
    'Parachute into a water fight. Find a water gun, keep your tank full and stay inside the shrinking ring. Get soaked through and you’re out.',
  load: async () => (await import('./client.ts')).splashdown,
} satisfies Manifest;
