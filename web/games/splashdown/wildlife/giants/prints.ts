// The footprints that the legends leave, and marks like them.
import type { Rig } from '../../../../kit/three/rig.ts';

export const GOLD = ['#ffc62e', '#ffe388', '#de9a16'] as const;
/** What one of them leaves, `s` being which side of it that is and `n` how many it has left. */
type Print = (r: Rig, s: number, n: number) => void;
const webbed: Print = (r, s) => {
  r.move(s * 0.55, 0, 0).ry(-s * 0.2);
  for (let i = 0; i < 3; i++)
    r.push()
      .ry((i - 1) * 0.45)
      .box(0.16, 0.03, 0.8, '#3f6b52', 0, 0.012, -0.3)
      .pop();
  r.box(0.5, 0.03, 0.4, '#4e7f62', 0, 0.012, 0.1);
};
/** Long as an arm, with toes. */
const foot =
  (c: string): Print =>
  (r, s) => {
    r.move(s * 0.42, 0, 0)
      .ry(-s * 0.12)
      .box(0.44, 0.03, 0.66, c, 0, 0.012, 0.06)
      .box(0.34, 0.03, 0.2, c, 0, 0.012, 0.42);
    for (let i = 0; i < 4; i++)
      r.box(0.09, 0.03, 0.14, c, -0.165 + i * 0.11, 0.012, -0.36 - (i === 1 || i === 2 ? 0.05 : 0));
  };
const claws: Print = (r, s, n) => {
  for (let i = 0; i < 3; i++) r.box(0.24, 0.03, 0.24, '#b08a55', s * 2.4, 0.012, (i - 1) * 1.1 + (n % 3) * 0.2);
};
const scorched: Print = (r, _s, n) => {
  for (let i = 0; i < 4; i++)
    r.push()
      .ry(i * 0.8 + n)
      .box(0.22, 0.03, 1.5 + (i % 2) * 0.7, i & 1 ? '#3a3533' : '#55483f', 0, 0.012 + i * 0.002, 0)
      .pop();
};
const golden: Print = (r, s) => {
  r.box(0.12, 0.03, 0.2, GOLD[1], s * 0.12, 0.014, 0).box(0.12, 0.03, 0.2, GOLD[0], s * 0.1, 0.014, 0.3);
};
/** In the order of LEGENDS. */
const PRINTS = [webbed, foot('#4a3526'), foot('#b9cbe0'), claws, scorched, golden] as const;
/** One footprint, or a mark like one, of whichever it is. `n` is which of them. */
export function print(r: Rig, kind: number, n: number) {
  (PRINTS[kind] ?? golden)(r, n & 1 ? 1 : -1, n);
}
