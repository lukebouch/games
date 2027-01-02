// The people who live on Splashdown Island and are nothing to do with the match: who each of them is, where they may be
// found, and how they get about.
// How they look is in looks.ts, what they say in lines.ts, and what they would like done in favours.ts.
import type { Kind } from '../gear.ts';
import type { Paces } from './act.ts';

/** Somewhere they may be living this match: the middle of it and how far round that, in metres. */
export type Home = readonly [x: number, z: number, r: number];
export type Exit = 'boat' | 'balloon' | 'cellar';
/**
 * A made-up voice (voice.ts): how high it is in hertz, how far it goes up and down, syllables a second, what it is made
 * with, and how much breath is in it.
 */
export type Voice = { hz: number; sing: number; quick: number; reed: OscillatorType; breath: number };
export type Person = {
  /** `short` is what the others call them. */
  name: string;
  short: string;
  /** Who they are, for whoever wants to write them down. */
  about: string;
  homes: readonly Home[];
  pace: Paces;
  /** At night they are in the bed they have brought, or about with a lantern. */
  night: 'bed' | 'lantern';
  /** How they leave, if there is water, or sky, to do it by. Otherwise it is down into their cellar. */
  leaves: Exit;
  /** What they may have to give away. */
  gives: readonly Kind[];
  /** What a ball meets, in metres, of each of them: how far out from the middle, and how tall. */
  wide: number;
  tall: number;
  /**
   * Who else there is with them, by how many metres behind each comes along, and whether they stand side by side once
   * there.
   */
  with?: readonly number[];
  beside?: true;
  /** They want to be at the water's edge. */
  water?: true;
  voice: Voice;
};

// Places that several of them go to.
const STATION: Home = [-28, 60, 24];
const CAMP: Home = [20, -72, 24];
const BASIN: Home = [-98, 54, 34];
const LAKE: Home = [-66, -46, 46];
const LOOKOUT: Home = [-240, -60, 16];
const LIGHTHOUSE: Home = [280, 12, 30];
const FORT: Home = [28, -204, 26];
const STREET: Home = [74, 82, 36];
const FARM: Home = [6, -20, 32];
const FAIR: Home = [186, 172, 64];
const MILL: Home = [168, -138, 30];
const GROVE: Home = [-212, 14, 42];
const GORGE: Home = [77, -144, 32];
const SWAMP: Home = [6, 34, 26];
const WEST: Home = [-196, 74, 34];
const CANYON: Home = [-24, 134, 44];
const CHAPEL: Home = [208, -146, 18];
const TEMPLE: Home = [-268, -138, 28];
const STILTS: Home = [-92, 204, 44];
const COVE: Home = [-154, -218, 26];
const WRECK: Home = [-282, 168, 24];
const MINE: Home = [-16, 216, 28];
const GULCH: Home = [6, 188, 22];
const PEAKS: Home = [-173, -161, 36];
const VALLEY: Home = [-153, -90, 32];
const MAZE: Home = [-185, 216, 36];
const STARS: Home = [12, -172, 16];
const SAUCER: Home = [60, 238, 18];
const BALLS: Home = [60, -26, 32];
const BRIDGE: Home = [34, 28, 22];
const HOLLOW: Home = [-82, -234, 26];
const EAST: Home = [252, -62, 26];
const MOORINGS: Home = [116, 210, 28];

/** What is said of them goes by their place in this, so add to the end. */
export const FOLK: readonly Person[] = [
  {
    name: 'Ranger Plum',
    short: 'Plum',
    about: 'Has looked after the park for nineteen years. Sweeps up after all of you.',
    homes: [STATION, CAMP, BASIN, LOOKOUT, BALLS],
    pace: [1.25, 2.6, 4.4],
    night: 'lantern',
    leaves: 'cellar',
    gives: ['radar', 'tent', 'smock', 'smoke'],
    wide: 0.42,
    tall: 2.15,
    voice: { hz: 176, sing: 0.12, quick: 5.2, reed: 'triangle', breath: 0.12 },
  },
  {
    name: 'Old Wick',
    short: 'Wick',
    about: 'Keeps the light. Has not been told that it is automatic.',
    homes: [LIGHTHOUSE, FORT, COVE, WRECK],
    pace: [0.95, 2, 3.4],
    night: 'lantern',
    leaves: 'boat',
    gives: ['sniper', 'radar', 'hook', 'scuba'],
    wide: 0.4,
    tall: 2.45,
    voice: { hz: 84, sing: 0.1, quick: 3.6, reed: 'sawtooth', breath: 0.3 },
  },
  {
    name: 'Dolly Crumb',
    short: 'Dolly',
    about: 'Bakes at four in the morning and will tell you about it.',
    homes: [STREET, FARM, FAIR, MILL],
    pace: [1.15, 2.4, 3.8],
    night: 'bed',
    leaves: 'balloon',
    gives: ['smock', 'grenades', 'paint', 'duck'],
    wide: 0.55,
    tall: 2.2,
    voice: { hz: 262, sing: 0.28, quick: 6.4, reed: 'triangle', breath: 0.06 },
  },
  {
    name: 'The Finches',
    short: 'the Finches',
    about: 'Enid and Arthur. She does the birds and he does the flask.',
    homes: [GROVE, GORGE, SWAMP, WEST, LAKE],
    pace: [0.9, 1.9, 3.2],
    night: 'bed',
    leaves: 'balloon',
    gives: ['bush', 'sniper', 'climbers', 'radar'],
    wide: 0.4,
    tall: 1.95,
    with: [1],
    beside: true,
    voice: { hz: 214, sing: 0.2, quick: 5, reed: 'sine', breath: 0.2 },
  },
  {
    name: 'Ottoline Daub',
    short: 'Ottoline',
    about: 'Paints what is in front of her. Lately that has been wet.',
    homes: [LAKE, CANYON, CHAPEL, TEMPLE, EAST],
    pace: [1.2, 2.4, 4],
    night: 'bed',
    leaves: 'balloon',
    gives: ['paint', 'smock', 'rifle', 'smoke'],
    wide: 0.42,
    tall: 2.05,
    voice: { hz: 236, sing: 0.36, quick: 4.4, reed: 'triangle', breath: 0.16 },
  },
  {
    name: 'Nell Haddock',
    short: 'Nell',
    about: 'Fishes. Has seen everything, and threw most of it back.',
    homes: [STILTS, COVE, LAKE, WRECK, MOORINGS, LIGHTHOUSE],
    pace: [1.05, 2.2, 3.6],
    night: 'lantern',
    leaves: 'boat',
    gives: ['fins', 'scuba', 'hook', 'duck'],
    wide: 0.46,
    tall: 2,
    water: true,
    voice: { hz: 132, sing: 0.08, quick: 4.2, reed: 'sawtooth', breath: 0.22 },
  },
  {
    name: 'Gus Nugget',
    short: 'Gus',
    about: 'Is sure about the gold. Has been sure since the spring of a different year.',
    homes: [MINE, GULCH, CANYON, PEAKS, VALLEY],
    pace: [1.2, 2.5, 4],
    night: 'lantern',
    leaves: 'cellar',
    gives: ['boots', 'blunderbuss', 'grenades', 'jets'],
    wide: 0.5,
    tall: 2.2,
    voice: { hz: 108, sing: 0.3, quick: 6, reed: 'sawtooth', breath: 0.26 },
  },
  {
    name: 'Norman Brochure',
    short: 'Norman',
    about: 'Lost. Thinks this is the other island.',
    homes: [MAZE, TEMPLE, PEAKS, STARS, SAUCER, BASIN, HOLLOW],
    pace: [1.35, 2.7, 4.6],
    night: 'bed',
    leaves: 'balloon',
    gives: ['climbers', 'bush', 'pad', 'tent'],
    wide: 0.44,
    tall: 2,
    voice: { hz: 196, sing: 0.24, quick: 7, reed: 'square', breath: 0.05 },
  },
  {
    name: 'The Otter Patrol',
    short: 'the Otters',
    about: 'One leader and four scouts, or five, depending on when they were last counted.',
    homes: [CAMP, GROVE, BALLS, LAKE, BRIDGE, VALLEY],
    pace: [1.4, 2.8, 4.6],
    night: 'lantern',
    leaves: 'cellar',
    gives: ['slingshot', 'tent', 'boots', 'grenades'],
    wide: 0.36,
    tall: 1.95,
    with: [1.25, 2.15, 3.05, 3.95],
    voice: { hz: 300, sing: 0.2, quick: 7.4, reed: 'square', breath: 0.04 },
  },
  {
    name: 'Hetty Marrow',
    short: 'Hetty',
    about: 'Farms. The hens are in charge and she knows it.',
    homes: [FARM, BRIDGE, HOLLOW, STATION, BALLS],
    pace: [1.3, 2.6, 4.2],
    night: 'bed',
    leaves: 'cellar',
    gives: ['sprinkler', 'boots', 'paint', 'blunderbuss'],
    wide: 0.46,
    tall: 2.05,
    voice: { hz: 158, sing: 0.2, quick: 4.8, reed: 'triangle', breath: 0.14 },
  },
  {
    name: 'Professor Oompah',
    short: 'the Professor',
    about: 'A whole band. Not a professor of anything else.',
    homes: [FAIR, STREET, GULCH, STARS, CHAPEL],
    pace: [1.1, 2.3, 3.7],
    night: 'bed',
    leaves: 'cellar',
    gives: ['bouncer', 'pad', 'bubbles', 'boots'],
    wide: 0.6,
    tall: 2.5,
    voice: { hz: 146, sing: 0.5, quick: 5.6, reed: 'square', breath: 0.08 },
  },
];
export const PLUM = 0;
export const WICK = 1;
export const DOLLY = 2;
export const FINCHES = 3;
export const OTTOLINE = 4;
export const NELL = 5;
export const GUS = 6;
export const NORMAN = 7;
export const OTTERS = 8;
export const HETTY = 9;
export const OOMPAH = 10;
/** How many are about in a match, at the least and at the most, and how far apart they live, in metres. */
export const MANY = [5, 6] as const;
export const APART = 45;
