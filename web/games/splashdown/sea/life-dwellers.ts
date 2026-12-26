// What it is to live in the sea: each dweller is drawn afresh every frame from the clock and a number of its own. None of
// them is told to anybody else, and none of them touches anybody.
import { hash } from '../../../engine/kit.ts';
import type { World } from '../../../engine/world.ts';
import type { Boxes } from '../../../kit/three/boxes.ts';
import type { Shoals } from './life-fish.ts';
import type { Motes } from './life-motes.ts';

/**
 * What everything here is drawn with, and who is about to be kept clear of: one of these, changed in place every frame.
 */
export type Now = {
  /** Seconds, which stand still for those who asked for less motion, and since the last frame, which don't. */ t: number;
  dt: number;
  /** Where you look from. */ x: number;
  y: number;
  z: number;
  /** Everyone in the water near you, three numbers each, and how many there are. */ who: Float32Array;
  many: number;
  fish: Shoals;
  /** Boxes you can't see through, and those you can. */ solid: Boxes;
  soft: Boxes;
  motes: Motes;
  light(x: number, y: number, z: number, out: Float32Array): void;
  inView(x: number, y: number, z: number, r: number): boolean;
  /** Only water, `r` to every side and `h` up and down. Dear, so only for the few that ask. */ clear(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
  ): boolean;
  /** It has been startled into a cloud of ink. */ inked(x: number, y: number, z: number): void;
};
export type Dweller = {
  /** A ball that it is always in. */ x: number;
  y: number;
  z: number;
  r: number;
  /** How far off it can be seen. */ far: number;
  /** `k` is how much of its size it is at, so that it is never suddenly there. */ draw(n: Now, k: number): void;
  /** The light on it, looked up now and then. */ light: Float32Array;
};
/** One go at finding somewhere for something to live. Null if there was no room that time. */
export type Try = (w: World, go: number) => Dweller | null;

export const TAU = Math.PI * 2;
/** Numbers of its own for each go at finding somewhere to live, 0 to 1. */
export const chances = (seed: number, go: number, salt: number) => (i: number) => hash(i, seed + go * 31, salt);
/** Light on whoever has not had theirs looked up yet: full daylight, and none from any lamp. */
export const lights = () => new Float32Array([0, 0, 0, 1]);

/**
 * Where `shy` leaves its answer: which way to get away, three numbers, and how hard, 0 to 1. There is only the one, so
 * read it before anybody else asks.
 */
export const push = new Float32Array(4);
/** Which way, and how hard, to get away from whoever is within `reach` of a place, into `push`. Whether anyone is. */
export function shy(n: Now, x: number, y: number, z: number, reach: number): boolean {
  push.fill(0);
  for (let i = 0; i < n.many; i++) {
    const a = x - n.who[i * 3];
    const b = y - n.who[i * 3 + 1];
    const c = z - n.who[i * 3 + 2];
    const d = a * a + b * b + c * c;
    if (d >= reach * reach) continue;
    const l = Math.sqrt(d) || 0.01;
    const f = 1 - l / reach;
    push[0] += (a / l) * f;
    push[1] += (b / l) * f;
    push[2] += (c / l) * f;
    push[3] = Math.max(push[3], f);
  }
  return push[3] > 0;
}
/** How far off the nearest of them is, in metres. */
export function nearest(n: Now, x: number, y: number, z: number): number {
  let d = Infinity;
  for (let i = 0; i < n.many; i++)
    d = Math.min(d, Math.hypot(x - n.who[i * 3], y - n.who[i * 3 + 1], z - n.who[i * 3 + 2]));
  return d;
}
