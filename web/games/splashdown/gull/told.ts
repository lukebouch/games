// What the server tells browsers of whoever is a seagull, and of what they let go of. Where poop has got to on its way
// down both sides work out for themselves.
import type { Vec } from '../../../engine/control.ts';

/**
 * How many numbers there are for each gull: its id, where its feet are, the way it faces, up or down, and bits of what
 * it is doing.
 */
export const GULL = 7;
export const MESS = 8;
export const POOPED = 3;
export const DOWN = 1;
export const FLAPPING = 2;
export const DIZZIED = 4;
export const UNDER = 8;
/** Poop on its way down, from where it was at the end of tick `t`. */
export type Poop = { id: number; by: number; t: number; p: Vec; v: Vec };
export type Told = {
  /** Everyone who is a gull, GULL numbers each. */
  gulls?: number[];
  /** What gulls have let go of. */
  poops?: Poop[];
  /**
   * Where it has landed, MESS numbers each: its id, the tick it landed, where, and the way what it is on faces, all 0
   * for water.
   */
  messes?: number[];
  /** Who has some on their head, POOPED numbers each: their id, whose it is, and the tick it landed. */
  pooped?: number[];
  /** Where there are fries left out, three numbers each. */
  fries?: number[];
};
export type Mine = {
  /** The camera is still showing who got them, or no controls have arrived yet. */
  gullWait?: 1;
  /** How many helpings they have eaten as a gull, and how many heads they have hit. */
  gull?: [eaten: number, hit: number];
  /** Fries collected by all gulls this match, including those now watching. */
  flock?: number;
};

/** How fast poop falls faster, in metres a second each second. */
const FALL = 22;
/** Puts into `to` where poop is `t` seconds after it was let go of. */
export function fallsTo({ p, v }: Poop, t: number, to: Vec): Vec {
  to[0] = p[0] + v[0] * t;
  to[1] = p[1] + v[1] * t - (FALL / 2) * t * t;
  to[2] = p[2] + v[2] * t;
  return to;
}
