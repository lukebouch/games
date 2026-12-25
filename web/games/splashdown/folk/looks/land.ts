// Those who dig: the prospector and the farmer.
import type { Rig } from '../../../../kit/three/rig.ts';
import { tint } from '../../../../engine/look.ts';
import { HABIT, WORK } from '../act.ts';
import {
  HEAD,
  LB,
  LEAN,
  LIFT,
  LL,
  LO,
  NOD,
  RB,
  RL,
  RO,
  SIT,
  SWAY,
  TIP,
  TURN,
  face,
  lantern,
  type Look,
  type Pose,
} from '../doll.ts';
import { BRASS, INK, IRON, STEEL } from '../things.ts';
import { beat } from '../stances.ts';
import { brim, full, leg, upright } from './dress.ts';

const WOOD = '#8a5a34';

// ---- Gus Nugget
const JOHNS = '#b4544a';
const BIB = '#5a6472';
const SUN = '#c98d68';
const GINGER = '#b0632f';
const GINGER2 = '#c4783c';
const SLOUCH = '#7a6248';
export const gus: Look = {
  hip: 0.46,
  chest: 0.66,
  neck: 0.68,
  wide: 0.42,
  apart: 0.16,
  deep: 0.25,
  sleeve: JOHNS,
  cuff: tint(JOHNS, 0.8),
  hand: SUN,
  thick: 0.19,
  scarf: '#6c7f9a',
  leg: (r, p, s, hip) => {
    if (p.far > 1) {
      r.box(0.24, hip, 0.26, BIB, 0, -hip / 2, 0);
      return;
    }
    leg(r, hip, BIB, '#4b3527', 0.24, 0.2);
    if (!p.far && s > 0) r.box(0.15, 0.13, 0.03, '#9a7b55', 0, -0.17, -0.135);
  },
  trunk(r, p) {
    r.up(0.7, 0.68, 0.48, JOHNS).up(0.72, 0.3, 0.5, BIB);
    pack(r, p);
    if (p.far > 1) return;
    r.box(0.46, 0.3, 0.05, BIB, 0, 0.42, -0.235)
      .box(0.74, 0.08, 0.52, '#4b3527', 0, 0.02, 0)
      .box(0.13, 0.1, 0.03, BRASS, 0, 0.02, -0.27);
    if (p.far) return;
    for (const s of [-1, 1])
      r.box(0.08, 0.4, 0.03, BIB, s * 0.19, 0.58, -0.24).box(0.05, 0.05, 0.04, BRASS, s * 0.19, 0.5, -0.255);
    r.box(0.18, 0.14, 0.03, '#9a7b55', 0.13, 0.32, -0.265).box(0.1, 0.12, 0.09, '#a98a5b', -0.38, -0.04, -0.12);
  },
  head(r, p) {
    r.up(0.5, 0.46, 0.46, SUN, 0, 0.02, 0);
    if (p.far < 2) r.up(0.56, 0.3, 0.34, GINGER, 0, 0.06, 0.1);
    face(r, p, { skin: SUN, at: 0.31, front: 0.235, brow: GINGER, nose: '#c26a4d', snout: 0.14, mouth: null });
    // It has its own weather.
    r.box(0.66, 0.24, 0.26, GINGER, 0, 0.08, -0.16)
      .box(0.72, 0.26, 0.26, GINGER, 0, -0.14, -0.2)
      .box(0.56, 0.24, 0.24, GINGER, 0, -0.36, -0.22);
    if (p.far < 2)
      r.box(0.36, 0.18, 0.18, GINGER, 0, -0.54, -0.22)
        .box(0.22, 0.09, 0.08, GINGER2, 0.13, 0.17, -0.29)
        .box(0.22, 0.09, 0.08, GINGER2, -0.13, 0.17, -0.29);
    if (!p.far) {
      const say = p.talk < 1.6 ? Math.abs(Math.sin(p.talk * 19)) * 0.07 : 0;
      r.box(0.16, 0.05 + say, 0.03, '#5d2226', 0, 0.09, -0.295);
      if (p.less !== 'tooth') r.box(0.04, 0.04, 0.02, '#ffd24a', 0.03, 0.105 + say / 2, -0.312);
      for (const [x, y] of [
        [-0.2, -0.1],
        [0.12, -0.2],
        [0.24, -0.05],
        [-0.08, -0.32],
        [0.1, -0.42],
        [-0.2, -0.36],
      ])
        r.box(0.05, 0.16, 0.03, GINGER2, x, y, -0.335);
      r.box(0.03, 0.03, 0.03, '#7d9a4a', -0.14, -0.24, -0.345);
    }
    r.push().move(0, 0.46, 0).rz(0.07).rx(0.05);
    brim(r, 0.9, 0.05, SLOUCH, 0);
    r.up(0.5, 0.2, 0.48, SLOUCH, 0, 0.02, 0)
      .up(0.42, 0.13, 0.36, SLOUCH, -0.02, 0.2, 0.02)
      .box(0.52, 0.07, 0.5, '#4b3527', 0, 0.07, 0);
    if (!p.far)
      r.box(0.13, 0.13, 0.03, '#9a7b55', 0.12, 0.17, -0.235)
        .box(0.02, 0.2, 0.05, '#d9d2c2', -0.27, 0.16, 0.02)
        .box(0.46, 0.02, 0.1, tint(SLOUCH, 0.8), 0.15, 0.02, -0.38);
    r.pop();
  },
  hold(r, p, s) {
    if (s < 0) {
      if (p.dark && !full(p)) lantern(r, p);
      return;
    }
    if (full(p)) return;
    if (p.act === HABIT && p.rest >= 0) {
      upright(r, p, 1)
        .move(-0.3, 0.02, -0.14)
        .rz(Math.sin(p.t * 7) * 0.16)
        .rx(Math.cos(p.t * 7) * 0.12)
        .box(0.56, 0.05, 0.56, IRON)
        .box(0.6, 0.06, 0.06, STEEL, 0, 0.05, 0.27)
        .box(0.6, 0.06, 0.06, STEEL, 0, 0.05, -0.27)
        .box(0.06, 0.06, 0.5, STEEL, 0.27, 0.05, 0)
        .box(0.06, 0.06, 0.5, STEEL, -0.27, 0.05, 0)
        .box(0.46, 0.02, 0.46, '#a98a5b', 0, 0.035, 0);
      if (!p.far) r.box(0.04, 0.03, 0.04, '#ffd24a', 0.1, 0.05, 0.08);
      return;
    }
    // The pick comes down with his arms, and rides on his shoulder on the way.
    if (p.act === WORK && p.rest >= 0) r.rx(-1.35);
    else upright(r, p, 1).rx(1.0);
    r.limb(0, -0.25, 0, 0, 0.72, 0, 0.055, WOOD)
      .box(0.09, 0.09, 0.3, IRON, 0, 0.7, 0)
      .push()
      .move(0, 0.68, -0.28)
      .rx(-0.3)
      .box(0.07, 0.07, 0.32, IRON)
      .pop()
      .push()
      .move(0, 0.68, 0.28)
      .rx(0.3)
      .box(0.07, 0.07, 0.32, IRON)
      .pop();
  },
  work(j, p) {
    // Up slowly, and down all at once.
    const u = (p.t * 0.62) % 1;
    const up = u < 0.62 ? u / 0.62 : Math.max(0, 1 - (u - 0.62) / 0.13);
    const k = up * up * (3 - 2 * up);
    j[LL] = j[RL] = 0.75 + k * 2;
    j[LO] = -0.34;
    j[RO] = -0.12;
    j[LB] = j[RB] = 0.3 + k * 0.4;
    j[LEAN] = 0.5 - k * 0.62;
    j[SIT] = 0.25 - k * 0.2;
    j[NOD] = -0.2 + k * 0.3;
  },
  habit(j, p) {
    j[SIT] = 0.55;
    j[LEAN] = 0.35;
    j[LL] = j[RL] = 0.95;
    j[LO] = j[RO] = -0.05;
    j[LB] = j[RB] = 0.5;
    j[NOD] = -0.35;
    j[SWAY] = Math.sin(p.t * 7) * 0.02;
    j[HEAD] = Math.sin(p.t * 0.8) * 0.2;
  },
};
/** Everything he owns, on his back, and it is taller than he is. */
function pack(r: Rig, p: Pose) {
  const s = Math.sin(p.step * 2) * p.pace * 0.02;
  r.push().move(0, s, 0.47);
  r.up(0.7, 0.86, 0.42, '#84714f', 0, 0, 0).up(0.62, 0.34, 0.4, '#6b7a55', 0, 0.86, 0);
  if (p.far > 1) {
    r.up(0.9, 0.24, 0.26, '#a5533f', 0, 1.2, 0).pop();
    return;
  }
  // A blanket on top, and round that whatever rattles.
  r.up(0.96, 0.24, 0.26, '#a5533f', 0, 1.2, 0)
    .up(0.96, 0.16, 0.34, '#a5533f', 0, 1.24, 0)
    .box(0.08, 0.26, 0.36, '#4b3527', 0.28, 1.32, 0)
    .box(0.08, 0.26, 0.36, '#4b3527', -0.28, 1.32, 0);
  if (!p.far) {
    const sw = Math.sin(p.t * 1.9) * 0.1 + s * 6;
    r.box(0.08, 0.9, 0.44, '#4b3527', 0.2, 0.44, 0.01)
      .box(0.08, 0.9, 0.44, '#4b3527', -0.2, 0.44, 0.01)
      .box(0.36, 0.3, 0.12, '#74633f', 0, 0.28, 0.25);
    r.push()
      .move(0.42, 0.95, 0.02)
      .rx(sw)
      .box(0.03, 0.26, 0.07, IRON, 0, -0.1, 0)
      .box(0.05, 0.36, 0.36, IRON, 0.01, -0.38, 0)
      .box(0.03, 0.28, 0.28, INK, 0.035, -0.38, 0)
      .pop();
    r.push()
      .move(-0.42, 0.9, 0)
      .rx(-sw * 1.3)
      .box(0.03, 0.08, 0.2, INK, 0, 0, 0)
      .box(0.22, 0.22, 0.24, '#4f7a8c', -0.05, -0.16, 0)
      .box(0.05, 0.05, 0.16, '#4f7a8c', -0.05, -0.12, -0.18)
      .box(0.08, 0.05, 0.08, INK, -0.05, -0.03, 0)
      .pop();
    r.limb(0.3, 0.1, 0.26, 0.38, 1.75, 0.16, 0.05, WOOD).box(0.22, 0.3, 0.05, STEEL, 0.385, 1.86, 0.155);
  }
  r.pop();
}

// ---- Hetty Marrow
const DENIM = '#5c7390';
const CHECK = '#a9473f';
const FARM = '#dba381';
const CORN = '#dcb765';
const HAY = '#d6b25e';
export const hetty: Look = {
  hip: 0.48,
  chest: 0.66,
  neck: 0.7,
  wide: 0.39,
  apart: 0.15,
  deep: 0.23,
  sleeve: CHECK,
  cuff: '#f0e4d0',
  hand: FARM,
  scarf: '#4f7a55',
  brolly: '#8fa35a',
  leg: (r, p, _s, hip) => {
    if (p.far > 1) {
      r.box(0.23, hip, 0.25, DENIM, 0, -hip / 2, 0);
      return;
    }
    r.box(0.24, hip - 0.14, 0.26, DENIM, 0, -hip / 2 + 0.08, 0)
      .box(0.25, 0.26, 0.28, '#4a6b47', 0, -hip + 0.13, 0)
      .box(0.27, 0.04, 0.3, '#3a5438', 0, -hip + 0.27, 0)
      .box(0.25, 0.12, 0.42, '#4a6b47', 0, -hip + 0.06, -0.07);
    if (!p.far) r.box(0.14, 0.13, 0.02, '#c9a05a', 0.02, -0.17, -0.135);
  },
  trunk(r, p) {
    r.up(0.66, 0.68, 0.42, CHECK).up(0.68, 0.34, 0.44, DENIM);
    if (p.far > 1) return;
    r.box(0.44, 0.32, 0.05, DENIM, 0, 0.46, -0.205);
    for (const s of [-1, 1])
      r.box(0.09, 0.6, 0.03, DENIM, s * 0.19, 0.44, 0.215)
        .box(0.09, 0.05, 0.46, DENIM, s * 0.19, 0.69, 0)
        .box(0.09, 0.1, 0.03, DENIM, s * 0.19, 0.65, -0.215)
        .box(0.05, 0.05, 0.04, BRASS, s * 0.17, 0.57, -0.235);
    if (p.far) return;
    for (let i = 0; i < 3; i++) r.box(0.67, 0.03, 0.43, '#f0e4d0', 0, 0.4 + i * 0.1, 0.0);
    r.box(0.44, 0.32, 0.03, DENIM, 0, 0.46, -0.222)
      .box(0.22, 0.17, 0.03, tint(DENIM, 0.85), 0, 0.46, -0.24)
      .box(0.08, 0.13, 0.03, '#e07a2f', 0.03, 0.55, -0.235)
      .box(0.12, 0.07, 0.03, '#5f8a45', 0.03, 0.64, -0.235)
      .box(0.15, 0.14, 0.03, '#c9a05a', -0.2, 0.2, -0.225);
  },
  head(r, p) {
    r.up(0.5, 0.46, 0.46, FARM, 0, 0.02, 0);
    if (p.far < 2) {
      r.up(0.54, 0.28, 0.3, CORN, 0, 0.16, 0.1).box(0.46, 0.08, 0.06, CORN, 0, 0.42, -0.23);
      for (const s of [-1, 1])
        r.push()
          .move(s * 0.27, 0.18, -0.04)
          .rz(s * (0.2 + Math.abs(Math.sin(p.step)) * p.pace * 0.3))
          .box(0.13, 0.13, 0.13, CORN, 0, -0.04, 0)
          .box(0.12, 0.12, 0.12, tint(CORN, 0.9), 0, -0.15, 0)
          .box(0.13, 0.12, 0.13, CORN, 0, -0.26, 0)
          .box(0.14, 0.05, 0.14, CHECK, 0, -0.34, 0)
          .box(0.1, 0.1, 0.1, CORN, 0, -0.41, 0)
          .pop();
    }
    face(r, p, { skin: FARM, at: 0.28, front: 0.235, brow: '#a8823c', cheeks: '#d47f68', nose: '#d18f6e', mouth: 0.1 });
    if (!p.far) {
      r.push()
        .move(0.07, 0.1, -0.26)
        .rz(-0.5)
        .rx(0.3)
        .box(0.02, 0.02, 0.26, HAY, 0, 0, -0.1)
        .box(0.05, 0.04, 0.08, HAY, 0, 0, -0.24)
        .pop();
      for (const s of [-1, 1]) {
        for (const x of [0.13, 0.17, 0.21])
          r.box(0.022, 0.022, 0.02, '#b97a55', s * x, 0.2 - (x > 0.15 && x < 0.2 ? 0.03 : 0), -0.232);
      }
    }
    if (p.less === 'hat') {
      r.up(0.5, 0.1, 0.48, CORN, 0, 0.45, 0.02);
      return;
    }
    // Something has had a bite out of it. Something has denied it.
    brim(r, 1.08, 0.05, HAY, 0.47)
      .up(0.5, 0.09, 0.48, CHECK, 0, 0.48, 0)
      .up(0.48, 0.16, 0.46, HAY, 0, 0.56, 0)
      .up(0.36, 0.06, 0.34, HAY, 0, 0.71, 0);
    if (!p.far)
      r.box(0.9, 0.02, 0.9, tint(HAY, 0.85), 0, 0.44, 0)
        .box(0.02, 0.24, 0.04, HAY, -0.35, 0.56, 0.3)
        .box(0.02, 0.18, 0.02, HAY, 0.3, 0.55, 0.36)
        .box(0.1, 0.1, 0.03, '#f3efe2', 0.17, 0.53, -0.25)
        .box(0.04, 0.04, 0.04, BRASS, 0.17, 0.53, -0.26);
  },
  hold(r, p, s) {
    const works = p.act === WORK && p.rest >= 0;
    if (s < 0) {
      if (full(p)) return;
      if (works) {
        upright(r, p, -1)
          .move(0, -0.18, 0)
          .box(0.02, 0.2, 0.02, IRON, 0.14, 0.08, 0)
          .box(0.02, 0.2, 0.02, IRON, -0.14, 0.08, 0)
          .box(0.3, 0.26, 0.3, STEEL, 0, -0.1, 0)
          .box(0.32, 0.04, 0.32, tint(STEEL, 1.3), 0, 0.02, 0)
          .box(0.25, 0.03, 0.25, HAY, 0, 0.04, 0);
      } else if (p.dark) lantern(r, p);
      return;
    }
    if (full(p) || works) return;
    upright(r, p, 1).limb(0, -0.72, 0, 0, 0.72, 0, 0.05, WOOD).box(0.34, 0.05, 0.05, IRON, 0, 0.74, 0);
    for (const x of [-0.15, -0.05, 0.05, 0.15]) r.box(0.035, 0.36, 0.035, IRON, x, 0.93, 0);
  },
  // A handful at a time, to whoever pushes in first.
  work(j, p) {
    const u = beat(p.t, 1.9);
    const q = u * u * (3 - 2 * u);
    j[LL] = 0.75;
    j[LB] = 0.95;
    j[LO] = 0.1;
    j[RL] = 0.6 + q * 0.95;
    j[RB] = 1.05 - q * 0.9;
    j[RO] = -0.25 + q * 0.6;
    j[LEAN] = 0.14 + q * 0.05;
    j[TURN] = Math.sin(p.t * 0.5) * 0.4;
    j[NOD] = -0.32;
  },
  habit(j, p) {
    const u = beat(p.t, 4);
    j[RL] = 0.95;
    j[RB] = 0.8;
    j[RO] = 0.1;
    j[LL] = u > 0.5 ? 2.2 : 0.55;
    j[LB] = 1.4;
    j[LO] = u > 0.5 ? -0.05 : 0.7;
    j[SWAY] = 0.12;
    j[LEAN] = 0.06;
    j[HEAD] = Math.sin(p.t * 0.6) * 0.5;
    j[TIP] = 0.1;
    j[LIFT] = 0;
  },
};
