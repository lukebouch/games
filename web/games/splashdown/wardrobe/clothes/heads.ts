// Faces, on a head whose front is at -0.21, and hair.
import type { Rig } from '../../../../kit/three/rig.ts';
import { C, tint } from '../../../../engine/look.ts';
import { GOLD } from '../../screen/look.ts';
import type { Look } from '../look.ts';
import { WHITE } from './cloth.ts';

const { ink, lens } = C;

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
