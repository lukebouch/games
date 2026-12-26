// What the cloth of a balloon is made up from: its colours, and the shapes and patterns they come in.
/**
 * What colour a cloth is at a spot in it, or null where there is none of it: metres to its right, up and back from its
 * middle, so that its face is toward -z.
 */
export type Skin = (x: number, y: number, z: number) => string | null;

export const RED = '#e2413a';
export const ORANGE = '#f58a2c';
export const GOLD = '#ffc93c';
export const CREAM = '#fff1d6';
export const WHITE = '#fffdf6';
export const NAVY = '#22305e';
export const BLUE = '#3a7bd5';
export const SKY = '#7cc8ee';
export const TEAL = '#2fa79b';
export const GREEN = '#4f9d4b';
export const PINE = '#2f6b45';
export const LIME = '#a5cf4c';
export const PLUM = '#7b3f8f';
export const PINK = '#f47aa6';
export const INK = '#26282f';
export const BROWN = '#8a5a36';
export const TAN = '#d9a870';
export const SAND = '#ecd3a0';

const { abs, atan2, floor, hypot, sqrt } = Math;
export const TAU = Math.PI * 2;
export const both = [-1, 1];
/** How high its mouth is, and up to where the flame has blackened it. */
export const MOUTH = -5.25;
export const SOOT = -4.7;

/** How far round something is, in shares of a turn, a half being its face. */
export const turn = (x: number, z: number) => (atan2(x, z) / TAU + 1) % 1;
/** The nth of some colours, round and round. */
export const nth = (all: readonly string[], n: number) => all[((floor(n) % all.length) + all.length) % all.length];
/** From 0 up to 1 and down again, once for each whole number. */
export const zig = (n: number) => abs((n - floor(n)) * 2 - 1);
/** How far out from the middle of an egg so far across, up and along a spot is: 1 is on its shell. */
export const egg = (x: number, y: number, z: number, a: number, b = a, c = a) =>
  (x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2;
/** Whether a spot is in a flat round patch on whatever faces -z, as eyes are. */
export const spot = (x: number, y: number, u: number, v: number, r: number) => hypot(x - u, y - v) <= r;
/** The first of some colours, each with how high it goes, that a height is under. */
export const banded = (bands: readonly (readonly [top: number, c: string])[], y: number, over: string) =>
  bands.find(([top]) => y < top)?.[1] ?? over;

/** How wide a balloon that is only a balloon is, that high up. */
export function girth(y: number) {
  if (y > 5.6 || y < MOUTH) return 0;
  if (y > 0.6) return 5 * sqrt(1 - ((y - 0.6) / 5) ** 2);
  const u = (0.6 - y) / 5.85;
  return 5 - 3.7 * u ** 1.5;
}
/** A plain one, coloured by how far round and how high. */
export const plain =
  (paint: (round: number, y: number) => string): Skin =>
  (x, y, z) => {
    if (hypot(x, z) > girth(y) + 0.05) return null;
    return y < SOOT ? INK : paint(turn(x, z), y);
  };
/** The cloth under whatever a shaped one is, `wide` where it begins at `top`, down to where the flame goes in. */
export function neck(x: number, y: number, z: number, top: number, wide: number, c: string) {
  if (y >= top || y <= MOUTH) return null;
  const reach = 1.3 + (wide - 1.3) * (1 - ((top - y) / (top + 5.25)) ** 0.8) + 0.05;
  if (hypot(x, z) > reach) return null;
  return y < SOOT ? INK : c;
}
