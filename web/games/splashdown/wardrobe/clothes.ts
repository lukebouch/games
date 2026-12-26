// What people wear under their hats, out of boxes: tops, legs, what is on their backs and round their necks, and faces
// and hair of their own. Most of anyone is always in their own colour, as that says whose side they are on.
import type { Rig } from '../../../kit/three/rig.ts';
import { C, STEEL, tint } from '../../../engine/look.ts';
import { GOLD } from '../screen/look.ts';
import { badge, type Outfit, type Sleeve } from '../screen/models.ts';
import { hatOf } from './hats.ts';

const { ink, cream, yellow, lens } = C;
const RED = '#f0503c';
const BLUE = '#2f7de0';
const TEAL = '#12b5b0';
const ORANGE = '#ff8a1f';
const PINK = '#ff8ab5';
const HIDE = '#7a4526';
const TAN = '#b98a52';
const KHAKI = '#c9ad76';
const WHITE = '#fffaf0';
const FUR = '#a8703f';
const WICKER = '#c99a55';
const Q = Math.PI / 4;

/** Someone's whole look. Each number is a place in the list of its name below. */
export type Look = {
  hat: number;
  top: number;
  legs: number;
  back: number;
  front: number;
  face: number;
  hair: number;
  skin: string;
  mane: string;
  /** Their shorts or trousers, or empty for a dark shade of their own colour. */ cloth: string;
  /** What their bag is made of. */ bag: string;
};
/** What changes about it from one frame to the next. */
export type State = {
  /** A time in seconds, for whatever turns. */ t: number;
  /** Their hat has come off. */ bare: boolean;
  /** Something else has the place on their back, or covers their front. */ laden: boolean;
  covered: boolean;
};

export const SKINS = ['#eab98d', '#f3cda6', '#d79c6c', '#b57a4c', '#8d5a38', '#6b432b'];
export const MANES = ['#5a3b28', '#2b2430', '#b5803f', '#e2b659', '#b4502a', '#9a94a0'];
export const CLOTHS = ['#3b465c', '#b99a63', '#55698c', '#74543a', '#7d8496', '#8a4f4a'];
export const BAGS = [ink, '#8a5a34', '#46586f', '#b0803f', '#6b6f7d', '#a08d6b'];

// ---- Tops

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
const buttons = (r: Rig, c: string, z: number, n = 4) => {
  for (let i = 0; i < n; i++) r.box(0.03, 0.03, 0.02, c, 0, 0.22 + i * 0.12, z);
};
const flower = (r: Rig, x: number, y: number, z: number, k: number, c: string, mid: string) =>
  r
    .box(k, k * 0.42, 0.02, c, x, y, z)
    .box(k * 0.42, k, 0.02, c, x, y, z)
    .box(k * 0.36, k * 0.36, 0.028, mid, x, y, z);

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

// ---- Legs, each drawn about its own joint: hip, knee and ankle

type Legs = {
  thigh(r: Rig, c: string, l: Look, s: number): void;
  shin(r: Rig, c: string, l: Look): void;
  foot(r: Rig, c: string, l: Look): void;
};
const trainer = (r: Rig, c: string) => {
  r.box(0.23, 0.12, 0.33, c, 0, -0.31, -0.05)
    .box(0.24, 0.05, 0.34, cream, 0, -0.375, -0.05)
    .box(0.12, 0.02, 0.1, cream, 0, -0.25, -0.1);
};
const boot = (r: Rig, c: string) => {
  r.box(0.22, 0.17, 0.22, c, 0, -0.25, 0.01)
    .box(0.23, 0.11, 0.34, c, 0, -0.315, -0.05)
    .box(0.25, 0.05, 0.36, ink, 0, -0.38, -0.05)
    .box(0.14, 0.03, 0.03, yellow, 0, -0.24, -0.11);
};
const shorts = (r: Rig, l: Look, h = 0.3) =>
  r.box(0.18, 0.4, 0.18, l.skin, 0, -0.16, 0).box(0.22, h, 0.22, l.cloth, 0, 0.05 - h / 2, 0);
export const LEGS: readonly Legs[] = [
  // Shorts, socks and trainers.
  {
    thigh: (r, _c, l) => {
      shorts(r, l);
    },
    shin: (r, _c, l) => {
      r.box(0.16, 0.36, 0.16, l.skin, 0, -0.14, 0).box(0.17, 0.1, 0.17, cream, 0, -0.24, 0);
    },
    foot: (r, c) => trainer(r, c),
  },
  // Trousers with a broad stripe, turned up over boots of their colour.
  {
    thigh: (r, c, l, s) => {
      r.box(0.21, 0.42, 0.21, l.cloth, 0, -0.15, 0).box(0.03, 0.42, 0.13, c, s * 0.095, -0.15, 0);
    },
    shin: (r, c, l) => {
      r.box(0.19, 0.32, 0.19, l.cloth, 0, -0.1, 0).box(0.21, 0.09, 0.21, c, 0, -0.22, 0);
    },
    foot: (r, c) => boot(r, c),
  },
  // Hiking socks up to the knee, in their colour, and boots.
  {
    thigh: (r, _c, l) => {
      shorts(r, l, 0.33);
    },
    shin: (r, c, l) => {
      r.box(0.16, 0.36, 0.16, l.skin, 0, -0.14, 0)
        .box(0.18, 0.28, 0.18, c, 0, -0.17, 0)
        .box(0.19, 0.05, 0.19, cream, 0, -0.06, 0)
        .box(0.185, 0.03, 0.185, cream, 0, -0.14, 0);
    },
    foot: (r, c) => boot(r, tint(c, 0.72)),
  },
  // Wellies, in their colour.
  {
    thigh: (r, _c, l) => {
      shorts(r, l, 0.28);
    },
    shin: (r, c, l) => {
      r.box(0.16, 0.36, 0.16, l.skin, 0, -0.14, 0)
        .box(0.21, 0.24, 0.22, c, 0, -0.2, 0)
        .box(0.22, 0.04, 0.23, cream, 0, -0.09, 0);
    },
    foot: (r, c) => {
      r.box(0.23, 0.15, 0.35, c, 0, -0.3, -0.05).box(0.24, 0.05, 0.36, cream, 0, -0.38, -0.05);
    },
  },
  // The legs of the dungarees.
  {
    thigh: (r, c) => {
      r.box(0.22, 0.42, 0.22, c, 0, -0.15, 0);
    },
    shin: (r, c, l) => {
      r.box(0.16, 0.36, 0.16, l.skin, 0, -0.14, 0)
        .box(0.2, 0.2, 0.2, c, 0, -0.06, 0)
        .box(0.21, 0.06, 0.21, cream, 0, -0.17, 0)
        .box(0.12, 0.1, 0.02, yellow, 0, 0.0, -0.105);
    },
    foot: r => boot(r, HIDE),
  },
  // Joggers in their colour, with a stripe.
  {
    thigh: (r, c, _l, s) => {
      r.box(0.21, 0.42, 0.21, tint(c, 0.78), 0, -0.15, 0).box(0.02, 0.42, 0.06, cream, s * 0.1, -0.15, 0);
    },
    shin: (r, c) => {
      r.box(0.19, 0.34, 0.19, tint(c, 0.78), 0, -0.12, 0);
    },
    foot: (r, c) => trainer(r, tint(c, 1.2)),
  },
  // Rolled up over bare feet, in sandals.
  {
    thigh: (r, _c, l) => {
      r.box(0.21, 0.42, 0.21, l.cloth, 0, -0.15, 0);
    },
    shin: (r, c, l) => {
      r.box(0.15, 0.36, 0.15, l.skin, 0, -0.14, 0)
        .box(0.19, 0.12, 0.19, l.cloth, 0, 0, 0)
        .box(0.21, 0.08, 0.21, c, 0, -0.07, 0);
    },
    foot: (r, c, l) => {
      r.box(0.16, 0.12, 0.16, l.skin, 0, -0.26, 0)
        .box(0.2, 0.08, 0.3, l.skin, 0, -0.325, -0.05)
        .box(0.23, 0.04, 0.34, HIDE, 0, -0.38, -0.05)
        .box(0.215, 0.085, 0.07, c, 0, -0.32, -0.12)
        .box(0.215, 0.05, 0.06, c, 0, -0.29, 0.03);
    },
  },
];

// ---- On their backs. Each is drawn with the rig at the back of what they have on, and `at` is where the badge goes on
// it.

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

// ---- Round their necks and middles. Each is drawn with the rig at the front of what they have on.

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

// ---- Faces, on a head whose front is at -0.21, and hair

type Face = (r: Rig, c: string, l: Look) => void;
const eyes = (r: Rig, l: Look, y = 0.24) => {
  for (const s of [-1, 1])
    r.box(0.055, 0.075, 0.02, ink, s * 0.1, y, -0.212)
      .box(0.02, 0.025, 0.022, WHITE, s * 0.1 - 0.012, y + 0.018, -0.214)
      .box(0.1, 0.025, 0.02, l.mane, s * 0.1, y + 0.075, -0.214);
};
const smile = (r: Rig, l: Look, w = 0.13) => {
  const m = tint(l.skin, 0.55);
  r.box(w, 0.025, 0.02, m, 0, 0.115, -0.212);
  for (const s of [-1, 1]) r.box(0.025, 0.03, 0.02, m, (s * w) / 2, 0.135, -0.212);
};
const nose = (r: Rig, l: Look, c = tint(l.skin, 0.88)) => r.box(0.06, 0.07, 0.04, c, 0, 0.185, -0.22);
const goggles = (r: Rig, strap: string) =>
  r
    .box(0.465, 0.07, 0.465, strap, 0, 0.26, 0.005)
    .box(0.43, 0.15, 0.08, ink, 0, 0.26, -0.2)
    .box(0.16, 0.1, 0.03, lens, -0.1, 0.26, -0.245)
    .box(0.16, 0.1, 0.03, lens, 0.1, 0.26, -0.245);
export const FACES: readonly Face[] = [
  (r, c) => {
    const dk = tint(c, 0.72);
    r.box(0.44, 0.17, 0.3, dk, 0, 0.105, -0.08).box(0.12, 0.12, 0.06, dk, 0.06, 0.1, 0.23);
    goggles(r, ink);
  },
  (r, c, l) => {
    goggles(r, c);
    nose(r, l);
    smile(r, l, 0.16);
    r.box(0.1, 0.02, 0.022, WHITE, 0, 0.128, -0.213);
  },
  (r, _c, l) => {
    eyes(r, l);
    nose(r, l);
    smile(r, l);
    for (const [x, y] of [
      [-0.15, 0.17],
      [-0.11, 0.155],
      [0.15, 0.17],
      [0.11, 0.155],
    ])
      r.box(0.02, 0.02, 0.015, tint(l.skin, 0.7), x, y, -0.21);
  },
  // Sunglasses.
  (r, c, l) => {
    nose(r, l);
    smile(r, l, 0.1);
    r.box(0.43, 0.04, 0.3, ink, 0, 0.275, -0.07);
    for (const s of [-1, 1])
      r.box(0.16, 0.1, 0.03, ink, s * 0.1, 0.245, -0.22)
        .box(0.12, 0.06, 0.02, tint(c, 0.8), s * 0.1, 0.245, -0.23)
        .box(0.04, 0.02, 0.02, WHITE, s * 0.1 - 0.03, 0.262, -0.233);
  },
  // Round spectacles.
  (r, _c, l) => {
    eyes(r, l);
    nose(r, l);
    smile(r, l);
    for (const s of [-1, 1]) {
      for (const e of [-1, 1])
        r.box(0.12, 0.02, 0.02, GOLD, s * 0.1, 0.24 + e * 0.065, -0.226).box(
          0.02,
          0.12,
          0.02,
          GOLD,
          s * 0.1 + e * 0.065,
          0.24,
          -0.226,
        );
      r.box(0.015, 0.02, 0.24, GOLD, s * 0.214, 0.26, -0.1);
    }
    r.box(0.06, 0.02, 0.02, GOLD, 0, 0.25, -0.228);
  },
  // A big moustache.
  (r, _c, l) => {
    eyes(r, l);
    nose(r, l);
    for (const s of [-1, 1])
      r.push()
        .move(s * 0.075, 0.125, -0.23)
        .rz(-s * 0.3)
        .box(0.15, 0.06, 0.05, l.mane)
        .pop();
  },
  // A beard.
  (r, _c, l) => {
    eyes(r, l);
    nose(r, l);
    r.box(0.45, 0.15, 0.24, l.mane, 0, 0.09, -0.1)
      .box(0.34, 0.12, 0.08, l.mane, 0, 0.0, -0.18)
      .box(0.12, 0.03, 0.02, tint(l.skin, 0.6), 0, 0.12, -0.222);
    for (const s of [-1, 1]) r.box(0.03, 0.16, 0.1, l.mane, s * 0.212, 0.22, -0.02);
  },
  // Sun cream across the nose and cheeks.
  (r, _c, l) => {
    eyes(r, l);
    nose(r, l, WHITE);
    smile(r, l);
    for (const s of [-1, 1])
      r.push()
        .move(s * 0.13, 0.175, -0.212)
        .rz(s * 0.15)
        .box(0.09, 0.03, 0.02, WHITE)
        .pop();
  },
];

type Hair = {
  /** Cropped so close that a hat perched on top sits lower. */ low?: true;
  /** What shows below any hat. */ under(r: Rig, m: string, c: string): void;
  /** On top, with an open hat or none. */ over(r: Rig, m: string): void;
};
const nape = (r: Rig, m: string) => r.box(0.44, 0.1, 0.2, m, 0, 0.36, 0.12);
const fringe = (r: Rig, m: string) => r.box(0.3, 0.05, 0.04, m, 0, 0.375, -0.205);
const mop = (r: Rig, m: string, h = 0.1) =>
  r.up(0.455, h, 0.455, m, 0, 0.4, 0).up(0.35, 0.03, 0.35, tint(m, 1.12), 0.02, 0.4 + h, 0.02);
export const HAIRS: readonly Hair[] = [
  {
    under(r, m) {
      nape(r, m);
      fringe(r, m);
      r.box(0.45, 0.16, 0.08, m, 0, 0.28, 0.185);
    },
    over(r, m) {
      mop(r, m);
      r.box(0.18, 0.06, 0.08, m, 0.08, 0.44, -0.23);
    },
  },
  // Long, down to the shoulders.
  {
    under(r, m) {
      nape(r, m);
      fringe(r, m);
      r.box(0.47, 0.42, 0.12, m, 0, 0.19, 0.19);
      for (const s of [-1, 1]) r.box(0.05, 0.36, 0.2, m, s * 0.225, 0.22, 0.08);
    },
    over: (r, m) => {
      mop(r, m);
    },
  },
  // A ponytail.
  {
    under(r, m, c) {
      nape(r, m);
      fringe(r, m);
      r.box(0.45, 0.14, 0.1, m, 0, 0.3, 0.18)
        .push()
        .move(0, 0.32, 0.26)
        .rx(0.35)
        .box(0.08, 0.08, 0.07, c)
        .box(0.13, 0.28, 0.1, m, 0, -0.17, 0.02)
        .pop();
    },
    over: (r, m) => {
      mop(r, m, 0.085);
    },
  },
  // A bun.
  {
    under(r, m, c) {
      nape(r, m);
      fringe(r, m);
      r.box(0.45, 0.12, 0.1, m, 0, 0.31, 0.18)
        .box(0.17, 0.14, 0.12, m, 0, 0.27, 0.28)
        .box(0.13, 0.17, 0.12, m, 0, 0.27, 0.28)
        .box(0.1, 0.1, 0.05, c, 0, 0.27, 0.235);
    },
    over: (r, m) => {
      mop(r, m, 0.085);
    },
  },
  // Curls.
  {
    under(r, m) {
      for (const [x, y, z] of [
        [-0.21, 0.32, 0.1],
        [0.21, 0.32, 0.1],
        [-0.22, 0.22, 0.16],
        [0.22, 0.22, 0.16],
        [-0.1, 0.24, 0.23],
        [0.1, 0.24, 0.23],
        [0, 0.34, 0.22],
        [-0.21, 0.36, -0.06],
        [0.21, 0.36, -0.06],
      ])
        r.box(0.13, 0.13, 0.13, ((x + y) * 50) & 1 ? m : tint(m, 1.12), x, y, z);
      r.box(0.42, 0.06, 0.05, m, 0, 0.38, -0.2);
    },
    over(r, m) {
      for (const [x, z] of [
        [-0.14, -0.14],
        [0.02, -0.17],
        [0.16, -0.12],
        [-0.16, 0.03],
        [0, 0.01],
        [0.15, 0.05],
        [-0.1, 0.17],
        [0.09, 0.18],
      ])
        r.box(0.18, 0.15, 0.18, x > 0 ? m : tint(m, 1.12), x, 0.46 + (z + 0.2) * 0.06, z);
    },
  },
  // Two plaits.
  {
    under(r, m, c) {
      nape(r, m);
      fringe(r, m);
      r.box(0.45, 0.2, 0.08, m, 0, 0.26, 0.19);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++)
          r.box(0.09 - (i & 1) * 0.015, 0.08, 0.09, i & 1 ? tint(m, 1.12) : m, s * 0.24, 0.24 - i * 0.075, 0.02);
        r.box(0.1, 0.035, 0.1, c, s * 0.24, -0.035, 0.02).box(0.07, 0.06, 0.07, m, s * 0.24, -0.075, 0.02);
      }
    },
    over: (r, m) => {
      mop(r, m, 0.085);
    },
  },
  // Cropped close.
  {
    low: true,
    under(r, m) {
      r.box(0.43, 0.1, 0.12, m, 0, 0.36, 0.156);
    },
    over(r, m) {
      r.up(0.43, 0.02, 0.43, m, 0, 0.42, 0);
    },
  },
];

/** The whole of it as the engine's figures wear it. `s` is read each time it is drawn. */
export function dressed(l: Look, s: State): Outfit {
  const top = TOPS[l.top];
  const legs = LEGS[top.legs ?? l.legs];
  const shade = top.busy || !l.cloth;
  const back = BACKS[l.back];
  const front = FRONTS[l.front];
  const face = FACES[l.face];
  const hair = HAIRS[l.hair];
  const hat = hatOf(l.hat);
  const deep = top.front + top.rear;
  let was = '';
  let on = l;
  /** The look as it is in their colour. */
  const tinted = (c: string) => {
    if (shade && c !== was) {
      was = c;
      on = { ...l, cloth: tint(c, 0.6) };
    }
    return on;
  };
  return {
    eyes: 0.25,
    chest: -top.front - 0.02,
    face: -0.28,
    thigh: (r, c, e) => legs.thigh(r, c, tinted(c), e),
    shin: (r, c) => legs.shin(r, c, tinted(c)),
    foot: (r, c) => legs.foot(r, c, l),
    torso(r, c, team) {
      top.draw(r, c, tinted(c));
      badge(r, team, 0.17, 0, top.badge ?? 0.48, 0.005 - top.front);
      if (s.laden) {
        badge(r, team, 0.2, 0, 0.48, top.rear - 0.005);
      } else {
        r.push().move(0, 0, top.rear);
        back.draw(r, c, l);
        badge(r, team, 0.15, 0, back.at[0], back.at[1]);
        r.pop();
        if (back.straps === 2) {
          for (const e of [-1, 1]) r.box(0.07, 0.3, deep + 0.02, l.bag, e * 0.2, 0.575, (top.rear - top.front) / 2);
        } else if (back.straps === 1)
          r.push()
            .move(0, 0.42, (top.rear - top.front) / 2)
            .rz(0.68)
            .box(0.06, 0.84, deep + 0.02, HIDE)
            .pop();
      }
      if (!s.covered) {
        r.push().move(0, 0, -top.front);
        front.draw(r, c, deep);
        r.pop();
      }
    },
    sleeve: c => top.sleeve(c, l.skin),
    head(r, c) {
      r.up(0.2, 0.1, 0.2, l.skin, 0, -0.05, 0).up(0.42, 0.4, 0.42, l.skin, 0, 0.03, 0);
      face(r, c, l);
      const open = s.bare || hat.open;
      if (s.bare || !hat.hood) hair.under(r, l.mane, c);
      if (open) hair.over(r, l.mane);
      if (!s.bare) {
        r.push().move(0, hat.perched && hair.low ? 0.33 : 0.41, 0);
        hat.draw(r, c, s.t);
        r.pop();
      }
    },
  };
}
