// How good a sketch would be, by a small picture of what would be in it.
import type { Thing } from './known.ts';
import type { Aim } from './pen/eye.ts';
import { LAND, LEAF, SKY, type Raster } from './pen/raster.ts';

/** How big the picture is that a view is judged by, in dots, and how much of it the thing it is of fills at the least. */
export const W = 96;
export const H = 70;
export const SMALL = 0.035;
/** Where the cross would be on such a picture, in dots from its middle. */
const CROSS = [
  [0, 0],
  [-4, 0],
  [4, 0],
  [0, -2],
  [0, 2],
  [-3, -1.5],
  [3, 1.5],
  [-3, 1.5],
  [3, -1.5],
];

/** Where a place comes out in a picture, in dots, and how far off it is. */
export function onto(
  { x, y, z, yaw, pitch, wide }: Aim,
  to: { x: number; y: number; z: number },
  w: number,
  h: number,
): readonly [number, number, number] {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const a = to.x - x;
  const b = to.y - y;
  const c = to.z - z;
  const zoom = h / 2 / wide;
  const far = -a * sy * cp + b * sp - c * cy * cp;
  return [w / 2 + ((a * cy - c * sy) / far) * zoom, h / 2 - ((a * sy * sp + b * cp + c * cy * sp) / far) * zoom, far];
}

/** Whether all of the cross is on open ground in plain sight. `x`, `y` is its middle, and `far` how far off that is. */
function isPlain(page: Raster, x: number, y: number, far: number) {
  return CROSS.every(([dx, dy]) => {
    const i = Math.round(x + dx);
    const j = Math.round(y + dy);
    if (i < 6 || j < 4 || i >= W - 6 || j >= H - 5) return false;
    const o = j * W + i;
    return page.kind[o] === LAND && Math.abs(1 / page.near[o] - far) <= 2.6 + Math.abs(dy) * 1.5;
  });
}

/** Dots of the picture that are of what it is meant to be of, of something close by that is in the way, and the rest. */
type Tally = {
  mine: number;
  close: number;
  sky: number;
  leaf: number;
  /** What the thing itself takes up. */ x0: number;
  x1: number;
  y0: number;
  others: Map<Thing, number>;
};
function count(page: Raster, far: number, t: Thing, all: readonly Thing[]): Tally {
  const sum: Tally = { mine: 0, close: 0, sky: 0, leaf: 0, x0: W, x1: 0, y0: H, others: new Map() };
  for (let o = 0; o < W * H; o++) {
    const kind = page.kind[o];
    const near = page.near[o];
    const box = page.part[o] - 1;
    if (kind === SKY) {
      sum.sky++;
      continue;
    }
    if (kind === LEAF) sum.leaf++;
    const isMine = t.boxes.has(box);
    if (kind !== LAND && (near > 1 / 5 || near > 1.6 / far) && !isMine) sum.close++;
    if (box < 0) continue;
    if (isMine) {
      const x = o % W;
      const y = (o / W) | 0;
      sum.mine++;
      sum.x0 = Math.min(sum.x0, x);
      sum.x1 = Math.max(sum.x1, x);
      sum.y0 = Math.min(sum.y0, y);
    } else if (kind !== LEAF && o % 3 === 0) {
      const other = all.find(q => q !== t && q.of !== t.of && q.boxes.has(box));
      if (other) sum.others.set(other, (sum.others.get(other) ?? 0) + 3);
    }
  }
  return sum;
}

/**
 * How good a picture it makes, 0 for one that nobody could find anything by. `alone` is how many dots the thing would
 * fill with nothing in front of it, and `all` what else there is to know in it.
 */
export function judge(page: Raster, alone: number, aim: Aim, t: Thing, all: readonly Thing[]): number {
  const [x, y, far] = onto(aim, aim.cross, W, H);
  if (!isPlain(page, x, y, far)) return 0;
  const n = W * H;
  const { mine, close, sky, leaf, x0, x1, y0, others } = count(page, far, t, all);
  const share = mine / n;
  const clear = mine / Math.max(1, alone);
  const isHidden = share < SMALL || clear < 0.55 || close / n > 0.13 || leaf / n > 0.42;
  if (isHidden || sky / n < 0.06 || y0 < 1) return 0;
  // Best when it fills a good part of the picture without being cut off.
  const size = Math.min(1, share / 0.11) * (share > 0.42 ? 0.7 : 1);
  const cut = (x0 <= 0 ? 0.8 : 1) * (x1 >= W - 1 ? 0.8 : 1);
  let more = 0;
  for (const [other, m] of others) {
    if (m > n * 0.006) more += other.sure * Math.min(1, m / (n * 0.03));
  }
  const worth = (0.3 + 0.7 * t.sure) * size * cut * (0.55 + 0.45 * clear) * (1 - (leaf / n) * 0.5);
  return Math.min(1, worth + Math.min(0.25, more * 0.16));
}
