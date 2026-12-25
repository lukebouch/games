// Those who have come to the park, one way or another: the ranger and the lost tourist.
import type { Rig } from '../../../../kit/three/rig.ts';
import { tint } from '../../../../engine/look.ts';
import { HABIT, WORK } from '../act.ts';
import {
  HEAD,
  LB,
  LEAN,
  LL,
  LO,
  NOD,
  RB,
  RL,
  RO,
  SWAY,
  TIP,
  TURN,
  face,
  lantern,
  type Look,
  type Pose,
} from '../doll.ts';
import { beat, swing } from '../stances.ts';
import { BRASS, INK, STEEL } from '../things.ts';
import { brim, full, leg, upright } from './dress.ts';

const LEATHER = '#6b4630';

// ---- Ranger Plum
const KHAKI = '#b7a670';
const MOSS = '#55613a';
const PLUM = '#8a4a78';
const FELT = '#c39a63';
const GREY = '#a9a7a4';
const TAN = '#d9a57f';
function broom(r: Rig, p: Pose) {
  r.limb(0, 0.62, 0, 0, -0.52, 0, 0.045, '#a9793f')
    .box(0.2, 0.1, 0.12, PLUM, 0, -0.5, 0)
    .box(0.34, 0.13, 0.15, '#d9b45e', 0, -0.6, 0)
    .box(0.42, 0.13, 0.17, '#cfa64e', 0, -0.71, 0);
  if (!p.far) {
    for (const x of [-0.14, 0, 0.14]) r.box(0.02, 0.2, 0.18, '#a8802f', x, -0.68, 0);
  }
}
export const plum: Look = {
  hip: 0.52,
  chest: 0.66,
  neck: 0.7,
  wide: 0.37,
  apart: 0.14,
  deep: 0.2,
  sleeve: KHAKI,
  hand: TAN,
  scarf: PLUM,
  brolly: '#5f6d42',
  leg: (r, p, _s, hip) => {
    if (p.far > 1) r.box(0.21, hip, 0.24, MOSS, 0, -hip / 2, 0);
    else leg(r, hip, MOSS, '#4b3527', 0.21);
  },
  trunk(r, p) {
    r.up(0.58, 0.68, 0.36, KHAKI, 0, 0.02, 0).up(0.6, 0.11, 0.38, LEATHER);
    if (p.far > 1) return;
    r.box(0.4, 0.1, 0.4, PLUM, 0, 0.68, 0)
      .box(0.14, 0.12, 0.06, PLUM, 0, 0.6, -0.2)
      .box(0.09, 0.17, 0.04, tint(PLUM, 0.8), 0.04, 0.5, -0.2);
    r.box(0.12, 0.09, 0.03, BRASS, 0, 0.06, -0.2);
    if (p.far) return;
    for (const s of [-1, 1])
      r.box(0.17, 0.15, 0.03, tint(KHAKI, 0.88), s * 0.16, 0.42, -0.185)
        .box(0.17, 0.05, 0.04, tint(KHAKI, 0.72), s * 0.16, 0.49, -0.185)
        .box(0.02, 0.02, 0.05, BRASS, s * 0.16, 0.48, -0.19);
    r.box(0.1, 0.1, 0.03, BRASS, -0.16, 0.6, -0.185)
      .push()
      .move(-0.16, 0.6, -0.185)
      .rz(Math.PI / 4)
      .box(0.1, 0.1, 0.03, BRASS)
      .pop();
    // Every key there is, and a radio that nobody answers.
    r.box(0.13, 0.13, 0.03, STEEL, 0.31, -0.02, -0.06)
      .box(0.04, 0.14, 0.03, BRASS, 0.32, -0.12, -0.03)
      .box(0.04, 0.11, 0.03, STEEL, 0.32, -0.11, -0.1)
      .box(0.1, 0.2, 0.12, INK, -0.32, 0.07, 0)
      .box(0.02, 0.16, 0.02, INK, -0.33, 0.24, 0.03);
    r.box(0.3, 0.03, 0.01, tint(KHAKI, 0.72), 0, 0.3, 0.185);
  },
  head(r, p) {
    r.box(0.22, 0.12, 0.22, TAN, 0, 0, 0).up(0.5, 0.46, 0.46, TAN, 0, 0.03, 0);
    if (p.far < 2)
      r.up(0.54, 0.24, 0.3, GREY, 0, 0.24, 0.1)
        .box(0.05, 0.16, 0.16, GREY, 0.26, 0.24, -0.08)
        .box(0.05, 0.16, 0.16, GREY, -0.26, 0.24, -0.08)
        .box(0.26, 0.24, 0.2, GREY, 0, 0.28, 0.32)
        .box(0.28, 0.04, 0.22, tint(GREY, 0.75), 0, 0.2, 0.3);
    face(r, p, { skin: TAN, at: 0.3, front: 0.235, brow: '#77716c', tired: true, mouth: 0.11 });
    brim(r, 1.02, 0.045, FELT, 0.5)
      .up(0.5, 0.1, 0.48, LEATHER, 0, 0.5, 0)
      .up(0.48, 0.24, 0.46, FELT, 0, 0.56, 0)
      .up(0.34, 0.09, 0.34, FELT, 0, 0.8, 0);
    if (!p.far) {
      for (const s of [-1, 1]) r.box(0.08, 0.16, 0.18, tint(FELT, 0.82), s * 0.21, 0.76, -0.1);
    }
    if (p.far < 2) r.box(0.1, 0.1, 0.03, BRASS, 0, 0.6, -0.245);
  },
  hold(r, p, s) {
    if (s < 0) {
      if (p.dark && !full(p)) lantern(r, p);
      return;
    }
    if (full(p) || p.less === 'broom') return;
    upright(r, p, 1);
    if (p.rest >= 0 && p.act === WORK) r.rz(Math.sin(p.t * 2.6) * 0.35).rx(0.3);
    else r.rx(0.12).move(0, 0.17, 0);
    broom(r, p);
  },
  work(j, p) {
    const w = Math.sin(p.t * 2.6);
    j[RL] = 0.85;
    j[RB] = 0.35;
    j[RO] = -0.1;
    j[LL] = p.dark ? 0.5 : 1.05;
    j[LB] = 0.5;
    j[LO] = -0.25;
    j[LEAN] = 0.17;
    j[TURN] = w * 0.24;
    j[NOD] = -0.34;
    j[SWAY] = w * 0.05;
  },
  // A long look at all of it, and a longer breath.
  habit(j, p) {
    const u = beat(p.t, 5);
    j[RL] = 1.15;
    j[RB] = 0.95;
    j[RO] = -0.05;
    j[LL] = 1.15;
    j[LB] = 1.05;
    j[LO] = -0.25;
    j[LEAN] = 0.1 + u * 0.06;
    j[NOD] = -0.28 * u;
    j[HEAD] = Math.sin(p.t * 0.7) * 0.7;
    j[TIP] = 0.12;
  },
};

// ---- Norman Brochure
const SHIRT = '#2f9aa0';
const RED_NOSE = '#e2694f';
const PALE = '#efc3a2';
const STRAW = '#e3c585';
const FLOWERS = [
  [-0.17, 0.5, '#f2a0b0'],
  [0.12, 0.56, '#f3d469'],
  [0.2, 0.36, '#f2a0b0'],
  [-0.08, 0.32, '#f3d469'],
  [-0.22, 0.2, '#fff1d8'],
  [0.07, 0.16, '#f2a0b0'],
  [0.23, 0.14, '#fff1d8'],
] as const;
/** It takes both arms, and has never been any use to him this way up. */
function chart(r: Rig, p: Pose) {
  if (p.far > 1) {
    r.box(1.05, 0.7, 0.04, '#f1e8cb');
    return;
  }
  for (let i = 0; i < 4; i++)
    r.push()
      .move((i - 1.5) * 0.27, 0, i % 2 ? 0.02 : -0.02)
      .ry(i % 2 ? 0.16 : -0.16)
      .box(0.275, 0.74, 0.015, i % 2 ? '#f1e8cb' : '#e6dbb8')
      .pop();
  // The back of it is an advertisement, the right way up. The front is an island, which is not.
  for (const s of [1, -1]) {
    const z = s * 0.045;
    r.box(0.5, 0.34, 0.012, '#8dbf6b', 0.08, 0.02, z)
      .box(0.3, 0.22, 0.014, '#8dbf6b', -0.24, -0.08, z)
      .box(0.16, 0.14, 0.016, '#c9a26a', 0.12, 0.06, z)
      .box(0.09, 0.09, 0.018, '#f4f8fc', 0.12, 0.08, z)
      .box(0.3, 0.02, 0.018, '#c0503e', -0.06, -0.06, z)
      .box(0.02, 0.16, 0.018, '#c0503e', 0.09, -0.14, z)
      .box(0.1, 0.1, 0.018, '#d8402b', -0.33, 0.24, z);
    if (!p.far)
      r.push()
        .move(-0.33, 0.24, z)
        .rz(0.78)
        .box(0.12, 0.03, 0.022, '#ffffff')
        .box(0.03, 0.12, 0.022, '#ffffff')
        .pop()
        .box(0.34, 0.05, 0.016, INK, 0.2, -0.29, z)
        .box(0.2, 0.025, 0.016, INK, 0.2, -0.34, z);
  }
}
export const norman: Look = {
  hip: 0.5,
  chest: 0.64,
  neck: 0.68,
  wide: 0.38,
  apart: 0.14,
  deep: 0.24,
  sleeve: PALE,
  hand: PALE,
  scarf: '#e07a5f',
  brolly: '#d98aa0',
  thick: 0.15,
  leg(r, p, _s, hip) {
    if (p.far > 1) {
      r.box(0.2, hip, 0.22, '#d8c49a', 0, -hip / 2, 0);
      return;
    }
    // Socks with sandals.
    r.box(0.25, 0.26, 0.28, '#d8c49a', 0, -0.1, 0)
      .box(0.15, 0.2, 0.16, PALE, 0, -0.27, 0)
      .box(0.17, 0.12, 0.18, '#ffffff', 0, -hip + 0.13, 0)
      .box(0.19, 0.07, 0.32, '#ffffff', 0, -hip + 0.065, -0.05)
      .box(0.21, 0.04, 0.35, '#7a4f33', 0, -hip + 0.02, -0.05);
    if (!p.far)
      r.box(0.21, 0.03, 0.06, '#7a4f33', 0, -hip + 0.11, -0.12).box(0.21, 0.03, 0.05, '#7a4f33', 0, -hip + 0.11, 0.02);
  },
  trunk(r, p) {
    r.up(0.64, 0.68, 0.46, SHIRT, 0, 0, 0);
    if (p.far > 1) return;
    for (const s of [-1, 1])
      r.push()
        .move(s * 0.38, 0.57, 0)
        .rz(s * p.j[s < 0 ? LO : RO])
        .rx(p.j[s < 0 ? LL : RL])
        .box(0.2, 0.24, 0.2, SHIRT, 0, -0.06, 0)
        .pop();
    r.box(0.1, 0.1, 0.48, PALE, 0, 0.66, 0);
    for (const [x, y, c] of FLOWERS) {
      r.box(0.1, 0.04, 0.02, c, x, y, -0.235).box(0.04, 0.1, 0.02, c, x, y, -0.235);
      if (!p.far)
        r.box(0.035, 0.035, 0.03, '#d98a2e', x, y, -0.236)
          .box(0.1, 0.04, 0.02, c, -x, y - 0.04, 0.235)
          .box(0.04, 0.1, 0.02, c, -x, y - 0.04, 0.235);
    }
    if (p.far) return;
    for (const s of [-1, 1])
      r.push()
        .move(s * 0.1, 0.52, -0.24)
        .rz(s * -0.24)
        .box(0.03, 0.34, 0.015, INK)
        .pop();
    if (p.act !== HABIT || p.rest < 0) {
      camera(r.push().move(0, 0.3, -0.29));
      r.pop();
    }
    r.box(0.66, 0.08, 0.48, LEATHER, 0, 0.02, 0)
      .box(0.26, 0.15, 0.13, '#5a7f4e', 0.04, 0.02, -0.29)
      .box(0.18, 0.02, 0.02, BRASS, 0.04, 0.06, -0.36);
  },
  head(r, p) {
    r.up(0.48, 0.46, 0.46, PALE, 0, 0.02, 0);
    if (p.far < 2)
      r.box(0.5, 0.14, 0.34, '#a8683c', 0, 0.36, 0.08)
        .box(0.5, 0.2, 0.1, '#a8683c', 0, 0.26, 0.21)
        .box(0.04, 0.12, 0.1, '#a8683c', 0.24, 0.3, -0.05)
        .box(0.04, 0.12, 0.1, '#a8683c', -0.24, 0.3, -0.05);
    face(r, p, {
      skin: PALE,
      at: 0.28,
      front: 0.235,
      brow: '#a8683c',
      nose: RED_NOSE,
      snout: 0.12,
      cheeks: '#eb9b83',
      mouth: 0.1,
    });
    if (!p.far) r.box(0.13, 0.04, 0.03, '#ffffff', 0, 0.22, -0.36);
    if (p.less === 'hat') {
      r.up(0.42, 0.05, 0.12, '#a8683c', 0, 0.48, 0.14);
      return;
    }
    brim(r, 0.98, 0.05, STRAW, 0.45)
      .up(0.48, 0.09, 0.46, '#c0503e', 0, 0.46, 0)
      .up(0.46, 0.17, 0.44, STRAW, 0, 0.54, 0);
    if (!p.far)
      r.box(0.12, 0.05, 0.03, '#ffffff', 0.13, 0.505, -0.24)
        .box(0.8, 0.02, 0.8, tint(STRAW, 0.86), 0, 0.43, 0)
        .box(0.02, 0.4, 0.02, '#7a4f33', 0.25, 0.22, -0.02)
        .box(0.02, 0.4, 0.02, '#7a4f33', -0.25, 0.22, -0.02);
  },
  hold(r, p, s) {
    if (full(p)) return;
    if (p.act === HABIT && p.rest >= 0) {
      if (s > 0) {
        upright(r, p, 1);
        r.move(-0.2, 0.12, -0.05);
        camera(r);
        if (p.t % 3 < 0.12) {
          p.glow(true);
          r.box(0.16, 0.16, 0.02, '#ffffff', 0.12, 0.12, -0.12);
          p.glow(false);
        }
      }
      return;
    }
    if (p.act === WORK && p.rest >= 0) {
      if (s > 0)
        chart(
          upright(r, p, 1)
            .move(-0.26, 0.12, -0.06)
            .rx(-0.35)
            .rz(Math.sin(p.t * 0.9) * 0.16 + Math.PI * swing(((p.t % 14) - 11) * 1.4) * (p.t % 14 > 11 ? 1 : 0)),
          p,
        );
      return;
    }
    // Folded, badly, on the way.
    if (s < 0) {
      upright(r, p, -1).box(0.05, 0.34, 0.3, '#f1e8cb', 0, 0, -0.02).box(0.055, 0.2, 0.16, '#8dbf6b', 0, 0.03, -0.02);
    }
  },
  work(j, p) {
    j[LL] = j[RL] = 1.25;
    j[LO] = j[RO] = 0.02;
    j[LB] = j[RB] = 0.6;
    j[NOD] = -0.12;
    j[TIP] = Math.sin(p.t * 0.6) * 0.32;
    j[TURN] = Math.sin(p.t * 0.35) * 0.5;
  },
  habit(j, p) {
    const u = swing(p.rest);
    j[RL] = 1.95 * u;
    j[RB] = 1.05;
    j[RO] = -0.05;
    j[LL] = 1.95 * u;
    j[LB] = 1.05;
    j[LO] = -0.25;
    j[LEAN] = -0.08;
    j[TURN] = Math.sin(p.t * 0.4) * 0.6;
  },
};
function camera(r: Rig) {
  r.box(0.26, 0.17, 0.12, INK)
    .box(0.265, 0.05, 0.125, STEEL, 0, 0.05, 0)
    .box(0.13, 0.13, 0.1, STEEL, 0, -0.01, -0.09)
    .box(0.09, 0.09, 0.02, '#8fd0e6', 0, -0.01, -0.145)
    .box(0.09, 0.06, 0.06, '#fff6da', 0.07, 0.11, -0.02);
}
