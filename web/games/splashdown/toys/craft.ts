// What toys are made of and how they move: round things, words, and the ways a thing that has been hit comes to rest.
// All of it is at rest once enough time has gone by, which is how those who asked for less motion see it.
import { letters } from '../../../engine/pieces/parts.ts';
import type { Rig } from '../../../kit/three/rig.ts';

export const RED = '#f0503c';
export const BLUE = '#2f7de0';
export const TEAL = '#12b5b0';
export const ORANGE = '#ff8a1f';
export const PURPLE = '#8f5be8';
export const YELLOW = '#ffcf3f';
export const PINK = '#ff5fa2';
export const GREEN = '#4fbf4a';
export const WET = '#8fe2ff';
export const INK = '#2d3142';
export const CREAM = '#f4ecd6';
export const WHITE = '#fffaf0';
export const STEEL = '#c3ccd6';
export const IRON = '#5b6478';
export const GOLD = '#ffc21a';
export const BRASS = '#e0a93c';
export const BRONZE = '#b9722f';
export const WOOD = '#8a5f3f';
export const DARK = '#5e3f28';
export const BOARD = '#b98352';
export const STONE = '#a4a89a';
export const STONE2 = '#8b9084';
export const MOSS = '#7d9a4a';
export const LEAF = '#4f9a48';
export const SKIN = '#eab98d';
export const GLASS = '#a9dcec';
/** Colours thrown up for a treat. */
export const PARTY = [RED, YELLOW, BLUE, GREEN, PINK, ORANGE, PURPLE, TEAL] as const;
export const both = [-1, 1] as const;
export const TAU = Math.PI * 2;

// ---- Shapes
const Q = Math.PI / 4;
const LONG = 1.848;
const SHORT = 0.765;
/** Eight sides standing on end, `r` from the middle to each corner, from its foot at y. */
export function drum(r: Rig, radius: number, h: number, c: string, y = 0, x = 0, z = 0): Rig {
  r.push().move(x, y + h / 2, z);
  for (let i = 0; i < 4; i++) {
    r.box(radius * LONG, h, radius * SHORT, c);
    r.ry(Q);
  }
  return r.pop();
}
/** The same facing the front, `d` thick, by its middle. */
export function disc(r: Rig, radius: number, d: number, c: string, x = 0, y = 0, z = 0): Rig {
  r.push().move(x, y, z);
  for (let i = 0; i < 4; i++) {
    r.box(radius * LONG, radius * SHORT, d + i * 0.002, c);
    r.rz(Q);
  }
  return r.pop();
}
/** As good as round: three boxes across each other, by its middle. */
export function ball(r: Rig, radius: number, c: string, x = 0, y = 0, z = 0): Rig {
  const a = radius * 1.92;
  const b = radius * 1.36;
  return r.box(a, b, b, c, x, y, z).box(b, a, b, c, x, y, z).box(b, b, a, c, x, y, z);
}
/** The boxes of each row of a letter: middle and width, in dots. */
const RUNS: readonly (readonly (readonly [number, number])[])[] = [
  [],
  [[1, 1]],
  [[0, 1]],
  [[0.5, 2]],
  [[-1, 1]],
  [
    [-1, 1],
    [1, 1],
  ],
  [[-0.5, 2]],
  [[0, 3]],
];
const MARKS: Record<string, string> = {
  '!': '22202',
  '?': '71202',
  '.': '00002',
  '-': '00700',
  X: '55255',
  Q: '25573',
  '/': '11244',
  /** An N that can't be taken for an M. */
  n: '65555',
};
/** A word on its front, in dots `size` across, by its middle. */
export function word(r: Rig, text: string, x: number, y: number, z: number, size: number, c: string): Rig {
  for (let i = 0; i < text.length; i++) {
    const rows = letters[text[i]] ?? MARKS[text[i]] ?? '00000';
    for (let j = 0; j < 5; j++) {
      for (const [a, n] of RUNS[+rows[j]])
        r.box(n * size, size, 0.03, c, x + ((i - (text.length - 1) / 2) * 4 + a) * size, y + (2 - j) * size, z);
    }
  }
  return r;
}
/**
 * A picture on its front, a row at a time from the top, each character a dot of the colour `of` gives it and a space
 * nothing.
 */
export function picture(
  r: Rig,
  rows: readonly string[],
  of: Readonly<Record<string, string>>,
  x: number,
  y: number,
  z: number,
  size: number,
): Rig {
  rows.forEach((row, j) => {
    for (let a = 0, e; a < row.length; a = e) {
      for (e = a + 1; e < row.length && row[e] === row[a]; e++);
      const c = of[row[a]];
      if (c)
        r.box(
          (e - a) * size,
          size,
          0.03,
          c,
          x + ((a + e) / 2 - row.length / 2) * size,
          y + ((rows.length - 1) / 2 - j) * size,
          z,
        );
    }
  });
  return r;
}

// ---- Coming to rest
export const clamp = (v: number, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
/** From 0 to 1 over a time, softly at both ends. */
export const ease = (age: number, over: number, from = 0) => {
  const k = clamp((age - from) / over);
  return k * k * (3 - 2 * k);
};
/** From 0 to 1, past it and back, like something on a spring. */
export const spring = (age: number, hz = 2.5, fade = 5, from = 0) => {
  const t = age - from;
  return t <= 0 ? 0 : t > 9 ? 1 : 1 - Math.cos(t * hz * TAU) * Math.exp(-t * fade);
};
/** To and fro about nothing, less and less. */
export const sway = (age: number, hz = 1.5, fade = 1.2) =>
  age > 9 / fade || age < 0 ? 0 : Math.sin(age * hz * TAU) * Math.exp(-age * fade);
/**
 * Up from the ground and back, bouncing a little less each time: how high, `up` being the first. Null once it lies
 * still.
 */
export function hop(age: number, up: number, bounces = 3, keep = 0.45): number | null {
  let h = up;
  let t = age;
  for (let i = 0; i <= bounces; i++) {
    const long = 2 * Math.sqrt((2 * h) / 14);
    if (t < long) return h * 4 * (t / long) * (1 - t / long);
    t -= long;
    h *= keep;
  }
  return null;
}
/** Whether this moment is within a stretch of time after it was hit. */
export const during = (age: number, from: number, to: number) => age >= from && age < to;
/** Chance that comes out the same every time for the same numbers, from 0 to 1. */
export const hash = (a: number, b = 0) => {
  let n = Math.imul((a * 374761393 + b * 668265263) ^ 0x5bd1e995, 1274126177);
  n ^= n >>> 15;
  n = Math.imul(n, 2246822519);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
};
