// What the makers of the country's buildings work with.
import type { Motion } from '../bake/model.ts';
import type { Surroundings } from '../surroundings.ts';

/** `glow` is lit from within, like a window at night. */
export type Block = {
  motion?: Motion;
  w: number;
  h: number;
  d: number;
  c: string;
  x: number;
  y: number;
  z: number;
  glow?: boolean;
};
/** Put down a box, as wide, high and deep as given, by the middle of its underside. */
export type Box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number, glow?: boolean) => void;

/** A place in the country to build on, round 0, 0 with the ground there at 0. */
export type Site = {
  box: Box;
  /** Chance from 0 to 1, the same every time for this place and number. */
  at: (n: number) => number;
  /** How high the land is somewhere, for what spreads over it. */
  ground: (x: number, z: number) => number;
  /** Boxes from here on move together, in this way and about a point `up` from the ground. Or stand still again. */
  moves: (how?: Moves, up?: number) => void;
  /** The level's own models, for its landmarks. */
  models: Surroundings['models'];
};
type Moves = { kind: 'sails' | 'boat' | 'balloon' } | { kind: 'car'; lane: number } | { kind: 'freight'; l: number };

/** The ways to a square's four corners. */
export const CORNERS = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
] as const;
/** The ways to all that is round the middle one of nine. */
export const ROUND = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
] as const;
/** The layers of canyon rock. */
export const STRATA = ['#c8744a', '#d98c5a', '#b4623f', '#e6a36e', '#cf8050', '#a8583a'];
