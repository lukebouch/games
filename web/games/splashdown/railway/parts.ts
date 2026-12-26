// What the cars of the train are put together from, in boxes: wheels, iron, boards, windows and lamps.
import type { Boxes } from '../../../kit/three/boxes.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { word } from '../toys/craft.ts';
import { FLOOR, ROOF, SIDE } from './cars.ts';
import {
  BRASS,
  CREAM,
  DARK_BRASS,
  DARK_PLANK,
  DARK_STEEL,
  DARK_WOOD,
  GLOW,
  INK,
  PANE,
  PLANK,
  ROPE,
  SOOT,
  STEEL,
  WOOD,
} from './paint.ts';

const { PI } = Math;
export type At = readonly [x: number, y: number, z: number];
/** Either side, or either end. */
export const both = [-1, 1];
const LAMP = '#ffe9ad';

/** Something round lying along the car, `R` from its middle to its edge, eight-sided. */
export function tube(r: Rig, R: number, l: number, c: string, [x, y, z]: At) {
  const w = 2 * R * 0.924;
  const h = 2 * R * 0.383;
  for (let i = 0; i < 4; i++)
    r.push()
      .move(x, y, z)
      .rz((i * PI) / 4 + PI / 8)
      .box(w - i * 0.004, h, l - i * 0.004, c)
      .pop();
}
/** The same standing up, from y to `y + h`. */
export function post(r: Rig, R: number, h: number, c: string, [x, y, z]: At) {
  const w = 2 * R * 0.924;
  const t = 2 * R * 0.383;
  for (let i = 0; i < 4; i++)
    r.push()
      .move(x, y + h / 2, z)
      .ry((i * PI) / 4 + PI / 8)
      .box(w, h - i * 0.004, t, c)
      .pop();
}
/** A word on the side `s` of a car, to be read from outside it, in dots so big. */
export function sign(r: Rig, text: string, s: number, [x, y, z]: At, dot: number, c: string) {
  r.push()
    .move(s * x, y, z)
    .ry((s * PI) / 2);
  word(r, text.replaceAll('N', 'n'), 0, 0, 0, dot, c);
  r.pop();
}
/**
 * A wheel on its edge, its middle at the rig: a tyre, spokes that stand out from it and a hub. `side` is which way is
 * out.
 */
export function wheel(r: Rig, R: number, spin: number, c: string, side: number, near: boolean, spokes = 4) {
  const w = 2 * R * 0.924;
  const t = 2 * R * 0.383;
  r.push().rx(-spin);
  for (let i = 0; i < (near ? 4 : 2); i++)
    r.push()
      .rx(near ? (i * PI) / 4 + PI / 8 : (i * PI) / 4)
      .box(0.13 - i * 0.004, near ? w : w * 0.82, near ? t : w * 0.82, DARK_STEEL)
      .pop();
  if (near) {
    for (let i = 0; i < 4; i++)
      r.push()
        .rx((i * PI) / 4 + PI / 8)
        .box(0.06, w * 0.84, t * 0.86, INK, side * 0.052)
        .pop();
    for (let i = 0; i < spokes; i++)
      r.push()
        .rx((i * PI) / spokes)
        .box(0.05, w * 0.84, R * 0.17, c, side * 0.075)
        .pop();
  }
  r.box(0.1, R * 0.5, R * 0.5, c, side * 0.075).pop();
}
/** A lantern on a bracket, lit. */
export function lantern(b: Boxes, [x, y, z]: At, c = BRASS, big = 1) {
  const r = b.rig;
  const l = b.light;
  r.box(0.2 * big, 0.06 * big, 0.2 * big, c, x, y + 0.14 * big, z);
  r.box(0.2 * big, 0.05 * big, 0.2 * big, c, x, y - 0.13 * big, z);
  b.light = GLOW;
  r.box(0.14 * big, 0.22 * big, 0.14 * big, LAMP, x, y, z);
  b.light = l;
}
/** The iron under a car that isn't the engine: sills, trusses and what its wheels hang in. */
export function under(r: Rig, half: number, c: string, bogies: readonly number[]) {
  for (const s of both) {
    r.box(0.18, 0.34, 2 * half, c, s * (SIDE - 0.12), 0.86, 0);
    r.box(0.05, 0.05, 2 * half, DARK_BRASS, s * (SIDE - 0.01), 1, 0);
    r.limb(s * 0.7, 0.72, -half + 1.2, s * 0.7, 0.46, -0.6, 0.06, INK)
      .limb(s * 0.7, 0.46, -0.6, s * 0.7, 0.46, 0.6, 0.06, INK)
      .limb(s * 0.7, 0.46, 0.6, s * 0.7, 0.72, half - 1.2, 0.06, INK);
    for (const z of bogies) {
      r.box(0.12, 0.18, 1.5, SOOT, s * 0.93, 0.66, z)
        .box(0.16, 0.24, 0.3, INK, s * 0.94, 0.6, z - 0.52)
        .box(0.16, 0.24, 0.3, INK, s * 0.94, 0.6, z + 0.52)
        .box(0.16, 0.3, 0.36, DARK_STEEL, s * 0.95, 0.68, z);
    }
  }
  r.box(1.7, 0.2, 2 * half - 0.3, INK, 0, 0.84, 0);
  for (const e of both) {
    r.box(2 * SIDE - 0.1, 0.3, 0.14, c, 0, 0.86, e * (half - 0.07));
    r.box(0.18, 0.16, 0.5, SOOT, 0, 0.7, e * (half + 0.2)).box(0.3, 0.26, 0.16, DARK_STEEL, 0, 0.7, e * (half + 0.42));
  }
}
/** Steps up at the ends of a car, and the plate over to the next. */
export function steps(r: Rig, half: number, c: string, ends: readonly number[] = both) {
  for (const e of both) r.box(1.1, 0.06, 1.3, DARK_STEEL, 0, FLOOR - 0.016, e * half);
  for (const e of ends) {
    for (const s of both) {
      const z = e * (half - 0.525);
      r.box(0.42, 0.07, 0.96, WOOD, s * 1.39, 0.515, z)
        .box(0.44, 0.05, 0.05, BRASS, s * 1.4, 0.54, z - 0.46)
        .box(0.05, 0.6, 0.06, c, s * 1.3, 0.8, z - 0.48)
        .box(0.05, 0.6, 0.06, c, s * 1.3, 0.8, z + 0.48);
    }
  }
}
/** Boards along a floor. */
export function boards(r: Rig, z0: number, z1: number, W = SIDE, c = PLANK, c2 = DARK_PLANK) {
  const n = Math.max(1, Math.round((z1 - z0) / 0.55));
  const d = (z1 - z0) / n;
  for (let i = 0; i < n; i++) r.box(2 * W - 0.03, 0.08, d - 0.02, i % 2 ? c : c2, 0, FLOOR - 0.04, z0 + (i + 0.5) * d);
  r.box(2 * W - 0.06, 0.3, z1 - z0 - 0.02, DARK_WOOD, 0, FLOOR - 0.22, (z0 + z1) / 2);
}
/** Iron rungs up the outside of something, which they stand out from the way of `s` along `out`. */
export function rungs(
  r: Rig,
  { x, z }: { x: number; z: number },
  [y0, y1]: readonly [number, number],
  out: 'x' | 'z',
  s: number,
) {
  const wide = 0.42;
  for (let y = y0; y < y1; y += 0.32)
    r.box(
      out === 'x' ? 0.05 : wide,
      0.045,
      out === 'x' ? wide : 0.05,
      STEEL,
      x + (out === 'x' ? s * 0.05 : 0),
      y,
      z + (out === 'z' ? s * 0.05 : 0),
    );
  for (const e of both)
    r.box(
      0.045,
      y1 - y0 + 0.2,
      0.045,
      STEEL,
      x + (out === 'x' ? s * 0.05 : (e * wide) / 2),
      (y0 + y1) / 2,
      z + (out === 'x' ? (e * wide) / 2 : s * 0.05),
    );
}
/** A rail round an end platform, with a way through in the middle and at the steps. */
export function railing(r: Rig, z: number, e: number, c: string, shut = false) {
  for (const s of both) {
    r.box(SIDE - 0.55, 0.06, 0.07, BRASS, (s * (SIDE + 0.55)) / 2, FLOOR + 0.9, z);
    r.box(SIDE - 0.55, 0.05, 0.05, c, (s * (SIDE + 0.55)) / 2, FLOOR + 0.12, z);
    for (let i = 0; i < 4; i++) r.box(0.04, 0.86, 0.04, c, s * (0.6 + i * 0.21), FLOOR + 0.46, z);
    r.box(0.07, 0.98, 0.07, BRASS, s * 0.56, FLOOR + 0.48, z);
  }
  if (shut) {
    r.box(1.1, 0.06, 0.07, BRASS, 0, FLOOR + 0.9, z);
    for (let i = -2; i <= 2; i++) r.box(0.04, 0.86, 0.04, c, i * 0.19, FLOOR + 0.46, z);
  } else {
    r.limb(-0.52, FLOOR + 0.78, z, 0, FLOOR + 0.6, z + e * 0.02, 0.035, ROPE);
    r.limb(0, FLOOR + 0.6, z + e * 0.02, 0.1, FLOOR + 0.61, z, 0.035, ROPE);
  }
}

export type Windows = { z0: number; z1: number; sill: number; head: number; posts: readonly number[] };
/**
 * Walls of a car with windows in them, from `z0` to `z1` along both sides: a panel under them, a board over them and a
 * post at each of `posts`.
 */
export function windowed(
  r: Rig,
  { z0, z1, sill, head, posts }: Windows,
  [c, dark, line]: readonly [string, string, string],
) {
  const mid = (z0 + z1) / 2;
  const l = z1 - z0;
  const top = ROOF - 0.1;
  for (const s of both) {
    const x = s * (SIDE - 0.06);
    r.box(0.12, sill - FLOOR + 0.2, l, c, x, (sill + FLOOR - 0.2) / 2, mid)
      .box(0.12, top - head, l, c, x, (top + head) / 2, mid)
      .box(0.18, 0.06, l, line, x, sill, mid)
      .box(0.02, 0.05, l - 0.1, line, s * (SIDE + 0.006), FLOOR + 0.03, mid);
    for (const z of posts) r.box(0.12, head - sill, 0.18, c, x, (head + sill) / 2, z);
    for (let i = 1; i < posts.length; i++) {
      const a = posts[i - 1];
      const b = posts[i];
      const w = b - a - 0.18;
      const m = (a + b) / 2;
      r.box(0.05, 0.05, w, DARK_WOOD, x, head - 0.03, m);
      r.box(0.04, 0.16, w, i % 3 ? CREAM : line, x - s * 0.05, head - 0.1, m);
      r.box(0.02, sill - FLOOR - 0.24, w - 0.08, dark, s * (SIDE + 0.004), (sill + FLOOR) / 2 + 0.02, m);
    }
  }
}

/** A wall across a car with a doorway in it. */
export function bulkhead(r: Rig, z: number, c: string, line: string, W = SIDE, door = 0.55) {
  for (const s of both) {
    const w = W - door;
    const x = (s * (W + door)) / 2;
    r.box(w, ROOF - 0.1 - FLOOR, 0.12, c, x, (ROOF - 0.1 + FLOOR) / 2, z);
    r.box(0.07, 2.02, 0.16, line, s * (door + 0.02), FLOOR + 1.01, z);
    r.box(w * 0.6, 0.6, 0.14, PANE, x, FLOOR + 1.35, z).box(w * 0.6, 0.05, 0.16, line, x, FLOOR + 1.03, z);
  }
  r.box(2 * door, ROOF - 0.1 - FLOOR - 2.02, 0.12, c, 0, (ROOF - 0.1 + FLOOR + 2.02) / 2, z);
  r.box(2 * door + 0.1, 0.06, 0.16, line, 0, FLOOR + 2.03, z);
}
