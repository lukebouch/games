// The mountain hospice and its outer fort share carved larch beams, a
// painted edelweiss and mantles of snow. All dimensions follow the original
// stonework, including the shooting slits and the open walks on its roof.
import { type Kit, type Opening, type Rect, cut } from '../../../engine/kit.ts';
import { both } from '../../../engine/pieces/parts.ts';

export const LIME = '#f5dfb8', LARCH = '#86492f', FIR = '#226159', GILT = '#ffbd3e', ICING = '#f8fbff';

export function edelweiss(k: Kit, x: number, y: number, z: number, size: number) {
  for (let j = 0; j < 4; j++) k.deco(.19 * size, size, .044 + j * .003, ICING, x, y - .5 * size, z, { rz: j * Math.PI / 4 });
  k.deco(.3 * size, .3 * size, .066, GILT, x, y - .15 * size, z + .032, { rz: Math.PI / 4 });
}

/** Snow on the individual teeth so the notches between still read clearly. */
function crown(k: Kit, length: number) {
  k.deco(length, .25, .16, LARCH, 0, 3.88, .55);
  k.deco(length, .13, .22, '#b97542', 0, 4.13, .58);
  k.deco(length, .26, .08, LARCH, 0, 4, -1.932);
  for (let x = .7 - length / 2; x <= length / 2 - .69; x += 1.8) {
    k.deco(1.08, .13, .54, ICING, x, 5.18, .32);
    k.deco(.36, .37, .22, LARCH, x, 3.58, .55);
  }
}

export function alpineWall(k: Kit, length: number, holes: Opening[]) {
  crown(k, length);
  const avoid: Rect[] = holes.map(([x, w, bottom, top]) => [x - w / 2 - .15, bottom - .15, x + w / 2 + .15, top + .15]);
  for (const [x0, y0, x1, y1] of cut([-length / 2, 0, length / 2, .63], avoid)) {
    k.deco(x1 - x0, y1 - y0, .18, '#a99685', (x1 + x0) / 2, y0, .5);
  }
  const count = Math.round(length / 4);
  for (let i = 0; i <= count; i++) {
    const x = (i / count - .5) * (length - .54);
    if (holes.some(h => Math.abs(h[0] - x) < h[1] / 2 + .72)) continue;
    k.deco(.23, 3.28, .15, LARCH, x, .62, .545);
    // The walk is cantilevered over the yard. Brackets live up under it.
    k.deco(.2, 3.93, .09, LARCH, x, 0, -.525);
    k.deco(.22, .21, 1.43, LARCH, x, 3.79, -1.19);
    k.deco(.18, 1.47, .18, LARCH, x, 2.52, -1.06, { rx: -.81 });
    for (const side of both) if ((i || side > 0) && (i < count || side < 0)) {
      k.deco(.19, 1.39, .14, LARCH, x + .49 * side, 2.71, .54, { rz: -side * .83 });
    }
  }
  for (const [x, w, lo, hi] of holes) {
    if (!lo || Math.abs(x) + w / 2 + .44 > length / 2) continue;
    for (const side of both) k.deco(.31, hi - lo + .24, .113, FIR, x + side * (w / 2 + .29), lo - .1, .55);
    k.deco(w + 1.03, .18, .24, LARCH, x, hi + .13, .58);
    k.deco(w + .91, .12, .26, ICING, x, hi + .31, .6);
    k.deco(w + .54, .14, .19, LARCH, x, lo - .18, -.53);
  }
}

export function alpineGate(k: Kit, width: number, paint: string) {
  crown(k, width + 6);
  const half = width / 2;
  for (const side of both) {
    const x = side * (half + 1.5);
    k.deco(1.59, 2.42, .12, paint, x, 1.15, .57);
    k.deco(1.83, .16, .21, LARCH, x, 3.57, .64);
    k.deco(1.6, .13, .11, GILT, x, 1.36, .605);
    edelweiss(k, x, 2.49, .68, 1.08);
    for (const j of both) {
      k.deco(.29, 3.32, .23, LARCH, side * (half + .19), 0, j * .53);
      k.deco(.46, .63, .27, '#ae947b', side * (half + .26), 0, j * .55);
    }
  }
  for (const j of both) {
    k.deco(width + 1.01, .56, .34, LARCH, 0, 3.25, j * .58);
    k.deco(width + 1.23, .17, .41, FIR, 0, 3.81, j * .6);
    k.deco(width + 1.24, .15, .45, ICING, 0, 3.98, j * .62);
    for (let i = -2; i <= 2; i++) k.deco(.22, .22, .08, i ? GILT : ICING, i * width / 5, 3.44, j * .77, { rz: Math.PI / 4 });
  }
}

export function alpineTurret(k: Kit, paint: string) {
  // A panelled wooden lookout, open above the ladder and beneath the flag.
  for (const side of both) {
    for (const x of [-1.7, 0, 1.7]) {
      k.deco(.99, .14, .54, ICING, x, 8.07, side * 2.1);
      k.deco(.54, .14, x ? .72 : .99, ICING, side * 2.1, 8.07, x * .924);
    }
    for (const t of both) {
      k.deco(.36, 6.9, .36, LARCH, side * 2.18, 0, t * 2.18);
      k.deco(.52, .74, .52, '#aa8e74', side * 2.16, 0, t * 2.16);
    }
  }
  for (const y of [3.78, 6.78]) for (const side of both) {
    k.deco(4.83, .36, .26, LARCH, 0, y, side * 2.29);
    k.deco(.26, .36, 4.32, LARCH, side * 2.29, y, 0);
    k.deco(4.98, .14, .31, paint, 0, y + .3, side * 2.34);
    k.deco(.31, .14, 4.37, paint, side * 2.34, y + .3, 0);
  }
  for (const side of both) {
    k.deco(.48, 1.23, .13, FIR, side * .89, 5.1, 2.34);
    k.deco(.13, 1.23, .48, FIR, 2.34, 5.1, side * .89);
    k.deco(.39, 1.25, .12, FIR, side * .63, 1.08, 2.34);
    k.deco(.12, 1.25, .39, FIR, 2.34, 1.08, side * .63);
  }
  k.deco(2.72, .2, .29, LARCH, 0, 4.87, 2.38);
  k.deco(.29, .2, 2.72, LARCH, 2.38, 4.87, 0);
  k.deco(1.01, 1.32, .1, paint, 0, 2.36, 2.35);
  edelweiss(k, 0, 3.03, 2.43, .76);
}
