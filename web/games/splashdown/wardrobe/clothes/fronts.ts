// What is round their necks and middles. Each is drawn with the rig at the front of what they have on.
import type { Rig } from '../../../../kit/three/rig.ts';
import { C, STEEL, tint } from '../../../../engine/look.ts';
import { GOLD } from '../../screen/look.ts';
import { BLUE, HIDE, ORANGE, PINK, RED, WHITE, flower } from './cloth.ts';

const { ink, cream, yellow, lens } = C;
const Q = Math.PI / 4;

type Front = { name: string; draw(r: Rig, c: string, deep: number): void };
/** A strap round the neck, down to something hanging at `y`. */
const hung = (r: Rig, y: number, c: string) => {
  for (const s of [-1, 1]) r.limb(s * 0.15, 0.7, 0.02, s * 0.07, y, -0.01, 0.022, c);
};
export const FRONTS: readonly Front[] = [
  { name: 'nothing', draw() {} },
  {
    name: 'binoculars',
    draw(r, c) {
      hung(r, 0.34, HIDE);
      r.push().move(0, 0.27, -0.05);
      for (const s of [-1, 1])
        r.box(0.09, 0.15, 0.08, ink, s * 0.065, 0, 0)
          .box(0.1, 0.03, 0.09, c, s * 0.065, 0.045, 0)
          .box(0.075, 0.02, 0.065, lens, s * 0.065, -0.078, 0);
      r.box(0.05, 0.06, 0.05, STEEL, 0, 0.02, 0).pop();
    },
  },
  {
    name: 'camera',
    draw(r, c) {
      hung(r, 0.32, c);
      r.push()
        .move(0, 0.27, -0.045)
        .box(0.22, 0.14, 0.08, ink)
        .box(0.225, 0.035, 0.085, STEEL, 0, 0.06, 0)
        .box(0.1, 0.1, 0.05, STEEL, 0.01, -0.01, -0.05)
        .box(0.07, 0.07, 0.02, lens, 0.01, -0.01, -0.078)
        .box(0.05, 0.035, 0.02, '#fff3b0', -0.07, 0.055, -0.045)
        .box(0.03, 0.02, 0.03, RED, 0.08, 0.085, 0)
        .pop();
    },
  },
  {
    name: 'whistle',
    draw(r) {
      hung(r, 0.44, yellow);
      r.box(0.06, 0.06, 0.05, STEEL, 0, 0.42, -0.03).box(0.08, 0.03, 0.045, STEEL, 0.045, 0.435, -0.03);
    },
  },
  {
    name: 'neckerchief',
    draw(r, c, deep) {
      const s = tint(c, 0.62);
      r.box(0.42, 0.08, deep + 0.05, s, 0, 0.7, deep / 2)
        .push()
        .move(0, 0.62, -0.012)
        .rz(Q)
        .box(0.17, 0.17, 0.03, s)
        .pop();
      for (const [x, y] of [
        [-0.05, 0.62],
        [0.05, 0.62],
        [0, 0.55],
        [0, 0.67],
      ])
        r.box(0.03, 0.03, 0.02, cream, x, y, -0.025);
    },
  },
  {
    name: 'rubber ring',
    draw(r, c, deep) {
      // Round the middle, in stripes.
      const w = 0.375;
      const d = deep / 2 + 0.05;
      r.push().move(0, 0.13, deep / 2);
      for (const s of [-1, 1]) {
        r.box(0.46, 0.14, 0.11, c, 0, 0, s * d).box(0.12, 0.14, 0.28, c, s * w, 0, 0);
        for (const e of [-1, 1])
          r.push()
            .move(s * 0.29, 0, e * (d - 0.06))
            .ry(s * e * 0.75)
            .box(0.24, 0.138, 0.108, c)
            .box(0.08, 0.148, 0.118, cream)
            .pop()
            .box(0.08, 0.148, 0.118, cream, s * 0.13, 0, e * d);
      }
      // With a duck's head at the front of it.
      r.push().move(0, 0.13, -d).box(0.14, 0.14, 0.13, yellow).box(0.08, 0.035, 0.07, ORANGE, 0, -0.015, -0.09);
      for (const s of [-1, 1]) r.box(0.02, 0.03, 0.03, ink, s * 0.07, 0.025, -0.03);
      r.pop().pop();
    },
  },
  {
    name: 'garland',
    draw(r, c, deep) {
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5;
        const z = Math.cos(a);
        const s = [PINK, yellow, WHITE, c, ORANGE][i % 5];
        r.push()
          .move(Math.sin(a) * 0.2, 0.7 - Math.max(0, z) * 0.2, deep / 2 - z * (deep / 2 + 0.03))
          .rx(z > 0 ? 0 : 0.6);
        flower(r, 0, 0, 0, 0.11, s, s === yellow ? ORANGE : yellow);
        r.pop();
      }
    },
  },
  {
    name: 'scarf',
    draw(r, c, deep) {
      const s = tint(c, 1.3);
      r.box(0.4, 0.12, deep + 0.04, s, 0, 0.72, deep / 2).box(0.13, 0.38, 0.04, s, 0.13, 0.5, -0.02);
      for (const y of [0.36, 0.46, 0.56]) r.box(0.135, 0.035, 0.045, cream, 0.13, y, -0.02);
      for (const x of [0.09, 0.13, 0.17]) r.box(0.02, 0.05, 0.03, cream, x, 0.29, -0.02);
    },
  },
  {
    name: 'medal',
    draw(r) {
      for (const s of [-1, 1]) r.limb(s * 0.12, 0.7, 0.02, 0, 0.42, -0.015, 0.04, s < 0 ? RED : BLUE);
      r.push()
        .move(0, 0.37, -0.02)
        .box(0.12, 0.08, 0.02, GOLD)
        .box(0.08, 0.12, 0.02, GOLD)
        .box(0.02, 0.06, 0.03, HIDE)
        .pop();
    },
  },
  {
    name: 'bow tie',
    draw(r, c) {
      for (const s of [-1, 1])
        r.push()
          .move(s * 0.07, 0.68, -0.015)
          .rz(s * 0.25)
          .box(0.1, 0.1, 0.04, tint(c, 0.62))
          .box(0.03, 0.03, 0.045, cream)
          .pop();
      r.box(0.045, 0.06, 0.05, cream, 0, 0.68, -0.018);
    },
  },
];
