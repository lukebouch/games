// What the server tells browsers of whoever is a seagull.

/**
 * How many numbers there are for each gull: its id, where its feet are, the way it faces, up or down, and bits of what
 * it is doing.
 */
export const GULL = 7;
export const DOWN = 1;
export const FLAPPING = 2;
export const DIZZIED = 4;
export const UNDER = 8;
export type Told = {
  /** Everyone who is a gull, GULL numbers each. */
  gulls?: number[];
  /** Where there are fries left out, three numbers each. */
  fries?: number[];
};
export type Mine = {
  /** The camera is still showing who got them, or no controls have arrived yet. */
  gullWait?: 1;
  /** How many helpings they have eaten as a gull. */
  gull?: number;
  /** Fries collected by all gulls this match, including those now watching. */
  flock?: number;
};
