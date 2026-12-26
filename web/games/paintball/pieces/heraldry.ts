// The gold duck of the castle's arms, and what bears it.
import { type Flags, type Kit, OUT, type Side } from '../../../engine/kit.ts';
import { BILL, GILT, GOLD, GREEN, INK } from '../../../engine/pieces/court.ts';
import { both } from '../../../engine/pieces/parts.ts';

export const JADE = '#116760';
export const JADE_LIGHT = '#1d8876';

type Look = { f?: Flags; lift?: number; c?: string };
/**
 * The duck, about `size` long, facing right as you look at a face that looks `out`. x, y, z is its foot on the face;
 * `lift` how far it stands off.
 */
export function duck(
  k: Kit,
  x: number,
  y: number,
  z: number,
  size: number,
  out: Side,
  { f = {}, lift = 0.02, c = GOLD }: Look = {},
) {
  const [i, j] = OUT[out];
  // Along the face to the viewer'size right is (j, -i). Details are thicker, so they show on both sides of a vane.
  const part = (u: number, v: number, w: number, h: number, colour: string, t = 0.04) =>
    k.deco(
      i ? t : w * size,
      h * size,
      i ? w * size : t,
      colour,
      x + j * u * size + i * lift,
      y + v * size,
      z - i * u * size + j * lift,
      f,
    );
  part(-0.04, 0.1, 0.66, 0.28, c);
  part(0.02, 0.03, 0.46, 0.1, c);
  part(-0.4, 0.3, 0.14, 0.14, c);
  part(0.2, 0.36, 0.16, 0.14, c);
  part(0.25, 0.46, 0.3, 0.24, c);
  part(0.46, 0.52, 0.2, 0.08, BILL, 0.06);
  part(0.3, 0.6, 0.06, 0.06, INK, 0.08);
  part(-0.1, 0.19, 0.34, 0.12, GILT, 0.08);
}

/** A swallow-tailed banner with the duck, `l` long, hung from a gold bar at y against a face that looks `out`. */
export function banner(k: Kit, x: number, y: number, z: number, l: number, out: Side, c = GREEN, width = 1) {
  const [i, j] = OUT[out];
  const sway = { breeze: 0.12 };
  const put = (u: number, v: number, w: number, h: number, colour: string, lift: number, f: Flags = {}) =>
    k.deco(
      i ? 0.05 : w * width,
      h,
      i ? w * width : 0.05,
      colour,
      x + j * u * width + i * lift,
      v,
      z - i * u * width + j * lift,
      f,
    );
  k.deco(i ? 0.14 : 1.5 * width, 0.1, i ? 1.5 * width : 0.14, GOLD, x + i * 0.06, y - 0.1, z + j * 0.06);
  put(0, y - l + 0.35, 1.2, l - 0.45, c, 0.06, sway);
  for (const e of both) {
    put(e * 0.55, y - l + 0.35, 0.1, l - 0.45, GOLD, 0.075, sway);
    put(e * 0.33, y - l, 0.54, 0.36, c, 0.06, { breeze: 0.3 });
  }
  duck(k, x, y - l / 2 - 0.3 * width, z, 0.85 * width, out, { f: sway, lift: 0.1 });
}
