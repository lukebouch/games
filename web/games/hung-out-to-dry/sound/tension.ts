// How much is going on for whoever is being watched, which decides how much of the music is heard (recordings.ts).
// Everyone hears the same moment of the same song, but not the same amount of it.
import { clamp } from '../../../kit/math.ts';

/**
 * The song's layers, quietest first, and where between 0 and 1 each comes in and is all there: the evening, light feet,
 * the tune, all sail.
 */
export const LAYERS = [
  [-1, -1],
  [0.06, 0.26],
  [0.22, 0.46],
  [0.44, 0.72],
] as const;
/** What is always there, and the most each thing adds. */
export const CALM = 0.08;
const WEIGHTS = { line: 0.5, tail: 0.36, chase: 0.2, home: 0.2, late: 0.24 };
/**
 * A match begins with all of the band, or "Go!" would be where the music stops. It settles to what the flying is worth
 * from there.
 */
export const OPENING = 0.75;
/** A line this long is a full one as far as the music goes. */
const LONG = 16;
/** Someone this near, in metres, is felt, and homeward is this near the hoop. */
const NEAR = 130;
const HOME = 260;
/** Seconds to come most of the way to what it should be, louder and quieter. */
const RISE = 2.2;
const FALL = 6;
/** Where somebody is and which way they go, and how much is on their line. */
export type Flyer = { x: number; y: number; z: number; yaw: number; n: number };

/** How much `them` is on the tail of `me`: near, behind, and pointed this way. 0 to 1. */
export function tailing(me: Omit<Flyer, 'n'>, them: Omit<Flyer, 'n'>) {
  const dx = them.x - me.x;
  const dy = them.y - me.y;
  const dz = them.z - me.z;
  const far = Math.hypot(dx, dy, dz);
  if (far > NEAR || far < 1) return 0;
  const behind = (dx * Math.sin(me.yaw) + dz * Math.cos(me.yaw)) / far;
  const aimed = (dx * Math.sin(them.yaw) + dz * Math.cos(them.yaw)) / far;
  return clamp(behind + 0.35, 0, 1) * clamp(aimed * 1.6 - 0.4, 0, 1) * Math.min(1, 1.5 * (1 - far / NEAR));
}
/** 0 to 1. `left` is how many seconds of the match there are. */
export function intensity(me: Flyer, others: readonly Flyer[], hoop: { x: number; z: number }, left: number) {
  const line = 1 - Math.exp((-me.n / LONG) * 2);
  const most = (worth: (other: Flyer) => number) => others.reduce((m, other) => Math.max(m, worth(other)), 0);
  // An empty line has nothing to lose, but whoever is near is still company. Someone with a line, ahead, is a chase.
  const tail = most(o => tailing(me, o)) * (0.35 + 0.65 * line);
  const chase = most(o => tailing(o, me) * Math.min(1, o.n / 6));
  const home = line * clamp(1 - Math.hypot(hoop.x - me.x, hoop.z - me.z) / HOME, 0, 1);
  const late = clamp(1 - (left - 20) / 40, 0, 1);
  return Math.min(
    1,
    CALM +
      WEIGHTS.line * line +
      WEIGHTS.tail * tail +
      WEIGHTS.chase * chase +
      WEIGHTS.home * home +
      WEIGHTS.late * late,
  );
}
/** Goes there smoothly, frame by frame, so that nobody notices it move. */
export class Tension {
  level = CALM;
  toward(want: number, dt: number) {
    return (this.level += (want - this.level) * (1 - Math.exp(-dt / (want > this.level ? RISE : FALL))));
  }
}
