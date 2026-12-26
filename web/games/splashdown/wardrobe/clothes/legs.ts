// Shorts, trousers and shoes, each drawn about its own joint: hip, knee and ankle.
import type { Rig } from '../../../../kit/three/rig.ts';
import { C, tint } from '../../../../engine/look.ts';
import type { Look } from '../look.ts';
import { HIDE } from './cloth.ts';

const { ink, cream, yellow } = C;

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
