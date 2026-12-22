import type { Rig } from '../../../kit/three/rig.ts';

const TRAY = '#e8333f', STRIPE = '#fff7e8', FRY = '#ffcf4a', CRISP = '#f0a52e';
/** Each fry: where it stands in its tray, how it leans, and how long it is. */
const FRIES = Array.from({ length: 13 }, (_, i) => ({ x: ((i * 7) % 13 - 6) * 0.036, z: ((i * 5) % 9 - 4) * 0.03, a: ((i * 11) % 7 - 3) * 0.13, b: ((i * 3) % 5 - 2) * 0.12, l: 0.3 + (i * 5 % 4) * 0.045, c: i % 3 ? FRY : CRISP }));
/** Somebody's lunch, left where a gull can get at it, bigger than it would be so as to be seen from the air. It turns with `t`. */
export function fries(r: Rig, t: number) {
  r.ry(t * 0.9).move(0, 0.12 + 0.06 * Math.sin(t * 2.2), 0).scale(2.1);
  r.up(0.5, 0.05, 0.32, TRAY);
  for (const s of [-1, 1]) {
    for (let i = -2; i <= 2; i++) r.up(0.1, 0.24, 0.03, i % 2 ? STRIPE : TRAY, i * 0.1, 0.03, s * 0.155);
    r.up(0.03, 0.2, 0.31, s > 0 ? STRIPE : TRAY, s * 0.24, 0.03, 0);
  }
  for (const f of FRIES) r.push().move(f.x, 0.1, f.z).rz(f.a).rx(f.b).up(0.042, f.l, 0.042, f.c).pop();
}
/** A bandana of their own colour, for a gull that was somebody, round the neck of a bird as roost.ts draws it. */
export function bandana(r: Rig, c: string, spread: number) {
  r.push().move(0, 0.25 - 0.03 * spread, -0.15 - 0.04 * spread).box(0.275, 0.08 + 0.13 * spread, 0.17, c).box(0.1, 0.12, 0.03, c, 0, -0.07, -0.09).pop();
  // Its corner lies down the back, where whoever is flying it sees it.
  r.move(0, 0.312, -0.03).box(0.24, 0.035, 0.18, c).box(0.13, 0.034, 0.12, c, 0, 0, 0.13);
}
/** A drop of paint, falling. */
export const drip = (r: Rig, c: string) => r.box(0.2, 0.26, 0.2, c).box(0.11, 0.16, 0.11, c, 0, 0.19, 0);
