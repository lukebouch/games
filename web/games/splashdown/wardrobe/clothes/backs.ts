// What is on their backs. Each is drawn with the rig at the back of what they have on, and `at` is where the badge
// goes on it.
import type { Rig } from '../../../../kit/three/rig.ts';
import { C, STEEL, tint } from '../../../../engine/look.ts';
import { GOLD } from '../../screen/look.ts';
import type { Look } from '../look.ts';
import { BLUE, FUR, HIDE, RED, TAN, WHITE, WICKER } from './cloth.ts';

const { ink, cream, yellow } = C;
const Q = Math.PI / 4;

type Back = {
  name: string;
  /** Held on by a strap over each shoulder, or one across the chest. */ straps: 2 | 1 | 0;
  at: readonly [y: number, z: number];
  draw(r: Rig, c: string, l: Look): void;
};
export const BACKS: readonly Back[] = [
  {
    name: 'rucksack',
    straps: 2,
    at: [0.53, 0.145],
    draw(r, c, l) {
      const p = tint(c, 0.62);
      r.box(0.42, 0.38, 0.14, p, 0, 0.41, 0.07)
        .box(0.38, 0.06, 0.13, l.bag, 0, 0.62, 0.065)
        .box(0.3, 0.15, 0.05, tint(c, 0.84), 0, 0.32, 0.155)
        .box(0.31, 0.03, 0.055, l.bag, 0, 0.38, 0.156);
      for (const s of [-1, 1]) r.box(0.06, 0.18, 0.1, l.bag, s * 0.23, 0.33, 0.07);
    },
  },
  {
    name: 'bedroll',
    straps: 2,
    at: [0.42, 0.145],
    draw(r, c, l) {
      const m = tint(c, 0.86);
      r.box(0.42, 0.38, 0.14, tint(c, 0.62), 0, 0.38, 0.07).box(0.3, 0.14, 0.05, l.bag, 0, 0.28, 0.155);
      // Rolled up on top, its ends showing the turns of it.
      r.box(0.56, 0.17, 0.12, m, 0, 0.66, 0.09).box(0.56, 0.12, 0.17, m, 0, 0.66, 0.09);
      for (const s of [-1, 1])
        r.box(0.02, 0.11, 0.11, cream, s * 0.28, 0.66, 0.09)
          .box(0.022, 0.05, 0.05, m, s * 0.282, 0.66, 0.09)
          .box(0.05, 0.18, 0.18, HIDE, s * 0.15, 0.66, 0.09);
    },
  },
  {
    name: 'camp kitchen',
    straps: 2,
    at: [0.5, 0.155],
    draw(r, c, l) {
      const p = tint(c, 0.7);
      for (const s of [-1, 1]) r.up(0.03, 0.68, 0.03, STEEL, s * 0.2, 0.1, 0.02);
      r.box(0.42, 0.03, 0.03, STEEL, 0, 0.77, 0.02)
        .box(0.36, 0.46, 0.15, p, 0, 0.44, 0.075)
        .box(0.34, 0.1, 0.14, c, 0, 0.7, 0.075)
        .box(0.37, 0.03, 0.155, l.bag, 0, 0.58, 0.076);
      // A frying pan on one side and a mug on the other.
      r.push()
        .move(0.07, 0.31, 0.165)
        .box(0.2, 0.14, 0.03, ink)
        .box(0.14, 0.2, 0.03, ink)
        .box(0.13, 0.13, 0.02, '#4a5068', 0, 0, 0.012)
        .box(0.035, 0.2, 0.025, HIDE, 0, 0.18, 0)
        .pop();
      r.push().move(-0.23, 0.3, 0.08).box(0.08, 0.1, 0.09, RED).box(0.085, 0.02, 0.095, cream, 0, 0.045, 0).pop();
    },
  },
  {
    name: 'satchel',
    straps: 1,
    at: [0.5, 0.01],
    draw(r, c) {
      r.push()
        .move(-0.3, 0.06, -0.03)
        .box(0.12, 0.22, 0.26, TAN, 0, 0, 0)
        .box(0.13, 0.12, 0.27, tint(TAN, 0.8), 0, 0.055, 0)
        .box(0.02, 0.06, 0.05, GOLD, -0.065, -0.01, 0)
        .box(0.135, 0.02, 0.28, c, 0, 0.105, 0)
        .pop();
    },
  },
  {
    name: 'picnic basket',
    straps: 2,
    at: [0.36, 0.17],
    draw(r, c) {
      r.box(0.4, 0.32, 0.17, WICKER, 0, 0.36, 0.085);
      for (const y of [0.24, 0.32, 0.4, 0.48]) r.box(0.41, 0.025, 0.18, tint(WICKER, 0.78), 0, y, 0.085);
      r.box(0.43, 0.05, 0.2, cream, 0, 0.53, 0.09);
      for (const x of [-0.16, 0, 0.16]) r.box(0.08, 0.055, 0.205, c, x, 0.53, 0.09);
      r.push().move(0.1, 0.55, 0.08).rz(-0.3).up(0.09, 0.24, 0.09, '#dfa355');
      for (const y of [0.06, 0.12, 0.18]) r.box(0.092, 0.02, 0.05, '#f6d79a', 0, y, 0.022);
      r.pop();
      r.up(0.07, 0.13, 0.07, '#4f9a5c', -0.11, 0.55, 0.08).up(0.035, 0.07, 0.035, '#4f9a5c', -0.11, 0.68, 0.08);
    },
  },
  {
    name: 'teddy',
    straps: 2,
    at: [0.4, 0.145],
    draw(r, c, l) {
      r.box(0.4, 0.34, 0.14, tint(c, 0.62), 0, 0.38, 0.07)
        .box(0.3, 0.12, 0.05, tint(c, 0.84), 0, 0.27, 0.155)
        .box(0.41, 0.04, 0.15, l.bag, 0, 0.54, 0.07);
      // It looks out of the top, the way they have come.
      r.push()
        .move(0, 0.65, 0.08)
        .box(0.2, 0.18, 0.15, FUR)
        .box(0.1, 0.07, 0.03, '#e6c79a', 0, -0.03, 0.085)
        .box(0.04, 0.025, 0.02, ink, 0, -0.01, 0.102);
      for (const s of [-1, 1])
        r.box(0.08, 0.08, 0.06, FUR, s * 0.09, 0.1, 0)
          .box(0.025, 0.03, 0.02, ink, s * 0.055, 0.035, 0.078)
          .box(0.07, 0.08, 0.06, FUR, s * 0.13, -0.08, 0.06);
      r.pop();
    },
  },
  {
    name: 'rope',
    straps: 0,
    at: [0.61, 0.01],
    draw(r, c) {
      // A coil of it, slung from one shoulder.
      r.push().move(0.02, 0.36, 0.05);
      for (let i = 0; i < 8; i++) {
        const a = i * Q;
        r.push()
          .rz(a)
          .box(0.15, 0.09, 0.09, i & 1 ? '#e9dcb8' : '#d6c494', 0, 0.17, 0)
          .pop();
      }
      r.box(0.1, 0.12, 0.12, c, 0, 0.17, 0).box(0.05, 0.1, 0.03, STEEL, 0.18, -0.04, 0.05).pop();
      r.push().move(0, 0.43, -0.2).rz(-0.72).box(0.07, 0.8, 0.42, '#e9dcb8').pop();
    },
  },
  {
    name: 'ukulele',
    straps: 1,
    at: [0.5, 0.01],
    draw(r, c) {
      const w = '#c67a34';
      r.push()
        .move(0, 0.32, 0.06)
        .rz(-0.55)
        .box(0.3, 0.18, 0.09, w, 0, -0.08, 0)
        .box(0.22, 0.24, 0.09, w, 0, -0.08, 0)
        .box(0.22, 0.14, 0.09, w, 0, 0.08, 0)
        .box(0.09, 0.09, 0.02, ink, 0, 0.02, 0.045)
        .box(0.1, 0.025, 0.02, HIDE, 0, -0.12, 0.05);
      r.up(0.06, 0.34, 0.05, HIDE, 0, 0.14, 0.01)
        .up(0.1, 0.11, 0.05, c, 0, 0.45, 0.01)
        .up(0.02, 0.56, 0.01, cream, 0, -0.12, 0.052)
        .pop();
    },
  },
  {
    name: 'maps',
    straps: 1,
    at: [0.24, 0.01],
    draw(r, c) {
      r.push()
        .move(0.02, 0.3, 0.07)
        .rz(-0.35)
        .up(0.2, 0.36, 0.13, HIDE, 0, -0.14, 0)
        .up(0.21, 0.04, 0.14, GOLD, 0, 0.18, 0)
        .up(0.21, 0.04, 0.14, c, 0, -0.1, 0);
      for (const [x, h, z] of [
        [-0.05, 0.24, 0.01],
        [0.05, 0.3, -0.015],
        [0, 0.19, 0.03],
      ])
        r.up(0.07, h, 0.07, x ? cream : WHITE, x, 0.2, z).box(0.075, 0.02, 0.075, x > 0 ? RED : BLUE, x, 0.27, z);
      r.pop();
    },
  },
  {
    name: 'pot plant',
    straps: 2,
    at: [0.36, 0.15],
    draw(r, c) {
      r.box(0.34, 0.26, 0.16, '#cf6f42', 0, 0.36, 0.08)
        .box(0.39, 0.07, 0.19, '#dd8354', 0, 0.51, 0.09)
        .box(0.3, 0.02, 0.14, '#5a3b28', 0, 0.55, 0.09)
        .box(0.35, 0.04, 0.17, c, 0, 0.28, 0.08);
      r.limb(0, 0.54, 0.1, 0.09, 0.8, 0.13, 0.035, '#4fae52').box(0.13, 0.03, 0.07, '#4fae52', -0.05, 0.66, 0.11);
      r.push()
        .move(0.1, 0.84, 0.15)
        .rx(-0.2)
        .box(0.24, 0.1, 0.03, yellow)
        .box(0.1, 0.24, 0.03, yellow)
        .rz(Q)
        .box(0.22, 0.09, 0.028, '#ffb01f')
        .box(0.09, 0.22, 0.028, '#ffb01f')
        .box(0.1, 0.1, 0.05, HIDE)
        .pop();
    },
  },
  {
    name: 'radio',
    straps: 2,
    at: [0.6, 0.06],
    draw(r, c) {
      r.box(0.52, 0.28, 0.13, tint(c, 0.7), 0, 0.38, 0.065)
        .box(0.53, 0.03, 0.135, STEEL, 0, 0.5, 0.066)
        .box(0.3, 0.03, 0.04, STEEL, 0, 0.56, 0.065);
      for (const s of [-1, 1])
        r.push()
          .move(s * 0.16, 0.36, 0.135)
          .box(0.16, 0.11, 0.02, STEEL)
          .box(0.11, 0.16, 0.02, STEEL)
          .box(0.08, 0.08, 0.03, c)
          .pop()
          .box(0.03, 0.06, 0.03, STEEL, s * 0.14, 0.53, 0.065);
      r.box(0.1, 0.06, 0.02, cream, 0, 0.42, 0.135)
        .box(0.03, 0.03, 0.02, RED, -0.03, 0.32, 0.135)
        .box(0.03, 0.03, 0.02, yellow, 0.03, 0.32, 0.135)
        .limb(0.22, 0.52, 0.06, 0.3, 0.86, 0.1, 0.015, STEEL);
    },
  },
];
