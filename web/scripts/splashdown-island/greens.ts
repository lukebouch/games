// Ground on Splashdown's island that is left open for the shows that come to visit (games/splashdown/visitors):
// land.mjs keeps it gentle and puts nothing there that cannot be cleared off, land-loot.mjs hides nothing on it, and
// grounds.ts looks at it first.

/** The middle of each, an x and a z, at least 44 m apart, and how high it is to be if not as high as most of it was. */
export const GREENS: readonly (readonly [x: number, z: number, y?: number])[] = [
  [2, -132],
  [72, -89],
  [-61, -128],
  [-15, -91],
  [41, -167],
  [134, -150, 12],
  [56, 44],
  [66, 116],
  [106, 192],
  [154, 236],
  [-140, 76],
  [-188, 176],
  [-222, 219],
  [-141, 214],
];
/** Whether somewhere is on one of them, or within `by` metres of it. */
export const onGreen = (x: number, z: number, by = 0) =>
  GREENS.some(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - z)) < 11 + by);
