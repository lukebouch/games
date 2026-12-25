// The Otter Patrol: one leader, and scouts who are all the same but for a hat, and what each has brought.
import type { Rig } from '../../../../kit/three/rig.ts';
import { tint } from '../../../../engine/look.ts';
import { NAP } from '../act.ts';
import {
  HEAD,
  LB,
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
  type Joints,
  type Look,
  type Pose,
} from '../doll.ts';
import { BRASS, INK, STEEL } from '../things.ts';
import { full, upright } from './dress.ts';

const LEATHER = '#6b4630';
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

// ---- The scouts
type Kid = {
  skin: string;
  hair: string;
  hat: keyof typeof HATS;
  big: number;
  has: 'pack' | keyof typeof HELD;
};
function scout(k: Kid): Look {
  return {
    big: k.big,
    hip: 0.5,
    chest: 0.56,
    neck: 0.6,
    wide: 0.34,
    apart: 0.13,
    deep: 0.2,
    sleeve: JUMPER,
    hand: k.skin,
    scarf: '#c0503e',
    leg: (r, p, _s, hip) => bare(r, p, hip, '#6b5a3c', k.skin, '#d8d0b8'),
    trunk: (r, p) => trunk(r, p, k),
    head: (r, p) => head(r, p, k),
    hold: (r, p, s) => hold(r, p, s, k),
    work: (j, p) => fidgets(j, p, k.has === 'cone'),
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
function trunk(r: Rig, p: Pose, k: Kid) {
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
}
/** As big as anybody's, on somebody half the size. */
function head(r: Rig, p: Pose, k: Kid) {
  const { skin, hair } = k;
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
  HATS[k.hat](r, p, hair);
}
const HATS = {
  pan(r: Rig, p: Pose) {
    r.up(0.66, 0.26, 0.62, STEEL, 0, 0.46, 0).up(0.7, 0.04, 0.66, tint(STEEL, 0.8), 0, 0.46, 0);
    if (p.far < 2) r.box(0.08, 0.05, 0.44, INK, 0.12, 0.62, 0.5);
  },
  cap(r: Rig, p: Pose) {
    r.up(0.64, 0.16, 0.6, '#3f6a4b', 0, 0.5, 0).up(0.4, 0.05, 0.26, SCARF, 0, 0.5, -0.4);
    if (!p.far) r.box(0.1, 0.05, 0.1, SCARF, 0, 0.68, 0);
  },
  plaits(r: Rig, p: Pose, hair: string) {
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
  },
  acorn(r: Rig) {
    r.up(0.64, 0.12, 0.6, BROWN, 0, 0.5, 0)
      .up(0.5, 0.12, 0.46, BROWN, 0, 0.6, 0)
      .up(0.09, 0.14, 0.09, '#a9793f', 0, 0.7, 0);
  },
};
function hold(r: Rig, p: Pose, s: number, { has }: Kid) {
  if (p.far || p.act === NAP) return;
  upright(r, p, s);
  if (has !== 'pack' && s === (has === 'bear' ? -1 : 1)) HELD[has](r);
}
/** A bear is for the left hand, and the rest for the right. */
const HELD = {
  bear(r: Rig) {
    r.rz(0.2)
      .box(0.17, 0.22, 0.13, '#b98a52', 0, -0.14, 0)
      .box(0.17, 0.15, 0.14, '#b98a52', 0, 0.03, 0)
      .box(0.06, 0.06, 0.05, '#b98a52', 0.08, 0.12, 0)
      .box(0.06, 0.06, 0.05, '#b98a52', -0.08, 0.12, 0)
      .box(0.06, 0.05, 0.03, '#e8d8bd', 0, 0.01, -0.08);
  },
  net(r: Rig) {
    r.rx(-0.25)
      .limb(0, -0.3, 0, 0, 1, 0, 0.035, '#a9793f')
      .push()
      .move(0, 1.16, 0)
      .box(0.3, 0.03, 0.3, STEEL, 0, -0.13, 0)
      .box(0.26, 0.26, 0.26, '#eef4f0', 0, 0.02, 0)
      .pop();
  },
  cone(r: Rig) {
    r.box(0.08, 0.16, 0.08, '#d9a05c', 0, 0.04, -0.03)
      .box(0.14, 0.12, 0.14, '#f6dfe3', 0, 0.17, -0.03)
      .box(0.1, 0.08, 0.1, '#8a5a43', 0, 0.27, -0.03);
  },
};
/** Standing still is not something any of them can do. */
function fidgets(j: Joints, p: Pose, hasCone: boolean) {
  const t = p.t + p.n * 1.7;
  const what = Math.floor(t / 3.4 + p.n) % FIDGETS.length;
  const u = t % 3.4;
  FIDGETS[what](j, u);
  // It is held up, but for the hand that waves.
  if (hasCone && FIDGETS[what] !== waves) {
    j[RL] = 1.6;
    j[RB] = 1.2;
    j[RO] = -0.15;
    j[NOD] = Math.sin(u * 5) * 0.08;
  }
}
function hops(j: Joints, u: number) {
  j[LIFT] = Math.max(0, Math.sin(u * 7)) * 0.12;
  j[LL] = j[RL] = 0.4;
  j[LO] = j[RO] = 0.9;
}
function looksAbout(j: Joints, u: number) {
  j[HEAD] = Math.sin(u * 2.4) * 1;
  j[TIP] = 0.2;
  j[LL] = 0.6;
  j[LB] = 1;
}
function waves(j: Joints, u: number) {
  j[RL] = 2.8;
  j[RO] = 0.3;
  j[RB] = 0.1;
  j[LIFT] = Math.max(0, Math.sin(u * 9)) * 0.06;
  j[NOD] = 0.15;
}
function scuffs(j: Joints, u: number) {
  j[SWAY] = Math.sin(u * 3) * 0.14;
  j[NOD] = -0.25;
  j[LL] = 0.5;
  j[LB] = 0.8;
  j[LO] = -0.1;
}
const FIDGETS = [hops, looksAbout, waves, scuffs];

export const scouts: readonly Look[] = [
  scout({ skin: '#f0c4a0', hair: '#c9682f', hat: 'cap', big: 0.72, has: 'net' }),
  scout({ skin: '#6b4430', hair: '#2a1f1d', hat: 'plaits', big: 0.66, has: 'cone' }),
  scout({ skin: '#e5b48c', hair: '#4a3325', hat: 'pan', big: 0.7, has: 'pack' }),
  scout({ skin: '#f3cfae', hair: '#e0bb62', hat: 'acorn', big: 0.58, has: 'bear' }),
];
