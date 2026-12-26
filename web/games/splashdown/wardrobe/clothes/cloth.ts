// The colours clothes are made in, and what is sewn on to more than one kind of them.
import type { Rig } from '../../../../kit/three/rig.ts';

export const RED = '#f0503c';
export const BLUE = '#2f7de0';
export const TEAL = '#12b5b0';
export const ORANGE = '#ff8a1f';
export const PINK = '#ff8ab5';
export const HIDE = '#7a4526';
export const TAN = '#b98a52';
export const KHAKI = '#c9ad76';
export const WHITE = '#fffaf0';
export const FUR = '#a8703f';
export const WICKER = '#c99a55';

export const buttons = (r: Rig, c: string, z: number, n = 4) => {
  for (let i = 0; i < n; i++) r.box(0.03, 0.03, 0.02, c, 0, 0.22 + i * 0.12, z);
};
export const flower = (r: Rig, x: number, y: number, z: number, k: number, c: string, mid: string) =>
  r
    .box(k, k * 0.42, 0.02, c, x, y, z)
    .box(k * 0.42, k, 0.02, c, x, y, z)
    .box(k * 0.36, k * 0.36, 0.028, mid, x, y, z);
