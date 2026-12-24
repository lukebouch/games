// Round things that lie down, for models drawn with a Rig that makes smooth shapes (kit/three/shapes.ts), where a `can` stands along y and narrows toward its top.
import type { Rig } from '../../kit/three/rig.ts';

const Q = Math.PI / 2;
/** A can lying along z, by its middle, its -z end `taper` as wide as the other. Short ones are discs that face whoever looks along z. */
export const tube = (r: Rig, wide: number, long: number, c: string, x = 0, y = 0, z = 0, taper = 1, round = 0.18, high = wide): Rig =>
  r.push().move(x, y, z).rx(-Q).can(wide, long, high, c, 0, 0, 0, taper, round).pop();
/** A can lying along x, by its middle: a wheel, a roller or an axle. */
export const axle = (r: Rig, wide: number, long: number, c: string, x = 0, y = 0, z = 0, round = 0.18, taper = 1): Rig =>
  r.push().move(x, y, z).rz(-Q).can(wide, long, wide, c, 0, 0, 0, taper, round).pop();
/** A soft box lying along z that narrows toward -z: a bow, a bonnet or a snout. */
export const snout = (r: Rig, w: number, h: number, long: number, c: string, x: number, y: number, z: number, taper: number, round = 0.7): Rig =>
  r.push().move(x, y, z).rx(-Q).soft(w, long, h, c, 0, 0, 0, round, taper).pop();
/** A ring in the plane of x and y about the rig, `wide` across to the middle of its rim, out of `n` straight pieces that overlap. */
export function hoop(r: Rig, wide: number, thick: number, c: string, n = 10, c2 = c, deep = thick): Rig {
  const R = wide / 2, l = 2 * R * Math.tan(Math.PI / n) + thick * 0.7;
  for (let i = 0; i < n; i++) r.push().rz(i * 2 * Math.PI / n).pill(l, thick, deep, i & 1 ? c2 : c, 0, R, 0).pop();
  return r;
}
