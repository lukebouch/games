// The notes that musical toys send up, a colour for each.
import type { Rig } from '../../../../../kit/three/rig.ts';
import { BLUE, during, ease, GREEN, PURPLE, RED, YELLOW } from '../../craft.ts';

/** What the five notes of a chime are painted, so that a tune can be seen as well as heard. */
export const NOTES = [RED, YELLOW, GREEN, BLUE, PURPLE] as const;

/** A crotchet floating up from where it was played, and gone in a second and a half. */
export function crotchet(r: Rig, age: number, x: number, y: number, z: number, c: string) {
  if (!during(age, 0, 1.5)) return;
  const k = 1 - ease(age, 0.5, 1);
  r.push()
    .move(x + Math.sin(age * 4) * 0.12, y + age * 0.7, z)
    .scale(0.9 * k + 0.01)
    .box(0.16, 0.12, 0.08, c, 0, 0, 0)
    .box(0.04, 0.34, 0.05, c, 0.07, 0.18, 0)
    .box(0.14, 0.08, 0.05, c, 0.13, 0.32, 0)
    .pop();
}
