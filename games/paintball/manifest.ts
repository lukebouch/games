import type { Manifest } from '../../shared/client/game.ts';
import info from './rules.ts?info';
import art from './art.svg';
import { FILES } from './maps/files.ts';

/** Each map from the south-east and above, made by `npm run pictures`. Only the one in sight is fetched. */
const pictures = import.meta.glob<string>('./maps/pictures/*.webp', { eager: true, query: '?url', import: 'default' });
/** In the order of FILES. */
const ABOUT = [
  'Climb the bell tower above the square or slip down the well into the old cistern.',
  'A three-storey castle with treetop bridges, a crystal cavern and a logging creek',
  'Farmhouses along a winding creek',
  'It’s the Duck Fair at the castle between the creeks, and the Golden Duck has left her plinth. Her ducklings are all over the valley.',
  'Two summer camps across a lake',
  'The pass is open: a hospice in the saddle, cable cars through the notch, herds going up and meltwater coming down',
  'The morning catch comes in to a fish auction, a ferry landing and a signal lighthouse between two old towns',
  'A stranded pirate ship between palm islands, with a skull cave and buried treasure',
  'Crouch under the CANYON arch to ride the coaster, or explore the rainbow slides, carnival and haunted mansion',
  'The last train has brought the lanterns for tonight’s festival. Where’s the departure bell?',
  'A gold-rush town astride a creek, with a saloon, a robbed bank, a mine and a hoard behind the waterfall',
];
const showcase: Manifest['showcase'] = {
  setting: 'map',
  choices: { [-1]: { about: 'A map that fits everyone, different each match' }, ...Object.fromEntries(FILES.map((f, i) => [i, { picture: pictures[`./maps/pictures/${f}.webp`], about: ABOUT[i] }])) },
};

export default { info, art, showcase, load: async () => (await import('./client.ts')).paintball } satisfies Manifest;
