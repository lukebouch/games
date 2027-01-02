import { defineGame } from '../../kit/game.ts';
import { defaultsOf, type GameInfo, type Setting } from '../../shared/protocol.ts';
import * as G from './fight/numbers.ts';
import type { Input } from './wardrobe/wish.ts';
import type { Ahead, Own, View } from './protocol.ts';
import { ANY, DAYS } from './twists/days.ts';
import { DAYS as SKIES } from './skies/days.ts';

import { ISLAND, MAPS } from './maps.ts';

export const NAME = MAPS[ISLAND].name;
export const TOGETHER = 0;
export const SIDES = 1;
export const SOLO = 2;
export const LAST = 0;
export const INFECT = 1;
export const SETTINGS = {
  map: {
    label: 'Map',
    value: ISLAND,
    options: MAPS.map(({ name }, i): [number, string] => [i, name]),
  },
  party: {
    label: 'Sides',
    value: TOGETHER,
    options: [
      [TOGETHER, 'Friends on one side'],
      [SIDES, 'Friends split in two'],
      [SOLO, 'Every man standing'],
    ],
  },
  mode: {
    label: 'Game mode',
    value: LAST,
    options: [
      [LAST, 'Last in wins'],
      [INFECT, 'Infection'],
    ],
  },
  minutes: {
    label: 'Match length',
    value: 10,
    options: [
      [7, '7 min'],
      [10, '10 min'],
      [13, '13 min'],
    ],
  },
  fill: {
    label: 'Robots',
    value: 2,
    options: [
      [0, 'None'],
      [1, 'Few'],
      [2, 'Normal'],
      [3, 'Lots'],
    ],
  },
  skill: {
    label: 'Robots are',
    value: 1,
    options: [
      [0, 'Easy'],
      [1, 'Normal'],
      [2, 'Hard'],
    ],
  },
  sky: {
    label: 'Season and weather',
    value: ANY,
    options: [[ANY, 'Different each match'], ...SKIES.map((d, i): [number, string] => [i, d.name])],
  },
  twist: {
    label: 'Surprise',
    value: ANY,
    options: [[ANY, 'A different one each match'], ...DAYS.map((d, i): [number, string] => [i, i ? d.name : 'None'])],
  },
} satisfies Record<string, Setting>;
export type Settings = Record<keyof typeof SETTINGS, number>;
export const defaults = () => defaultsOf(SETTINGS) as Settings;
/** Whether whoever is soaked through gets up again on the side that did it, rather than going out. */
export const infects = (s: Settings) => s.mode === INFECT;
/** Whether anyone can have others on their side: with every man standing, only as an infection spreads. */
export const hasSides = (s: Pick<Settings, 'party' | 'mode'>) => s.party !== SOLO || s.mode === INFECT;

/** How much of a match goes by before the ring starts to close, at the least: time to land and look around. */
export const QUIET = 0.3;
/**
 * How far off robots notice anyone while people are still coming down and looking about, as a share of how far they do
 * from half way through the match on. It grows from one to the other, so that the first minutes are for finding things
 * and the last for fighting.
 */
export const CALM = 0.35;
export const EARLY = 0.2;
export const BOLD = 0.55;
/** How near a find is picked up, in metres. */
export const REACH = 1.4;
/** How far off a radar finds people for the map, in metres. */
export const RADAR = 80;
/** Ticks of safety on landing, and once a hit has been kept off somebody altogether. */
export const LANDED = G.ticks(2);
export const SAVED = G.ticks(0.6);
/** Ticks that whoever is soaked through in an infection lies there before they get up on the other side. */
export const LIES = G.ticks(3);

export const INFO: GameInfo = {
  id: 'splashdown',
  name: 'Splashdown',
  players: [1, G.MOST],
  settings: SETTINGS,
  tagline: 'Jump in, gear up, last side dry wins.',
  about: [
    'Fly over the national parks of Splashdown Island, the crater lake of Cinder Peak or the lagoons of Parrot Keys.',
    'Jump out of the plane when you like and steer your parachute down. Look for the other islands across the water.',
    'It is a water fight: every hit soaks you a bit more, you dry off when you are left alone for a few seconds, and',
    'once you are soaked through you are out. A raincoat takes the first of it. You land with a Squirter and little',
    'water, so look for more: carry up to three water guns, fill them by standing in any water or from a jug anywhere',
    'else, and find golden guns, climbing boots, a jetpack or a grappling hook. Take a boat, a buggy, a zip line or a submarine',
    'to get about, dive to sunken ruins, open treasure chests, look for the one flying carpet, go fishing, and mind the bears. No two days there are',
    'the same: the weather, the season, the visitors and what lies where all change, and once in a while a great wave',
    'comes in. The ring closes in stages, so keep inside the next one. One life each, with friends on one side against',
    'robots, split in two, or every man standing: everyone alone, and the last one in wins. In Infection,',
    'whoever you soak through gets up again on your side, until everyone is on one. Out early? Watch the',
    'others or become a seagull and collect fries together.',
  ].join(' '),
};
export const GAME = defineGame<Settings, View, Own, Input, Ahead>(INFO);
