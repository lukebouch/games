// Shapes and furniture that Alpine Pass's own buildings and props share.
import type { Axis, Kit } from '../../../engine/kit.ts';
import {
  BRASS,
  CHEESE,
  FUR,
  type Flags,
  GERANIUM,
  INK,
  IRON,
  LARCH2,
  LEAF,
  RIND,
  STEEL,
  WEATHERED,
  round,
} from '../../../engine/pieces/alpine.ts';
import { both } from '../../../engine/pieces/parts.ts';

/** Fresh and sawn wood. */
export const SAWN = '#e0b07a';
export const CUT_WOOD = '#c99561';
export const PLANK = '#d29c6c';
const CARVED = '#9a6a42';
const FISH = '#8fb6c8';
const STEEL_BAND = '#aeb6c1';

/** Eight sides, near enough round, on a face that looks south. x, y is its middle. */
export function disc(k: Kit, x: number, y: number, z: number, r: number, t: number, c: string, f: Flags = {}) {
  // Turn all four bars for consistent shading and step their faces apart by a millimetre.
  for (let i = 1; i <= 4; i++)
    k.deco(2 * r, 0.83 * r, t + i * 0.002, c, x, y - 0.415 * r, z, { rz: (i * Math.PI) / 4, ...f });
}
/** A trough of geraniums, its bottom at y, `l` long across x on a face that looks south. */
export function geraniums(k: Kit, x: number, y: number, z: number, l: number, ax: Axis = 'x') {
  const plants = Math.max(2, Math.round(l / 0.32));
  const put = (u: number, yy: number, w: number, h: number, d: number, c: string, out = 0, f: Flags = {}) =>
    ax === 'x' ? k.deco(w, h, d, c, x + u, yy, z + out, f) : k.deco(d, h, w, c, x + out, yy, z + u, f);
  put(0, y, l, 0.22, 0.26, LARCH2);
  put(0, y + 0.2, l + 0.04, 0.12, 0.3, LEAF, 0, { breeze: 0.1 });
  for (let i = 0; i < plants; i++)
    put(
      ((i + 0.5) * l) / plants - l / 2,
      y + 0.3,
      0.2,
      0.14 + (i % 2) * 0.06,
      0.2,
      i % 3 === 1 ? '#f06a5a' : GERANIUM,
      i % 2 ? 0.05 : -0.04,
      { breeze: 0.3 },
    );
}
/** A cheese wheel lying flat, its bottom at y. */
export function cheese(k: Kit, x: number, y: number, z: number, r = 0.24) {
  round(k, x, y, z, r, 0.16, CHEESE);
  k.deco(r * 1.2, 0.02, r * 1.2, RIND, x, y + 0.16, z);
}
/** A milk churn, its bottom at y. Solid if `off`. */
export function churn(k: Kit, x: number, y: number, z: number, off = false) {
  (off ? k.off : k.deco).call(k, 0.44, 0.62, 0.44, STEEL, x, y, z);
  k.deco(0.48, 0.06, 0.48, STEEL_BAND, x, y + 0.08, z);
  k.deco(0.48, 0.06, 0.48, STEEL_BAND, x, y + 0.5, z);
  k.deco(0.32, 0.12, 0.32, STEEL, x, y + 0.62, z);
  k.deco(0.22, 0.16, 0.22, STEEL, x, y + 0.74, z);
  k.deco(0.3, 0.06, 0.3, STEEL_BAND, x, y + 0.9, z);
  for (const s of both) k.deco(0.07, 0.1, 0.12, IRON, x + s * 0.19, y + 0.7, z);
}
/** A carved bear standing on its hind legs, looking south, its feet at y. About 1.3 m. */
export function bear(k: Kit, x: number, y: number, z: number, scale = 1) {
  const part = (w: number, h: number, d: number, c: string, dx: number, dy: number, dz: number, f: Flags = {}) =>
    k.deco(w * scale, h * scale, d * scale, c, x + dx * scale, y + dy * scale, z + dz * scale, f);
  part(0.6, 0.12, 0.5, LARCH2, 0, 0, 0);
  for (const side of both) part(0.18, 0.34, 0.22, FUR, side * 0.13, 0.12, 0.02);
  part(0.46, 0.5, 0.36, FUR, 0, 0.44, 0);
  part(0.3, 0.32, 0.06, CARVED, 0, 0.52, 0.18);
  for (const side of both) part(0.12, 0.4, 0.14, FUR, side * 0.27, 0.6, 0.12, { rz: -side * 0.5 });
  part(0.34, 0.3, 0.3, FUR, 0, 0.92, 0.02);
  part(0.16, 0.12, 0.12, CARVED, 0, 0.98, 0.2);
  part(0.07, 0.05, 0.05, INK, 0, 1.06, 0.26);
  for (const side of both) {
    part(0.09, 0.09, 0.06, FUR, side * 0.12, 1.2, 0.02);
    part(0.04, 0.04, 0.02, INK, side * 0.07, 1.1, 0.17);
  }
  // It holds a fish, as carved bears do.
  part(0.5, 0.1, 0.08, FISH, 0, 0.7, 0.21, { rz: 0.3 });
  part(0.08, 0.14, 0.08, FISH, 0.25, 0.79, 0.21);
}
/** A saw horse along x, its feet at y. */
export function sawHorse(k: Kit, x: number, y: number, z: number) {
  k.deco(1.3, 0.1, 0.12, WEATHERED, x, y + 0.72, z);
  for (const s of both) {
    for (const e of both) k.deco(0.08, 0.84, 0.08, WEATHERED, x + s * 0.5, y - 0.02, z + e * 0.14, { rx: e * 0.32 });
  }
}
/** Planks stacked with sticks between, along x. */
export function planks(k: Kit, x: number, y: number, z: number, l = 2.2) {
  for (let i = 0; i < 5; i++) {
    k.deco(l - (i % 2) * 0.1, 0.06, 0.7, i % 2 ? PLANK : '#c98d5d', x, y + 0.08 + i * 0.12, z);
    k.deco(0.06, 0.06, 0.76, LARCH2, x + (i % 2 ? -0.7 : 0.7), y + 0.02 + i * 0.12, z);
  }
}
/** A cowbell on its strap, hanging from y against a wall along `ax`. */
export function cowbell(k: Kit, x: number, y: number, z: number, s = 1, ax: Axis = 'x') {
  const alongX = ax === 'x';
  const box = (w: number, h: number, d: number, c: string, dy: number) =>
    k.deco(alongX ? w : d, h, alongX ? d : w, c, x, y + dy, z);
  box(0.06, 0.26 * s, 0.03, GERANIUM, -0.26 * s);
  box(0.2 * s, 0.24 * s, 0.14 * s, BRASS, -0.5 * s);
  box(0.24 * s, 0.05, 0.18 * s, '#b8862e', -0.52 * s);
}
