// Arrays that grow, and that take no more room than they have to.

/** The same values with room for more. */
export function grown<T extends Float64Array | Float32Array | Int32Array | Uint16Array | Uint8Array>(
  old: T,
  size: number,
): T {
  const bigger = new (old.constructor as new (size: number) => T)(size);
  bigger.set(old);
  return bigger;
}

/** Numbers that hardly ever reach 65,536, in 16 bits each unless one has. */
export type Ids = Uint16Array | Int32Array;
/** How many numbers fit in 16 bits. */
export const NARROW = 65536;
