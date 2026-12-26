// What paintball-light.ts gives its workers. Every array is on shared memory, so that all of them read the same map and
// write into the same light.

/** How far off something can keep the sun away, in metres. */
export const SUN_FAR = 60;

export type Rgb = readonly [number, number, number];

/** A map's ground and solid boxes by the square metre, laid out for casting rays through. */
export type LightGrid = {
  w: number;
  d: number;
  /** The height of the ground. */
  h: Float64Array;
  /** Where each cell's entries start; one more at the end. */
  start: Int32Array;
  /** Six per entry: y0, y1, x0, x1, z0, z1. A cell's come in the order of their y0. */
  cbox: Float64Array;
  /** The box each entry is. */
  cid: Int32Array;
  /** The bottom of a cell's lowest box, and the top of the highest thing in it. */
  cellMinY: Float64Array;
  cellTop: Float32Array;
  worldMaxY: number;
  /** How many 8 m blocks there are across, and the highest thing that light from each can reach in one bounce. */
  blocksAcross: number;
  reachTop: Float64Array;
  /** Anything higher over a cell than this is in the sun for certain. */
  sunTop: Float32Array;
  /** The colours of every box and every cell of ground as light, three each. */
  boxColour: Float64Array;
  soilColour: Float64Array;
};

/** The corners of everything that is lit, four to a face, as their geometry has them. */
export type Surfaces = {
  count: number;
  position: Float32Array;
  normal: Int8Array;
  colour: Uint16Array;
  lamp: Uint8Array;
  /** The corner across the face from each, or null if that is always its number with the second bit turned over. */
  opposite: Int32Array | null;
};

export type TraceJob = {
  grid: LightGrid;
  surfaces: Surfaces;
  sky: Rgb;
  sun: Rgb;
  sunDir: Rgb;
  /** The colour of the ground beyond the map. */
  groundRgb: Rgb;
  /** Points of ground light to a metre. */
  density: number;
  /** The light at each corner, and on the ground. */
  surfaceLight: Uint8Array;
  groundLight: Uint8Array;
  /** The next corner and the next row of ground that nobody has taken on yet. */
  next: Int32Array;
};

type SharedArray<T> = { readonly BYTES_PER_ELEMENT: number; new (buffer: SharedArrayBuffer): T };
export const shared = <T>(Kind: SharedArray<T>, length: number): T =>
  new Kind(new SharedArrayBuffer(length * Kind.BYTES_PER_ELEMENT));
