// What one state of a place is: the lagoon town on washing day, the lake frozen over. Everything is in the island's own
// metres, as each is made for the one place it is at.
import type { Kit } from '../../../engine/kit.ts';
import { groundAt, type Bounds, type Box, type World } from '../../../engine/world.ts';
import type { Sound } from '../../../engine/sounds.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import type { Day } from '../skies/days.ts';
import type { Kind } from '../gear.ts';
import type { P3 } from '../visitors/models/parts.ts';

export type { P3 };
/** Colours that more than one state is painted in, besides those the visitors share. */
export const LINEN = '#fdf8ee';
export const ICE = '#cfeaf6';

/** How high the ground is at a place. */
export type Ground = (x: number, z: number) => number;
/**
 * Something heard at a place for as long as it is as it is: where, how many seconds apart, at the least and the most,
 * and from how far off.
 */
export type Hum = { at: P3; every: readonly [number, number]; far: number; loud?: number; sound: Sound };
export type State = {
  /** What it is asked for by, in a test or a visit. */
  id: string;
  /**
   * How likely it is on such a day beside the others of its place, 0 being never and 1 usual. Any day will do if it is
   * left out.
   */
  on?(d: Day): number;
  /** Its middle, and how far from there anything of it reaches, in metres. */
  at: P3;
  r: number;
  /** `w` is the island as usual. */
  build(k: Kit, ground: Ground, w: World): void;
  /**
   * What of the island's own is not as it was: another look for a box, or null for one that isn't there. Only for
   * decoration, as walls stay where they are, and asked only of what is within `r`. The same box is given back as
   * itself if nothing is different about it.
   */
  alters?(b: Box): Box | null;
  /** Water that isn't there, by what is. */
  dries?(q: World['water'][number]): boolean;
  /** Water that is, besides. */
  wets?: World['water'];
  /**
   * Floors laid over ground there was a way across already, which then goes over them. `slick` is how much of the usual
   * grip they give.
   */
  floors?: readonly (Bounds & { slick?: number })[];
  /**
   * Feet, and what may lie there, each as likely. `up` is for what robots leave alone, as they don't climb on any of
   * this.
   */
  finds: readonly (readonly [x: number, y: number, z: number, kinds: readonly Kind[], up?: 'up'])[];
  /**
   * What answers when water lands on it: its middle, how far from that counts, what is heard, and the seconds it goes
   * on for before it can again.
   */
  answers?: readonly { at: P3; r: number; sound: Sound; lasts?: number }[];
  hums?: readonly Hum[];
  /**
   * What moves, drawn afresh each frame. `t` stands still for whoever asked for less motion, and `since` is the seconds
   * since one of `answers` was last hit, or Infinity. `shine` turns the light of what is drawn after it on, for what
   * shines by itself, and off again.
   */
  draw?(r: Rig, t: number, since: (n: number) => number, eye: P3, shine: (on: boolean) => void): void;
};

export const groundOf =
  (w: World): Ground =>
  (x, z) =>
    groundAt(w, x, z);
/** A number from `a` up to `b`, 0 and 1 if left out. */
export type Chance = (a?: number, b?: number) => number;
/** Repeatable chance for one state, so that both sides build the same. */
export const chance = (seed: number): Chance => {
  let s = seed;
  return (a = 0, b = 1) => {
    s = (s * 16807) % 2147483647;
    return a + (s / 2147483647) * (b - a);
  };
};
