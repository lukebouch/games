// The wind over the island for a match, which blows its own way at each height: whoever flies a balloon goes where they
// like by finding the height that blows there.
// The server deals it and tells it as it is now, in a flat list, and everything else follows from that list on both
// sides, by sums alone, so that they come to the same.
import { windAt as offSea } from '../canopy.ts';
import { DOWNWIND } from '../skies/today.ts';

/**
 * How many layers of it there are, and how many numbers each has: how high its middle is over the field's own 0, and
 * how fast it blows along x and z, in metres a second. After them all comes how gusty it is, 0 to 1.
 */
export const LAYERS = 4;
export const EACH = 3;
export const GUSTY = LAYERS * EACH;
export type Winds = readonly number[];
/**
 * How high the middle of each layer is, in metres, how fast it blows in a breeze, at the least and at the most, and how
 * far round from the way the clouds go it may blow, in shares of a turn.
 */
const HEIGHTS = [9, 30, 51, 74];
const FAST = [
  [2.2, 3],
  [4.2, 5.2],
  [4.6, 5.8],
  [5.4, 6.6],
];
const ROUND = [
  [-0.09, 0.09],
  [0.25, 0.36],
  [0.6, 0.72],
  [-0.05, 0.05],
];
/** Over how many metres one eases into the next. */
const EASE = 7;
const cents = (n: number) => Math.round(n * 100) / 100;

/**
 * A wind for a match in a breeze. The lowest and the highest go more or less with the clouds, and the two between go to
 * one side of that and back the other way, so that there is always a way to anywhere.
 */
export function dealWinds(rnd: () => number): Winds {
  const hand = rnd() < 0.5 ? 1 : -1;
  const all: number[] = [];
  for (let i = 0; i < LAYERS; i++) {
    const [lo, hi] = FAST[i];
    const [from, to] = ROUND[i];
    const v = lo + (hi - lo) * rnd();
    const a = (from + (to - from) * rnd()) * hand * Math.PI * 2;
    const s = Math.sin(a);
    const c = Math.cos(a);
    all.push(
      HEIGHTS[i] + cents((rnd() - 0.5) * 5),
      cents((DOWNWIND[0] * c - DOWNWIND[1] * s) * v),
      cents((DOWNWIND[0] * s + DOWNWIND[1] * c) * v),
    );
  }
  return [...all, 0];
}
/**
 * The same wind on a day when it blows `hard` times as hard as a breeze: a storm carries everything along with it more,
 * as it does a canopy, and blows in gusts.
 */
export function blown(calm: Winds, hard: number): Winds {
  const k = 0.7 + 0.3 * Math.min(1.5, hard);
  const p = Math.min(3.2, Math.max(0, (hard - 1.2) * 1.9));
  return [
    ...calm.slice(0, GUSTY).map((n, i) => (i % EACH === 0 ? n : cents(n * k + DOWNWIND[(i % EACH) - 1] * p))),
    cents(Math.min(1, Math.max(0, (hard - 1.3) * 0.55))),
  ];
}

export type Blow = { x: number; z: number };
/** What blows at a height, eased from each layer into the next. */
export function blowAt(w: Winds, y: number, out: Blow): Blow {
  let i = 0;
  while (i < LAYERS - 1 && y > (w[i * EACH] + w[i * EACH + EACH]) / 2) i++;
  // The nearer of the two edges it might be easing across.
  const o = i * EACH;
  const over = i < LAYERS - 1 ? (w[o] + w[o + EACH]) / 2 - y : Infinity;
  const under = i ? y - (w[o] + w[o - EACH]) / 2 : Infinity;
  const up = over < under;
  const d = Math.min(over, under);
  out.x = w[o + 1];
  out.z = w[o + 2];
  if (d < EASE / 2) {
    const u = 0.5 - d / EASE;
    const k = u * u * (3 - 2 * u);
    const q = up ? o + EACH : o - EACH;
    out.x += (w[q + 1] - out.x) * k;
    out.z += (w[q + 2] - out.z) * k;
  }
  return out;
}
/**
 * The same at a place on a field that reaches `hw` and `hd` from its middle: near its edge the wind off the sea sends
 * everything back.
 */
export function blowOver(w: Winds, x: number, y: number, z: number, hw: number, hd: number, out: Blow): Blow {
  blowAt(w, y, out);
  out.x += offSea(x, hw);
  out.z += offSea(z, hd);
  return out;
}
