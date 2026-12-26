// What the server tells browsers about treasure hunts (server.ts), and what both go by: how a clue is come by, how
// digging goes, and what a ball meets.
/**
 * How a clue is to be had: in a bottle in the sea or left by the great wave, pinned to one of the park's signs, off a
 * crab that has it, from somebody who lives there, and only lying about, where somebody dropped it.
 */
export const BOTTLE = 0;
export const PINNED = 1;
export const CRAB = 2;
export const KEPT = 3;
export const LOOSE = 4;
/**
 * Numbers for each in Told.clues: its own number, which of those, x, y and z, and which way it faces, in hundredths.
 * For KEPT that last is who has it, by place in FOLK, and for CRAB it is 1 while it runs.
 */
export const CLUE = 6;
/**
 * Numbers for each in Told.holes: its own number, x, y and z, how many spadefuls are out of it, the tick of the last,
 * what came up, one more than its place in FINDS, or 0, and which way whoever dug it stood from there, in hundredths.
 * The tick of the last is when what came up began to.
 */
export const HOLE = 8;
/** Spadefuls it takes, ticks to each, and how far into one the spade bites. */
export const DIGS = 5;
export const STROKE = 33;
export const BITE = 17;
/** Numbers for each in Told.spades: who, the tick this stroke began, and x and z of where they dig. */
export const SPADE = 4;
/**
 * Seconds from something coming up until what was with it has come to rest, how long whoever dug it up stands and
 * looks, and how long a burst main runs.
 */
export const EMPTIED = 2.3;
export const LOOKS = 2.1;
export const RUNS = 26;
/** Seconds until a mole or a main goes off. */
export const SURPRISE = 0.75;
/** How near a cross somebody has to be to dig, and how near a clue to have it, in metres. */
export const REACH = 1.6;
export const TOUCH = 1.25;
export type Told = {
  clues: number[];
  holes: number[];
  spades: number[];
  /**
   * What is on its way out of a hole, HEAVE numbers each: which hole, one more than its place in KINDS, and where it
   * will lie.
   */
  heaved: number[];
  /** Who has a sketch on them, and who has something small behind them that thinks they are its mother. */ sketched: number[];
  mothers: number[];
};
export const HEAVE = 5;
/**
 * `sketch` is what they hold, for pen.ts: where it is drawn from, yaw, pitch and how wide, where its cross is, and its
 * seed; with nothing in it, one whose ink has run. `patch` is somewhere near them to dig that nobody has begun on.
 */
export type Mine = { sketch?: readonly number[]; patch?: readonly [x: number, y: number, z: number] };

/** How big a clue is to a ball, in metres round, and how far over its place its middle is. */
const ROUND = [
  [0.42, 0.15],
  [0.34, 0],
  [0.45, 0.35],
  [0, 0],
  [0, 0],
] as const;
/** Which clue a ball meets on its way, and how far along that, 0 to 1. */
export function met(
  clues: readonly number[],
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
): { id: number; f: number } | null {
  let best: { id: number; f: number } | null = null;
  const l = dx * dx + dy * dy + dz * dz;
  if (l > 0) {
    for (let i = 0; i < clues.length; i += CLUE) {
      const [r, up] = ROUND[clues[i + 1]];
      const x = clues[i + 2] - ox;
      const y = clues[i + 3] + up - oy;
      const z = clues[i + 4] - oz;
      if (!r || (x * x + y * y + z * z > (r + 12) * (r + 12) && x * x + y * y + z * z > 4 * l)) continue;
      const f = Math.max(0, Math.min(1, (x * dx + y * dy + z * dz) / l));
      const a = x - dx * f;
      const b = y - dy * f;
      const c = z - dz * f;
      if (a * a + b * b + c * c < r * r && (!best || f < best.f)) best = { id: clues[i], f };
    }
  }
  return best;
}
