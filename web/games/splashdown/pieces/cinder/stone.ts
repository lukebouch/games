// The colours and shapes that everything built on Cinder Peak shares: black basalt, brass and whatever glows.
import { hash, type Kit } from '../../../../engine/kit.ts';

export const BASALT = ['#474552', '#3d3b47', '#524f5e', '#35333e'];
export const PALE = ['#8f8a94', '#7f7a86', '#9d98a0'];
export const EDGE = '#6a6675';
export const RUST = '#a5492b';
export const BRASS = '#d9a441';
export const BRASS2 = '#b57f2c';
export const CREAM = '#fbf0da';
export const INK = '#2b2833';
export const TIMBER = '#8a5a38';
export const TIMBER2 = '#6b4429';
export const PLANK = '#c08a55';
export const EMBER = '#ff8a2a';
export const FLAME = '#ffc23c';
export const MAGMA = '#f0481c';
export const TEAL = '#1fae9f';
export const CORAL = '#ee5a3a';
export const MOSS = ['#6f9a45', '#7fae4e', '#5f8a3f'];
export const both = [-1, 1] as const;
export const TAU = Math.PI * 2;
export type P3 = readonly [x: number, y: number, z: number];

export const pick = <T>(l: readonly T[], r: number) => l[Math.floor(r * l.length) % l.length];

/** Decoration: a beam from a to b, `w` across and `h` deep. */
export function link(k: Kit, a: P3, b: P3, w: number, h: number, c: string, glow = false) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  k.deco(Math.hypot(dx, dy, dz) + 0.03, h, w, c, a[0] + dx / 2, a[1] + (dy - h) / 2, a[2] + dz / 2, {
    ry: Math.atan2(-dz, dx),
    rz: Math.atan2(dy, Math.hypot(dx, dz)),
    ...(glow ? { glow } : {}),
  });
}

/** As round as three boxes get: `r` from its middle to its edge. */
export function disc(
  k: Kit,
  how: 'box' | 'off' | 'deco',
  r: number,
  h: number,
  c: string,
  x: number,
  y: number,
  z: number,
  glow = false,
) {
  const f = glow ? { glow } : {};
  k[how](2 * r, h, 0.84 * r, c, x, y, z, f);
  k[how](0.84 * r, h - 0.004, 2 * r, c, x, y, z, f);
  k[how](1.5 * r, h - 0.002, 1.5 * r, c, x, y, z, f);
}

/** Courses of old stone standing a little proud of a wall that faces along an axis, `v` out from the middle. */
export function courses(
  k: Kit,
  ax: 'x' | 'z',
  v: number,
  a: number,
  b: number,
  y0: number,
  y1: number,
  seed: number,
  skip: (u: number, y: number) => boolean = () => false,
) {
  const n = ((b - a) * (y1 - y0)) / 2.6;
  for (let i = 0; i < n; i++) {
    const u = a + 0.6 + (b - a - 1.2) * hash(i, seed, 501);
    const y = y0 + 0.1 + (y1 - y0 - 0.7) * hash(i, seed, 502);
    if (skip(u, y)) continue;
    const w = 0.7 + 0.8 * hash(i, seed, 503);
    const c = pick(BASALT, hash(i, seed, 504));
    if (ax === 'x') k.deco(w, 0.44, 0.1, c, u, y, v);
    else k.deco(0.1, 0.44, w, c, v, y, u);
  }
}

/** A column of basalt as it cooled, a few of them together in one. */
export function pillar(k: Kit, x: number, y: number, z: number, h: number, w: number, seed: number) {
  k.footing(w, h, w * 0.62, BASALT[seed % 4], x, y, z);
  k.footing(w * 0.62, h - 0.03, w, BASALT[(seed + 1) % 4], x, y, z);
  k.deco(w * 0.8, 0.12, w * 0.8, EDGE, x, y + h - 0.06, z);
}

/** A bowl of fire on a stand, lit at night. */
export function brazier(k: Kit, x: number, y: number, z: number, h = 1, s = 1) {
  k.off(0.5 * s, h, 0.5 * s, BASALT[1], x, y, z);
  k.off(1 * s, 0.32 * s, 1 * s, BRASS2, x, y + h, z);
  k.deco(1.12 * s, 0.09, 1.12 * s, BRASS, x, y + h + 0.26 * s, z);
  k.deco(0.72 * s, 0.34 * s, 0.72 * s, MAGMA, x, y + h + 0.24 * s, z, { glow: true, ry: 0.5 });
  k.deco(0.44 * s, 0.6 * s, 0.44 * s, FLAME, x, y + h + 0.34 * s, z, { glow: true, ry: 0.9, breeze: 0.4 });
  k.deco(0.3 * s, 0.4 * s, 0.3 * s, EMBER, x + 0.14 * s, y + h + 0.72 * s, z - 0.08 * s, {
    glow: true,
    ry: 0.3,
    breeze: 0.7,
    emit: 'embers',
  });
  k.lamps.push({ x, y: y + h + 0.8 * s, z, i: 6, night: true, halo: EMBER });
}

/** A paper lantern on a hook. */
export function lantern(k: Kit, x: number, y: number, z: number, c = EMBER, lit = true) {
  k.deco(0.34, 0.42, 0.34, c, x, y - 0.42, z, { glow: true, breeze: 0.15 });
  k.deco(0.22, 0.52, 0.22, FLAME, x, y - 0.47, z, { glow: true, breeze: 0.15 });
  k.deco(0.4, 0.06, 0.4, INK, x, y - 0.02, z, { breeze: 0.15 });
  k.deco(0.26, 0.06, 0.26, INK, x, y - 0.5, z, { breeze: 0.15 });
  if (lit) k.lamps.push({ x, y: y - 0.4, z, i: 4, night: true, halo: c });
}
