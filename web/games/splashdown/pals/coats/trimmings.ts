// What the coats of small animals have in common: colours, spots, and what is worn round a neck.
import type { Rig } from '../../../../kit/three/rig.ts';
import type { Block } from '../../wildlife/bones.ts';
import type { Look } from '../body.ts';
import type { Moves } from '../moves.ts';

export const CREAM = '#fff4e0';
export const SNOW = '#fbfaf6';
export const ROSE = '#f3a7a0';
export const GOLD = '#ffc93f';
export const COAL = '#33303c';
/** A band round its neck, with something hung from it. */
export const band =
  (w: number, h: number, at: number, hangs: (r: Rig, q: Look, m: Moves) => void) =>
  (r: Rig, long: number, m: Moves, q: Look) => {
    if (q.far > 1) return;
    r.push()
      .move(0, 0, -long * at)
      .box(w, h, 0.055, q.trim);
    if (!q.far) hangs(r.move(0, -h / 2, 0), q, m);
    r.pop();
  };
export const tag = (r: Rig) => {
  r.box(0.055, 0.06, 0.03, GOLD, 0, -0.03, -0.01);
};
/** A square of cloth, knotted behind. */
export const kerchief = (w: number, h: number) =>
  band(w, h, 0.25, (r, q) => {
    r.push()
      .move(0, 0.03, -0.035)
      .rx(0.35)
      .box(w * 0.86, 0.1, 0.03, q.trim, 0, -0.03, 0)
      .box(w * 0.5, 0.08, 0.03, q.trim, 0, -0.11, 0)
      .box(0.03, 0.03, 0.034, '#fff6e6', -w * 0.2, -0.03, -0.002)
      .box(0.03, 0.03, 0.034, '#fff6e6', w * 0.18, -0.05, -0.002)
      .box(0.03, 0.03, 0.034, '#fff6e6', 0, -0.1, -0.002)
      .pop();
  });

/**
 * Spots of a colour, `k` big: on either side, `half` out from the middle, or where `s` is 0 along its back, `top` up.
 */
export function dots(
  c: string,
  half: number,
  top: number,
  at: readonly (readonly [s: number, y: number, z: number, k: number])[],
): Block[] {
  return at.map(([s, y, z, k]) => (s ? [0.02, k, k * 1.1, c, s * half, y, z] : [k, 0.02, k * 1.1, c, z * 0.3, top, z]));
}
