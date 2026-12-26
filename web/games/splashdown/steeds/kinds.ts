// The animals people ride: how big each is, how it goes, what it does about water and paint, and where it may be found.
// How they move goes by this, and so do their models and what of them stops paint.
// Everything is measured from their middle on the ground, looking along -z with x to their right. The dolphin's is from
// the middle of its body.
import type { Part, Point } from '../fleet/craft.ts';

/** In the order the view numbers them, so add to the end. */
export const KINDS = ['horse', 'bison', 'ostrich', 'tortoise', 'moose', 'dolphin'] as const;
export type Name = (typeof KINDS)[number];
/** What each does about paint, or about a bang close by. */
export type Fright = 'bolt' | 'charge' | 'dash' | 'tuck' | 'sit' | 'dive';
export type Spec = {
  name: string;
  /**
   * Where the hips of whoever rides it are, how high its own are, which it tips about on a slope, and how far it sinks
   * when it sits or draws in its legs.
   */
  seat: Point;
  hip: number;
  sinks: number;
  /** Half its width and half its length, and how high it is, for meeting people, craft and each other. */
  wide: number;
  long: number;
  high: number;
  /** What of it stops paint. */
  body: readonly Part[];
  /** Upright square posts which stand for it against walls: how far forward each is, and half their width. */
  posts: readonly number[];
  post: number;
  /** The most it does, in metres a second, forward and stepping back, how fast it gets there and how fast it stops. */
  top: number;
  back: number;
  go: number;
  stop: number;
  /** How fast it can turn, in radians a second, standing and at its fastest. */
  spin: number;
  wheel: number;
  /**
   * How fast it leaves the ground when it jumps, in metres a second, or 0 if it won't, and how much of its weight it
   * feels coming down with Jump held.
   */
  jump: number;
  flutter: number;
  /** How far down it will step or jump by itself, in metres. */
  brave: number;
  /**
   * How deep it goes in before it swims, and how fast it swims. Without that it stays out of water any deeper than
   * `float`.
   */
  float: number;
  swim: number;
  /** How heavy it is, and how hard it throws whoever it runs into, in metres a second. */
  mass: number;
  toss: number;
  fright: Fright;
  /** Seconds that lasts. */
  scared: number;
  /** The speeds, in metres a second, over which it trots and gallops. */
  trot: number;
  gallop: number;
  /** How many coats it comes in. */
  coats: number;
};
export const SPEC: Record<Name, Spec> = {
  // Quick, and turns wide. It takes a fence by itself.
  horse: {
    name: 'horse',
    seat: [0, 1.84, 0.08],
    hip: 1.16,
    sinks: 0,
    wide: 0.36,
    long: 1.3,
    high: 2.2,
    posts: [1.2, 0.45, -0.15, -0.85],
    post: 0.3,
    body: [
      [-0.34, 0.85, -1.05, 0.34, 1.76, 1.02],
      [-0.3, 0, -0.82, 0.3, 0.9, -0.46],
      [-0.3, 0, 0.48, 0.3, 0.9, 0.86],
      [-0.2, 1.5, -1.95, 0.2, 2.5, -0.95],
    ],
    top: 13.5,
    back: 1.6,
    go: 7.5,
    stop: 11,
    spin: 3,
    wheel: 1.35,
    jump: 8,
    flutter: 1,
    brave: 5,
    float: 1.3,
    swim: 4.6,
    mass: 5,
    toss: 5,
    fright: 'bolt',
    scared: 2,
    trot: 2.6,
    gallop: 6.5,
    coats: 6,
  },
  // Slow to get going, and then hard to stop.
  bison: {
    name: 'bison',
    seat: [0, 1.76, 0.5],
    hip: 0.92,
    sinks: 0,
    wide: 0.6,
    long: 1.5,
    high: 2.2,
    posts: [1.1, 0.3, -0.5, -0.95],
    post: 0.5,
    body: [
      [-0.6, 0.75, -1.1, 0.6, 2.15, 0],
      [-0.5, 0.75, 0, 0.5, 1.72, 1.28],
      [-0.42, 0, -0.95, 0.42, 0.8, -0.5],
      [-0.42, 0, 0.62, 0.42, 0.8, 1.05],
      [-0.4, 0.55, -1.85, 0.4, 1.6, -1.05],
    ],
    top: 11.5,
    back: 1,
    go: 2.7,
    stop: 3,
    spin: 1.5,
    wheel: 0.62,
    jump: 4.4,
    flutter: 1,
    brave: 9,
    float: 1.15,
    swim: 3.4,
    mass: 12,
    toss: 10,
    fright: 'charge',
    scared: 1.7,
    trot: 2.4,
    gallop: 6,
    coats: 2,
  },
  // The fastest thing on legs, and it knows.
  ostrich: {
    name: 'ostrich',
    seat: [0, 1.62, 0.16],
    hip: 1.06,
    sinks: 0,
    wide: 0.38,
    long: 0.75,
    high: 2.4,
    posts: [0.5, 0, -0.45],
    post: 0.32,
    body: [
      [-0.42, 1, -0.6, 0.42, 1.6, 0.62],
      [-0.26, 0, -0.16, 0.26, 1.05, 0.2],
      [-0.14, 1.4, -0.95, 0.14, 2.6, -0.5],
    ],
    top: 16,
    back: 1.4,
    go: 11,
    stop: 13,
    spin: 4,
    wheel: 2.3,
    jump: 7.4,
    flutter: 0.32,
    brave: 30,
    float: 0.8,
    swim: 0,
    mass: 2,
    toss: 0,
    fright: 'dash',
    scared: 1.8,
    trot: 2.6,
    gallop: 7,
    coats: 2,
  },
  // A wall that walks.
  tortoise: {
    name: 'giant tortoise',
    seat: [0, 1.62, 0.12],
    hip: 0.52,
    sinks: 0.28,
    wide: 0.95,
    long: 1.35,
    high: 1.6,
    posts: [0.95, 0, -0.7],
    post: 0.72,
    body: [
      [-0.98, 0.3, -1.2, 0.98, 1.1, 1.25],
      [-0.72, 1.1, -0.9, 0.72, 1.56, 0.95],
      [-0.2, 0.55, -2.05, 0.2, 1.35, -1.2],
    ],
    top: 1.9,
    back: 0.6,
    go: 2,
    stop: 4,
    spin: 0.75,
    wheel: 0.6,
    jump: 0,
    flutter: 1,
    brave: 1.4,
    float: 1.05,
    swim: 1.5,
    mass: 14,
    toss: 0,
    fright: 'tuck',
    scared: 2.6,
    trot: 99,
    gallop: 99,
    coats: 2,
  },
  // Water is nothing to it.
  moose: {
    name: 'moose',
    seat: [0, 2.12, 0.2],
    hip: 1.3,
    sinks: 0.9,
    wide: 0.42,
    long: 1.45,
    high: 2.7,
    posts: [1.2, 0.45, -0.2, -0.95],
    post: 0.34,
    body: [
      [-0.4, 1.05, -0.98, 0.4, 2.12, 1.05],
      [-0.3, 0, -0.85, 0.3, 1.1, -0.5],
      [-0.3, 0, 0.6, 0.3, 1.1, 0.94],
      [-0.24, 1.5, -2.15, 0.24, 2.4, -0.98],
    ],
    top: 9.6,
    back: 1.4,
    go: 5.5,
    stop: 8,
    spin: 2.4,
    wheel: 1.4,
    jump: 6.6,
    flutter: 1,
    brave: 4,
    float: 1.62,
    swim: 9.2,
    mass: 8,
    toss: 6,
    fright: 'sit',
    scared: 2.4,
    trot: 2.6,
    gallop: 6.6,
    coats: 1,
  },
  // Only out at sea.
  dolphin: {
    name: 'dolphin',
    seat: [0, 0.24, 0.34],
    hip: 0,
    sinks: 0,
    wide: 0.34,
    long: 1.3,
    high: 0.5,
    posts: [0.85, 0, -0.85],
    post: 0.3,
    body: [[-0.26, -0.28, -1.25, 0.26, 0.3, 1.3]],
    top: 14.5,
    back: 1.5,
    go: 8,
    stop: 4,
    spin: 2.8,
    wheel: 1.5,
    jump: 8,
    flutter: 1,
    brave: 99,
    float: 0,
    swim: 14.5,
    mass: 4,
    toss: 0,
    fright: 'dive',
    scared: 1.5,
    trot: 99,
    gallop: 99,
    coats: 1,
  },
};

/**
 * Where each lives: a middle, and how far round it. Which of them it is, and whether it is out at all, the match
 * decides.
 */
export type Home = readonly [x: number, z: number, r: number];
/**
 * How many of each there are in a match: between two numbers, in so many matches of every ten, and at most one to a
 * home.
 */
export const LIVES: Record<Name, { n: readonly [least: number, most: number]; often: number; homes: readonly Home[] }> =
  {
    horse: {
      n: [2, 3],
      often: 10,
      homes: [
        [4, -8, 16],
        [-14, -12, 12],
        [-140, -92, 22],
        [66, -84, 24],
      ],
    },
    bison: {
      n: [1, 1],
      often: 7,
      homes: [
        [66, -84, 26],
        [-140, -92, 22],
        [102, 140, 22],
        [8, -128, 24],
        [-152, 192, 20],
      ],
    },
    ostrich: {
      n: [1, 2],
      often: 8,
      homes: [
        [28, 98, 22],
        [-14, 172, 22],
        [-60, 176, 20],
        [60, 130, 16],
        [-8, 212, 18],
      ],
    },
    tortoise: {
      n: [1, 2],
      often: 8,
      homes: [
        [240, 214, 24],
        [-228, 178, 20],
        [112, -60, 18],
        [-254, -36, 20],
        [160, 238, 22],
        [-280, 176, 12],
      ],
    },
    moose: {
      n: [1, 1],
      often: 8,
      homes: [
        [10, 30, 18],
        [-150, -112, 14],
        [-120, 0, 16],
        [36, 44, 14],
        [-98, -26, 14],
      ],
    },
    dolphin: {
      n: [1, 2],
      often: 8,
      homes: [
        [150, 44, 16],
        [118, 4, 16],
        [206, -36, 18],
        [-246, 92, 18],
        [250, 120, 20],
        [92, 236, 18],
        [-60, -262, 16],
      ],
    },
  };
/** Where Dry Gulch hitches its horses: a rail along the side of the saloon, and which way they face it. */
export const RAIL = { x: 7.5, z: 181.5, yaw: 1.57, long: 1.9, high: 1.15, room: 2 } as const;
