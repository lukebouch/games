// Colours and steelwork that the cableway's line and its stations share.
import type { Kit } from '../../../engine/kit.ts';

export const STEEL = '#6d7280';
export const STEEL2 = '#8d97a8';
export const GRIP = '#455065';
export const SIGN = '#f6c51f';
/** How high the cable is over a station's ground. */
export const AT_STATION = 8.9;
/** The bull wheel's radius, which is half the lanes' spacing at a station. */
export const WHEEL = 3;
/** How far out from a station's middle its cables run level. */
export const FRONT = 4.35;

export type Point = [x: number, y: number, z: number];

/** A beam from a to b, turned to lie along the line between them. Decoration. */
export function beam(k: Kit, a: Point, b: Point, w: number, h: number, c: string) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  k.deco(Math.hypot(dx, dy, dz) + 0.04, h, w, c, a[0] + dx / 2, a[1] + (dy - h) / 2, a[2] + dz / 2, {
    ry: Math.atan2(-dz, dx),
    rz: Math.atan2(dy, Math.hypot(dx, dz)),
  });
}
/** The wheels the cable runs under where it passes a pylon, hung from the arm above at `y`, the cable's height. */
export function sheaves(k: Kit, x: number, y: number, z: number, top: number) {
  k.deco(0.16, top - y - 0.3, 0.16, STEEL, x, y + 0.3, z);
  k.deco(2.4, 0.3, 0.34, '#3a3f4c', x, y + 0.06, z);
  for (const s of [-1, 1]) k.deco(0.2, 0.34, 0.38, SIGN, x + s * 1.25, y + 0.04, z);
}
