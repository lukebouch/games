// How a piece that hangs from a rope swings. What is known of each is a run of numbers in an array of them, as there
// are hundreds and every one changes every frame.
import { still } from '../../../kit/canvas/motion.ts';
import { clamp } from '../../../kit/math.ts';

/**
 * Which way it faces, how far it swings to the east and south and how fast that changes, how far into a flap it is, how
 * long it has been there, which side it shows, and how much the air about it has been stirred.
 */
export const YAW = 0;
export const EAST = 1;
export const SOUTH = 2;
const EAST_SPEED = 3;
const SOUTH_SPEED = 4;
export const PHASE = 5;
export const AGE = 6;
export const SIDE = 7;
export const STIR = 8;
export const EACH = 9;

/** No longer than this at a time, in seconds, or a spring would throw it. */
export const LONGEST = 0.04;
/** How much of all this there is for whoever has asked for less motion. */
export const calmness = () => (still() ? 0.3 : 1);
/** How far it has come out, on being hung up: a little too far, and back. */
export const grown = (age: number) => {
  const u = clamp(age / 0.28, 0, 1);
  return 0.35 + 0.65 * u * (2 - u) + Math.sin(u * Math.PI) * 0.12;
};
/** What holds it to where the wind has it: how hard, how much of its swing it loses, how heavy it is and how far it goes. */
type Spring = { pull: number; drag: number; heavy: number; most: number };
/** Swings the piece whose numbers start at `at` toward `east` and `south`, on a spring, so it overshoots and settles. */
export function swing(
  all: Float32Array,
  at: number,
  east: number,
  south: number,
  spring: Spring,
  step: number,
  calm = 1,
) {
  const { pull, drag, heavy, most } = spring;
  const e = at + EAST;
  const s = at + SOUTH;
  const ve = at + EAST_SPEED;
  const vs = at + SOUTH_SPEED;
  all[ve] += (((east - all[e]) * pull) / heavy - all[ve] * drag) * step * calm;
  all[vs] += (((south - all[s]) * pull) / heavy - all[vs] * drag) * step * calm;
  all[e] = clamp(all[e] + all[ve] * step * calm, -most, most);
  all[s] = clamp(all[s] + all[vs] * step * calm, -most, most);
}
