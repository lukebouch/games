// The lie of the land, made out of landforms.
import type { Rect } from './shapes.ts';
import { turnX, turnZ } from './turn.ts';

/** How high it is at a place seen from the landform's own middle, from how high it was so far. */
export type Shape = (x: number, z: number, h: number) => number;
/** A landform put down at `x`, `z`. `inv` turns the map back the way the landform is turned. */
export type Form = { order: number; x: number; z: number; inv: number; bounds?: Rect; at: Shape };

/** How much higher the land may be with each metre in from the fence, which stands on level ground. */
const EDGE_SLOPE = 0.4;
const EDGE = 2;

/**
 * Makes landforms into ground, `w` by `d`: in steps of half a metre, none of them too high to walk up, and level with
 * the country beyond along the fence.
 */
export function lieOf(forms: Form[], w: number, d: number) {
  const lie = new Float64Array(w * d);
  for (const form of forms.sort((a, b) => a.order - b.order)) shape(lie, form, w, d);
  // In half metres from here until the end.
  for (let k = 0; k < d; k++) {
    const row = k * w;
    for (let i = 0; i < w; i++) {
      const edge = Math.min(i, w - 1 - i, k, d - 1 - k);
      lie[row + i] = Math.round(Math.max(0, Math.min(lie[row + i], (edge - EDGE) * EDGE_SLOPE)) * 2);
    }
  }
  // Two sweeps bring every place down to within a step of its neighbours.
  for (let c = 0; c < w * d; c++) {
    if (c % w) lie[c] = Math.min(lie[c], lie[c - 1] + 1);
    if (c >= w) lie[c] = Math.min(lie[c], lie[c - w] + 1);
  }
  for (let c = w * d - 1; c >= 0; c--) {
    if (c % w < w - 1) lie[c] = Math.min(lie[c], lie[c + 1] + 1);
    if (c < w * d - w) lie[c] = Math.min(lie[c], lie[c + w] + 1);
  }
  for (let c = 0; c < w * d; c++) lie[c] /= 2;
  return lie;
}

function shape(lie: Float64Array, { x, z, inv, bounds, at }: Form, w: number, d: number) {
  const hw = w / 2;
  const hd = d / 2;
  const [x0, z0, x1, z1] = bounds ?? [-hw, -hd, hw, hd];
  const i0 = Math.max(0, Math.floor(x0 + hw));
  const i1 = Math.min(w - 1, Math.ceil(x1 + hw));
  const k0 = Math.max(0, Math.floor(z0 + hd));
  const k1 = Math.min(d - 1, Math.ceil(z1 + hd));
  for (let k = k0; k <= k1; k++) {
    const dz = k + 0.5 - hd - z;
    const row = k * w;
    for (let i = i0; i <= i1; i++) {
      const dx = i + 0.5 - hw - x;
      lie[row + i] = at(turnX(dx, dz, inv), turnZ(dx, dz, inv), lie[row + i]);
    }
  }
}
