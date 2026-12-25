// The lie of the land before anything is laid out on it, for each base a level may choose.
import type { Surroundings } from '../surroundings.ts';
import { fbm, noise, ridged, smooth } from './noise.ts';

/** How high the land is, `out` from the fence. `detail` is how many layers of noise go into it. */
type Lie = (x: number, z: number, out: number, seed: number, detail: number) => number;

export function lieOf({ base, island }: Pick<Surroundings, 'base' | 'island'>): Lie {
  return base === 'coast' && island ? isle : LIES[base];
}

/** How far to the south a place is, from -1 to 1. */
const southward = (x: number, z: number) => z / (Math.sqrt(x * x + z * z) || 1);

function valley(x: number, z: number, out: number, seed: number, detail: number) {
  const hills = smooth(8, 90, out);
  const mountains = smooth(240, 560, out);
  let h = 0;
  if (hills > 0) {
    const v = fbm(x / 95, z / 95, seed, detail) - 0.3;
    if (v > 0) h += hills * 26 * v;
  }
  if (mountains > 0) h += mountains * (14 + 120 * ridged(x / 260, z / 260, seed + 9, detail) ** 1.4);
  return h;
}

function alpine(x: number, z: number, out: number, seed: number, detail: number) {
  const hills = smooth(8, 70, out);
  const mountains = smooth(60, 340, out);
  let h = 0;
  if (hills > 0) {
    const v = fbm(x / 60, z / 60, seed, detail) - 0.28;
    if (v > 0) h += hills * 14 * v;
  }
  if (mountains > 0) {
    const south = smooth(-0.1, 0.8, southward(x, z));
    h += mountains * (1 - 0.72 * south) * (22 + 190 * ridged(x / 230, z / 230, seed + 5, detail) ** 1.35);
  }
  return h;
}

function canyon(x: number, z: number, out: number, seed: number, detail: number) {
  const mesas = smooth(40, 120, out);
  const rough = smooth(8, 40, out);
  let h = 0;
  if (mesas > 0) {
    // Four steps up, each a cliff.
    const n = fbm(x / 120, z / 120, seed, detail) - 0.06 + 0.2 * smooth(60, 340, out);
    h +=
      mesas *
      (smooth(0.54, 0.56, n) * 10 +
        smooth(0.6, 0.62, n) * 15 +
        smooth(0.67, 0.69, n) * 18 +
        smooth(0.74, 0.76, n) * 20);
  }
  if (rough > 0) h += rough * 2.6 * noise(x / 24, z / 24, seed + 3);
  return h;
}

/** Sea all round, close in. */
function isle(x: number, z: number, out: number, seed: number) {
  return out <= 6 ? 0 : -16 * smooth(6 + 10 * noise(x / 23, z / 23, seed), 39, out);
}
/** Sea all round but to the north, where there are mountains. */
function coast(x: number, z: number, out: number, seed: number, detail: number) {
  const north = smooth(0.15, 0.95, southward(x, -z));
  const offshore = out - (16 + 48 * noise(x / 75, z / 75, seed + 2) + 22 * noise(x / 23, z / 23, seed) + north * 330);
  if (offshore > 0) return -smooth(0, 46, offshore) * 16 - 0.4;
  let h = -0.4 + smooth(0, 14, -offshore) * 0.4;
  const hills = smooth(8, 70, out) * smooth(6, 70, -offshore);
  if (hills > 0) {
    const mountains = north > 0 ? north * smooth(140, 360, out) : 0;
    const ridge = mountains > 0 ? mountains * 70 * ridged(x / 160, z / 160, seed + 8, detail) : 0;
    h += (0.12 + 0.88 * north) * hills * (24 * fbm(x / 80, z / 80, seed + 4, detail) - 2 + ridge);
  }
  return h;
}

const LIES: Record<Surroundings['base'], Lie> = { valley, alpine, canyon, coast, city: () => 0 };
