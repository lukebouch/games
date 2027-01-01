// The timber, paint and trimmings that the ways of getting about are built of.
import type { Axis, Kit } from '../../../../engine/kit.ts';

export const CREAM = '#fbf3df';
export const SUN = '#ffc933';
export const CORAL = '#ee4f3a';
export const TEAL = '#1fae9f';
export const GILT = '#e8b23c';
export const INK = '#2b2f40';
export const POLE = '#9a6238';
export const POLE2 = '#74482b';
export const PLANK = '#d09a5c';
export const PLANK2 = '#b98148';
export const STONE = '#c9c3b4';
export const STONE2 = '#a29c90';
export const STEEL2 = '#5f6878';
export type P3 = readonly [x: number, y: number, z: number];

/** Decoration: a beam from a to b, `w` across and `h` deep, turned to lie along the line between them. */
export function beam(k: Kit, a: P3, b: P3, w: number, h: number, c: string, lap = 0.04) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  k.deco(Math.hypot(dx, dy, dz) + lap, h, w, c, a[0] + dx / 2, a[1] + (dy - h) / 2, a[2] + dz / 2, {
    ry: Math.atan2(-dz, dx),
    rz: Math.atan2(dy, Math.hypot(dx, dz)),
  });
}

/** As round as a few boxes get: `r` from its middle to its edge. */
export function disc(
  k: Kit,
  how: 'box' | 'off' | 'deco',
  r: number,
  h: number,
  c: string,
  x: number,
  y: number,
  z: number,
) {
  k[how](2 * r, h, 0.84 * r, c, x, y, z);
  k[how](0.84 * r, h, 2 * r, c, x, y, z);
  k[how](1.5 * r, h, 1.5 * r, c, x, y, z);
}

/** Decoration: a wheel standing up, its axle along an axis. */
export function hoop(k: Kit, ax: Axis, r: number, t: number, c: string, x: number, y: number, z: number, n = 4) {
  for (let i = 0; i < n; i++) {
    const a = (i * Math.PI) / n;
    const l = 2 * r * Math.cos(Math.PI / 2 / n);
    const w = 2 * r * Math.sin(Math.PI / 2 / n);
    // The spokes cross in the middle. Step both faces back towards the axle as they go round.
    const depth = t - i * 0.006;
    if (ax === 'x') k.deco(depth, w, l, c, x, y - w / 2, z, { rx: a });
    else k.deco(l, w, depth, c, x, y - w / 2, z, { rz: a });
  }
}

/** A railing to see and shoot through, from a to b along an axis: only its bars stop anyone. */
export function bars(k: Kit, ax: Axis, at: number, y: number, a: number, b: number, c = CREAM, c2 = POLE) {
  if (b - a < 0.1) return;
  const put = (how: 'off' | 'deco', l: number, h: number, t: number, col: string, u: number, v: number) =>
    ax === 'x' ? k[how](l, h, t, col, u, v, at) : k[how](t, h, l, col, at, v, u);
  const n = Math.max(1, Math.round((b - a) / 1.3));
  put('off', b - a, 0.12, 0.14, c, (a + b) / 2, y + 0.88);
  put('off', b - a, 0.09, 0.08, c2, (a + b) / 2, y + 0.45);
  for (let i = 0; i <= n; i++) put('deco', 0.12, 0.98, 0.12, c2, a + 0.06 + ((b - a - 0.12) * i) / n, y);
}

/** Little flags on a string that sags from a to b. */
export function bunting(k: Kit, a: P3, b: P3, sag = 0.3, cs: readonly string[] = [CORAL, SUN, TEAL, CREAM]) {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const n = Math.max(2, Math.round(l / 0.5));
  const ry = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
  const at = (u: number): P3 => [
    a[0] + (b[0] - a[0]) * u,
    a[1] + (b[1] - a[1]) * u - 4 * sag * u * (1 - u),
    a[2] + (b[2] - a[2]) * u,
  ];
  for (let i = 0; i < 4; i++) beam(k, at(i / 4), at((i + 1) / 4), 0.03, 0.03, INK);
  for (let i = 0; i < n; i++) {
    // The flags touch the four straight lengths of string, even on a long, steep run.
    const u = (i + 0.5) / n;
    const [x, , z] = at(u);
    const j = Math.floor(u * 4);
    const y = at(j / 4)[1] * (j + 1 - u * 4) + at((j + 1) / 4)[1] * (u * 4 - j);
    k.deco(0.24, 0.24, 0.03, cs[i % cs.length], x, y - 0.28, z, { ry, rz: Math.PI / 4, breeze: 0.4 });
  }
}

/** A long pennant flying from a mast, away from it along x or z. */
export function pennant(k: Kit, x: number, y: number, z: number, i: number, j: number, c: string, s = 1) {
  for (const [q, [l, h]] of (
    [
      [0.7, 0.95],
      [0.65, 0.7],
      [0.6, 0.42],
      [0.4, 0.2],
    ] as const
  ).entries()) {
    const u = ([0.35, 1.02, 1.64, 2.12][q] + 0.08) * s;
    k.deco(
      i ? l * s : 0.06,
      h * s,
      i ? 0.06 : l * s,
      q % 2 ? CREAM : c,
      x + i * u,
      y - (h * s) / 2 + q * 0.03,
      z + j * u,
      { breeze: 0.4 + q * 0.2 },
    );
  }
}

/** A mast with a gold ball on it. */
export function mast(k: Kit, x: number, y0: number, z: number, y1: number) {
  k.off(0.22, y1 - y0, 0.22, CREAM, x, y0, z);
  for (let y = y0 + 0.5; y < y1 - 0.4; y += 1) k.deco(0.25, 0.34, 0.25, CORAL, x, y, z);
  k.deco(0.34, 0.34, 0.34, GILT, x, y1, z);
  k.deco(0.2, 0.46, 0.2, GILT, x, y1 - 0.06, z);
}

export const RED = '#d8432e';
