// Tops, from the belt up to the shoulders, out of boxes.
import type { Rig } from '../../../../kit/three/rig.ts';
import { C, tint } from '../../../../engine/look.ts';
import { GOLD } from '../../screen/look.ts';
import type { Sleeve } from '../../screen/models.ts';
import type { Look } from '../look.ts';
import { BLUE, HIDE, KHAKI, ORANGE, RED, TEAL, WHITE, buttons, flower } from './cloth.ts';

const { ink, cream, yellow } = C;
const Q = Math.PI / 4;

/**
 * From the belt up to the shoulders, at 0.62, their arms coming out at 0.4 either side. `front` and `rear` are how far
 * it reaches, for what goes over it.
 * `legs` is which of LEGS goes with it, for one that is all of a piece.
 */
type Top = {
  name: string;
  front: number;
  rear: number;
  /** How high the badge sits. */ badge?: number;
  legs?: number;
  /** Less of their colour shows on it than on most, so their shorts are in it too. */ busy?: true;
  sleeve(c: string, skin: string): Sleeve;
  draw(r: Rig, c: string, l: Look): void;
};
const long = (c: string, skin: string): Sleeve => ({ t: 0.17, up: c, fore: c, glove: skin });
const short = (c: string, skin: string): Sleeve => ({ t: 0.165, up: c, fore: skin, glove: skin });
/** A belt and a plain shirt. */
const trunk = (r: Rig, c: string, l: Look, belt = tint(c, 0.72)) =>
  r.up(0.5, 0.1, 0.3, l.cloth).up(0.66, 0.07, 0.36, belt, 0, 0.08, 0).up(0.64, 0.56, 0.35, c, 0, 0.14, 0);
const collar = (r: Rig, c: string, z = -0.16) => {
  for (const s of [-1, 1])
    r.push()
      .move(s * 0.08, 0.67, z)
      .rz(s * 0.5)
      .box(0.14, 0.08, 0.05, c)
      .pop();
};

export const TOPS: readonly Top[] = [
  {
    name: 'hoodie',
    front: 0.19,
    rear: 0.24,
    sleeve: long,
    draw(r, c, l) {
      const dk = tint(c, 0.72);
      trunk(r, c, l);
      r.box(0.38, 0.16, 0.03, dk, 0, 0.26, -0.18).box(0.44, 0.14, 0.2, dk, 0, 0.7, 0.14);
      for (const s of [-1, 1]) r.box(0.02, 0.14, 0.02, cream, s * 0.06, 0.6, -0.185);
    },
  },
  {
    name: 'fishing vest',
    busy: true,
    front: 0.22,
    rear: 0.21,
    sleeve: long,
    draw(r, c, l) {
      trunk(r, c, l, tint(c, 0.6));
      r.up(0.6, 0.16, 0.03, KHAKI, 0, 0.52, 0.19).box(0.44, 0.05, 0.36, KHAKI, 0, 0.7, 0);
      for (const s of [-1, 1]) {
        r.up(0.15, 0.5, 0.04, KHAKI, s * 0.225, 0.18, -0.185);
        for (const y of [0.22, 0.46])
          r.up(0.12, 0.13, 0.03, tint(KHAKI, 0.86), s * 0.225, y, -0.212).box(
            0.125,
            0.03,
            0.035,
            tint(KHAKI, 0.7),
            s * 0.225,
            y + 0.12,
            -0.214,
          );
        r.box(0.05, 0.03, 0.03, s < 0 ? RED : TEAL, s * 0.22, 0.63, -0.215).box(
          0.02,
          0.06,
          0.02,
          s < 0 ? cream : yellow,
          s * 0.24,
          0.65,
          -0.217,
        );
      }
    },
  },
  {
    name: 'poncho',
    front: 0.235,
    rear: 0.235,
    sleeve: long,
    draw(r, c, l) {
      const dk = tint(c, 0.72);
      r.up(0.5, 0.2, 0.3, l.cloth);
      r.up(0.58, 0.08, 0.36, c, 0, 0.66, 0).up(0.7, 0.16, 0.42, c, 0, 0.52, 0).up(0.76, 0.32, 0.46, c, 0, 0.21, 0);
      r.up(0.765, 0.045, 0.466, cream, 0, 0.29, 0)
        .up(0.765, 0.03, 0.466, dk, 0, 0.36, 0)
        .up(0.705, 0.03, 0.426, dk, 0, 0.55, 0);
      for (let i = -3; i <= 3; i++) {
        for (const z of [-1, 1]) {
          r.up(0.05, 0.07, 0.03, i & 1 ? cream : dk, i * 0.105, 0.15, z * 0.21);
          if (i > -3)
            r.push()
              .move(i * 0.105 - 0.05, 0.445, z * 0.226)
              .rz(Q)
              .box(0.05, 0.05, 0.02, i & 1 ? yellow : cream)
              .pop();
        }
      }
      r.up(0.3, 0.07, 0.3, dk, 0, 0.7, 0);
    },
  },
  {
    name: 'flowered shirt',
    busy: true,
    front: 0.19,
    rear: 0.19,
    badge: 0.42,
    sleeve: short,
    draw(r, c, l) {
      trunk(r, c, l, c);
      r.box(0.14, 0.13, 0.02, l.skin, 0, 0.64, -0.172);
      collar(r, tint(c, 1.25), -0.17);
      for (const z of [-0.18, 0.18]) {
        for (const [x, y, k, i] of [
          [-0.23, 0.58, 0.15, 0],
          [0.24, 0.34, 0.16, 1],
          [-0.2, 0.24, 0.12, 1],
          [0.22, 0.61, 0.11, 0],
          [0.04, 0.2, 0.1, 0],
        ])
          flower(r, x * Math.sign(-z), y, z, k, i ? yellow : WHITE, i ? ORANGE : yellow);
      }
    },
  },
  {
    name: 'dungarees',
    front: 0.2,
    rear: 0.2,
    badge: 0.44,
    legs: 4,
    sleeve: (c, skin) => ({ t: 0.165, up: tint(c, 1.5), fore: skin, glove: skin }),
    draw(r, c, l) {
      const dk = tint(c, 0.72);
      const pale = tint(c, 1.5);
      r.up(0.54, 0.14, 0.34, c)
        .up(0.64, 0.5, 0.34, pale, 0, 0.2, 0)
        .up(0.66, 0.24, 0.36, c, 0, 0.1, 0)
        .up(0.42, 0.26, 0.03, c, 0, 0.34, -0.18)
        .up(0.3, 0.2, 0.03, c, 0, 0.34, 0.18);
      for (const y of [0.4, 0.52, 0.64]) r.up(0.645, 0.035, 0.345, c, 0, y, 0);
      for (const s of [-1, 1])
        r.box(0.08, 0.03, 0.37, c, s * 0.17, 0.71, 0)
          .up(0.08, 0.14, 0.03, c, s * 0.17, 0.57, -0.178)
          .up(0.08, 0.2, 0.03, c, s * 0.15, 0.52, 0.178)
          .box(0.05, 0.05, 0.02, GOLD, s * 0.16, 0.56, -0.2);
      r.up(0.26, 0.1, 0.02, dk, 0, 0.22, -0.186)
        .box(0.02, 0.12, 0.02, yellow, 0.06, 0.32, -0.196)
        .box(0.02, 0.1, 0.02, RED, 0.02, 0.32, -0.196);
    },
  },
  {
    name: 'ranger’s shirt',
    busy: true,
    front: 0.2,
    rear: 0.19,
    badge: 0.34,
    sleeve: long,
    draw(r, c, l) {
      const dk = tint(c, 0.76);
      trunk(r, c, l, tint(c, 0.55));
      r.box(0.09, 0.07, 0.02, GOLD, 0, 0.115, -0.186);
      collar(r, dk, -0.17);
      r.up(0.05, 0.3, 0.02, dk, 0, 0.36, -0.18).box(0.07, 0.06, 0.03, dk, 0, 0.65, -0.18);
      for (const s of [-1, 1])
        r.up(0.17, 0.15, 0.02, dk, s * 0.18, 0.41, -0.178)
          .box(0.175, 0.045, 0.03, tint(c, 1.18), s * 0.18, 0.555, -0.178)
          .box(0.15, 0.03, 0.12, dk, s * 0.26, 0.712, 0);
      r.push().move(-0.18, 0.6, -0.19).box(0.09, 0.05, 0.02, GOLD).rz(Q).box(0.065, 0.065, 0.02, GOLD).pop();
    },
  },
  {
    name: 'puffer jacket',
    front: 0.225,
    rear: 0.225,
    badge: 0.46,
    sleeve: (c, skin) => ({ t: 0.2, up: c, fore: tint(c, 1.14), pad: tint(c, 0.8), glove: skin }),
    draw(r, c, l) {
      const dk = tint(c, 0.72);
      r.up(0.5, 0.1, 0.3, l.cloth);
      r.up(0.6, 0.6, 0.38, dk, 0, 0.09, 0);
      for (let i = 0; i < 4; i++)
        r.up(i === 3 ? 0.66 : 0.7, 0.125, 0.43, i & 1 ? tint(c, 1.14) : c, 0, 0.1 + i * 0.148, 0);
      r.up(0.4, 0.1, 0.36, dk, 0, 0.67, 0.02)
        .box(0.03, 0.6, 0.02, cream, 0, 0.4, -0.218)
        .box(0.05, 0.05, 0.03, yellow, 0, 0.66, -0.222);
    },
  },
  {
    name: 'striped jumper',
    busy: true,
    front: 0.19,
    rear: 0.19,
    sleeve: (c, skin) => ({ t: 0.17, up: c, fore: c, pad: cream, glove: skin }),
    draw(r, c, l) {
      trunk(r, c, l);
      for (const y of [0.2, 0.34, 0.48]) r.up(0.65, 0.055, 0.36, cream, 0, y, 0);
      r.up(0.36, 0.05, 0.32, cream, 0, 0.69, 0);
    },
  },
  {
    name: 'raincoat',
    front: 0.22,
    rear: 0.26,
    badge: 0.5,
    legs: 3,
    sleeve: (c, skin) => ({ t: 0.185, up: c, fore: c, pad: tint(c, 0.82), glove: skin }),
    draw(r, c, l) {
      const dk = tint(c, 0.76);
      r.up(0.5, 0.1, 0.3, l.cloth);
      r.up(0.66, 0.4, 0.38, c, 0, 0.32, 0)
        .up(0.7, 0.32, 0.42, c, 0, 0.02, 0)
        .up(0.71, 0.04, 0.43, dk, 0, 0.02, 0)
        .up(0.04, 0.68, 0.02, dk, 0.05, 0.02, -0.212);
      r.box(0.46, 0.18, 0.18, c, 0, 0.68, 0.17).box(0.36, 0.1, 0.1, dk, 0, 0.75, 0.12);
      for (const y of [0.3, 0.44, 0.58])
        r.box(0.13, 0.035, 0.03, cream, 0.03, y, -0.212).box(0.03, 0.05, 0.035, HIDE, -0.04, y, -0.214);
      for (const s of [-1, 1]) r.box(0.16, 0.05, 0.03, dk, s * 0.21, 0.22, -0.214);
    },
  },
  {
    name: 'checked shirt',
    busy: true,
    front: 0.195,
    rear: 0.19,
    badge: 0.44,
    sleeve: (c, skin) => ({ t: 0.17, up: c, fore: c, pad: tint(c, 0.66), glove: skin }),
    draw(r, c, l) {
      const dk = tint(c, 0.66);
      const lo = tint(c, 0.84);
      trunk(r, c, l, tint(c, 0.55));
      for (const y of [0.24, 0.42, 0.6]) r.up(0.645, 0.06, 0.354, dk, 0, y, 0);
      for (const x of [-0.22, 0.22]) r.up(0.06, 0.55, 0.358, lo, x, 0.145, 0);
      r.up(0.65, 0.55, 0.06, lo, 0, 0.144, 0).up(0.05, 0.54, 0.02, tint(c, 1.2), 0, 0.15, -0.178);
      buttons(r, cream, -0.188);
      collar(r, dk, -0.17);
    },
  },
  {
    name: 'waistcoat',
    busy: true,
    front: 0.21,
    rear: 0.21,
    badge: 0.42,
    sleeve: long,
    draw(r, c, l) {
      trunk(r, c, l, ink);
      r.box(0.12, 0.08, 0.02, GOLD, 0, 0.115, -0.19);
      collar(r, tint(c, 0.76), -0.17);
      r.up(0.6, 0.16, 0.03, HIDE, 0, 0.52, 0.185);
      for (const s of [-1, 1])
        r.up(0.14, 0.44, 0.03, HIDE, s * 0.225, 0.2, -0.185)
          .up(0.09, 0.12, 0.03, HIDE, s * 0.25, 0.58, -0.185)
          .box(0.09, 0.02, 0.02, GOLD, s * 0.22, 0.32, -0.202)
          .box(0.1, 0.03, 0.37, HIDE, s * 0.25, 0.71, 0);
      r.push().move(0.22, 0.5, -0.205).box(0.09, 0.05, 0.02, GOLD).rz(Q).box(0.06, 0.06, 0.02, GOLD).pop();
    },
  },
  {
    name: 'patterned jumper',
    busy: true,
    front: 0.19,
    rear: 0.19,
    badge: 0.56,
    sleeve: (c, skin) => ({ t: 0.18, up: c, fore: tint(c, 0.78), pad: cream, glove: skin }),
    draw(r, c, l) {
      const dk = tint(c, 0.7);
      trunk(r, c, l);
      r.up(0.645, 0.15, 0.354, dk, 0, 0.27, 0).up(0.4, 0.08, 0.34, dk, 0, 0.68, 0);
      for (const y of [0.25, 0.42]) r.up(0.65, 0.022, 0.36, cream, 0, y, 0);
      // Snowflakes round the middle.
      for (const z of [-0.18, 0.18]) {
        for (const x of [-0.24, -0.08, 0.08, 0.24])
          r.push()
            .move(x, 0.345, z)
            .box(0.1, 0.025, 0.02, cream)
            .box(0.025, 0.1, 0.02, cream)
            .rz(Q)
            .box(0.075, 0.02, 0.02, cream)
            .box(0.02, 0.075, 0.02, cream)
            .pop();
      }
    },
  },
  {
    name: 'team jacket',
    front: 0.2,
    rear: 0.2,
    badge: 0.5,
    sleeve: (c, skin) => ({ t: 0.18, up: tint(c, 1.32), fore: tint(c, 1.32), pad: c, glove: skin }),
    draw(r, c, l) {
      trunk(r, c, l, cream);
      r.up(0.65, 0.025, 0.365, c, 0, 0.105, 0)
        .up(0.45, 0.06, 0.34, cream, 0, 0.69, 0)
        .up(0.03, 0.5, 0.02, tint(c, 0.7), 0, 0.17, -0.178);
      buttons(r, cream, -0.188);
      // A letter on the chest, and a stripe down each shoulder.
      r.push().move(-0.19, 0.5, -0.184);
      for (const y of [-0.07, 0, 0.07]) r.box(0.13, 0.035, 0.02, yellow, 0, y, 0);
      r.box(0.035, 0.06, 0.02, yellow, -0.05, 0.035, 0).box(0.035, 0.06, 0.02, yellow, 0.05, -0.035, 0).pop();
      for (const s of [-1, 1]) r.box(0.03, 0.02, 0.36, cream, s * 0.28, 0.705, 0);
    },
  },
  {
    name: 'life jacket',
    front: 0.24,
    rear: 0.24,
    badge: 0.5,
    sleeve: long,
    draw(r, c, l) {
      const hi = tint(c, 1.22);
      trunk(r, tint(c, 0.8), l);
      r.up(0.6, 0.44, 0.05, hi, 0, 0.22, 0.2);
      for (const s of [-1, 1])
        r.up(0.24, 0.48, 0.09, hi, s * 0.15, 0.2, -0.185)
          .box(0.14, 0.07, 0.42, hi, s * 0.19, 0.71, 0)
          .up(0.05, 0.36, 0.38, hi, s * 0.315, 0.22, 0);
      for (const y of [0.29, 0.43])
        r.up(0.7, 0.035, 0.475, ink, 0, y, 0).box(0.1, 0.06, 0.02, yellow, 0, y + 0.018, -0.242);
      r.up(0.1, 0.05, 0.02, cream, -0.17, 0.6, -0.236).up(0.1, 0.05, 0.02, cream, 0.17, 0.6, -0.236);
    },
  },
  {
    name: 'explorer’s jacket',
    front: 0.21,
    rear: 0.2,
    badge: 0.5,
    sleeve: (c, skin) => ({ t: 0.175, up: c, fore: c, pad: HIDE, glove: skin }),
    draw(r, c, l) {
      const dk = tint(c, 0.78);
      r.up(0.5, 0.1, 0.3, l.cloth);
      r.up(0.64, 0.56, 0.35, c, 0, 0.14, 0)
        .up(0.68, 0.18, 0.39, c, 0, 0.02, 0)
        .up(0.665, 0.06, 0.375, HIDE, 0, 0.2, 0)
        .box(0.09, 0.08, 0.02, GOLD, 0, 0.23, -0.196);
      collar(r, dk, -0.17);
      for (const s of [-1, 1])
        r.up(0.17, 0.14, 0.03, dk, s * 0.18, 0.4, -0.182)
          .box(0.175, 0.04, 0.035, tint(c, 1.18), s * 0.18, 0.535, -0.184)
          .up(0.18, 0.12, 0.03, dk, s * 0.19, 0.05, -0.2)
          .box(0.14, 0.03, 0.12, HIDE, s * 0.27, 0.712, 0);
      // A map in one of the pockets.
      r.push()
        .move(0.19, 0.6, -0.185)
        .rz(-0.2)
        .box(0.1, 0.12, 0.02, cream)
        .box(0.02, 0.12, 0.022, RED, 0.02, 0, 0)
        .pop();
    },
  },
  {
    name: 'football shirt',
    busy: true,
    front: 0.19,
    rear: 0.19,
    badge: 0.6,
    sleeve: short,
    draw(r, c, l) {
      trunk(r, c, l, c);
      r.up(0.34, 0.05, 0.32, cream, 0, 0.69, 0);
      for (const s of [-1, 1]) r.up(0.02, 0.5, 0.12, cream, s * 0.322, 0.14, 0);
      // An eight, front and back.
      for (const z of [-0.18, 0.18]) {
        for (const y of [0.2, 0.32, 0.44]) r.box(0.2, 0.05, 0.02, cream, 0, y, z);
        for (const s of [-1, 1]) r.box(0.05, 0.27, 0.02, cream, s * 0.085, 0.32, z);
      }
    },
  },
  {
    name: 'scout’s shirt',
    busy: true,
    front: 0.205,
    rear: 0.19,
    badge: 0.32,
    sleeve: long,
    draw(r, c, l) {
      trunk(r, c, l, HIDE);
      r.push().move(0, 0.43, 0).rz(0.72).box(0.12, 0.78, 0.37, cream);
      for (const [i, s] of [RED, TEAL, yellow, BLUE, ORANGE].entries())
        r.box(0.07, 0.07, 0.02, s, 0, 0.26 - i * 0.12, -0.19).box(0.03, 0.03, 0.025, cream, 0, 0.26 - i * 0.12, -0.19);
      r.pop();
      r.box(0.4, 0.06, 0.36, yellow, 0, 0.7, 0)
        .push()
        .move(0, 0.63, -0.185)
        .rz(Q)
        .box(0.12, 0.12, 0.03, yellow)
        .pop()
        .box(0.05, 0.05, 0.05, HIDE, 0, 0.6, -0.195);
    },
  },
];
