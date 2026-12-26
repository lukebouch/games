// Those who are out for the day, one way or another: the ranger, the Finches, the lost tourist and the Otter Patrol.
import type { Rig } from '../../../../kit/three/rig.ts';
import { tint } from '../../../../engine/look.ts';
import { HAIL, HOVER, NAP, OFF, PACK, RISE } from '../act.ts';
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
  beat,
  face,
  lantern,
  swing,
  type Look,
  type Pose,
} from '../doll.ts';

const INK = '#2d2a33';
const STEEL = '#9aa3ae';
const BRASS = '#d8a63c';
const LEATHER = '#6b4630';
/** Turns the rig in somebody's hand upright, whatever their arm is doing. */
export const upright = (r: Rig, p: Pose, s: number) => {
  const l = s < 0 ? LL : RL;
  return r
    .rx(-p.j[l] - p.j[l + 2])
    .rz(-s * p.j[l + 1])
    .rx(p.j[LEAN]);
};
/** Their hands are wanted for something else, so nothing they usually carry is in them. */
export const full = (p: Pose) =>
  p.act === OFF || p.act === PACK || p.act === HOVER || p.act === RISE || p.act === NAP || p.act === HAIL;
/** A leg in trousers, and a boot. */
export const leg = (r: Rig, hip: number, c: string, boot: string, w = 0.2, up = 0.16) =>
  r
    .box(w, hip - up + 0.02, w * 1.1, c, 0, -(hip - up) / 2, 0)
    .box(w * 1.12, up, w * 1.25, boot, 0, -hip + up / 2, 0)
    .box(w * 1.14, 0.11, w * 1.75, boot, 0, -hip + 0.055, -0.07);
/** A round brim out of two boxes. */
export const brim = (r: Rig, w: number, h: number, c: string, y: number, z = 0) =>
  r
    .push()
    .move(0, y, z)
    .box(w, h, w * 0.78, c)
    .box(w * 0.78, h * 0.98, w, c)
    .ry(Math.PI / 4)
    .box(w * 0.8, h * 0.96, w * 0.8, c)
    .pop();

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
    if (p.rest >= 0 && p.act === 1) r.rz(Math.sin(p.t * 2.6) * 0.35).rx(0.3);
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

// ---- The Finches
const PINK = '#e8b795';
const WOOL = '#efe3c8';
/** Two of them in the same coat in different colours, with the same hat, which one of them knitted. */
function finch(
  coat: string,
  hat: string,
  sock: string,
  extra: Pick<Look, 'work' | 'habit'> & { enid: boolean; big: number },
): Look {
  const { enid } = extra;
  const dk = tint(coat, 0.75);
  const hair = enid ? '#dcdad6' : '#c8c3bb';
  return {
    big: extra.big,
    hip: 0.46,
    chest: 0.6,
    neck: 0.64,
    wide: 0.36,
    apart: 0.13,
    deep: 0.23,
    sleeve: coat,
    cuff: dk,
    hand: PINK,
    scarf: hat,
    brolly: enid ? '#7d5a86' : '#3f5f63',
    work: extra.work,
    habit: extra.habit,
    leg(r, p, _s, hip) {
      if (p.far > 1) {
        r.box(0.19, hip, 0.22, sock, 0, -hip / 2, 0);
        return;
      }
      r.box(0.23, 0.2, 0.25, '#8d7a58', 0, -0.08, 0)
        .box(0.15, 0.1, 0.16, PINK, 0, -0.2, 0)
        .box(0.18, 0.2, 0.19, sock, 0, -hip + 0.18, 0)
        .box(0.2, 0.05, 0.21, WOOL, 0, -hip + 0.27, 0)
        .box(0.22, 0.12, 0.35, '#5c4030', 0, -hip + 0.06, -0.06);
    },
    trunk(r, p) {
      r.up(0.6, 0.62, 0.42, coat, 0, 0.02, 0).up(0.68, 0.2, 0.48, coat, 0, -0.1, 0);
      r.box(0.42, 0.44, 0.24, '#7d6a4b', 0, 0.36, 0.32);
      if (p.far > 1) return;
      r.box(0.5, 0.15, 0.15, enid ? '#b46a55' : '#6c7f9a', 0, 0.65, 0.33).box(0.48, 0.12, 0.3, dk, 0, 0.62, 0.02);
      if (p.far) return;
      r.box(0.04, 0.6, 0.02, WOOL, 0, 0.3, -0.216).box(0.7, 0.04, 0.5, dk, 0, -0.08, 0);
      for (const s of [-1, 1])
        r.box(0.17, 0.14, 0.03, dk, s * 0.18, 0.14, -0.215).box(0.06, 0.5, 0.03, '#5d4d36', s * 0.2, 0.38, -0.215);
      r.box(0.14, 0.18, 0.1, STEEL, enid ? -0.27 : 0.27, 0.24, 0.36)
        .box(0.1, 0.05, 0.08, '#c0503e', enid ? -0.27 : 0.27, 0.35, 0.36)
        .box(0.2, 0.18, 0.06, tint('#7d6a4b', 0.8), 0, 0.28, 0.46);
      // Every badge from every reserve.
      for (const [x, y, c] of [
        [-0.2, 0.47, '#c0503e'],
        [-0.12, 0.42, BRASS],
        [-0.21, 0.36, '#5f8fae'],
      ] as const)
        r.box(0.06, 0.06, 0.03, c, x, y, -0.222);
    },
    head(r, p) {
      r.up(0.48, 0.46, 0.46, PINK, 0, 0.02, 0);
      if (p.far < 2) {
        if (enid)
          r.up(0.54, 0.3, 0.34, hair, 0, 0.08, 0.1)
            .box(0.06, 0.24, 0.2, hair, 0.25, 0.18, -0.08)
            .box(0.06, 0.24, 0.2, hair, -0.25, 0.18, -0.08)
            .box(0.44, 0.07, 0.05, hair, 0, 0.4, -0.23);
        else
          r.box(0.5, 0.12, 0.3, hair, 0, 0.22, 0.09)
            .box(0.26, 0.07, 0.07, hair, 0, 0.155, -0.27)
            .box(0.07, 0.07, 0.06, hair, 0.14, 0.13, -0.26)
            .box(0.07, 0.07, 0.06, hair, -0.14, 0.13, -0.26);
        face(r, p, {
          skin: PINK,
          at: 0.29,
          front: 0.235,
          brow: hair,
          nose: '#dc9379',
          cheeks: '#e39c86',
          mouth: enid ? 0.11 : 0.085,
        });
      }
      if (!p.far) {
        for (const s of [-1, 1])
          r.box(0.17, 0.02, 0.02, INK, s * 0.12, 0.365, -0.265)
            .box(0.17, 0.02, 0.02, INK, s * 0.12, 0.22, -0.265)
            .box(0.02, 0.15, 0.02, INK, s * 0.2, 0.29, -0.265)
            .box(0.02, 0.15, 0.02, INK, s * 0.04, 0.29, -0.265)
            .box(0.02, 0.02, 0.25, INK, s * 0.25, 0.3, -0.14);
      }
      // Rolled up at the edge, in stripes, with a bobble as big as a fist.
      r.up(0.53, 0.11, 0.51, WOOL, 0, 0.42, 0)
        .up(0.51, 0.1, 0.49, hat, 0, 0.52, 0)
        .up(0.46, 0.08, 0.44, p.far > 1 ? hat : WOOL, 0, 0.62, 0)
        .up(0.38, 0.09, 0.36, hat, 0, 0.7, 0)
        .up(0.22, 0.2, 0.22, WOOL, 0, 0.78, 0);
      if (!p.far) r.push().move(0, 0.88, 0).ry(0.8).rz(0.8).box(0.2, 0.2, 0.2, WOOL).pop();
      if (p.act === 1 && p.rest >= 0) glasses(r, p);
      else if (p.far < 2 && p.act !== NAP) {
        r.push().move(0, -0.2, -0.31).scale(0.72);
        glasses(r, p);
        r.pop();
      }
    },
    hold(r, p, s) {
      if (s < 0 && p.dark && !full(p)) {
        lantern(r, p);
        return;
      }
      if (p.act !== 2 || p.rest < 0 || p.far) return;
      upright(r, p, s);
      if (enid) {
        if (s < 0) r.rx(-0.6).box(0.3, 0.03, 0.4, '#a8483c', 0, 0, -0.1).box(0.26, 0.03, 0.36, WOOL, 0, 0.025, -0.1);
        else r.box(0.025, 0.2, 0.025, BRASS, 0, 0.04, -0.02);
      } else if (s > 0) r.box(0.11, 0.12, 0.11, '#c0503e', 0, 0.04, -0.04);
      else if (p.less !== 'flask')
        r.box(0.15, 0.36, 0.15, STEEL, 0, 0.05, -0.03).box(0.155, 0.1, 0.155, '#4c6b4a', 0, 0.05, -0.03);
    },
  };
}
/** Larger than their heads, held up to their eyes. */
function glasses(r: Rig, p: Pose) {
  const y = 0.29;
  const z = -0.4;
  if (p.far > 1) {
    r.box(0.46, 0.2, 0.34, INK, 0, y, z);
    return;
  }
  for (const s of [-1, 1])
    r.box(0.2, 0.2, 0.3, '#3a3630', s * 0.13, y, z)
      .box(0.24, 0.24, 0.1, '#4a453c', s * 0.13, y, z - 0.2)
      .box(0.18, 0.18, 0.02, '#8fd0e6', s * 0.13, y, z - 0.255)
      .box(0.06, 0.06, 0.02, '#ffffff', s * 0.13 - 0.04, y + 0.04, z - 0.265);
  r.box(0.1, 0.09, 0.16, BRASS, 0, y + 0.03, z);
}
const peer =
  (off: number): Look['work'] =>
  (j, p) => {
    j[LL] = j[RL] = 2.05;
    j[LO] = j[RO] = -0.2;
    j[LB] = j[RB] = 1.05;
    j[HEAD] = Math.sin(p.t * 0.45 + off) * 0.5;
    j[NOD] = 0.14 + Math.sin(p.t * 0.8 + off) * 0.16;
    j[LEAN] = 0.1;
  };
export const enid = finch('#b0843a', '#a8483c', '#8c5a6b', {
  enid: true,
  big: 0.97,
  work: peer(0),
  habit(j, p) {
    j[LL] = 1.15;
    j[LB] = 0.9;
    j[LO] = -0.15;
    j[RL] = 1.2;
    j[RB] = 1.05 + Math.sin(p.t * 14) * 0.05;
    j[RO] = -0.25;
    j[NOD] = -0.3;
  },
});
export const arthur = finch('#4f7a78', '#4a6a8c', '#b08a4a', {
  enid: false,
  big: 1.05,
  work: peer(1.9),
  habit(j, p) {
    const u = swing(beat(p.t, 4));
    j[LL] = 0.8;
    j[LB] = 0.8;
    j[LO] = -0.1;
    j[RL] = 1 + u * 1;
    j[RB] = 0.9 + u * 0.55;
    j[RO] = -0.2 * u;
    j[NOD] = u * 0.22;
  },
});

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
    if (p.act !== 2 || p.rest < 0) {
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
    if (p.act === 2 && p.rest >= 0) {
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
    if (p.act === 1 && p.rest >= 0) {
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

// ---- The Otter Patrol
const SCARF = '#e8c547';
const JUMPER = '#4b7a58';
const BROWN = '#7b5237';
function neckerchief(r: Rig, p: Pose, y: number, w: number, d: number) {
  r.box(w, 0.1, d, SCARF, 0, y, 0);
  if (p.far < 2)
    r.push()
      .move(0, y - 0.02, d / 2 + 0.01)
      .rz(Math.PI / 4)
      .box(0.24, 0.24, 0.02, SCARF)
      .pop()
      .box(0.07, 0.07, 0.05, BROWN, 0, y - 0.04, -d / 2 - 0.01)
      .box(0.06, 0.16, 0.03, SCARF, 0.05, y - 0.13, -d / 2 - 0.01)
      .box(0.06, 0.16, 0.03, SCARF, -0.05, y - 0.13, -d / 2 - 0.01);
}
/** Knees and all. */
const bare = (r: Rig, p: Pose, hip: number, c: string, skin: string, sock: string) => {
  if (p.far > 1) {
    r.box(0.18, hip, 0.2, skin, 0, -hip / 2, 0);
    return;
  }
  r.box(0.24, hip * 0.42, 0.26, c, 0, -hip * 0.14, 0)
    .box(0.14, hip * 0.4, 0.15, skin, 0, -hip * 0.45, 0)
    .box(0.17, 0.09, 0.18, tint(skin, 0.92), 0, -hip * 0.47, -0.01)
    .box(0.17, hip * 0.3, 0.18, sock, 0, -hip * 0.75, 0)
    .box(0.2, 0.1, 0.32, '#4b3527', 0, -hip + 0.05, -0.05);
};
export const leader: Look = {
  hip: 0.66,
  chest: 0.64,
  neck: 0.68,
  wide: 0.34,
  apart: 0.13,
  deep: 0.19,
  sleeve: '#c2ad7c',
  hand: '#8d5b3f',
  scarf: '#4b7a58',
  brolly: '#4b7a58',
  thick: 0.15,
  leg: (r, p, _s, hip) => bare(r, p, hip, '#6b5a3c', '#8d5b3f', JUMPER),
  trunk(r, p) {
    r.up(0.54, 0.68, 0.34, '#c2ad7c').up(0.56, 0.09, 0.36, LEATHER);
    neckerchief(r, p, 0.64, 0.42, 0.38);
    if (p.far) return;
    r.box(0.1, 0.08, 0.03, BRASS, 0, 0.05, -0.19)
      .box(0.3, 0.4, 0.17, '#5f7d58', 0, 0.36, 0.25)
      .box(0.4, 0.13, 0.14, '#a56a4a', 0, 0.63, 0.26);
    for (let i = 0; i < 5; i++)
      r.box(
        0.055,
        0.055,
        0.02,
        ['#c0503e', '#5f8fae', SCARF, '#8c5a9b', '#e8e0cc'][i],
        -0.15 + (i % 3) * 0.075,
        0.42 - Math.floor(i / 3) * 0.075,
        -0.18,
      );
    r.box(0.03, 0.2, 0.02, INK, 0.13, 0.48, -0.18).box(0.08, 0.05, 0.05, STEEL, 0.13, 0.37, -0.19);
  },
  head(r, p) {
    const skin = '#8d5b3f';
    const hair = '#2e2220';
    r.up(0.46, 0.46, 0.44, skin, 0, 0.02, 0);
    if (p.far < 2)
      r.up(0.52, 0.34, 0.34, hair, 0, 0.12, 0.1)
        .box(0.2, 0.2, 0.2, hair, 0.24, 0.12, 0.16)
        .box(0.2, 0.2, 0.2, hair, -0.24, 0.12, 0.16);
    face(r, p, { skin, at: 0.28, front: 0.225, brow: hair, cheeks: '#a4674a', mouth: 0.11 });
    r.push().move(0, 0.47, 0).rz(-0.1).up(0.54, 0.08, 0.52, BROWN).up(0.66, 0.12, 0.6, '#3f6a4b', 0.05, 0.06, 0).pop();
    if (p.far < 2) r.box(0.13, 0.13, 0.03, SCARF, -0.12, 0.56, -0.29);
  },
  hold(r, p, s) {
    if (s < 0) {
      if (p.dark && !full(p)) lantern(r, p);
      return;
    }
    if (full(p)) return;
    // Their colours, with an otter on, more or less.
    upright(r, p, 1).limb(0, -0.82, 0, 0, 1.75, 0, 0.045, '#a9793f').move(0, 1.5, 0);
    const wave = Math.sin(p.t * 3) * 0.12;
    if (p.far > 1) {
      r.box(0.05, 0.4, 0.6, SCARF, 0, 0, 0.32);
      return;
    }
    r.ry(wave)
      .box(0.035, 0.42, 0.26, SCARF, 0, 0, 0.14)
      .move(0, 0, 0.27)
      .ry(-wave * 2)
      .box(0.035, 0.32, 0.22, SCARF, 0, 0, 0.1)
      .move(0, 0, 0.2)
      .ry(wave)
      .box(0.035, 0.18, 0.18, SCARF, 0, 0, 0.08)
      .move(0, 0, -0.47);
    if (!p.far)
      r.box(0.045, 0.1, 0.24, BROWN, 0, -0.03, 0.16)
        .box(0.045, 0.1, 0.09, BROWN, 0, 0.04, 0.07)
        .box(0.05, 0.04, 0.04, '#e8d8bd', 0, 0.02, 0.03)
        .box(0.045, 0.04, 0.14, BROWN, 0, -0.05, 0.33);
  },
  // Counting them, again.
  work(j, p) {
    const n = Math.floor(p.t * 1.6) % 6;
    j[RL] = 0.8;
    j[RB] = 0.6;
    j[RO] = 0.3;
    j[LL] = 1.45 + Math.sin(p.t * 10) * 0.06;
    j[LB] = 0.15;
    j[LO] = 0;
    j[TURN] = Math.PI + (n - 2) * 0.1;
    j[HEAD] = (n - 2) * 0.08;
    j[NOD] = -0.2;
  },
  habit(j, p) {
    const u = Math.sin(p.t * 5);
    j[RL] = 0.8 + u * 0.12;
    j[RB] = 0.6;
    j[RO] = 0.3;
    j[LL] = 2 + u * 0.5;
    j[LO] = 0.5 - u * 0.3;
    j[LB] = 0.4;
    j[TURN] = Math.PI;
    j[SWAY] = Math.sin(p.t * 2.5) * 0.1;
    j[NOD] = 0.12;
  },
};
type Kid = {
  skin: string;
  hair: string;
  hat: 'pan' | 'cap' | 'plaits' | 'acorn';
  big: number;
  has: 'bear' | 'net' | 'pack' | 'cone';
};
function scout(k: Kid): Look {
  const { skin, hair } = k;
  return {
    big: k.big,
    hip: 0.5,
    chest: 0.56,
    neck: 0.6,
    wide: 0.34,
    apart: 0.13,
    deep: 0.2,
    sleeve: JUMPER,
    hand: skin,
    scarf: '#c0503e',
    leg: (r, p, _s, hip) => bare(r, p, hip, '#6b5a3c', skin, '#d8d0b8'),
    trunk(r, p) {
      r.up(0.56, 0.6, 0.38, JUMPER);
      neckerchief(r, p, 0.57, 0.44, 0.42);
      if (k.has === 'pack' && p.far < 2)
        r.up(0.66, 0.86, 0.36, '#a5533f', 0, 0, 0.36)
          .up(0.8, 0.2, 0.24, '#6c7f9a', 0, 0.84, 0.36)
          .box(0.4, 0.3, 0.1, tint('#a5533f', 0.8), 0, 0.28, 0.56);
      if (p.far) return;
      r.box(0.58, 0.05, 0.4, tint(JUMPER, 0.8), 0, 0.03, 0);
      for (let i = 0; i < (k.has === 'cone' ? 6 : 2); i++)
        r.box(
          0.055,
          0.055,
          0.02,
          ['#c0503e', '#5f8fae', SCARF, '#8c5a9b', '#e8e0cc', '#d98a2e'][i],
          -0.19 + (i % 3) * 0.07,
          0.36 - Math.floor(i / 3) * 0.07,
          -0.2,
        );
    },
    head(r, p) {
      // As big a head as anybody's, on somebody half the size.
      r.up(0.58, 0.54, 0.54, skin, 0, 0, 0);
      if (p.far < 2) r.up(0.62, 0.36, 0.34, hair, 0, 0.2, 0.13).box(0.6, 0.1, 0.1, hair, 0, 0.5, -0.24);
      face(r, p, {
        skin,
        at: 0.28,
        front: 0.275,
        apart: 0.14,
        brow: hair,
        snout: 0.075,
        cheeks: tint(skin, 0.86),
        mouth: 0.11,
      });
      if (k.hat === 'pan') {
        r.up(0.66, 0.26, 0.62, STEEL, 0, 0.46, 0).up(0.7, 0.04, 0.66, tint(STEEL, 0.8), 0, 0.46, 0);
        if (p.far < 2) r.box(0.08, 0.05, 0.44, INK, 0.12, 0.62, 0.5);
      } else if (k.hat === 'cap') {
        r.up(0.64, 0.16, 0.6, '#3f6a4b', 0, 0.5, 0).up(0.4, 0.05, 0.26, SCARF, 0, 0.5, -0.4);
        if (!p.far) r.box(0.1, 0.05, 0.1, SCARF, 0, 0.68, 0);
      } else if (k.hat === 'plaits') {
        for (const s of [-1, 1]) {
          if (p.far < 2)
            r.push()
              .move(s * 0.32, 0.28, 0.08)
              .rz(s * (0.7 + Math.abs(Math.sin(p.step)) * p.pace * 0.5))
              .box(0.12, 0.34, 0.12, hair, 0, -0.14, 0)
              .box(0.14, 0.06, 0.14, '#c0503e', 0, -0.28, 0)
              .box(0.1, 0.1, 0.1, hair, 0, -0.35, 0)
              .pop();
        }
        r.up(0.62, 0.12, 0.42, hair, 0, 0.5, 0.06);
      } else {
        r.up(0.64, 0.12, 0.6, BROWN, 0, 0.5, 0)
          .up(0.5, 0.12, 0.46, BROWN, 0, 0.6, 0)
          .up(0.09, 0.14, 0.09, '#a9793f', 0, 0.7, 0);
      }
    },
    hold(r, p, s) {
      if (p.far || p.act === NAP) return;
      upright(r, p, s);
      if (k.has === 'bear' && s < 0)
        r.rz(0.2)
          .box(0.17, 0.22, 0.13, '#b98a52', 0, -0.14, 0)
          .box(0.17, 0.15, 0.14, '#b98a52', 0, 0.03, 0)
          .box(0.06, 0.06, 0.05, '#b98a52', 0.08, 0.12, 0)
          .box(0.06, 0.06, 0.05, '#b98a52', -0.08, 0.12, 0)
          .box(0.06, 0.05, 0.03, '#e8d8bd', 0, 0.01, -0.08);
      if (k.has === 'net' && s > 0)
        r.rx(-0.25)
          .limb(0, -0.3, 0, 0, 1, 0, 0.035, '#a9793f')
          .push()
          .move(0, 1.16, 0)
          .box(0.3, 0.03, 0.3, STEEL, 0, -0.13, 0)
          .box(0.26, 0.26, 0.26, '#eef4f0', 0, 0.02, 0)
          .pop();
      if (k.has === 'cone' && s > 0)
        r.box(0.08, 0.16, 0.08, '#d9a05c', 0, 0.04, -0.03)
          .box(0.14, 0.12, 0.14, '#f6dfe3', 0, 0.17, -0.03)
          .box(0.1, 0.08, 0.1, '#8a5a43', 0, 0.27, -0.03);
    },
    // Standing still is not something any of them can do.
    work(j, p) {
      const t = p.t + p.n * 1.7;
      const m = Math.floor(t / 3.4 + p.n) % 4;
      const u = t % 3.4;
      if (m === 0) {
        j[LIFT] = Math.max(0, Math.sin(u * 7)) * 0.12;
        j[LL] = j[RL] = 0.4;
        j[LO] = j[RO] = 0.9;
      } else if (m === 1) {
        j[HEAD] = Math.sin(u * 2.4) * 1;
        j[TIP] = 0.2;
        j[LL] = 0.6;
        j[LB] = 1;
      } else if (m === 2) {
        j[RL] = 2.8;
        j[RO] = 0.3;
        j[RB] = 0.1;
        j[LIFT] = Math.max(0, Math.sin(u * 9)) * 0.06;
        j[NOD] = 0.15;
      } else {
        j[SWAY] = Math.sin(u * 3) * 0.14;
        j[NOD] = -0.25;
        j[LL] = 0.5;
        j[LB] = 0.8;
        j[LO] = -0.1;
      }
      if (k.has === 'cone' && m !== 2) {
        j[RL] = 1.6;
        j[RB] = 1.2;
        j[RO] = -0.15;
        j[NOD] = Math.sin(u * 5) * 0.08;
      }
    },
    habit(j, p) {
      const u = Math.sin(p.t * 5 + p.n * 0.4);
      j[LL] = j[RL] = 1.4 + u * 0.5;
      j[LO] = j[RO] = 0.6;
      j[SWAY] = Math.sin(p.t * 2.5) * 0.14;
      j[NOD] = 0.15;
      j[SIT] = 0.06 + u * 0.05;
    },
  };
}
export const scouts: readonly Look[] = [
  scout({ skin: '#f0c4a0', hair: '#c9682f', hat: 'cap', big: 0.72, has: 'net' }),
  scout({ skin: '#6b4430', hair: '#2a1f1d', hat: 'plaits', big: 0.66, has: 'cone' }),
  scout({ skin: '#e5b48c', hair: '#4a3325', hat: 'pan', big: 0.7, has: 'pack' }),
  scout({ skin: '#f3cfae', hair: '#e0bb62', hat: 'acorn', big: 0.58, has: 'bear' }),
];
