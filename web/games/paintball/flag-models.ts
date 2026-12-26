// A team's flag, on somebody's back and on its pole.
import { C, POLE } from '../../engine/look.ts';
import { badge } from '../../engine/screen/figure/clothes.ts';
import type { Rig } from '../../kit/three/rig.ts';

const { cream, yellow } = C;

/** A flag small enough to carry, from the foot of its pole at the rig. */
export function banner(r: Rig, c: string, team: number, now: number, k = 1) {
  r.up(0.1, 2.5, 0.1, cream, 0, 0, 0).up(0.16, 0.16, 0.16, yellow, 0, 2.5, 0);
  for (let i = 0; i < 4; i++)
    r.box(0.32, 0.8, 0.07, c, 0.2 + i * 0.31, 2.05, Math.sin(now * 3.2 - i * 0.9) * 0.03 * (i + 1) * k);
  for (const s of [-1, 1]) badge(r, team, 0.3, 0.66, 2.05, Math.sin(now * 3.2 - 1.4) * 0.08 * k + s * 0.05, 0.04);
}
/** The cloth of a flag whose pole stands at the rig. It hangs lower once it isn't anyone's. */
export function cloth(r: Rig, c: string, team: number, now: number, k = 1) {
  const n = 5;
  const wide = 1.8 / n;
  for (let i = 0; i < n; i++) {
    const a = Math.sin(now * 3.2 - i * 0.9) * 0.06 * (i + 1) * k;
    r.box(wide + 0.01, 1.05, 0.1, c, 0.1 + wide * (i + 0.5), POLE - 0.65, a);
  }
  const a = Math.sin(now * 3.2 - 1.8) * 0.18 * k;
  for (const s of [-1, 1]) badge(r, team, 0.4, 0.98, POLE - 0.65, a + s * 0.07, 0.04);
}
