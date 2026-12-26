// The paint on a coat, as the server keeps it: a number for each splat, with whose it is, on which side of the animal,
// and where on that. splats.ts draws it.

/** `side` is as splats.ts has them, and `u` and `v` are 0 to 15 across it and up it. */
export const splat = (color: number, side: number, u: number, v: number) => color + 32 * (side + 8 * (u + 16 * v));
/** The coat with one more on it, in place of any other once there are `most`. */
export const splatted = (coat: readonly number[], n: number, most: number, rnd: () => number): number[] =>
  coat.length < most ? [...coat, n] : coat.with(Math.floor(rnd() * most), n);
