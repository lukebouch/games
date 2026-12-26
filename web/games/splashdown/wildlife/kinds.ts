// Who lives on the island: how big each kind is, how it goes, how near it lets anyone come, and where it may be found.
import { DESERT, GRASS, ROCK, SAND, SNOW, WOODS, type Needs } from './land.ts';
import type { Paces } from './way.ts';

/**
 * How a kind lives, which is all the server's side has to tell apart (herds.ts):
 * `graze` keeps together over a stretch of ground; `flock` does too, and bursts into the air when bothered; `perch`
 * sits up on things and does the same; `soar` never comes down;
 * `burrow` goes into the ground; `shore` lies by deep water and goes into it; `crag` springs from ledge to ledge;
 * `cave` hangs in the dark and pours out of it; `thief` takes what is lying about.
 */
export type Life = 'graze' | 'flock' | 'perch' | 'soar' | 'burrow' | 'shore' | 'crag' | 'cave' | 'thief';
export type Home = readonly [x: number, z: number, r: number];
export type Kind = {
  name: string;
  life: Life;
  /** How long, wide and high it is to a ball, in metres. */
  size: readonly [l: number, w: number, h: number];
  pace: Paces;
  needs: Needs;
  /** How near somebody comes before it looks up, and before it goes, in metres. */
  wary: number;
  flee: number;
  /** How many live together, and out of every ten matches how many have them. */
  herd: readonly [least: number, most: number];
  often: number;
  /** Most herds of them at once. */
  herds: number;
  /** Where they may be, any one of them each match, and the ground they keep to. */
  homes: readonly Home[];
  on: readonly number[];
  /**
   * One that isn't to be bothered: how near is too near, how hard it throws people, in metres a second, and how long it
   * paws the ground first, in seconds.
   */
  temper?: {
    near: number;
    toss: number;
    warns: number;
  };
  /** Up to how many of a herd are young, and whether the first of it is one to lead: antlers, a mane, a comb. */
  young?: number;
  led?: true;
  /** It curls up into a ball rather than run. */
  rolls?: true;
  /** It drinks, and lies down now and then. */
  drinks?: true;
  lies?: true;
  /** How far off the flock is seen from, for flying up and round: how wide and high it circles. */
  wheel?: readonly [wide: number, high: number];
};
const on = (wide: number, tall: number, step = 0.56, wade = 0.5, float?: number): Needs => ({
  wide,
  tall,
  step,
  wade,
  ...(float === undefined ? {} : { float }),
});
const MEADOWS: readonly Home[] = [
  [66, -84, 26],
  [8, -128, 24],
  [-140, -92, 22],
  [102, 140, 22],
  [-152, 192, 20],
  [40, -4, 16],
  [128, -118, 18],
];
const WOODLAND: readonly Home[] = [
  [-30, -112, 22],
  [214, -122, 20],
  [-206, 58, 24],
  [150, -170, 20],
  [-58, -236, 20],
  [-250, -36, 22],
  [276, -10, 18],
  [-120, 26, 18],
];
const TOWNS: readonly Home[] = [
  [24, -76, 18],
  [76, 84, 26],
  [-24, 62, 16],
  [0, -30, 16],
  [150, -122, 18],
  [-196, 24, 16],
  [130, 168, 18],
];
const BEACH: readonly Home[] = [
  [112, -60, 20],
  [176, -98, 18],
  [240, 214, 26],
  [160, 238, 24],
  [-228, 178, 20],
  [-152, -218, 14],
  [-126, 236, 18],
  [-280, 176, 12],
  [102, 34, 16],
];

export const KINDS = [
  // ---- The big ones, which aren't to be bothered
  {
    name: 'bison',
    life: 'graze',
    size: [3, 1.3, 2],
    pace: { walk: 1.1, trot: 3.4, run: 8.5, charge: 11 },
    needs: on(2, 24),
    wary: 24,
    flee: 10,
    herd: [5, 7],
    often: 9,
    herds: 1,
    homes: MEADOWS,
    on: [GRASS],
    temper: { near: 4.6, toss: 13, warns: 1.5 },
    young: 2,
    led: true,
    drinks: true,
    lies: true,
  },
  {
    name: 'moose',
    life: 'graze',
    size: [2.6, 1.1, 2.4],
    pace: { walk: 0.9, trot: 3, run: 8, charge: 10.5 },
    needs: on(1, 26, 0.56, 1.1),
    wary: 22,
    flee: 7,
    herd: [1, 2],
    often: 8,
    herds: 1,
    homes: [
      [10, 30, 18],
      [-150, -112, 12],
      [-120, 0, 14],
      [36, 44, 14],
    ],
    on: [GRASS, WOODS, SAND],
    temper: { near: 4.4, toss: 12, warns: 1.4 },
    led: true,
    drinks: true,
  },
  {
    name: 'bear',
    life: 'graze',
    size: [2.3, 1.1, 1.5],
    pace: { walk: 1.1, trot: 3, run: 8.4, charge: 10.5 },
    needs: on(1, 20, 0.56, 0.9),
    wary: 20,
    flee: 6,
    herd: [1, 3],
    often: 9,
    herds: 2,
    homes: [
      [-14, 14, 16],
      [52, 28, 16],
      [-152, -76, 16],
      [-104, 122, 14],
      [80, -150, 12],
      [-128, -10, 14],
    ],
    on: [GRASS, WOODS, SAND],
    temper: { near: 4.6, toss: 12, warns: 1.6 },
    young: 2,
    drinks: true,
    lies: true,
  },
  // ---- Hooves and horns
  {
    name: 'elk',
    life: 'graze',
    size: [2.2, 0.8, 2],
    pace: { walk: 1.2, trot: 4, run: 10 },
    needs: on(1, 26, 0.56, 0.7),
    wary: 34,
    flee: 17,
    herd: [4, 6],
    often: 7,
    herds: 1,
    homes: [[-140, -92, 24], ...WOODLAND.slice(0, 4), [66, -84, 26]],
    on: [GRASS, WOODS],
    young: 1,
    led: true,
    drinks: true,
    lies: true,
  },
  {
    name: 'deer',
    life: 'graze',
    size: [1.6, 0.6, 1.5],
    pace: { walk: 1.1, trot: 4, run: 10.5 },
    needs: on(1, 22, 0.56, 0.6),
    wary: 32,
    flee: 16,
    herd: [3, 5],
    often: 8,
    herds: 2,
    homes: WOODLAND,
    on: [GRASS, WOODS],
    young: 2,
    led: true,
    drinks: true,
    lies: true,
  },
  {
    name: 'goat',
    life: 'crag',
    size: [1.5, 0.7, 1.4],
    pace: { walk: 1, trot: 3, run: 6, charge: 8 },
    needs: on(0, 18, 2),
    wary: 22,
    flee: 9,
    herd: [3, 5],
    often: 8,
    herds: 1,
    homes: [
      [-222, -186, 30],
      [-236, -118, 26],
      [-60, -178, 34],
      [-104, -196, 26],
      [-38, -108, 16],
    ],
    on: [ROCK, SNOW],
    temper: { near: 2.6, toss: 10, warns: 0.9 },
    young: 1,
  },
  {
    name: 'cow',
    life: 'graze',
    size: [2.4, 1, 1.6],
    pace: { walk: 0.8, trot: 2.4, run: 5.5 },
    needs: on(1, 22),
    wary: 9,
    flee: 2.6,
    herd: [3, 4],
    often: 8,
    herds: 1,
    homes: [
      [-18, -8, 22],
      [-30, -40, 18],
      [32, -46, 16],
      [22, -14, 16],
      [214, -40, 14],
    ],
    on: [GRASS],
    young: 1,
    lies: true,
  },
  // ---- Smaller, on foot
  {
    name: 'fox',
    life: 'graze',
    size: [1.1, 0.4, 0.7],
    pace: { walk: 1.2, trot: 3.4, run: 9 },
    needs: on(0, 12, 0.56, 0.3),
    wary: 26,
    flee: 13,
    herd: [1, 2],
    often: 8,
    herds: 2,
    homes: [...WOODLAND, ...MEADOWS.slice(0, 3)],
    on: [GRASS, WOODS, SNOW],
    lies: true,
  },
  {
    name: 'rabbit',
    life: 'burrow',
    size: [0.6, 0.35, 0.55],
    pace: { walk: 1.4, trot: 3.5, run: 8 },
    needs: on(0, 8, 0.56, 0.1),
    wary: 17,
    flee: 9,
    herd: [4, 6],
    often: 8,
    herds: 2,
    homes: [...MEADOWS, [-190, 236, 14], [262, -16, 16]],
    on: [GRASS],
    young: 2,
  },
  {
    name: 'marmot',
    life: 'burrow',
    size: [0.7, 0.4, 0.6],
    pace: { walk: 0.9, trot: 2.4, run: 5 },
    needs: on(0, 8, 0.56, 0.1),
    wary: 26,
    flee: 11,
    herd: [3, 5],
    often: 7,
    herds: 1,
    homes: [
      [-128, -148, 14],
      [-206, -66, 12],
      [-38, -106, 16],
      [-232, -76, 12],
      [-146, -62, 14],
    ],
    on: [ROCK, GRASS, WOODS],
    young: 1,
  },
  {
    name: 'raccoon',
    life: 'thief',
    size: [0.8, 0.45, 0.6],
    pace: { walk: 1, trot: 2.6, run: 6.4 },
    needs: on(0, 8, 1.1, 0.4),
    wary: 16,
    flee: 7,
    herd: [1, 1],
    often: 9,
    herds: 3,
    homes: TOWNS,
    on: [],
  },
  {
    name: 'beaver',
    life: 'shore',
    size: [0.9, 0.5, 0.5],
    pace: { walk: 0.8, trot: 1.8, run: 3.6 },
    needs: on(0, 8, 0.8, 9, 0.24),
    wary: 16,
    flee: 9,
    herd: [2, 3],
    often: 8,
    herds: 1,
    homes: [
      [-14, 22, 12],
      [22, 50, 12],
      [-120, -4, 12],
      [-152, -98, 12],
    ],
    on: [GRASS, WOODS, SAND],
  },
  {
    name: 'armadillo',
    life: 'graze',
    size: [0.8, 0.5, 0.5],
    pace: { walk: 0.8, trot: 1.6, run: 7 },
    needs: on(0, 8, 0.56, 0.1),
    wary: 11,
    flee: 6,
    herd: [2, 3],
    often: 7,
    herds: 1,
    homes: [
      [28, 98, 20],
      [-14, 172, 18],
      [30, 186, 14],
      [-60, 176, 16],
    ],
    on: [DESERT],
    rolls: true,
  },
  {
    name: 'roadrunner',
    life: 'graze',
    size: [0.8, 0.35, 0.8],
    pace: { walk: 2.2, trot: 8, run: 14 },
    needs: on(0, 10, 0.56, 0.1),
    wary: 26,
    flee: 13,
    herd: [1, 2],
    often: 7,
    herds: 1,
    homes: [
      [28, 98, 22],
      [-14, 172, 22],
      [-60, 176, 20],
      [60, 130, 14],
    ],
    on: [DESERT],
  },
  {
    name: 'hen',
    life: 'graze',
    size: [0.5, 0.35, 0.6],
    pace: { walk: 0.8, trot: 2.6, run: 5 },
    needs: on(0, 8, 0.56, 0.1),
    wary: 7,
    flee: 4,
    herd: [4, 6],
    often: 9,
    herds: 1,
    homes: [
      [8, -29, 8],
      [-16, -14, 9],
      [-170, 234, 9],
    ],
    on: [],
    led: true,
    young: 2,
  },
  // ---- By the water
  {
    name: 'crab',
    life: 'burrow',
    size: [0.6, 0.6, 0.4],
    pace: { walk: 0.9, trot: 1.8, run: 4.6 },
    needs: on(0, 6, 0.56, 0.3),
    wary: 12,
    flee: 6.5,
    herd: [4, 7],
    often: 9,
    herds: 2,
    homes: BEACH,
    on: [SAND],
  },
  {
    name: 'seal',
    life: 'shore',
    size: [1.8, 0.8, 0.8],
    pace: { walk: 0.7, trot: 1.6, run: 3.4 },
    needs: on(0, 10, 1.1, 9, 0.42),
    wary: 18,
    flee: 8,
    herd: [3, 5],
    often: 8,
    herds: 1,
    homes: [
      [-150, -224, 16],
      [-284, 176, 16],
      [240, 214, 26],
      [176, -94, 16],
      [-226, 182, 18],
    ],
    on: [SAND, ROCK],
    young: 1,
    lies: true,
  },
  {
    name: 'duck',
    life: 'flock',
    size: [0.6, 0.35, 0.45],
    pace: { walk: 0.7, trot: 1.4, run: 3 },
    needs: on(0, 8, 0.8, 9, 0.12),
    wary: 15,
    flee: 8,
    herd: [4, 6],
    often: 8,
    herds: 2,
    homes: [
      [-108, -34, 18],
      [-56, -2, 16],
      [14, 32, 12],
      [-150, -84, 10],
      [40, 46, 14],
    ],
    on: [],
    young: 3,
    led: true,
    wheel: [15, 13],
  },
  // ---- On the wing
  {
    name: 'goose',
    life: 'flock',
    size: [0.9, 0.45, 1],
    pace: { walk: 0.8, trot: 1.8, run: 3.4 },
    needs: on(0, 12, 0.8, 9, 0.16),
    wary: 24,
    flee: 13,
    herd: [6, 9],
    often: 9,
    herds: 1,
    homes: [
      [-34, -34, 16],
      [62, -24, 16],
      [-112, 18, 14],
      [104, 20, 14],
      [8, -128, 18],
    ],
    on: [GRASS, SAND],
    wheel: [22, 20],
  },
  {
    name: 'crow',
    life: 'flock',
    size: [0.5, 0.3, 0.45],
    pace: { walk: 0.9, trot: 1.8, run: 3 },
    needs: on(0, 8, 0.8, 0.1),
    wary: 20,
    flee: 12,
    herd: [6, 9],
    often: 8,
    herds: 2,
    homes: [
      [24, 6, 10],
      [40, 230, 12],
      [102, 164, 12],
      [204, -148, 12],
      [-204, -40, 14],
    ],
    on: [],
    wheel: [14, 15],
  },
  {
    name: 'pelican',
    life: 'flock',
    size: [1.1, 0.5, 1.1],
    pace: { walk: 0.6, trot: 1.2, run: 2.4 },
    needs: on(0, 14, 0.8, 9, 0.18),
    wary: 17,
    flee: 9,
    herd: [3, 5],
    often: 8,
    herds: 1,
    homes: [
      [-118, 236, 18],
      [172, 120, 16],
      [112, -48, 18],
      [-262, 178, 14],
    ],
    on: [SAND],
    wheel: [26, 11],
  },
  {
    name: 'macaw',
    life: 'perch',
    size: [0.6, 0.4, 0.7],
    pace: { walk: 1, trot: 1, run: 1 },
    needs: on(0, 8, 2),
    wary: 17,
    flee: 11,
    herd: [5, 7],
    often: 9,
    herds: 1,
    homes: [
      [-277, -142, 17],
      [-277, -142, 17],
      [-240, 20, 26],
    ],
    on: [],
    wheel: [13, 12],
  },
  {
    name: 'eagle',
    life: 'soar',
    size: [1, 1.6, 0.6],
    pace: { walk: 1, trot: 1, run: 1 },
    needs: on(0, 8, 2),
    wary: 0,
    flee: 0,
    herd: [1, 2],
    often: 9,
    herds: 2,
    homes: [
      [-222, -166, 22],
      [-60, -176, 24],
      [282, 12, 18],
      [-144, -92, 22],
    ],
    on: [],
    wheel: [22, 26],
  },
  {
    name: 'condor',
    life: 'soar',
    size: [1.1, 2, 0.6],
    pace: { walk: 1, trot: 1, run: 1 },
    needs: on(0, 8, 2),
    wary: 0,
    flee: 0,
    herd: [3, 4],
    often: 9,
    herds: 1,
    homes: [
      [-30, 138, 24],
      [6, 178, 22],
    ],
    on: [],
    wheel: [15, 30],
  },
  {
    name: 'bat',
    life: 'cave',
    size: [0.5, 0.6, 0.4],
    pace: { walk: 1, trot: 1, run: 1 },
    needs: on(0, 8, 2),
    wary: 0,
    flee: 12,
    herd: [9, 12],
    often: 8,
    herds: 2,
    homes: [
      [-111, -220, 20],
      [-226, -155, 18],
      [-143, -153, 14],
      [19, 213, 18],
    ],
    on: [],
  },
] as const satisfies readonly Kind[];
export type Name = (typeof KINDS)[number]['name'];
export const kindOf = (n: number): Kind => KINDS[n];
export const numberOf = (name: Name) => KINDS.findIndex(k => k.name === name);

/** What one of a herd is among the rest. */
export const PLAIN = 0;
export const LEADER = 1;
export const YOUNG = 2;
/** How big one of the young is beside the grown. */
export const SMALL = 0.56;
/** The most animals there are at once. */
export const MOST = 96;
