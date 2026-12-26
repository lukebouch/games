// Shapes that more than one of the states is made of.
import type { Kit } from '../../../engine/kit.ts';
import type { Chance } from './state.ts';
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
/** Hangs things from a place on a line that goes `turn` radians round from east to west. */
export function hanging(k: Kit, [x, y, z]: P3, turn = 0, thick = 0.06, big = 1): Hung {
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
  [x, y, z]: P3,
  { r, tall, n, colours }: { r: number; tall: number; n: number; colours: readonly string[] },
  rnd: Chance,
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
      { ry: rnd(0, 1.5), rx: rnd(-0.4, 0.4) },
    );
  }
}
