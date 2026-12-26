// What a paintball fighter wears, by their rank.
import { HOODIE, badge, type Outfit } from '../../engine/screen/figure/clothes.ts';
import { C, STEEL, tint } from '../../engine/look.ts';

const { ink, cream, yellow, skin, pants, shoe, lens } = C;
const SOLE = '#d9d2bd';
/** How much darker the trimmings are than what they are on. */
const TRIM = 0.72;

/** In the order of OUTFIT_NAMES. */
export const OUTFITS: readonly Outfit[] = [
  HOODIE,
  {
    // A tournament player: jersey, mask and goggles under a cap, pads at the knees and elbows, and a pack of paint pods
    // on the back.
    eyes: 0.27,
    face: -0.3,
    thigh(r, c, s) {
      r.box(0.2, 0.4, 0.2, pants, 0, -0.16, 0).box(0.02, 0.34, 0.08, c, s * 0.105, -0.16, 0);
    },
    shin(r, c) {
      r.box(0.18, 0.36, 0.18, pants, 0, -0.14, 0).box(0.2, 0.15, 0.07, ink, 0, 0, -0.09);
    },
    foot(r) {
      r.box(0.2, 0.1, 0.2, shoe, 0, -0.24, 0)
        .box(0.24, 0.11, 0.34, shoe, 0, -0.315, -0.05)
        .box(0.25, 0.04, 0.35, SOLE, 0, -0.38, -0.05);
    },
    torso(r, c, team) {
      const trim = tint(c, TRIM);
      const pod = tint(c, 1.3);
      r.up(0.52, 0.12, 0.32, ink);
      r.up(0.55, 0.22, 0.3, c, 0, 0.12, 0).up(0.68, 0.38, 0.36, c, 0, 0.32, 0);
      r.box(0.78, 0.07, 0.38, trim, 0, 0.69, 0).up(0.3, 0.05, 0.3, ink, 0, 0.7, 0);
      badge(r, team, 0.2, 0, 0.5, -0.172);
      badge(r, team, 0.22, 0, 0.53, 0.172);
      r.box(0.5, 0.18, 0.08, ink, 0, 0.2, 0.18);
      for (let i = -1; i < 2; i++) r.box(0.11, 0.24, 0.11, pod, i * 0.15, 0.25, 0.25);
      r.box(0.44, 0.04, 0.12, yellow, 0, 0.36, 0.25);
    },
    sleeve: c => ({ t: 0.16, up: c, fore: c, pad: ink, glove: cream }),
    head(r, c, team) {
      r.up(0.2, 0.1, 0.2, skin, 0, -0.05, 0).up(0.42, 0.4, 0.42, skin, 0, 0.03, 0);
      r.box(0.46, 0.08, 0.44, ink, 0, 0.27, 0)
        .box(0.46, 0.2, 0.1, ink, 0, 0.26, -0.2)
        .box(0.38, 0.12, 0.04, lens, 0, 0.27, -0.245);
      for (const s of [-1, 1]) r.box(0.06, 0.14, 0.2, c, s * 0.2, 0.1, -0.13);
      r.box(0.4, 0.16, 0.14, ink, 0, 0.1, -0.2)
        .box(0.24, 0.1, 0.06, ink, 0, 0.09, -0.29)
        .box(0.19, 0.06, 0.02, cream, 0, 0.09, -0.325);
      r.up(0.46, 0.13, 0.46, c, 0, 0.41, 0).up(0.4, 0.035, 0.2, c, 0, 0.41, -0.31);
      badge(r, team, 0.09, 0, 0.46, -0.235, 0.02);
    },
  },
  {
    // In armour: a helmet with a wide visor, chest plate and shoulder guards, shin guards and an air tank on the back.
    eyes: 0.26,
    chest: -0.25,
    thigh(r, c) {
      r.box(0.2, 0.4, 0.2, pants, 0, -0.16, 0).box(0.14, 0.2, 0.03, c, 0, -0.14, -0.1);
    },
    shin(r, c) {
      r.box(0.18, 0.36, 0.18, ink, 0, -0.14, 0)
        .box(0.16, 0.26, 0.05, c, 0, -0.15, -0.1)
        .box(0.21, 0.12, 0.09, c, 0, 0.01, -0.08);
    },
    foot(r, c) {
      r.box(0.21, 0.12, 0.21, ink, 0, -0.24, 0)
        .box(0.26, 0.13, 0.36, ink, 0, -0.325, -0.05)
        .box(0.27, 0.05, 0.12, c, 0, -0.33, -0.18);
    },
    torso(r, c, team) {
      r.up(0.54, 0.12, 0.34, ink);
      for (const s of [-1, 1]) r.box(0.14, 0.13, 0.06, pants, s * 0.16, 0.07, -0.19);
      r.up(0.54, 0.24, 0.3, c, 0, 0.1, 0).up(0.66, 0.38, 0.36, pants, 0, 0.32, 0);
      r.box(0.56, 0.34, 0.44, ink, 0, 0.5, 0);
      for (const s of [-1, 1]) r.box(0.28, 0.12, 0.42, c, s * 0.34, 0.69, 0);
      r.up(0.3, 0.06, 0.3, ink, 0, 0.7, 0);
      badge(r, team, 0.18, 0, 0.47, -0.222);
      badge(r, team, 0.16, -0.17, 0.56, 0.222);
      r.box(0.16, 0.4, 0.16, STEEL, 0.1, 0.42, 0.29)
        .box(0.17, 0.08, 0.17, c, 0.1, 0.5, 0.29)
        .box(0.07, 0.07, 0.07, yellow, 0.1, 0.65, 0.29);
    },
    sleeve: c => ({ t: 0.16, up: pants, fore: c, pad: ink, glove: ink }),
    head(r, c, team) {
      r.up(0.2, 0.1, 0.2, ink, 0, -0.05, 0).up(0.42, 0.2, 0.42, skin, 0, 0.03, 0);
      r.up(0.5, 0.36, 0.5, c, 0, 0.17, 0).box(0.08, 0.05, 0.5, cream, 0, 0.54, 0.01);
      r.box(0.46, 0.15, 0.06, lens, 0, 0.27, -0.235).box(0.52, 0.05, 0.1, ink, 0, 0.37, -0.23);
      for (const s of [-1, 1]) r.box(0.06, 0.2, 0.2, ink, s * 0.25, 0.22, 0.04);
      r.box(0.44, 0.18, 0.12, ink, 0, 0.1, -0.2).box(0.2, 0.1, 0.06, c, 0, 0.09, -0.28);
      badge(r, team, 0.1, 0, 0.45, -0.258, 0.02);
    },
  },
];
export const outfitOf = (n: number) => OUTFITS[n] ?? HOODIE;
