import type { Manifest } from '../../shared/client/game.ts';
import info from './rules.ts?info';
import art from './art.svg';
import { FILES } from './maps/files.ts';

/** A bird’s-eye view of each map, made by `npm run pictures`. Only the one in sight is fetched. */
const pictures = import.meta.glob<string>('./maps/pictures/*.webp', { eager: true, query: '?url', import: 'default' });
/** In the order of FILES. */
const ABOUT = [
  'Climb the bell tower above the square or slip down the well into the old cistern.',
  'Cross the treetop bridges to the three-storey fort, explore the crystal cavern or head for the logging creek.',
  'Follow the sunflowers past the farmhouses to the water mill. Can you spot what the wheel turns?',
  'It’s the Duck Fair at the castle between the creeks, and the Golden Duck has left her plinth. Her ducklings are all over the valley.',
  'It’s regatta day at the two summer camps. Watch for jumping fish between the racing canoes.',
  'Follow the herds up the pass under the cable cars. At night, the northern lights sweep over the snow.',
  'The morning catch is in. Ring the fish auction bell or climb the lighthouse to watch the boats come in.',
  'Search the stranded ship and the palm islands for buried treasure. The macaws keep watch over Skull Cave.',
  'Crouch under the CANYON arch to ride the coaster, or explore the rainbow slides, carnival and haunted mansion',
  'The last train has brought the lanterns for tonight’s festival. Where’s the departure bell?',
  'The bank’s been robbed. Check the saloon, follow the creek past the mine and look behind the waterfall.',
  'Storm the drawbridge, climb the siege tower or follow the crystals through the mountain. Hold the dragon egg until it hatches.',
  'Storm the shovel bridges or follow the coins under the moat. Hold the sand throne beneath the giant umbrella.',
  'Take the gantry or slip through the exhaust trench. Hold the launch console to send the rocket up.',
  'Board the icebreaker by the bow or sneak through the cargo hold. Take the ship’s wheel and watch for whales.',
  'Dash between the speakers or sneak in backstage. Hold the main stage to start the show.',
  'Climb the garden bridges or slip through the tunnels below. Can you ring the giant bee?',
];
const showcase: Manifest['showcase'] = {
  setting: 'map',
  choices: {
    [-1]: { about: 'A map that fits everyone, different each match' },
    ...Object.fromEntries(
      FILES.map((f, i) => [i, { picture: pictures[`./maps/pictures/${f}.webp`], about: ABOUT[i] }]),
    ),
  },
};

const first: Manifest['first'] = {
  setting: 'mode',
  ask: 'What do you want to play?',
  about: {
    0: 'The most splats wins',
    2: 'Hold the hill the longest',
    4: 'Bring their flag home',
    9: 'Freeze rivals and thaw friends',
    5: 'One life, closing ring',
    8: 'Storm or hold the point',
    7: 'Roam with no score or clock',
  },
};

export default {
  info,
  art,
  preview:
    'Tag the other team with paint. Duck through tunnels, climb to the rooftops and sneak away with their flag. Or explore the maps together with the clock off.',
  first,
  showcase,
  load: async () => (await import('./client.ts')).paintball,
} satisfies Manifest;
