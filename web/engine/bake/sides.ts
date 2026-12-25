// The six sides of a box, numbered +x, -x, +y, -y, +z, -z. Half of a side's number, rounded down, is its axis.

/** The way each side looks. */
export const NX = [1, -1, 0, 0, 0, 0];
export const NY = [0, 0, 1, -1, 0, 0];
export const NZ = [0, 0, 0, 0, 1, -1];
export const UP = 2;
export const DOWN = 3;

/**
 * Where a box's packed bounds (x0, y0, z0, x1, y1, z1) keep how far out each side is, and where it begins along its
 * two edges, `u` and `v`. Where it ends is three on.
 */
export const OUT_AT = [3, 0, 4, 1, 5, 2];
export const U_AT = [1, 1, 0, 0, 0, 0];
export const V_AT = [2, 2, 2, 2, 1, 1];
