// What the models of all animals go by: what one needs to know of the animal it draws, and the boxes a body is made of.
// How they put their feet down is in gaits.ts, how one on four legs is put together in fourlegs.ts, wings and thin legs
// in wings.ts, eyes and ears in faces.ts and the paint on them in splats.ts. What each kind looks like is in beasts.ts,
// small.ts and fowl.ts.
import type { Rig } from '../../../kit/three/rig.ts';
import type { Kind as Find } from '../gear.ts';

/** What a model needs to know of the animal it draws. One is filled in over and over (show.ts). */
export type Pose = {
  /** Its number, so that no two keep time with each other, and what it is in its herd. */
  n: number;
  look: number;
  /** As in way.ts At: what it is doing and for how long it has been, how fast it goes, and metres along its way. */
  act: number;
  rest: number;
  v: number;
  s: number;
  off: number;
  /** Seconds, for whatever only has to go on moving. */
  t: number;
  /** 0 walks, 1 trots, 2 gallops; and how much of a stride it takes, 0 standing to 1. */
  gait: number;
  go: number;
  /** Eased, 0 to 1: head to the ground, lying down, staring at somebody, about to charge, wings open. */
  down: number;
  lie: number;
  alert: number;
  warn: number;
  spread: number;
  /** How far its head is turned to the left, and how far it leans into a turn, in radians. */
  turn: number;
  lean: number;
  /** How steeply it climbs, in radians. */
  climb: number;
  /** How high the ground is under a spot beside it, `z` behind it and `x` to its right, over where it is drawn from. */
  floor(x: number, z: number): number;
  /** How much of it is under water, in metres. */
  wet: number;
  /** The paint on it, as herds.ts packs it, and the colour of each number. */
  coat: readonly number[];
  paint(c: number): string;
  /** What it is carrying off. */
  load: Find | null;
  /** 0 near by, 1 a way off, 2 far away. */
  far: number;
  /**
   * How steeply its body slopes, in radians, for one that is told that rather than going by its feet, and what is on
   * its back, drawn from between its hips.
   */
  tilt?: number;
  tack?(r: Rig, p: Pose): void;
};
export const INK = '#23233a';
export const GLINT = '#ffffff';
export const SIDES = [-1, 1] as const;
export const TAU = Math.PI * 2;
export const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/**
 * Now and then, by the clock: 1 for `long` seconds out of about every `each`, and never at the same time as another.
 */
export const nowAndThen = (p: Pose, each: number, long: number, k = 0) => {
  const u = (p.t + p.n * 7.31 + k * 3.7) % each;
  return u < long ? Math.sin((u / long) * Math.PI) : 0;
};

/**
 * A box of a body: wide, high, long, its colour, and where its middle is. The last is the furthest `far` it is drawn
 * at, everywhere if left out.
 */
export type Block = readonly [
  w: number,
  h: number,
  d: number,
  c: string,
  x: number,
  y: number,
  z: number,
  far?: number,
];
export function blocks(r: Rig, all: readonly Block[], far: number) {
  for (const b of all) {
    if (far <= (b[7] ?? 2)) r.box(b[0], b[1], b[2], b[3], b[4], b[5], b[6]);
  }
}
