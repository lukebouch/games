// What is on the backs of the animals people ride: blankets, bedding and the reins.
import type { Frame, Rig } from '../../../../kit/three/rig.ts';
import { SIDES, type Pose } from '../../wildlife/bones.ts';

/**
 * What a steed's model needs besides: which coat it has, how far it has drawn in or sat down, 0 to 1, whether somebody
 * is on it, and how far it bends as it swims.
 */
export type Look = Pose & { tilt: number; fur: number; tucked: number; ridden: boolean; flex: number };
export const LEATHER = '#7d4a26';
export const DARK = '#54301b';
export const BRASS = '#e8b83a';
export const CREAM = '#f7ecd2';
export const IRON = '#a9b0bc';

/** Where the bit is on either side of its mouth, in the world, for the reins to run back from. */
const BIT: readonly [Frame, Frame] = [new Float64Array(12), new Float64Array(12)];
const FLAT = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
/** Keeps the place `x`, `y`, `z` from the rig as where the bit is, on the left if `i` is 0. */
export const mark = (r: Rig, i: number, x: number, y: number, z: number) => {
  r.push().move(x, y, z);
  BIT[i].set(r.m);
  r.pop();
};
/** A rein from each side of the bit to where a hand would have them. */
export function reins(r: Rig, x: number, y: number, z: number, c: string) {
  r.push().move(x, y, z);
  const hx = r.m[9];
  const hy = r.m[10];
  const hz = r.m[11];
  const k = Math.hypot(r.m[0], r.m[1], r.m[2]);
  r.m.set(FLAT);
  // They hang a little in the middle.
  for (const b of BIT) {
    const mx = (b[9] + hx) / 2;
    const my = (b[10] + hy) / 2 - 0.07 * k;
    const mz = (b[11] + hz) / 2;
    r.limb(b[9], b[10], b[11], mx, my, mz, 0.028 * k, c).limb(mx, my, mz, hx, hy, hz, 0.028 * k, c);
  }
  r.pop();
}

/** A blanket over its back, striped along its edges. */
export type Cloth = {
  /** How wide and how long it is, and how far it comes down either side, from `y` up to its back. */
  wide: number;
  long: number;
  down: number;
  y: number;
  z: number;
  c: string;
  trim: string;
  mid: string;
};
export function blanket(r: Rig, p: Pose, { wide: w, long, down, y, z, c, trim, mid }: Cloth) {
  r.box(w, 0.05, long, c, 0, y, z).box(w + 0.02, down, long, c, 0, y - down / 2 + 0.02, z);
  if (p.far > 1) return;
  r.box(w + 0.03, 0.055, long + 0.01, trim, 0, y - down + 0.08, z);
  if (!p.far) {
    for (const s of SIDES)
      r.box(w + 0.03, down * 0.7, 0.045, mid, 0, y - down * 0.42, z + s * long * 0.36).box(
        w + 0.01,
        0.055,
        0.045,
        mid,
        0,
        y,
        z + s * long * 0.36,
      );
    r.box(w + 0.032, 0.05, long * 0.6, mid, 0, y - down * 0.5, z);
  }
}

/** The two patterns that rugs are woven in: the cloth, its edges and its stripes. */
export const WOVEN = [
  ['#d8432f', '#ffd23f', '#fff1d0'],
  ['#1f8f9e', '#ff8a3c', '#fff1d0'],
] as const;
/** A woven rug with a roll of bedding behind, `roll` metres back. */
export type Rug = Omit<Cloth, 'c' | 'trim' | 'mid'> & { roll: number };
export function rugOf({ roll, ...size }: Rug, [c, trim, mid]: readonly [string, string, string]) {
  const { wide: w, long, down, y, z } = size;
  const cloth: Cloth = { ...size, c, trim, mid };
  return (r: Rig, p: Pose) => {
    blanket(r, p, cloth);
    if (p.far > 1) return;
    r.box(w * 0.72, 0.17, 0.17, trim, 0, y + 0.1, roll).box(w * 0.735, 0.18, 0.06, mid, 0, y + 0.1, roll);
    if (!p.far) {
      for (const s of SIDES) {
        for (let i = -1; i < 2; i++)
          r.box(0.03, 0.09, 0.07, trim, s * (w / 2 + 0.01), y - down - 0.02, z + i * long * 0.3);
        r.box(0.05, 0.19, 0.05, DARK, s * w * 0.22, y + 0.1, roll);
      }
    }
  };
}
