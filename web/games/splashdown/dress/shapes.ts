// Shapes that more than one of the states is made of.
import type { Kit } from '../../../engine/kit.ts';
import { sagging, rod, type Flags, type P3 } from '../visitors/models/parts.ts';

/** Two shades either side of a colour, for folds and grain. */
export function shade(c: string, by: number): string {
  const n = parseInt(c.slice(1), 16);
  const f = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v * (1 + by))))
      .toString(16)
      .padStart(2, '0');
  return `#${f(n >> 16)}${f((n >> 8) & 255)}${f(n & 255)}`;
}
/**
 * Something hung from a line, seen flat on: `u` is along it from its middle, `drop` how far under the line its top is,
 * and `out` how far to the front. It sways more the further down it is.
 */
export type Hung = (
  w: number,
  h: number,
  c: string,
  u?: number,
  drop?: number,
  out?: number,
  f?: Flags & { tilt?: number },
) => void;
/** Hangs things at x, y, z on a line that goes `turn` radians round from east to west. */
export function hanging(k: Kit, x: number, y: number, z: number, turn = 0, thick = 0.06, big = 1): Hung {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const stir = (d: number) => Math.min(1, 0.12 + d * 0.5);
  return (w, h, col, u = 0, drop = 0, out = 0, { tilt = 0, ...f } = {}) => {
    w *= big;
    h *= big;
    u *= big;
    drop *= big;
    out *= big;
    k.deco(w, h, thick, col, x + u * c + out * s, y - drop - h, z - u * s + out * c, {
      ry: turn,
      ...(tilt ? { rz: tilt } : {}),
      breeze: [stir(drop + h), stir(drop)],
      ...f,
    });
  };
}
/** A rope that sags between two points, and where along it things can hang: `at` a share of the way. */
export function strung(
  k: Kit,
  a: P3,
  b: P3,
  sag: number,
  c = '#e9dcc0',
  t = 0.045,
): { at(u: number): P3; turn: number; long: number } {
  const n = 10;
  const l = sagging(a, b, n, sag);
  for (let i = 0; i < n; i++) rod(k, l[i], l[i + 1], t, c);
  return {
    at: u => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u],
    turn: Math.atan2(a[2] - b[2], b[0] - a[0]),
    long: Math.hypot(b[0] - a[0], b[2] - a[2]),
  };
}
/**
 * Soap bubbles, froth or steam heaped up: a cluster of cubes that get smaller towards the edge. `rnd` is chance
 * (state.ts).
 */
export function froth(
  k: Kit,
  x: number,
  y: number,
  z: number,
  r: number,
  tall: number,
  n: number,
  rnd: (a?: number, b?: number) => number,
  colours: readonly string[],
  f: Flags = {},
) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.399;
    const d = Math.sqrt((i + 0.3) / n);
    const s = (0.42 + 0.5 * rnd()) * (1.15 - 0.6 * d) * Math.min(1, r * 0.55);
    k.deco(
      s,
      s,
      s,
      colours[i % colours.length],
      x + Math.cos(a) * d * r,
      y + tall * (1 - d * d) * rnd(0.55, 1) - s * 0.35,
      z + Math.sin(a) * d * r,
      { ry: rnd(0, 1.5), rx: rnd(-0.4, 0.4), ...f },
    );
  }
}
/**
 * One storey of something rounded, of cells `s` metres square: `of` gives a cell its colour by its middle, or null for
 * none. Cells that match are joined both ways into as few and as large boxes as will do, so that it doesn't look like
 * brickwork.
 */
export function layer(
  k: Kit,
  y0: number,
  y1: number,
  s: number,
  r: number,
  of: (x: number, z: number) => string | null,
  f: Flags,
  X = 0,
  Z = 0,
) {
  const n = Math.ceil(r / s);
  const w = 2 * n;
  const cells: (string | null)[] = [];
  for (let j = 0; j < w; j++) {
    for (let i = 0; i < w; i++) cells.push(of((i - n + 0.5) * s, (j - n + 0.5) * s));
  }
  for (let j = 0; j < w; j++) {
    for (let i = 0; i < w; i++) {
      const c = cells[j * w + i];
      if (!c) continue;
      let along = 1;
      let down = 1;
      while (i + along < w && cells[j * w + i + along] === c) along++;
      while (j + down < w && cells[(j + down) * w + i] === c) down++;
      // Whichever way is longer first, and then as far the other way as all of that goes.
      const wide = along >= down;
      let a = wide ? along : 1;
      let d = wide ? 1 : down;
      const full = (i0: number, j0: number, i1: number, j1: number) => {
        for (let q = j0; q < j1; q++) {
          for (let p = i0; p < i1; p++) {
            if (cells[q * w + p] !== c) return false;
          }
        }
        return true;
      };
      if (wide) {
        while (j + d < w && full(i, j + d, i + a, j + d + 1)) d++;
      } else {
        while (i + a < w && full(i + a, j, i + a + 1, j + d)) a++;
      }
      for (let q = j; q < j + d; q++) {
        for (let p = i; p < i + a; p++) cells[q * w + p] = null;
      }
      k.span(X + (i - n) * s, y0, Z + (j - n) * s, X + (i - n + a) * s, y1, Z + (j - n + d) * s, c, f);
    }
  }
}
