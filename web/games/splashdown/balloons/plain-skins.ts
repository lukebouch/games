// The balloons that are only balloons: patterns for a round one.
import { hash } from '../../../engine/kit.ts';
import {
  BLUE,
  BROWN,
  CREAM,
  GOLD,
  GREEN,
  LIME,
  NAVY,
  ORANGE,
  PINE,
  PINK,
  PLUM,
  RED,
  SKY,
  TAU,
  TEAL,
  WHITE,
  banded,
  egg,
  nth,
  plain,
  zig,
} from './skin.ts';

const { abs, floor, max } = Math;

const DAWN = [
  [-2.6, PLUM],
  [-1.1, '#c2457c'],
  [0.4, RED],
  [1.9, ORANGE],
  [3.3, GOLD],
  [4.7, '#ffe48a'],
] as const;
/** Dawn from the mouth up, in points. */
export const sunrise = plain((round, y) => banded(DAWN, y + zig(round * 10) * 1.5, CREAM));

export const harlequin = plain((round, y) => {
  if (y > 4.7 || y < -4) return NAVY;
  const u = floor(round * 9 + (y + 0.6) / 3.6 + 20);
  const v = floor(round * 9 - (y + 0.6) / 3.6 + 20);
  return nth((u - v) % 2 ? [TEAL, CREAM] : [RED, GOLD], floor((u + v) / 2));
});

/** Whether there is one of `n` pines round it there, each standing at `foot`. */
function onPine(round: number, y: number, n: number, foot: number, tall: number, wide: number) {
  const out = (abs(((round * n) % 1) - 0.5) / n) * TAU * 5;
  const up = y - foot;
  return up > 0 && up < tall && out < (1 - up / tall) * wide + 0.2;
}
/** The park service's own: hills and pines under a pale sky. */
export const ranger = plain((round, y) => {
  if (y > 4.6) return GOLD;
  if (y > 2.5) return PINE;
  if (y > 2) return GOLD;
  if (y < -3.4) return BROWN;
  if (y < -2.4) return '#6f9a48';
  if (onPine(round, y, 8, -2.6, 3.4, 1.3)) return PINE;
  return y < -1.6 + zig(round * 4 + 0.3) * 3 ? '#8fb9bf' : CREAM;
});

const RAINBOW = [RED, ORANGE, GOLD, GREEN, BLUE, PLUM];
export const swirl = plain((round, y) => (y > 5.1 ? WHITE : nth(RAINBOW, round * 12 + y * 0.62 + 60)));

const PATCHES = [PINK, SKY, GOLD, LIME, CREAM, '#ff9d6e', '#b99be0', TEAL];
/** Somebody's grandmother has been busy. */
export const patchwork = plain((round, y) => {
  const across = round * 12;
  const up = (y + 6) / 2.05;
  const n = floor(across);
  const m = floor(up);
  const patch = (n * 3 + m * 5 + floor(hash(n, m) * 3)) % 8;
  const inside = max(abs((across % 1) - 0.5), abs((up % 1) - 0.5)) < 0.26;
  return hash(n + 9, m) > 0.55 && inside ? PATCHES[(patch + 3) % 8] : PATCHES[patch];
});

/** One disc with a bite out of it by another. */
const onMoon = (round: number, y: number) =>
  abs(round - 0.5) < 0.17 &&
  egg((round - 0.5) * 31, y - 1.4, 0, 2.3) <= 1 &&
  egg((round - 0.535) * 31, y - 1.8, 0, 2) > 1;
/** One in each patch of sky but for some, and none behind the moon. */
function starAt(round: number, y: number) {
  const n = floor(round * 11);
  const m = floor((y + 6) / 2.2);
  if (hash(n, m + 20) <= 0.3 || abs(round - 0.5) <= 0.14) return null;
  const u = ((((round * 11) % 1) - 0.3 - hash(n, m) * 0.4) * TAU * 5) / 11;
  const v = ((((y + 6) / 2.2) % 1) - 0.3 - hash(m, n) * 0.4) * 2.2;
  const out = abs(u) + abs(v);
  if (out >= (hash(n + 5, m) > 0.6 ? 0.72 : 0.42)) return null;
  return out < 0.4 ? WHITE : GOLD;
}
export const starry = plain((round, y) => {
  if (onMoon(round, y)) return '#ffe58a';
  const star = starAt(round, y);
  if (star) return star;
  if (y < -3) return '#4a3f8c';
  return y < -0.6 + zig(round * 7) ? '#33408a' : NAVY;
});

export const chequers = plain((round, y) => {
  if (y > 4.6 || y < -3.9) return NAVY;
  return (floor(round * 12) + floor((y + 8.1) / 2.15)) % 2 ? RED : WHITE;
});
