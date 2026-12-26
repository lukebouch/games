// Shapes the visitors share. Everything is built round 0, 0 on level ground at 0, WIDE metres wide at most, with its
// front to the south.
import type { Kit } from '../../../../engine/kit.ts';
import type { Rig } from '../../../../kit/three/rig.ts';
import type { Kind } from '../../gear.ts';

export type Flags = NonNullable<Parameters<Kit['deco']>[7]>;
export type P3 = readonly [x: number, y: number, z: number];
export type Visitor = {
  id: string;
  /** What the map calls it, and what everyone is told as the match starts, before the name of where it is. */
  name: string;
  /** Its pin's colour on the map. */ c: string;
  /** The only ground it suits, if it doesn't suit both. */ on?: 'sand' | 'grass';
  build(k: Kit): void;
  /** Feet, on a floor of its own or the ground, and what may lie there, each as likely. */
  finds: readonly (readonly [x: number, y: number, z: number, kinds: readonly Kind[]])[];
  /** What answers when paint lands on it: its middle, and how far from that counts. */
  answers?: readonly {
    at: P3;
    r: number;
    sound: 'bell' | 'boom' | 'squeak' | 'horn' | 'clang' | 'chirp' | 'roar' | 'woof' | 'whoosh' | 'jingle';
  }[];
  /**
   * What moves, drawn afresh each frame. `t` stands still for whoever asked for less motion, and `since` is the seconds
   * since one of `answers` was last painted, or Infinity.
   */
  draw?(r: Rig, t: number, since: (n: number) => number): void;
};

export const RED = '#e2483d';
export const CREAM = '#fff3dc';
export const GOLD = '#ffc53d';
export const TEAL = '#1f9e9a';
export const NAVY = '#27406b';
export const PINK = '#f58fa6';
export const SKY = '#4a8fe0';
export const LIME = '#8bc34f';
export const INK = '#2d3142';
export const PLANK = '#c08e58';
export const TIMBER = '#7a5232';
export const DARK = '#5e3f28';
export const STEEL = '#8d97a8';
export const IRON = '#565d6b';
export const WHITE = '#f7f1e3';
export const BULB = '#ffe08a';
export const STRAW = '#e3c46a';
export const EARTH = '#a87a4c';
export const BONE = '#efe6cd';
export const GAY = [RED, GOLD, TEAL, SKY, PINK, LIME];
export const both = [-1, 1] as const;
export const glow = { glow: true } as const;
export const off = { off: true } as const;

/** A thin box from one point to another, any way it goes. */
export function rod(k: Kit, a: P3, b: P3, t: number, c: string, f: Flags = {}, w = t) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  k.deco(Math.hypot(dx, dy, dz), t, w, c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - t / 2, (a[2] + b[2]) / 2, {
    rz: Math.atan2(dy, Math.hypot(dx, dz)),
    ry: Math.atan2(-dz, dx),
    ...f,
  });
}
/** Points along a line that sags in the middle. */
export const sagging = (a: P3, b: P3, n: number, sag: number): P3[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n;
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u];
  });
/** Pennants on a line between two points. */
export function pennants(k: Kit, a: P3, b: P3, sag = 0.6, every = 0.9, colours: readonly string[] = GAY) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const n = Math.max(2, Math.round(l / every));
  const at = sagging(a, b, n, sag);
  const ry = Math.atan2(a[2] - b[2], b[0] - a[0]);
  for (let i = 0; i < n; i++) {
    const p = at[i];
    const q = at[i + 1];
    const c = colours[i % colours.length];
    const x = (p[0] + q[0]) / 2;
    const y = (p[1] + q[1]) / 2;
    const z = (p[2] + q[2]) / 2;
    rod(k, p, q, 0.05, CREAM);
    k.deco(0.46, 0.24, 0.05, c, x, y - 0.27, z, { ry, breeze: [0.5, 0.1] });
    k.deco(0.26, 0.2, 0.05, c, x, y - 0.45, z, { ry, breeze: [0.8, 0.5] });
  }
}
/** Warm bulbs on a line between two points. */
export function bulbs(k: Kit, a: P3, b: P3, sag = 0.5, every = 0.9, colours: readonly string[] = [BULB]) {
  const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / every));
  const at = sagging(a, b, n, sag);
  for (let i = 0; i < n; i++) rod(k, at[i], at[i + 1], 0.04, INK);
  for (let i = 1; i < n; i++)
    k.deco(0.2, 0.24, 0.2, colours[i % colours.length], at[i][0], at[i][1] - 0.28, at[i][2], glow);
}
/**
 * Columns `s` metres square whose middles `inside` says are in, in as few boxes as rows of one look allow. `of` gives a
 * column its colour, bottom and top, or null for none.
 */
export function columns(
  k: Kit,
  r: number,
  s: number,
  of: (x: number, z: number) => readonly [c: string, y0: number, y1: number] | null,
  f: Flags = off,
  x0 = 0,
  z0 = 0,
) {
  const n = Math.ceil(r / s);
  for (let j = -n; j < n; j++) {
    for (let i = -n, e = 0; i < n; i = e) {
      const z = (j + 0.5) * s;
      const a = of((i + 0.5) * s, z);
      e = i + 1;
      if (!a) continue;
      for (; e < n; e++) {
        const b = of((e + 0.5) * s, z);
        if (!b || b[0] !== a[0] || b[1] !== a[1] || b[2] !== a[2]) break;
      }
      k.span(x0 + i * s, a[1], z0 + j * s, x0 + e * s, a[2], z0 + (j + 1) * s, a[0], f);
    }
  }
}
/** How far out a point is by an octagon's reckoning, so that things come out rounded. */
export const around = (x: number, z: number) => Math.max(Math.abs(x), Math.abs(z), (Math.abs(x) + Math.abs(z)) * 0.72);
/** Which of `n` stripes that all meet in the middle a point is in. */
export const slice = (x: number, z: number, n: number) =>
  Math.floor((Math.atan2(z, x) / (Math.PI * 2) + 1 + 0.5 / n) * n) % n;
/** A ball of boxes, `r` in radius, its middle at x, y, z: layers `s` thick, each rounded. */
export function ball(
  k: Kit,
  x: number,
  y: number,
  z: number,
  r: number,
  s: number,
  c: (x: number, y: number, z: number) => string,
  f: Flags = off,
) {
  const n = Math.ceil(r / s);
  for (let i = -n; i < n; i++) {
    const v = (i + 0.5) * s;
    const q = r * r - v * v;
    if (q > 0) {
      const R = Math.sqrt(q);
      columns(
        k,
        R + s,
        s,
        (a, b) => (a * a + b * b < R * R ? [c(a, v, b), y + i * s, y + (i + 1) * s] : null),
        f,
        x,
        z,
      );
    }
  }
}
/** A wagon wheel that faces east and west, or with `ax` 'z' north and south, standing on the ground. */
export function wheel(
  k: Kit,
  x: number,
  y: number,
  z: number,
  r: number,
  c: string,
  hub = GOLD,
  ax: 'x' | 'z' = 'x',
  t = 0.18,
) {
  const n = 8;
  const l = 2 * r * Math.tan(Math.PI / n) * 1.04;
  for (let i = 0; i < n; i++) {
    const a = (i * Math.PI * 2) / n;
    const dy = Math.sin(a) * r * 0.92;
    const du = Math.cos(a) * r * 0.92;
    if (ax === 'x') {
      k.deco(t, l, r * 0.2, c, x, y + r + dy - l / 2, z + du, { rx: -a });
      if (i < 4) k.deco(t * 0.6, r * 1.8, r * 0.13, hub, x, y + r - r * 0.9, z, { rx: a });
    } else {
      k.deco(r * 0.2, l, t, c, x + du, y + r + dy - l / 2, z, { rz: a });
      if (i < 4) k.deco(r * 0.13, r * 1.8, t * 0.6, hub, x, y + r - r * 0.9, z, { rz: a });
    }
  }
  if (ax === 'x') k.deco(t * 1.5, r * 0.44, r * 0.44, hub, x, y + r * 0.78, z);
  else k.deco(r * 0.44, r * 0.44, t * 1.5, hub, x, y + r * 0.78, z);
}
/**
 * Where paint sprayed from a point has got to after `s` seconds, for bursts of paper and foam: the `i`th scrap's place.
 */
export function fling(i: number, s: number, up: number, wide: number): P3 {
  const a = i * 2.399;
  const v = 0.4 + 0.6 * ((i * 0.618) % 1);
  const drag = (1 - Math.exp(-1.6 * s)) / 1.6;
  return [
    Math.cos(a) * wide * v * drag,
    up * (0.6 + 0.4 * ((i * 0.37) % 1)) * drag * 1.6 - 1.7 * s * s * 0.5,
    Math.sin(a) * wide * v * drag,
  ];
}
/** A round slab, `r` out from x, z, its bottom at y: three boxes that make an octagon. */
export function disc(k: Kit, x: number, y: number, z: number, r: number, h: number, c: string, f: Flags = off) {
  k.box(r * 1.5, h, r * 1.5, c, x, y, z, f);
  k.box(r * 2, h, r * 0.84, c, x, y, z, f);
  k.box(r * 0.84, h, r * 2, c, x, y, z, f);
}
/**
 * Something turned on a lathe: rounds one on another, each how far out and how high, from y up. Gives the height of its
 * top.
 */
export function turned(
  k: Kit,
  x: number,
  y: number,
  z: number,
  rounds: readonly (readonly [r: number, h: number, c?: string])[],
  c: string,
  f: Flags = off,
): number {
  for (const [r, h, own] of rounds) {
    disc(k, x, y, z, r, h, own ?? c, f);
    y += h;
  }
  return y;
}
/** A table with a bench along each side, its length east and west. */
export function picnic(k: Kit, x: number, z: number, turn = 0, c = PLANK, cloth?: string) {
  const put = (w: number, h: number, d: number, col: string, a: number, y: number, b: number, solid = false) => {
    const [i, j] = turn % 2 ? [-b, a] : [a, b];
    k.box(turn % 2 ? d : w, h, turn % 2 ? w : d, col, x + i, y, z + j, solid ? {} : { deco: true });
  };
  put(2.2, 0.12, 0.9, c, 0, 0.72, 0, true);
  if (cloth) {
    put(1.5, 0.03, 0.94, cloth, 0, 0.84, 0);
    for (const s of both) put(1.5, 0.2, 0.03, cloth, 0, 0.64, s * 0.46);
  }
  for (const s of both) {
    put(2.2, 0.1, 0.35, c, 0, 0.36, s * 0.85, true);
    put(0.12, 0.74, 0.7, TIMBER, s * 0.8, 0, 0);
    put(0.12, 0.1, 1.9, TIMBER, s * 0.8, 0.27, 0);
  }
}
