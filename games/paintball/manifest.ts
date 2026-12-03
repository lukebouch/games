import type { Manifest } from '../../shared/client/game.ts';
import info from './rules.ts?info';
import art from './art.svg';
import { FILES } from './maps/files.ts';

/** Each map from the south-east and above, made by `npm run pictures`. Only the one in sight is fetched. */
const pictures = import.meta.glob<string>('./maps/pictures/*.webp', { eager: true, query: '?url', import: 'default' });
/** In the order of FILES. */
const ABOUT = [
  'A hillside village round a market square, by the sea',
  'Adobe streets and a railway in a desert canyon',
  'A walled fort in the woods',
  'Farmhouses along a winding creek',
  'A castle among hills and valleys',
  'City blocks, alleys and rooftops',
  'Where the city meets the park',
  'Two summer camps across a lake',
  'A fort on a mountain pass',
  'Two old towns across a harbour',
];
const showcase: Manifest['showcase'] = {
  setting: 'map',
  choices: { [-1]: { about: 'A map that fits everyone, different each match' }, ...Object.fromEntries(FILES.map((f, i) => [i, { picture: pictures[`./maps/pictures/${f}.webp`], about: ABOUT[i] }])) },
};

export default { info, art, showcase, extra: { label: 'Level editor', href: './?edit' }, load: async () => (await import('./client.ts')).paintball } satisfies Manifest;
