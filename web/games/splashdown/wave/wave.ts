// One great wave, from far out at sea to the last of it draining off the beach. It is all worked out from which way it
// goes and how big it is.
import { TICK } from '../../../shared/protocol.ts';
import { FLOOR, type Bed } from './bed.ts';
import { CELL, STEP, Water, type Beyond } from './water.ts';

/** The ways it can go, as steps east and south. */
export const WAYS = [
  [0, 1],
  [-1, 2],
  [-1, 1],
  [-2, 1],
  [-1, 0],
  [-2, -1],
  [-1, -1],
  [-1, -2],
  [0, -1],
  [1, -2],
  [1, -1],
  [2, -1],
  [1, 0],
  [2, 1],
  [1, 1],
  [1, 2],
] as const;
/** The way it goes, east and south, of length 1. */
export function wayOf(from: number): [x: number, z: number] {
  const [x, z] = WAYS[from];
  const l = Math.sqrt(x * x + z * z);
  return [x / l, z / l];
}

/** Ticks in a step of the water. */
export const EVERY = Math.round(STEP / TICK);
/** Seconds from its beginning until the sea lies still again. */
export const LASTS = 135;
export const STEPS = Math.round(LASTS / STEP);

/**
 * The open sea along the way it goes, a strip one cell wide: metres before the island's middle where it starts, and
 * past it where it ends.
 */
export const BACK = 1500;
export const ON = 700;
export const LONG = (BACK + ON) / CELL;
/** How deep the sea is far out, and between which distances from the middle it shoals to FLOOR. */
const ABYSS = 42;
const NEAR = 600;
const FAR = 1100;
/**
 * Where the crest begins, metres before the middle, how high it stands there, and how far the sea draws down ahead of
 * it.
 */
const START = 900;
const CREST = 3.7;
const DIP = 3.3;
/** How long the crest's front and back are, and how high the lower one after it. */
const FRONT = 140;
const BEHIND = 260;
const SECOND = 1.2;
/**
 * Seconds until what is left on land sinks in, at this many metres a step and this share of it, and until the sea
 * begins to settle, a share of what is left each step.
 */
const SOAKS = 80;
const SOAK = 0.002;
const SHARE = 0.005;
const SETTLES = 100;
const SETTLE = 0.03;
const G = 9.81;

/** The still depth of the open sea `s` metres along. */
const depthAt = (sea: number, s: number) => {
  const t = (-s - NEAR) / (FAR - NEAR);
  const u = t < 0 ? 0 : t > 1 ? 1 : t;
  return sea - FLOOR + (ABYSS - sea + FLOOR) * u * u * (3 - 2 * u);
};
/** A smooth hump from -1 to 1. */
const hump = (t: number) => {
  if (t <= -1 || t >= 1) return 0;
  const u = 1 - t * t;
  return u * u;
};

export class Surge {
  readonly bed: Bed;
  /** As a share of the usual. */ readonly size: number;
  /** How many steps it has gone. */
  n = 0;
  readonly water: Water;
  /** The open sea along the way it goes. */
  readonly strip: Water;
  private readonly rim: Float64Array;
  private readonly beyond: Beyond;
  private readonly quiet: Beyond;
  readonly way: readonly [number, number];
  /** `from` is which of WAYS it goes. */
  constructor(bed: Bed, from: number, size: number) {
    this.bed = bed;
    this.size = size;
    this.way = wayOf(from);
    const { nx, nz, sea } = bed;
    const [dx, dz] = this.way;
    this.water = new Water(nx, nz, bed.high, bed.rough, true);
    this.water.deep.set(bed.still);
    const low = new Float64Array(LONG);
    const rough = new Float64Array(LONG).fill(0.002);
    const strip = (this.strip = new Water(LONG, 1, low, rough, true));
    for (let i = 0; i < LONG; i++) {
      const s = (i + 0.5) * CELL - BACK;
      const d = depthAt(sea, s);
      low[i] = sea - d;
      strip.deep[i] = d + this.rise(s);
    }
    for (let i = 1; i < LONG; i++) {
      const s = i * CELL - BACK;
      const d = depthAt(sea, s);
      strip.east[i] = 2 * (Math.sqrt(G * (d + this.rise(s))) - Math.sqrt(G * d));
    }
    const r = this.water.rim;
    const at = (this.rim = new Float64Array(r));
    for (let k = 0; k < nz; k++) {
      const z = bed.z0 + (k + 0.5) * CELL;
      at[k] = bed.x0 * dx + z * dz;
      at[nz + k] = (bed.x0 + nx * CELL) * dx + z * dz;
    }
    for (let i = 0; i < nx; i++) {
      const x = bed.x0 + (i + 0.5) * CELL;
      at[2 * nz + i] = x * dx + bed.z0 * dz;
      at[2 * nz + nx + i] = x * dx + (bed.z0 + nz * CELL) * dz;
    }
    this.beyond = { level: new Float64Array(r).fill(sea), east: new Float64Array(r), south: new Float64Array(r) };
    this.quiet = {
      level: new Float64Array(strip.rim).fill(sea),
      east: new Float64Array(strip.rim),
      south: new Float64Array(strip.rim),
    };
  }
  /** The wave as it begins: a long dip, the crest with a long back to it, and a lower one after. */
  private rise(s: number) {
    const t = s + START;
    return (
      this.size *
      (CREST * hump(t / (t > 0 ? FRONT : BEHIND)) -
        DIP * hump((t - 270) / 230) +
        SECOND * hump((t + 420) / 110) -
        0.8 * hump((t + 290) / 90))
    );
  }
  step() {
    const {
      beyond,
      rim,
      strip,
      bed: { sea },
      way: [dx, dz],
    } = this;
    const gone = (this.n * STEP - SETTLES) / 20;
    const left = gone < 0 ? 1 : gone > 1 ? 0 : 1 - gone;
    for (let r = 0; r < rim.length; r++) {
      const at = (rim[r] + BACK) / CELL - 0.5;
      const i = Math.floor(at);
      const t = at - i;
      const f = Math.floor(at + 0.5);
      const o = at + 0.5 - f;
      const u = (strip.east[f] * (1 - o) + strip.east[f + 1] * o) * left;
      beyond.level[r] =
        sea + ((strip.bed[i] + strip.deep[i]) * (1 - t) + (strip.bed[i + 1] + strip.deep[i + 1]) * t - sea) * left;
      beyond.east[r] = u * dx;
      beyond.south[r] = u * dz;
    }
    this.water.step(beyond);
    strip.step(this.quiet);
    this.n++;
    if (this.n * STEP > SOAKS) this.settle(this.n * STEP > SETTLES);
  }
  /** What the shore keeps sinks into it, and in the end the sea lies down. */
  private settle(calm: boolean) {
    const { still } = this.bed;
    const { deep, east, south } = this.water;
    for (let c = 0; c < deep.length; c++) {
      if (still[c] <= 0) {
        const d = deep[c] * (1 - SHARE) - SOAK;
        deep[c] = d > 0 ? d : 0;
      } else if (calm) deep[c] += (still[c] - deep[c]) * SETTLE;
    }
    if (calm) {
      for (let f = 0; f < east.length; f++) east[f] *= 1 - SETTLE;
      for (let f = 0; f < south.length; f++) south[f] *= 1 - SETTLE;
    }
  }
}
