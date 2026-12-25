// The small animals that take to people: how big each is, how it goes, what it does with itself while its person stands
// still, what they are called, and where one may be waiting for somebody.
import { GRASS, ROCK, SAND, SNOW, WOODS } from '../wildlife/land.ts';

/**
 * What one does by itself while nobody is going anywhere. The first few are done where it stands, and the rest after a
 * walk to somewhere near by.
 */
export const SIT = 0;
export const LIE = 1;
export const SCRATCH = 2;
export const ROLL = 3;
export const STRETCH = 4;
export const SPIN = 5;
export const BEG = 6;
export const SNIFF = 7;
export const DIG = 8;
export const SLEEP = 9;
export const LOOK = 10;
export const HOP = 11;
export const GREET = 12;
export type Doing = number;
/** Where one waits to be found (place.ts), which is a scene of its own (scenes.ts). */
export type Scene = 'boat' | 'pond' | 'signpost' | 'snow' | 'bin' | 'gate' | 'rock' | 'picnic';
export type Kind = {
  name: string;
  /**
   * How far its chest is from its hips and how high those are, in metres, and how long, wide and high it is to paint.
   */
  long: number;
  hip: number;
  size: readonly [l: number, w: number, h: number];
  /** Metres a second at a walk, at a trot, and flat out. */
  walk: number;
  trot: number;
  run: number;
  /** How much of it is under water when it swims, in metres. Left out for one that won't. */
  float?: number;
  /**
   * It rides on a shoulder, that side of their neck, for as long as they are going anywhere, and flies or scuttles
   * about when they aren't.
   */
  shoulder?: -1 | 1;
  flies?: true;
  /** It would sooner be up on something. */
  climbs?: true;
  /**
   * Where it goes along beside whoever it is with, in metres to the side and ahead of them, and how far it strays from
   * that.
   */
  heel: readonly [side: number, ahead: number, strays: number];
  /** What it does with itself, each as often as the number after it says. */
  idles: readonly (readonly [Doing, number])[];
  /** How many coats it comes in, the last of them hardly ever, and how many colours of collar, scarf or cup. */
  coats: number;
  trims: number;
  names: readonly string[];
  /** What G says of one that is waiting, and of patting your own. */
  kind: string;
  pat: string;
  scene: Scene;
  /** The ground its scene is on, and round which places, by name, or anywhere. */
  on: readonly number[];
  near?: readonly string[];
};
export const DOG = 0;
export const DUCK = 1;
export const PARROT = 2;
export const FOX = 3;
export const RACCOON = 4;
export const PIGLET = 5;
export const KID = 6;
export const CRAB = 7;
export const KINDS: readonly Kind[] = [
  {
    name: 'dog',
    long: 0.5,
    hip: 0.4,
    size: [1, 0.36, 0.8],
    walk: 1.7,
    trot: 3.6,
    run: 11.5,
    float: 0.42,
    heel: [-1.35, 1.9, 1.5],
    coats: 8,
    trims: 6,
    idles: [
      [SIT, 5],
      [LIE, 2],
      [SCRATCH, 2],
      [ROLL, 1.4],
      [STRETCH, 1.2],
      [SPIN, 1],
      [SNIFF, 4],
      [DIG, 1],
      [LOOK, 2],
    ],
    names: ['Biscuit', 'Captain', 'Mabel', 'Rusty', 'Pickle', 'Skipper', 'Dot', 'Gravy'],
    kind: 'pat the dog',
    pat: 'pat',
    scene: 'boat',
    on: [SAND],
  },
  {
    name: 'duck',
    long: 0.16,
    hip: 0.13,
    size: [0.6, 0.35, 0.45],
    walk: 0.9,
    trot: 2.4,
    run: 9,
    float: 0.12,
    heel: [0.9, -1.5, 0.5],
    coats: 5,
    trims: 1,
    idles: [
      [SIT, 3],
      [SNIFF, 6],
      [LOOK, 3],
      [HOP, 1.5],
    ],
    names: ['Mrs Puddle', 'Marjorie', 'Nettle', 'Dame Quill', 'Beatrice'],
    kind: 'share your crumbs with the ducks',
    pat: 'feed',
    scene: 'pond',
    on: [GRASS, WOODS, SAND],
  },
  {
    name: 'parrot',
    long: 0.2,
    hip: 0.1,
    size: [0.6, 0.4, 0.6],
    walk: 1,
    trot: 1.6,
    run: 9,
    shoulder: -1,
    flies: true,
    heel: [0, 0, 0],
    coats: 6,
    trims: 1,
    idles: [
      [LOOK, 5],
      [SNIFF, 2],
      [SPIN, 1.5],
      [HOP, 2],
      [SIT, 2],
    ],
    names: ['Admiral', 'Pepper', 'Gladys', 'Mango', 'Bosun', 'Echo'],
    kind: 'hold out your arm to the parrot',
    pat: 'scratch',
    scene: 'signpost',
    on: [GRASS, SAND, WOODS, ROCK, 6],
  },
  {
    name: 'fox',
    long: 0.44,
    hip: 0.31,
    size: [1.1, 0.34, 0.65],
    walk: 1.6,
    trot: 3.6,
    run: 11.5,
    heel: [2, -1.1, 1.4],
    coats: 6,
    trims: 6,
    idles: [
      [SIT, 4],
      [LIE, 2],
      [SCRATCH, 1.4],
      [STRETCH, 1.4],
      [HOP, 2.4],
      [SNIFF, 3],
      [LOOK, 4],
    ],
    names: ['Ember', 'Juniper', 'Whisper', 'Rowan', 'Copper', 'Sorrel'],
    kind: 'hold your hand out to the fox',
    pat: 'stroke',
    scene: 'snow',
    on: [SNOW],
  },
  {
    name: 'raccoon',
    long: 0.36,
    hip: 0.25,
    size: [0.8, 0.4, 0.6],
    walk: 1.4,
    trot: 3,
    run: 9.5,
    heel: [1.1, -1.3, 0.9],
    coats: 5,
    trims: 6,
    idles: [
      [SIT, 3],
      [BEG, 3],
      [SCRATCH, 1.6],
      [ROLL, 1],
      [SNIFF, 4],
      [DIG, 1.6],
      [LOOK, 2],
    ],
    names: ['Bandit', 'Trifle', 'Mr Bins', 'Slippers', 'Moss', 'Tuppence'],
    kind: 'help the raccoon with the lid',
    pat: 'pat',
    scene: 'bin',
    on: [],
    near: ['Boardwalk Park', 'Stilt Town', 'Dry Gulch', 'Maple Mill', 'Harvest Farm', 'Sea Fort', 'Lighthouse Point'],
  },
  {
    name: 'piglet',
    long: 0.36,
    hip: 0.2,
    size: [0.8, 0.38, 0.5],
    walk: 1.3,
    trot: 2.8,
    run: 9,
    float: 0.24,
    heel: [-1.1, -1.2, 0.8],
    coats: 6,
    trims: 6,
    idles: [
      [SIT, 2],
      [LIE, 2.4],
      [ROLL, 2.4],
      [SPIN, 1.4],
      [SNIFF, 5],
      [DIG, 3],
      [HOP, 1],
    ],
    names: ['Truffle', 'Dumpling', 'Hamish', 'Peaches', 'Lady Trotter', 'Button'],
    kind: 'open the gate for the piglet',
    pat: 'scratch',
    scene: 'gate',
    on: [GRASS],
  },
  {
    name: 'kid',
    long: 0.38,
    hip: 0.36,
    size: [0.8, 0.34, 0.75],
    walk: 1.5,
    trot: 3.2,
    run: 10,
    climbs: true,
    heel: [1.2, -1, 0.8],
    coats: 6,
    trims: 6,
    idles: [
      [HOP, 5],
      [SIT, 1],
      [LIE, 2],
      [SCRATCH, 1],
      [SPIN, 1.4],
      [SNIFF, 3],
      [LOOK, 2],
      [STRETCH, 1],
    ],
    names: ['Clover', 'Bramble', 'Heidi', 'Nibs', 'Thistle', 'Popcorn'],
    kind: 'lift the little goat down',
    pat: 'pat',
    scene: 'rock',
    on: [GRASS, ROCK],
  },
  {
    name: 'crab',
    long: 0.1,
    hip: 0.1,
    size: [0.5, 0.5, 0.4],
    walk: 0.9,
    trot: 1.6,
    run: 3.4,
    shoulder: 1,
    heel: [0, 0, 0],
    coats: 5,
    trims: 1,
    idles: [
      [SNIFF, 6],
      [HOP, 2],
      [SIT, 2],
      [LOOK, 3],
    ],
    names: ['Earl Grey', 'Pinch', 'Saucer', 'Lady Darjeeling', 'One Lump'],
    kind: 'turn the crab’s cup the right way up',
    pat: 'tap',
    scene: 'picnic',
    on: [SAND],
  },
];
/**
 * Everything about how one looks and what it is called, as one number: its kind, its coat, the colour of what it wears,
 * and its name.
 */
export const lookOf = (kind: number, coat: number, trim: number, name: number) =>
  kind + 8 * (coat + 8 * (trim + 8 * name));
export const kindOf = (n: number): Kind => KINDS[n & 7];
export const coatOf = (n: number) => (n >> 3) & 7;
export const trimOf = (n: number) => (n >> 6) & 7;
export const nameOf = (n: number) => {
  const { names } = kindOf(n);
  return names[(n >> 9) % names.length];
};
/** Whether it is one of those hardly anybody ever sees. */
export const isOdd = (n: number) => coatOf(n) === kindOf(n).coats - 1;
