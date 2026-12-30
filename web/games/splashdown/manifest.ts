import type { Manifest } from '../../shared/client/game.ts';
import info from './rules.ts?info';
import art from './art.svg';
import { MAPS } from './maps.ts';

// From the air, drawn with scripts/splashdown-island/pictures.ts. The lobby uses these without building a level.
const pictures = import.meta.glob<string>('./pictures/*.webp', { eager: true, query: '?url', import: 'default' });
const about = {
  island: 'Drop into Boardwalk Park, hop on the train or hunt for golden guns in the Lost Temple.',
  cinder: 'Glide over the crater lake, ride a geyser up the Hissing Steps or explore the lava tunnels.',
  parrot: 'Cross the rope bridges, climb Macaw Rock or dive for treasure in the wrecks around the lagoon.',
};
const showcase = {
  setting: 'map',
  choices: Object.fromEntries(
    MAPS.map(({ file }, i) => [i, { picture: pictures[`./pictures/${file}.webp`], about: about[file] }]),
  ),
};
export default { info, art, showcase, load: async () => (await import('./client.ts')).splashdown } satisfies Manifest;
