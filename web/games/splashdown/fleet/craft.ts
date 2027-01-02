// What each craft is like: how big it is, where everyone sits in it, what of it stops paint, and how it goes. Models
// and movement both go by this.
// Everything is measured from its middle on the ground, or on the waterline, looking along -z with x to its right.
import type { Craft } from './drive.ts';

export type Point = readonly [x: number, y: number, z: number];
/** A box fixed to a craft, by two opposite corners. */
export type Part = readonly [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number];
export type Spec = {
  name: string;
  /** Where the feet of whoever is in each seat are, the driver's first. Sat down, their hips are 0.68 over that. */
  seats: readonly Point[];
  /** Half its width and half its length, and its bottom and top, for meeting people and other craft. */
  wide: number;
  long: number;
  low: number;
  high: number;
  /** What of it stops paint. */
  body: readonly Part[];
  /** Upright square posts which stand for it against walls: how far forward each is, and half their width. */
  posts: readonly number[];
  post: number;
  /** The most it does, in metres a second, forward and back, with nothing helping it, and how fast it gets there. */
  top: number;
  back: number;
  go: number;
  /** How many times faster a boost makes it, if it has one. */
  boost: number;
  /** How heavy it is beside the others, which says who gives way. */
  mass: number;
};

/**
 * Where the wheels of what has them touch the ground: half the track, and how far forward the front and back axles are.
 */
export const WHEELS: Partial<Record<Craft, readonly [track: number, front: number, back: number]>> = {
  cart: [0.55, 0.88, -0.86],
  buggy: [0.8, 1.12, -1.02],
};
/** How far under the waterline a hull goes. */
export const DRAFT: Partial<Record<Craft, number>> = { speedboat: 0.38, jetski: 0.3, pedalo: 0.3 };

export const SPEC: Record<Craft, Spec> = {
  cart: {
    name: 'golf cart',
    seats: [
      [-0.33, 0.2, 0],
      [0.33, 0.2, 0],
      [-0.33, 0.2, 0.8],
      [0.33, 0.2, 0.8],
    ],
    wide: 0.68,
    long: 1.45,
    low: 0.1,
    high: 2.15,
    posts: [0.85, 0, -0.85],
    post: 0.58,
    top: 9,
    back: 3.5,
    go: 5.5,
    boost: 1,
    mass: 1,
    body: [
      [-0.62, 0.2, -1.35, 0.62, 0.62, 1.4],
      [-0.6, 0.6, -1.35, 0.6, 1.02, -0.85],
      [-0.62, 0.62, 0.32, 0.62, 1.12, 0.48],
      [-0.72, 1.98, -1.05, 0.72, 2.12, 1.2],
    ],
  },
  buggy: {
    name: 'dune buggy',
    seats: [
      [-0.36, 0.02, 0.2],
      [0.36, 0.02, 0.2],
    ],
    wide: 0.95,
    long: 1.65,
    low: 0.15,
    high: 1.95,
    posts: [1, 0, -1],
    post: 0.72,
    top: 15,
    back: 5,
    go: 11,
    boost: 1.3,
    mass: 1.2,
    body: [
      [-0.72, 0.25, -1.6, 0.72, 0.72, 1.55],
      [-0.6, 0.7, 0.5, 0.6, 1.3, 1.5],
      [-0.62, 1.8, -0.2, 0.62, 1.95, 0.75],
    ],
  },
  speedboat: {
    name: 'speedboat',
    seats: [
      [0.45, -0.1, 0.25],
      [-0.45, -0.1, 0.25],
      [0.45, -0.1, 1.45],
      [-0.45, -0.1, 1.45],
    ],
    wide: 1.12,
    long: 2.9,
    low: -0.35,
    high: 1.3,
    posts: [1.9, 0.7, -0.6, -1.9],
    post: 0.92,
    top: 17,
    back: 4,
    go: 8,
    boost: 1.25,
    mass: 3,
    body: [
      [-1.08, -0.4, -1.6, 1.08, 0.62, 2.7],
      [-0.75, -0.3, -2.75, 0.75, 0.66, -1.6],
    ],
  },
  jetski: {
    name: 'jet ski',
    seats: [
      [0, 0.14, 0.12],
      [0, 0.14, 0.74],
    ],
    wide: 0.55,
    long: 1.55,
    low: -0.3,
    high: 1.2,
    posts: [0.95, 0, -0.95],
    post: 0.48,
    top: 19,
    back: 3.5,
    go: 12,
    boost: 1.25,
    mass: 0.9,
    body: [
      [-0.52, -0.3, -1.1, 0.52, 0.36, 1.5],
      [-0.3, 0.3, -1.45, 0.3, 0.95, -0.4],
      [-0.26, 0.3, -0.4, 0.26, 0.72, 1.25],
    ],
  },
  pedalo: {
    name: 'swan boat',
    seats: [
      [-0.38, -0.06, 0.3],
      [0.38, -0.06, 0.3],
    ],
    wide: 0.95,
    long: 1.65,
    low: -0.3,
    high: 2,
    posts: [0.9, 0, -0.9],
    post: 0.74,
    top: 3.2,
    back: 1.6,
    go: 1.8,
    boost: 1,
    mass: 1.1,
    body: [
      [-0.92, -0.3, -1.4, 0.92, 0.42, 1.6],
      [-0.2, 0.4, -1.65, 0.2, 2.2, -1.1],
      [-0.8, 0.4, 0.75, 0.8, 0.95, 1.05],
    ],
  },
  sub: {
    name: 'submarine',
    seats: [
      [-0.36, -0.7, -0.4],
      [0.36, -0.7, -0.4],
    ],
    wide: 1.1,
    long: 2.35,
    low: -1,
    high: 1.3,
    posts: [1.35, 0, -1.35],
    post: 0.92,
    top: 8,
    back: 3.5,
    go: 4.5,
    boost: 1,
    mass: 3,
    // The bubble is thick enough to stop paint too, as nobody shoots through the water into it.
    body: [
      [-1, -1, -1.7, 1, 0.35, 2],
      [-0.95, 0.35, -1.45, 0.95, 1.25, 0.55],
    ],
  },
  // Its cloth hangs a little over the ground even at rest, and they sit on that with their legs folded.
  carpet: {
    name: 'flying carpet',
    seats: [
      [0, -0.02, -0.75],
      [-0.42, -0.02, 0.35],
      [0.42, -0.02, 0.35],
    ],
    wide: 0.9,
    long: 1.55,
    low: 0.2,
    high: 1.6,
    posts: [0.85, 0, -0.85],
    post: 0.7,
    top: 13,
    back: 4,
    go: 9,
    boost: 1,
    mass: 0.6,
    body: [[-0.9, 0.28, -1.55, 0.9, 0.42, 1.55]],
  },
};
/** How high whatever is stuck looks for room, over the sea, in metres. */
export const CEILING = 95;
/** The most anything ever does along the ground, however it is helped: a boost down a hill, or the sea carrying it. */
export const most = (k: Craft) => SPEC[k].top * SPEC[k].boost * 1.12;
export const isBoat = (k: Craft) => k in DRAFT;
