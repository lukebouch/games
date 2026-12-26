// The mountain hospice and its outer fort share carved larch beams, a
// painted edelweiss and mantles of snow. All dimensions follow the original
// stonework, including the shooting slits and the open walks on its roof.
import { type Kit, type Opening, type Rect, cut } from '../../../engine/kit.ts';
import { both } from '../../../engine/pieces/parts.ts';

export const LIME = '#f5dfb8';
export const LARCH = '#86492f';
export const FIR = '#226159';
export const GILT = '#ffbd3e';
export const ICING = '#f8fbff';

export function edelweiss(k: Kit, x: number, y: number, z: number, size: number) {
  for (let j = 0; j < 4; j++)
    k.deco(0.19 * size, size, 0.044 + j * 0.003, ICING, x, y - 0.5 * size, z, { rz: (j * Math.PI) / 4 });
  k.deco(0.3 * size, 0.3 * size, 0.066, GILT, x, y - 0.15 * size, z + 0.032, { rz: Math.PI / 4 });
}

/** Snow on the individual teeth so the notches between still read clearly. */
function crown(k: Kit, length: number) {
  k.deco(length, 0.25, 0.16, LARCH, 0, 3.88, 0.55);
  k.deco(length, 0.13, 0.22, '#b97542', 0, 4.13, 0.58);
  k.deco(length, 0.26, 0.08, LARCH, 0, 4, -1.932);
  for (let x = 0.7 - length / 2; x <= length / 2 - 0.69; x += 1.8) {
    k.deco(1.08, 0.13, 0.54, ICING, x, 5.18, 0.32);
    k.deco(0.36, 0.37, 0.22, LARCH, x, 3.58, 0.55);
  }
}

export function alpineWall(k: Kit, length: number, holes: Opening[]) {
  crown(k, length);
  const avoid: Rect[] = holes.map(([x, w, bottom, top]) => [
    x - w / 2 - 0.15,
    bottom - 0.15,
    x + w / 2 + 0.15,
    top + 0.15,
  ]);
  for (const [x0, y0, x1, y1] of cut([-length / 2, 0, length / 2, 0.63], avoid)) {
    k.deco(x1 - x0, y1 - y0, 0.18, '#a99685', (x1 + x0) / 2, y0, 0.5);
  }
  const count = Math.round(length / 4);
  for (let i = 0; i <= count; i++) {
    const x = (i / count - 0.5) * (length - 0.54);
    if (holes.some(h => Math.abs(h[0] - x) < h[1] / 2 + 0.72)) continue;
    k.deco(0.23, 3.28, 0.15, LARCH, x, 0.62, 0.545);
    // The walk is cantilevered over the yard. Brackets live up under it.
    k.deco(0.2, 3.93, 0.09, LARCH, x, 0, -0.525);
    k.deco(0.22, 0.21, 1.43, LARCH, x, 3.79, -1.19);
    k.deco(0.18, 1.47, 0.18, LARCH, x, 2.52, -1.06, { rx: -0.81 });
    for (const side of both) {
      if ((i || side > 0) && (i < count || side < 0)) {
        k.deco(0.19, 1.39, 0.14, LARCH, x + 0.49 * side, 2.71, 0.54, { rz: -side * 0.83 });
      }
    }
  }
  for (const [x, w, lo, hi] of holes) {
    if (!lo || Math.abs(x) + w / 2 + 0.44 > length / 2) continue;
    for (const side of both) k.deco(0.31, hi - lo + 0.24, 0.113, FIR, x + side * (w / 2 + 0.29), lo - 0.1, 0.55);
    k.deco(w + 1.03, 0.18, 0.24, LARCH, x, hi + 0.13, 0.58);
    k.deco(w + 0.91, 0.12, 0.26, ICING, x, hi + 0.31, 0.6);
    k.deco(w + 0.54, 0.14, 0.19, LARCH, x, lo - 0.18, -0.53);
  }
}

export function alpineGate(k: Kit, width: number, paint: string) {
  crown(k, width + 6);
  const half = width / 2;
  for (const side of both) {
    const x = side * (half + 1.5);
    k.deco(1.59, 2.42, 0.12, paint, x, 1.15, 0.57);
    k.deco(1.83, 0.16, 0.21, LARCH, x, 3.57, 0.64);
    k.deco(1.6, 0.13, 0.11, GILT, x, 1.36, 0.605);
    edelweiss(k, x, 2.49, 0.68, 1.08);
    for (const j of both) {
      k.deco(0.29, 3.32, 0.23, LARCH, side * (half + 0.19), 0, j * 0.53);
      k.deco(0.46, 0.63, 0.27, '#ae947b', side * (half + 0.26), 0, j * 0.55);
    }
  }
  for (const j of both) {
    k.deco(width + 1.01, 0.56, 0.34, LARCH, 0, 3.25, j * 0.58);
    k.deco(width + 1.23, 0.17, 0.41, FIR, 0, 3.81, j * 0.6);
    k.deco(width + 1.24, 0.15, 0.45, ICING, 0, 3.98, j * 0.62);
    for (let i = -2; i <= 2; i++)
      k.deco(0.22, 0.22, 0.08, i ? GILT : ICING, (i * width) / 5, 3.44, j * 0.77, { rz: Math.PI / 4 });
  }
}

export function alpineTurret(k: Kit, paint: string) {
  // A panelled wooden lookout, open above the ladder and beneath the flag.
  for (const side of both) {
    for (const x of [-1.7, 0, 1.7]) {
      k.deco(0.99, 0.14, 0.54, ICING, x, 8.07, side * 2.1);
      k.deco(0.54, 0.14, x ? 0.72 : 0.99, ICING, side * 2.1, 8.07, x * 0.924);
    }
    for (const t of both) {
      k.deco(0.36, 6.9, 0.36, LARCH, side * 2.18, 0, t * 2.18);
      k.deco(0.52, 0.74, 0.52, '#aa8e74', side * 2.16, 0, t * 2.16);
    }
  }
  for (const y of [3.78, 6.78]) {
    for (const side of both) {
      k.deco(4.83, 0.36, 0.26, LARCH, 0, y, side * 2.29);
      k.deco(0.26, 0.36, 4.32, LARCH, side * 2.29, y, 0);
      k.deco(4.98, 0.14, 0.31, paint, 0, y + 0.3, side * 2.34);
      k.deco(0.31, 0.14, 4.37, paint, side * 2.34, y + 0.3, 0);
    }
  }
  for (const side of both) {
    k.deco(0.48, 1.23, 0.13, FIR, side * 0.89, 5.1, 2.34);
    k.deco(0.13, 1.23, 0.48, FIR, 2.34, 5.1, side * 0.89);
    k.deco(0.39, 1.25, 0.12, FIR, side * 0.63, 1.08, 2.34);
    k.deco(0.12, 1.25, 0.39, FIR, 2.34, 1.08, side * 0.63);
  }
  k.deco(2.72, 0.2, 0.29, LARCH, 0, 4.87, 2.38);
  k.deco(0.29, 0.2, 2.72, LARCH, 2.38, 4.87, 0);
  k.deco(1.01, 1.32, 0.1, paint, 0, 2.36, 2.35);
  edelweiss(k, 0, 3.03, 2.43, 0.76);
}
