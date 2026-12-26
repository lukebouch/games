// What stands about where each of the island's people is: what they work at, what they have pitched beside it, the bed
// they get into at night, and what they leave in.
import type { Rig } from '../../../kit/three/rig.ts';
import { tint } from '../../../engine/look.ts';
import { DOLLY, FINCHES, GUS, HETTY, NELL, NORMAN, OOMPAH, OTTERS, OTTOLINE, PLUM, WICK } from './people.ts';
import { BRASS, CREAM, DEAL, GILT, HENS, INK, IRON, STEEL, WOOD, hen } from './things.ts';

const TAU = Math.PI * 2;
const RED = '#c0503e';
const GREEN = '#5f8a4e';
const DIRT = '#7a5638';
const LOAM = '#5b3f2b';
const SAIL = '#efe3c8';
/**
 * How they are to be drawn: `far` as in Pose, `t` the seconds, `turn` how far round to the left whoever works there is,
 * `busy` whether they are at it now, `dark` whether it is night, and `less` what is missing. `glow` as in Pose.
 */
export type Setting = {
  far: number;
  t: number;
  turn: number;
  busy: boolean;
  dark: boolean;
  less: string;
  glow(on: boolean): void;
};

// ---- Lettering
const FONT: Record<string, readonly number[]> = {
  A: [2, 5, 7, 5, 5],
  B: [6, 5, 6, 5, 6],
  D: [6, 5, 5, 5, 6],
  E: [7, 4, 6, 4, 7],
  G: [3, 4, 5, 5, 3],
  I: [7, 2, 2, 2, 7],
  L: [4, 4, 4, 4, 7],
  N: [5, 7, 7, 5, 5],
  O: [7, 5, 5, 5, 7],
  P: [6, 5, 6, 4, 4],
  S: [3, 4, 2, 1, 6],
  T: [7, 2, 2, 2, 2],
  U: [5, 5, 5, 5, 7],
  W: [5, 5, 7, 7, 5],
  '?': [6, 1, 2, 0, 2],
};
/**
 * A word flat on whatever faces -z, about its middle, each dot of it `k` metres. Read from in front, so it runs toward
 * -x.
 */
function word(r: Rig, text: string, k: number, c: string, x = 0, y = 0, z = 0) {
  let left = x + ((text.length * 4 - 1) / 2) * k;
  for (const l of text) {
    FONT[l]?.forEach((bits, row) => {
      for (let i = 0; i < 3; i++) {
        if (bits & (4 >> i)) {
          let n = 1;
          while (i + n < 3 && bits & (4 >> (i + n))) n++;
          r.box(n * k, k, 0.012, c, left - (i + n / 2) * k, y + (2 - row) * k, z);
          i += n;
        }
      }
    });
    left -= 4 * k;
  }
}

// ---- What they work at
/** A folding sign: two boards that lean on each other. */
function board(
  r: Rig,
  c: string,
  x: number,
  z: number,
  yaw: number,
  far: number,
  lines: readonly string[],
  ink: string,
) {
  r.push().move(x, 0, z).ry(yaw);
  for (const s of [-1, 1]) {
    r.push()
      .move(0, 0.78, 0)
      .rx(-s * 0.2)
      .box(0.56, 0.8, 0.035, c, 0, -0.38, s * 0.01);
    if (!far && s < 0) lines.forEach((l, i) => word(r, l, 0.026, ink, 0, -0.2 - i * 0.22, -0.025));
    r.pop();
  }
  r.pop();
}
const bun = (r: Rig, x: number, y: number, z: number, c = '#d99a4e') =>
  r.up(0.17, 0.08, 0.17, c, x, y, z).up(0.11, 0.05, 0.11, tint(c, 1.18), x, y + 0.075, z);
const loaf = (r: Rig, x: number, y: number, z: number, c = '#c98a45') =>
  r.up(0.18, 0.13, 0.36, c, x, y, z).up(0.13, 0.05, 0.3, tint(c, 1.2), x, y + 0.12, z);

/**
 * The rig is where they stand to work, looking the way they do. Nothing but the way ahead is sure to be clear
 * (homes.ts), so most of it goes there.
 */
export function props(r: Rig, who: number, o: Setting) {
  const { far, t } = o;
  switch (who) {
    case PLUM: {
      // Everything you left behind, in a heap, and a bin for it.
      const PAINTS = ['#e2513f', '#3f86d8', '#f1c23c', '#5fb257', '#c46ad0', '#f08a3a'];
      board(r, '#f0c332', -1.0, -1.35, 0.35, far, ['WET', 'PAINT'], INK);
      r.up(0.62, 0.8, 0.62, '#4e6b45', 1.05, 0, -1.4).up(0.7, 0.07, 0.7, tint('#4e6b45', 0.8), 1.05, 0.78, -1.4);
      for (let i = 0; i < (far ? 4 : 13); i++) {
        const a = i * 2.4;
        const d = 0.07 * Math.sqrt(i) * 1.5;
        const s = 0.11 + (i % 3) * 0.04;
        r.push()
          .move(0.05 + Math.cos(a) * d, 0, -1.02 + Math.sin(a) * d)
          .ry(a)
          .up(s, s * 0.8 + (i < 5 ? 0.1 : 0), s, PAINTS[i % 6])
          .pop();
      }
      if (far) return;
      for (const y of [0.15, 0.6]) r.box(0.65, 0.05, 0.65, tint('#4e6b45', 0.75), 1.05, y, -1.4);
      r.box(0.3, 0.05, 0.05, INK, 1.05, 0.88, -1.4)
        .box(0.16, 0.2, 0.02, CREAM, 1.05, 0.4, -1.72)
        .push()
        .move(1.2, 0.86, -1.35)
        .rz(-0.5)
        .box(0.22, 0.12, 0.04, PAINTS[0])
        .box(0.05, 0.16, 0.05, PAINTS[2], 0.1, 0.06, 0)
        .pop();
      return;
    }
    case WICK: {
      // On three legs, and turned by whoever has an eye to it.
      r.push().move(0.1, 0, -0.06).ry(o.turn).move(0, 0, -0.98);
      for (let i = 0; i < 3; i++) {
        const a = (i * TAU) / 3 + 0.5;
        r.limb(0, 1.42, 0, Math.sin(a) * 0.42, 0, Math.cos(a) * 0.42, 0.06, WOOD);
      }
      r.box(0.16, 0.12, 0.16, IRON, 0, 1.46, 0).move(0, 1.62, 0).rx(0.2);
      r.box(0.13, 0.13, 0.6, BRASS, 0, 0, 0.2)
        .box(0.18, 0.18, 0.66, BRASS, 0, 0, -0.36)
        .box(0.24, 0.24, 0.2, GILT, 0, 0, -0.76)
        .box(0.18, 0.18, 0.02, '#8fd0e6', 0, 0, -0.865);
      if (!far)
        r.box(0.2, 0.2, 0.05, tint(BRASS, 0.7), 0, 0, -0.06)
          .box(0.16, 0.16, 0.04, tint(BRASS, 0.7), 0, 0, 0.46)
          .box(0.2, 0.2, 0.04, tint(BRASS, 0.7), 0, 0, -0.62);
      r.pop();
      return;
    }
    case DOLLY: {
      // A barrow under an awning, with the day's bread in front and what is left of yesterday's behind.
      const PINK = '#e0637c';
      const C = '#fff4de';
      r.push().move(0, 0, -1.2);
      r.up(1.76, 0.36, 0.8, PINK, 0, 0.5, 0).up(1.84, 0.06, 0.9, DEAL, 0, 0.86, 0);
      for (const s of [-1, 1]) {
        r.push().move(s * 0.93, 0.36, 0.05);
        for (const a of [0, Math.PI / 4])
          r.push()
            .rx(a)
            .box(0.07, 0.68, 0.68 - (a ? 0 : 0.18), a ? '#8c3f4c' : tint(PINK, 0.8))
            .pop();
        r.box(0.1, 0.14, 0.14, GILT).pop();
        r.up(0.07, 1.4, 0.07, C, s * 0.84, 0.9, -0.34).up(0.07, 1.4, 0.07, C, s * 0.84, 0.9, 0.36);
      }
      // It hangs further over the front.
      r.push().move(0, 2.38, -0.02).rx(-0.16);
      for (let i = 0; i < 8; i++) {
        const x = -0.84 + i * 0.24;
        const c = i % 2 ? C : PINK;
        r.box(0.24, 0.06, 1.25, c, x, 0, 0);
        if (far < 2) r.box(0.24, 0.17, 0.05, c, x, -0.08, -0.64);
      }
      r.pop();
      for (let i = 0; i < (far > 1 ? 2 : far ? 3 : 5); i++)
        loaf(r, -0.72 + i * 0.22, 0.92, -0.17, i % 2 ? '#b9763a' : '#c98a45');
      if (far > 1) {
        r.pop();
        return;
      }
      for (let i = 0; i < (far ? 3 : 9); i++)
        bun(
          r,
          0.42 + (i % 3) * 0.19 - 0.05,
          0.92 + (i > 7 ? 0.1 : 0),
          -0.27 + Math.floor(i / 3) * 0.2,
          i % 4 === 1 ? '#c5803c' : '#d99a4e',
        );
      if (!far) {
        r.up(0.34, 0.03, 0.34, STEEL, -0.55, 0.92, 0.24)
          .up(0.28, 0.16, 0.28, '#f7d6de', -0.55, 0.95, 0.24)
          .up(0.3, 0.04, 0.3, PINK, -0.55, 1.1, 0.24)
          .up(0.07, 0.07, 0.07, '#d5303a', -0.55, 1.14, 0.24);
        r.box(0.9, 0.24, 0.03, C, 0, 0.68, -0.415);
        word(r, 'BUNS', 0.036, '#8c3f4c', 0, 0.68, -0.435);
      }
      r.pop();
      return;
    }
    case FINCHES: {
      // Out of all that is in front of them, the one thing they have not seen is what is sitting on their bird table.
      r.up(0.09, 1.02, 0.09, WOOD, 0.5, 0, -1.45).up(0.62, 0.05, 0.46, DEAL, 0.5, 1.0, -1.45);
      for (const s of [-1, 1])
        r.up(0.05, 0.4, 0.05, WOOD, 0.5 + s * 0.27, 1.04, -1.45)
          .push()
          .move(0.5 + s * 0.17, 1.5, -1.45)
          .rz(s * -0.55)
          .box(0.44, 0.045, 0.56, '#8f5a3c')
          .pop();
      if (far > 1) return;
      const hop = Math.max(0, Math.sin(t * 2.1)) ** 8;
      const x = 0.42 + Math.round(Math.sin(t * 0.37)) * 0.14;
      r.push()
        .move(x, 1.05 + hop * 0.08, -1.5)
        .ry(Math.PI + Math.sin(t * 0.8) * 0.8)
        .up(0.13, 0.12, 0.19, '#3f86d8')
        .up(0.11, 0.08, 0.05, '#f0823a', 0, 0.01, -0.09)
        .up(0.1, 0.1, 0.1, '#3f86d8', 0, 0.1, -0.05)
        .box(0.03, 0.025, 0.05, INK, 0, 0.145, -0.12)
        .box(0.05, 0.025, 0.12, '#2f66ae', 0, 0.09, 0.13)
        .pop();
      if (!far)
        r.up(0.3, 0.02, 0.2, '#e8d9a0', 0.5, 1.05, -1.42)
          .up(0.05, 0.03, 0.05, '#c98a45', 0.7, 1.05, -1.5)
          .up(0.05, 0.03, 0.05, '#c98a45', 0.34, 1.05, -1.33);
      return;
    }
    case OTTOLINE: {
      // To her right and turned to her, so that she can see round it, and be seen. What is on it is drawn by canvas.ts.
      easel(r);
      r.box(0.07, 0.05, 0.05, WOOD, 0, 1.92, -0.03);
      if (!far)
        r.up(0.26, 0.03, 0.18, WOOD, -0.8, 0.5, 0.2)
          .limb(-0.9, 0, 0.3, -0.72, 0.5, 0.12, 0.03, WOOD)
          .limb(-0.7, 0, 0.3, -0.88, 0.5, 0.12, 0.03, WOOD)
          .up(0.1, 0.12, 0.1, '#8fd0e6', -0.84, 0.53, 0.2)
          .up(0.07, 0.1, 0.07, '#e2513f', -0.7, 0.53, 0.2)
          .up(0.07, 0.1, 0.07, '#f1c23c', -0.72, 0.53, 0.12);
      r.pop();
      return;
    }
    case NELL: {
      // An old pot to sit on, and one for whatever comes up.
      r.up(0.5, 0.05, 0.5, '#8d6b45', 0, 0, 0.13).up(0.5, 0.05, 0.5, '#8d6b45', 0, 0.3, 0.13);
      for (const [x, z] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
        [0, 1],
        [0, -1],
      ])
        r.up(0.05, 0.34, 0.05, '#6d5236', x * 0.22, 0, 0.13 + z * 0.22);
      if (far) return;
      r.up(0.36, 0.34, 0.36, STEEL, 0.72, 0, 0.1).up(0.38, 0.04, 0.38, tint(STEEL, 0.8), 0.72, 0.32, 0.1);
      const kick = Math.max(0, Math.sin(t * 0.7)) ** 20 * Math.sin(t * 40) * 0.3;
      r.push()
        .move(0.68, 0.34, 0.1)
        .rz(0.2 + kick)
        .box(0.1, 0.24, 0.05, '#6fa8b8', 0, 0.06, 0)
        .box(0.22, 0.07, 0.04, '#5a8fa0', 0, 0.2, 0)
        .pop()
        .push()
        .move(0.8, 0.34, 0.12)
        .rz(-0.35)
        .box(0.09, 0.2, 0.05, '#d98a6a', 0, 0.05, 0)
        .box(0.19, 0.06, 0.04, '#c0704f', 0, 0.17, 0)
        .pop();
      return;
    }
    case GUS: {
      // The hole, what has come out of it, and what it is hoped to be.
      r.up(0.95, 0.02, 0.8, LOAM, 0, 0, -1.05).up(0.6, 0.03, 0.5, '#33241a', 0, 0, -1.05);
      for (let i = 0; i < (far ? 5 : 11); i++) {
        const a = i * 0.62 - 0.5;
        const s = 0.2 + ((i * 7) % 4) * 0.05;
        r.push()
          .move(Math.cos(a) * 0.62, 0, -1.05 + Math.sin(a) * 0.52)
          .ry(a * 2)
          .up(s, s * 0.6, s, i % 3 ? DIRT : LOAM)
          .pop();
      }
      r.up(0.9, 0.3, 0.75, DIRT, 0.95, 0, -1.65).up(0.55, 0.24, 0.45, tint(DIRT, 1.12), 0.93, 0.28, -1.65);
      r.up(0.07, 1.15, 0.07, WOOD, -0.95, 0, -1.55).box(0.98, 0.42, 0.05, DEAL, -0.95, 1.05, -1.6);
      if (far) return;
      word(r, 'GOLD?', 0.044, '#8c2f2a', -0.95, 1.05, -1.632);
      r.up(0.08, 0.08, 0.08, '#ffd24a', 0.75, 0.5, -1.55)
        .up(0.06, 0.05, 0.06, '#ffd24a', 0.2, 0.04, -1.15)
        .box(0.1, 0.02, 0.1, '#e2513f', 0.98, 0.53, -1.6);
      return;
    }
    case NORMAN: {
      // It has been asked, and does not know either.
      const ARMS = [
        ['#e2513f', 1.98, 0.5],
        ['#f1c23c', 1.7, 2.7],
        ['#3f86d8', 1.42, 4.6],
      ] as const;
      r.up(0.11, 2.2, 0.11, WOOD, 1.05, 0, -1.45).up(0.17, 0.08, 0.17, tint(WOOD, 0.8), 1.05, 2.2, -1.45);
      for (const [c, y, yaw] of ARMS) {
        r.push()
          .move(1.05, y, -1.45)
          .ry(yaw)
          .box(0.86, 0.2, 0.05, c, 0.36, 0, 0)
          .push()
          .move(0.8, 0, 0)
          .rz(Math.PI / 4)
          .box(0.142, 0.142, 0.05, c)
          .pop();
        if (!far) {
          word(r, '?', 0.03, CREAM, 0.36, 0, -0.03);
        }
        r.pop();
      }
      // Wheels on it, and everywhere that he thinks he has been.
      r.up(0.6, 0.78, 0.3, '#2fb0a8', -0.85, 0.08, 0.1)
        .box(0.05, 0.34, 0.05, STEEL, -1.05, 1, 0.16)
        .box(0.05, 0.34, 0.05, STEEL, -0.65, 1, 0.16)
        .box(0.46, 0.06, 0.06, INK, -0.85, 1.18, 0.16);
      if (far) return;
      for (const x of [-1.08, -0.62])
        r.box(0.06, 0.12, 0.12, INK, x, 0.06, 0.14).box(
          0.04,
          0.8,
          0.32,
          tint('#2fb0a8', 0.75),
          x + (x < -0.8 ? 0.06 : -0.06),
          0.48,
          0.1,
        );
      r.box(0.17, 0.13, 0.01, '#f1c23c', -0.96, 0.66, -0.055)
        .push()
        .move(-0.74, 0.5, -0.055)
        .rz(0.3)
        .box(0.17, 0.12, 0.012, '#e2513f')
        .pop()
        .push()
        .move(-0.94, 0.33, -0.055)
        .rz(-0.2)
        .box(0.18, 0.13, 0.012, CREAM)
        .box(0.09, 0.06, 0.015, '#3f86d8')
        .pop()
        .box(0.12, 0.12, 0.01, '#c46ad0', -0.72, 0.24, -0.055);
      return;
    }
    case OTTERS: {
      // A fire that has been laid very well by somebody who is not allowed to light it.
      if (far > 1) return;
      for (let i = 0; i < 7; i++) {
        const a = (i * TAU) / 7;
        r.push()
          .move(Math.cos(a) * 0.42, 0, -1.3 + Math.sin(a) * 0.42)
          .ry(a * 1.7)
          .up(0.2, 0.13, 0.17, i % 2 ? '#8d8f96' : '#a7a9ae')
          .pop();
      }
      for (let i = 0; i < 4; i++) {
        const a = (i * TAU) / 4 + 0.3;
        r.limb(
          Math.cos(a) * 0.27,
          0.02,
          -1.3 + Math.sin(a) * 0.27,
          Math.cos(a) * -0.03,
          0.4,
          -1.3 - Math.sin(a) * 0.03,
          0.065,
          i % 2 ? WOOD : '#8a5a34',
        );
      }
      if (!far)
        r.limb(0.75, 0.02, -1.2, 0.35, 0.5, -1.27, 0.025, DEAL).box(0.09, 0.09, 0.09, '#fff6ec', 0.35, 0.5, -1.27);
      return;
    }
    case HETTY: {
      // They have come to be fed. One of them has only come to look.
      const three = o.less === 'hen' ? 2 : 3;
      if (!far) {
        for (let i = 0; i < 12; i++) {
          const a = i * 2.4;
          const d = 0.25 + i * 0.05;
          r.box(0.035, 0.015, 0.035, '#e8c35a', Math.cos(a) * d, 0.012, -1.05 + Math.sin(a) * d * 0.7);
        }
      }
      for (let i = 0; i < three; i++) {
        const u = t * 0.21 + i * 2.1;
        r.push()
          .move(Math.sin(u) * 0.75 + (i - 1) * 0.25, 0, -1.15 + Math.cos(u * 1.3) * 0.42)
          .ry(Math.atan2(-Math.cos(u) * 0.75, Math.sin(u * 1.3) * 0.55) + (i - 1) * 0.4);
        hen(r, t * (0.9 + i * 0.13) + i * 2.3, HENS[(i + 3) % 4], far);
        r.pop();
      }
      return;
    }
    case OOMPAH: {
      // The music, which is not looked at, and a hat, which is.
      r.limb(0, 0, -1.25, 0, 0.95, -1.12, 0.045, INK);
      for (const [x, z] of [
        [-0.24, -1.1],
        [0.24, -1.1],
        [0, -1.5],
      ])
        r.limb(0, 0.3, -1.22, x, 0.01, z, 0.035, INK);
      r.push()
        .move(0, 1.02, -1.1)
        .rx(-0.5)
        .box(0.62, 0.42, 0.03, INK)
        .box(0.27, 0.36, 0.02, CREAM, -0.145, 0, 0.025)
        .box(0.27, 0.36, 0.02, CREAM, 0.145, 0, 0.025);
      if (!far) {
        for (const s of [-1, 1]) {
          for (let i = 0; i < 4; i++)
            r.box(0.21, 0.012, 0.01, '#8a8f98', s * 0.145, 0.12 - i * 0.08, 0.036).box(
              0.03,
              0.035,
              0.012,
              INK,
              s * 0.145 + (((i * 5) % 4) - 1.5) * 0.05,
              0.13 - i * 0.08,
              0.037,
            );
        }
      }
      r.pop();
      if (far > 1) return;
      r.up(0.52, 0.03, 0.52, INK, 0.7, 0, -1.55)
        .up(0.34, 0.24, 0.34, INK, 0.7, 0.0, -1.55)
        .up(0.26, 0.02, 0.26, RED, 0.7, 0.23, -1.55);
      if (!far)
        r.up(0.07, 0.03, 0.07, GILT, 0.66, 0.24, -1.5)
          .up(0.07, 0.03, 0.07, GILT, 0.76, 0.24, -1.6)
          .up(0.07, 0.03, 0.07, STEEL, 0.72, 0.26, -1.52);
      return;
    }
  }
}
/** The easel, and the rig left where the middle of its canvas is, which faces +z. Pop it after. */
export function easel(r: Rig) {
  const { x, z, yaw } = EASEL;
  r.push().move(x, 0, z).ry(yaw);
  r.limb(-0.42, 0, 0.12, -0.08, 2, -0.12, 0.05, WOOD)
    .limb(0.42, 0, 0.12, 0.08, 2, -0.12, 0.05, WOOD)
    .limb(0, 0, -0.62, 0, 1.75, -0.13, 0.05, WOOD);
  r.box(1.1, 0.05, 0.14, WOOD, 0, EASEL.y - EASEL.h / 2 - 0.03, 0.05);
}
/** Where the canvas is from where she stands, and its size, in metres. */
export const EASEL = { x: 0.62, y: 1.36, z: -0.86, yaw: -0.62, w: 1.12, h: 0.8 } as const;
/** From the easel's feet to the canvas's middle, leaning back. */
export const onEasel = (r: Rig) => r.move(0, EASEL.y, 0.02).rx(-0.12);

// ---- What they have pitched beside it, by day, and by night for those who don't sleep
/** A square tent with its flap open. */
function tent(r: Rig, c: string, w: number, h: number, l: number, far: number) {
  const a = Math.atan2(w / 2, h);
  const s = Math.hypot(w / 2, h);
  for (const q of [-1, 1])
    r.push()
      .move((q * w) / 4, h / 2, 0)
      .rz(q * a)
      .box(0.06, s + 0.05, l, q > 0 ? tint(c, 0.86) : c)
      .pop();
  r.up(w * 0.72, h * 0.34, 0.05, tint(c, 0.62), 0, 0, l / 2 - 0.1).up(
    w * 0.4,
    h * 0.34,
    0.05,
    tint(c, 0.62),
    0,
    h * 0.34,
    l / 2 - 0.1,
  );
  r.up(w * 0.7, h * 0.3, 0.05, '#3a3340', 0, 0, -l / 2 + 0.2)
    .up(w * 0.42, h * 0.36, 0.05, '#3a3340', 0, h * 0.28, -l / 2 + 0.2)
    .box(0.07, 0.07, l + 0.2, WOOD, 0, h + 0.02, 0);
  if (far) return;
  for (const q of [-1, 1]) {
    for (const z of [-l / 2, l / 2]) r.limb(q * w * 0.3, h * 0.42, z, q * (w / 2 + 0.25), 0.02, z * 1.12, 0.02, CREAM);
  }
  r.push()
    .move(-w * 0.2, h * 0.34, -l / 2 - 0.02)
    .rz(-0.5)
    .box(0.26, h * 0.62, 0.03, tint(c, 1.12))
    .pop();
}
/** A lantern by it, so that it is somewhere to come to in the dark. */
function lamp(r: Rig, o: Setting, x: number, z: number, c = BRASS) {
  r.up(0.24, 0.06, 0.24, c, x, 0, z).up(0.26, 0.07, 0.26, c, x, 0.34, z).box(0.04, 0.12, 0.04, c, x, 0.46, z);
  if (o.dark) o.glow(true);
  r.up(0.17, 0.28, 0.17, o.dark ? '#ffd98a' : '#cfe3e6', x, 0.06, z);
  if (o.dark) o.glow(false);
}
/** `r` is in the middle of a square two and a half metres across, looking at where they work. */
export function camp(r: Rig, who: number, o: Setting) {
  const { far, t } = o;
  if (o.dark && far < 2) lamp(r, o, -0.95, -1);
  switch (who) {
    case PLUM: {
      // Nineteen years of a hut that is only as wide as one ranger.
      const C = '#6f8a55';
      const WHITE = '#f4ecd6';
      r.up(1.45, 2, 1.35, C, 0, 0, 0.2)
        .up(1.75, 0.12, 1.7, '#7a4a35', 0, 2, 0.15)
        .up(1.3, 0.14, 1.25, '#7a4a35', 0, 2.12, 0.15)
        .up(0.8, 0.12, 0.8, '#7a4a35', 0, 2.26, 0.15);
      r.up(0.95, 0.75, 0.04, o.dark ? '#5a4a3a' : '#33414a', 0, 1, -0.49).up(1.1, 0.07, 0.34, WHITE, 0, 0.94, -0.62);
      if (o.dark) {
        o.glow(true);
        r.up(0.88, 0.68, 0.03, '#ffdf9a', 0, 1.04, -0.5);
        o.glow(false);
      }
      if (far) return;
      for (const y of [0.3, 0.6, 1.8]) r.box(1.49, 0.04, 1.39, tint(C, 0.82), 0, y, 0.2);
      for (const x of [-0.7, 0.7]) r.up(0.08, 2, 0.08, WHITE, x, 0, -0.47);
      r.up(0.16, 0.12, 0.12, RED, 0.35, 1.01, -0.64)
        .box(0.4, 0.3, 0.02, CREAM, 0, 0.5, -0.5)
        .box(0.3, 0.03, 0.02, INK, 0, 0.56, -0.515)
        .box(0.3, 0.03, 0.02, INK, 0, 0.5, -0.515)
        .box(0.18, 0.03, 0.02, INK, 0.06, 0.44, -0.515);
      return;
    }
    case WICK: {
      // The spare lamp, which has never been wanted.
      r.up(1.5, 0.12, 1.5, '#e9e4d8')
        .up(1.1, 0.75, 1.1, '#f4f1ea', 0, 0.12, 0)
        .up(1.16, 0.24, 1.16, RED, 0, 0.36, 0)
        .up(1.3, 0.08, 1.3, INK, 0, 0.87, 0);
      if (o.dark) o.glow(true);
      r.push()
        .move(0, 0.95, 0)
        .ry(o.dark ? t * 0.8 : 0.5)
        .up(0.52, 0.6, 0.52, o.dark ? '#ffe9a8' : '#bfe0e4')
        .pop();
      if (o.dark) o.glow(false);
      for (const [x, z] of [
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ])
        r.up(0.06, 0.62, 0.06, INK, x * 0.36, 0.95, z * 0.36);
      r.up(1, 0.1, 1, RED, 0, 1.56, 0).up(0.6, 0.18, 0.6, RED, 0, 1.66, 0).up(0.12, 0.24, 0.12, GILT, 0, 1.84, 0);
      if (!far)
        r.up(0.7, 0.14, 0.7, '#c9b186', 0.85, 0, -0.75).up(0.5, 0.1, 0.5, tint('#c9b186', 0.85), 0.85, 0.13, -0.75);
      return;
    }
    case DOLLY: {
      // It has been going since four.
      const B = '#c0664a';
      r.up(1.5, 0.6, 1.3, '#a9a39a')
        .up(1.35, 0.55, 1.15, B, 0, 0.6, 0)
        .up(1.05, 0.28, 0.95, B, 0, 1.15, 0)
        .up(0.34, 0.9, 0.34, B, 0, 1.4, 0.2)
        .up(0.44, 0.1, 0.44, '#a9a39a', 0, 2.3, 0.2);
      o.glow(true);
      r.up(0.6, 0.34, 0.04, '#ff9a3c', 0, 0.68, -0.585);
      o.glow(false);
      if (far > 1) return;
      r.up(0.78, 0.1, 0.1, '#a9a39a', 0, 1.04, -0.58)
        .up(0.1, 0.44, 0.1, '#a9a39a', -0.36, 0.62, -0.58)
        .up(0.1, 0.44, 0.1, '#a9a39a', 0.36, 0.62, -0.58);
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.32 + i / 3) % 1;
        const s = 0.16 + u * 0.34;
        r.push()
          .move(u * u * 0.5, 2.45 + u * 1.5, 0.2)
          .ry(u * 3 + i)
          .box(s, s, s, '#e9e6e0')
          .pop();
      }
      if (far) return;
      for (let i = 0; i < 6; i++)
        r.push()
          .move(0.92, 0.09 + (i > 2 ? (i > 4 ? 0.34 : 0.17) : 0), -0.42 + (i % 3) * 0.18 + (i > 2 ? 0.09 : 0))
          .box(0.5, 0.15, 0.15, i % 2 ? WOOD : DEAL)
          .pop();
      return;
    }
    case FINCHES: {
      // Somewhere to sit down, for when that turns out to be a leaf.
      r.up(2, 0.025, 1.7, RED);
      if (far < 2) {
        for (let i = 0; i < 4; i++)
          r.up(0.14, 0.032, 1.7, i % 2 ? '#2f4f6a' : CREAM, -0.75 + i * 0.5).up(
            2,
            0.03,
            0.12,
            i % 2 ? '#2f4f6a' : CREAM,
            0,
            0,
            -0.63 + i * 0.42,
          );
      }
      if (far) return;
      r.up(0.6, 0.32, 0.4, '#b98a4e', 0.55, 0.03, 0.3)
        .up(0.64, 0.05, 0.44, '#8d6636', 0.55, 0.33, 0.3)
        .box(0.05, 0.3, 0.05, '#8d6636', 0.27, 0.5, 0.3)
        .box(0.05, 0.3, 0.05, '#8d6636', 0.83, 0.5, 0.3)
        .box(0.6, 0.05, 0.05, '#8d6636', 0.55, 0.66, 0.3);
      for (const x of [-0.5, 0.05])
        r.up(0.26, 0.03, 0.26, '#f4f1ea', x, 0.03, -0.25).up(0.13, 0.1, 0.13, '#8fbfae', x + 0.24, 0.03, -0.4);
      r.up(0.22, 0.05, 0.14, '#e8b96a', -0.5, 0.06, -0.25)
        .push()
        .move(-0.45, 0.05, 0.4)
        .ry(0.4)
        .up(0.34, 0.05, 0.26, '#4a6a8c')
        .up(0.3, 0.02, 0.22, CREAM, 0, 0.045, 0)
        .pop();
      return;
    }
    case OTTOLINE: {
      // Some of the others. They are of somebody else, or a horse.
      const PICTURES = [
        ['#8fd0e6', '#5fb257', '#e2513f'],
        ['#f1c23c', '#c46ad0', '#3f86d8'],
        ['#f7d6de', '#2f4f6a', '#f08a3a'],
      ] as const;
      r.up(2, 0.08, 0.12, WOOD, 0, 0.3, 0.1)
        .up(0.07, 1.25, 0.07, WOOD, -0.95, 0, 0.18)
        .up(0.07, 1.25, 0.07, WOOD, 0.95, 0, 0.18)
        .up(2, 0.06, 0.06, WOOD, 0, 1.15, 0.18);
      PICTURES.forEach(([sky, land, body], i) => {
        r.push()
          .move(-0.66 + i * 0.66, 0.72 + (i % 2) * 0.04, 0.02)
          .rx(0.14)
          .rz((i - 1) * 0.05)
          .box(0.56, 0.7, 0.05, i === 1 ? GILT : DEAL)
          .box(0.46, 0.6, 0.03, sky, 0, 0, -0.02);
        if (far < 2) {
          r.box(0.46, 0.2, 0.03, land, 0, -0.2, -0.026)
            .box(0.14, 0.24, 0.03, body, 0.02, -0.02, -0.032)
            .box(0.12, 0.12, 0.03, '#f3cfae', 0.02, 0.15, -0.034);
          if (i === 2) r.box(0.2, 0.09, 0.03, body, -0.08, 0.16, -0.036);
        }
        r.pop();
      });
      return;
    }
    case NELL: // Pots, and a line of what did not get away.
      for (const [x, y, z, c] of [
        [-0.5, 0, 0.3, '#e2513f'],
        [0.35, 0, 0.35, '#3f86d8'],
        [-0.05, 0.52, 0.32, '#f1c23c'],
      ] as const) {
        r.push()
          .move(x, y, z)
          .up(0.78, 0.06, 0.62, '#8d6b45')
          .up(0.74, 0.44, 0.58, '#4a4038', 0, 0.05, 0)
          .box(0.78, 0.05, 0.62, '#8d6b45', 0, 0.5, 0);
        if (far < 2) {
          for (const a of [-1, 1]) {
            for (const b of [-1, 0, 1])
              r.up(0.05, 0.5, 0.64, '#8d6b45', b * 0.36, 0, 0).box(0.8, 0.03, 0.64, c, 0, 0.18 + a * 0.1, 0);
          }
        }
        r.pop();
      }
      for (const x of [-1, 1]) r.up(0.07, 1.65, 0.07, WOOD, x * 0.95, 0, -0.45);
      r.box(1.9, 0.03, 0.03, CREAM, 0, 1.58, -0.45);
      if (far > 1) return;
      for (let i = 0; i < 4; i++)
        r.push()
          .move(-0.6 + i * 0.4, 1.56, -0.45)
          .rx(Math.sin(t * 1.3 + i) * 0.1)
          .box(0.15, 0.36, 0.04, ['#8fa7b0', '#d98a6a', '#8fa7b0', '#6fa8b8'][i], 0, -0.24, 0)
          .box(0.22, 0.09, 0.03, ['#7a929c', '#c0704f', '#7a929c', '#5a8fa0'][i], 0, -0.45, 0)
          .box(0.03, 0.03, 0.045, INK, 0.03, -0.13, 0)
          .pop();
      return;
    case GUS: {
      // A tent that has been mended with other tents, and a barrow for the gold.
      r.push().move(-0.15, 0, 0.35);
      tent(r, '#c9ad7d', 1.7, 1.5, 1.4, far);
      if (!far)
        r.push()
          .move(-0.5, 0.75, -0.2)
          .rz(-0.52)
          .box(0.09, 0.4, 0.4, '#8c5a6b')
          .pop()
          .push()
          .move(0.38, 1, 0.3)
          .rz(0.52)
          .box(0.09, 0.3, 0.35, '#5f7a8c')
          .pop();
      r.pop();
      if (far > 1) return;
      r.push()
        .move(0.75, 0, -0.75)
        .ry(0.5)
        .box(0.56, 0.3, 0.7, IRON, 0, 0.45, 0)
        .box(0.46, 0.06, 0.6, LOAM, 0, 0.58, 0)
        .box(0.08, 0.36, 0.36, INK, 0, 0.18, -0.42)
        .limb(-0.22, 0.4, 0.2, -0.26, 0.5, 0.9, 0.05, WOOD)
        .limb(0.22, 0.4, 0.2, 0.26, 0.5, 0.9, 0.05, WOOD)
        .box(0.05, 0.32, 0.05, WOOD, -0.22, 0.16, 0.3)
        .box(0.05, 0.32, 0.05, WOOD, 0.22, 0.16, 0.3)
        .pop();
      return;
    }
    case NORMAN: // It came in a bag, with a picture of how it goes. He held that the wrong way up too.
      r.push()
        .move(0, 1.32, 0.1)
        .rx(0.12)
        .rz(Math.PI + 0.14);
      tent(r, '#f08a3a', 1.7, 1.3, 1.5, far);
      r.pop();
      if (!far)
        r.limb(0.7, 0, -0.2, 0.62, 1.2, 0, 0.04, STEEL)
          .limb(-0.7, 0, 0.3, -0.6, 1.3, 0.2, 0.04, STEEL)
          .up(0.4, 0.03, 0.3, CREAM, 0.5, 0, -0.95)
          .up(0.12, 0.035, 0.3, '#e2513f', 0.56, 0, -0.95)
          .limb(-0.4, 0.03, -0.9, -0.1, 0.03, -1.05, 0.03, STEEL)
          .limb(-0.5, 0.03, -1, -0.65, 0.03, -0.75, 0.03, STEEL);
      return;
    case OTTERS: // Six in here, or five.
      r.push().move(0, 0, 0.25);
      tent(r, '#e8a23c', 2, 1.55, 1.7, far);
      r.pop();
      r.up(0.05, 2.2, 0.05, WOOD, 1, 0, -0.7);
      r.push()
        .move(1, 2.05, -0.7)
        .ry(-Math.PI / 2 + Math.sin(t * 2.3) * 0.2)
        .box(0.03, 0.26, 0.42, GREEN, 0, 0, -0.22)
        .box(0.035, 0.14, 0.2, '#e8c547', 0, 0, -0.5)
        .pop();
      if (!far) {
        for (let i = 0; i < 5; i++)
          r.push()
            .move(-0.85 + i * 0.2, 0, -0.85 - (i % 2) * 0.12)
            .ry(i)
            .up(0.11, 0.13, 0.2, i % 2 ? '#4b3527' : '#3f5a45')
            .pop();
      }
      return;
    case HETTY: {
      // Theirs. She pays them rent.
      const C = '#c2453b';
      for (const [x, z] of [
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ])
        r.up(0.09, 0.5, 0.09, WOOD, x * 0.55, 0, 0.15 + z * 0.42);
      r.up(1.3, 0.85, 1, C, 0, 0.46, 0.15).up(0.8, 0.3, 1, C, 0, 1.3, 0.15);
      for (const s of [-1, 1])
        r.push()
          .move(s * 0.4, 1.5, 0.15)
          .rz(s * -0.62)
          .box(1.06, 0.08, 1.26, '#5d6470')
          .pop();
      if (far > 1) return;
      r.up(0.34, 0.44, 0.03, '#33241a', -0.25, 0.48, -0.36)
        .up(0.44, 0.06, 0.04, CREAM, -0.25, 0.92, -0.37)
        .up(0.06, 0.46, 0.04, CREAM, -0.45, 0.48, -0.37)
        .up(0.06, 0.46, 0.04, CREAM, -0.05, 0.48, -0.37)
        .up(0.28, 0.24, 0.03, o.dark ? '#ffdf9a' : '#8fb7c4', 0.35, 0.78, -0.36)
        .box(0.32, 0.04, 0.04, CREAM, 0.35, 0.9, -0.37)
        .box(0.04, 0.28, 0.04, CREAM, 0.35, 0.9, -0.37);
      r.push().move(-0.25, 0.25, -0.72).rx(-0.62).box(0.32, 0.04, 0.9, DEAL);
      if (!far) {
        for (let i = 0; i < 4; i++) r.box(0.32, 0.03, 0.04, WOOD, 0, 0.03, -0.3 + i * 0.2);
      }
      r.pop();
      if (!far) {
        r.push()
          .move(0.1, 1.66, 0.1)
          .ry(Math.sin(t * 0.3) * 1.2);
        hen(r, t * 0.8 + 4, HENS[1]);
        r.pop();
      }
      return;
    }
    case OOMPAH: {
      // One of the seats is taken.
      for (let i = 0; i < 3; i++) {
        const x = -0.75 + i * 0.72;
        const c = ['#e2513f', '#f1c23c', '#3f86d8'][i];
        r.push()
          .move(x, 0, 0.1 + (i % 2) * 0.25)
          .ry((i - 1) * 0.2);
        for (const a of [-1, 1])
          r.limb(a * 0.2, 0, -0.22, a * 0.2, 0.5, 0.2, 0.04, STEEL).limb(
            a * 0.2,
            0,
            0.22,
            a * 0.2,
            0.95,
            0.12,
            0.04,
            STEEL,
          );
        r.box(0.46, 0.05, 0.42, c, 0, 0.45, -0.02).box(0.46, 0.26, 0.05, c, 0, 0.84, 0.15);
        if (i === 1 && far < 2) {
          // A very good listener.
          const B = '#a8703c';
          r.push()
            .rz(Math.sin(t * 3.7) * 0.06)
            .up(0.3, 0.32, 0.24, B, 0, 0.47, 0)
            .up(0.3, 0.26, 0.26, B, 0, 0.77, -0.02)
            .up(0.1, 0.1, 0.08, B, -0.14, 0.99, 0)
            .up(0.1, 0.1, 0.08, B, 0.14, 0.99, 0)
            .box(0.13, 0.1, 0.06, '#d9b07a', 0, 0.85, -0.16)
            .box(0.05, 0.04, 0.03, INK, 0, 0.88, -0.2)
            .box(0.04, 0.04, 0.02, INK, -0.08, 0.94, -0.155)
            .box(0.04, 0.04, 0.02, INK, 0.08, 0.94, -0.155)
            .box(0.12, 0.12, 0.24, B, -0.09, 0.53, -0.2)
            .box(0.12, 0.12, 0.24, B, 0.09, 0.53, -0.2)
            .pop();
        }
        r.pop();
      }
      return;
    }
  }
}

// ---- To bed, and away
const QUILTS: Record<number, readonly [string, string, string]> = {
  [DOLLY]: ['#e0637c', '#fff4de', '#f1c23c'],
  [FINCHES]: ['#4a6a8c', '#b0843a', '#efe3c8'],
  [OTTOLINE]: ['#a48fd0', '#e2513f', '#f1c23c'],
  [NORMAN]: ['#2fb0a8', '#f08a3a', '#fff4de'],
  [HETTY]: ['#c2453b', '#f4ecd6', '#6b86a8'],
  [OOMPAH]: ['#9c3a44', '#e6bd5a', '#24304a'],
};
/** Out in the open, and made up properly. The rig is at its middle, its foot to -z, and `two` is for two. */
export function bed(r: Rig, who: number, o: Setting, asleep: boolean, two: boolean) {
  const w = two ? 1.95 : 1.2;
  const [a, b, c] = QUILTS[who] ?? QUILTS[NORMAN];
  const { far, t } = o;
  const up = asleep ? 0.38 + Math.sin(t * 1.6) * 0.02 : 0.1;
  r.push().move(two ? 0.42 : 0, 0, 0);
  for (const s of [-1, 1]) {
    for (const [z, h] of [
      [1.1, 1.3],
      [-1.1, 0.85],
    ])
      r.up(0.08, h, 0.08, BRASS, (s * w) / 2, 0, z).up(0.13, 0.13, 0.13, GILT, (s * w) / 2, h, z);
  }
  r.box(w, 0.07, 0.07, BRASS, 0, 1.2, 1.1)
    .box(w, 0.07, 0.07, BRASS, 0, 0.78, -1.1)
    .up(w - 0.04, 0.2, 2.16, IRON, 0, 0.2, 0)
    .up(w, 0.18, 2.12, '#f7f3ea', 0, 0.38, 0);
  if (!far) {
    for (let x = -w / 2 + 0.2; x < w / 2 - 0.1; x += 0.2)
      r.up(0.035, 0.7, 0.035, BRASS, x, 0.5, 1.1).up(0.035, 0.3, 0.035, BRASS, x, 0.5, -1.1);
  }
  for (const s of two ? [-1, 1] : [0]) {
    r.up(two ? 0.8 : 0.9, 0.16, 0.42, '#ffffff', s * 0.45, 0.55, 0.8);
    if (asleep)
      r.push()
        .move(s * 0.45, 0.68, 0.76)
        .rx(-PROPPED)
        .box(two ? 0.78 : 0.88, 0.28, 0.5, '#fbf8f2')
        .pop();
  }
  // Turned down at the top, and over whoever is under it, higher at their end than at their feet.
  r.up(w + 0.16, 0.38, 1.2, a, 0, 0.2, -0.44)
    .push()
    .move(0, 0.55, -1.04)
    .rx(asleep ? -0.2 : 0);
  r.up(w + 0.1, up + 0.3, 1.24, a, 0, -0.3, 0.62).up(w + 0.12, up + 0.33, 0.2, '#f7f3ea', 0, -0.3, 1.2);
  if (far < 2) {
    const n = two ? 5 : 3;
    for (let i = 0; i < n * 4; i++) {
      if ((i + Math.floor(i / n)) % 2 || (!far && i % 5 === 0))
        r.up(
          w / n - 0.06,
          0.03,
          0.24,
          i % 3 ? b : c,
          -w / 2 + (((i % n) + 0.5) * w) / n,
          up - 0.005,
          0.16 + Math.floor(i / n) * 0.29,
        );
    }
  }
  r.pop();
  if (!far) {
    r.up(0.34, 0.4, 0.34, DEAL, w / 2 + 0.3, 0, 0.9);
    for (const s of [-1, 1])
      r.push()
        .move(-w / 2 - 0.25 + s * 0.09, 0, 0.2)
        .ry(0.3)
        .up(0.13, 0.06, 0.26, c)
        .up(0.14, 0.09, 0.13, c, 0, 0, -0.07)
        .pop();
  }
  r.pop();
}
/** How far up on their pillows they sleep, so that there is a face to see from the foot of the bed. */
const PROPPED = 0.52;
/**
 * The rig is at the middle of a bed: leaves it at the feet of whoever lies there on their back, the second of two if
 * `n`.
 */
export const lie = (r: Rig, n: number) =>
  r
    .move(n ? 0.86 : 0, 0.5, -0.74)
    .rx(Math.PI / 2 - PROPPED)
    .scale(0.92);
/** Up from whoever is asleep. */
export function snores(r: Rig, t: number, seed: number) {
  for (let i = 0; i < 2; i++) {
    const u = (t * 0.28 + i / 2 + seed) % 1;
    const k = 0.1 + u * 0.13;
    r.push()
      .move(Math.sin(u * 5) * 0.14 + u * 0.2, u * 1.1, 0)
      .rz(Math.sin(u * 4) * 0.2)
      .box(k * 2, k * 0.42, k * 0.4, '#ffffff', 0, k * 0.8, 0)
      .box(k * 2, k * 0.42, k * 0.4, '#ffffff', 0, -k * 0.8, 0)
      .push()
      .rz(0.75)
      .box(k * 1.9, k * 0.42, k * 0.4, '#ffffff')
      .pop()
      .pop();
  }
}

/** Two doors in the ground, `open` from 0 to 1, with steps down to somewhere warm. */
export function hatch(r: Rig, open: number, far: number, o: Setting) {
  const C = '#6b8a96';
  const a = open * 2.1;
  r.up(1.5, 0.16, 1.7, '#a9a39a').up(1.2, 0.175, 1.4, open > 0.02 ? '#241c1a' : tint(C, 0.7));
  if (open > 0.02) {
    o.glow(true);
    r.up(0.9, 0.18, 0.5, '#f0a94a', 0, 0, 0.35);
    o.glow(false);
    if (!far) {
      for (let i = 0; i < 3; i++) r.up(1, 0.185 + i * 0.002, 0.13, '#8d877e', 0, 0, -0.55 + i * 0.28);
    }
  }
  for (const s of [-1, 1]) {
    r.push()
      .move(s * 0.62, 0.2, 0)
      .rz(-s * a)
      .box(0.61, 0.07, 1.42, C, -s * 0.305, 0, 0);
    if (!far)
      r.box(0.55, 0.03, 0.12, tint(C, 0.75), -s * 0.305, 0.045, -0.5)
        .box(0.55, 0.03, 0.12, tint(C, 0.75), -s * 0.305, 0.045, 0.5)
        .box(0.05, 0.06, 0.22, INK, -s * 0.52, 0.06, 0);
    r.pop();
  }
}

const SEWN: Record<number, readonly string[]> = {
  [DOLLY]: ['#e0637c', '#fff4de', '#f2a3b3', '#e0637c'],
  [FINCHES]: ['#4a6a8c', '#d9b45e', '#8fb7c4', '#7a9a62'],
  [OTTOLINE]: ['#e2513f', '#f1c23c', '#3f86d8', '#c46ad0'],
  [NORMAN]: ['#2fb0a8', '#f08a3a', '#fff4de', '#e2694f'],
};
/** How wide a balloon is at each height, in metres, from the mouth up. */
const ROUND = [0.9, 1.9, 2.9, 3.7, 4.1, 4.1, 3.6, 2.6, 1.3];
const TIER = 0.5;
const MOUTH = 2.5;
/**
 * Out of old curtains, mostly. `full` is how much air is in it, 0 to 1, and until there is any it lies folded in the
 * basket.
 */
export function balloon(r: Rig, who: number, full: number, o: Setting, two: boolean) {
  const cloth = SEWN[who] ?? ['#e2513f', '#f1c23c', '#3f86d8', '#fff4de'];
  const { far, t } = o;
  const w = two ? 2.1 : 1.35;
  const C = '#b98a4e';
  r.push().move(two ? 0.5 : 0, 0, 0);
  r.up(w, 0.1, 1.35, tint(C, 0.7));
  for (const s of [-1, 1]) {
    r.up(0.09, 0.85, 1.35, C, s * (w / 2 - 0.045), 0.05, 0)
      .up(w, 0.85, 0.09, C, 0, 0.05, s * 0.63)
      .up(0.13, 0.09, 1.42, '#8a4a34', s * (w / 2 - 0.045), 0.88, 0)
      .up(w + 0.06, 0.09, 0.13, '#8a4a34', 0, 0.88, s * 0.63);
    if (!far)
      r.up(0.095, 0.05, 1.37, tint(C, 0.82), s * (w / 2 - 0.045), 0.4, 0)
        .up(w + 0.02, 0.05, 0.095, tint(C, 0.82), 0, 0.4, s * 0.63)
        .up(0.2, 0.34, 0.2, '#e6d3a4', s * (w / 2 + 0.06), 0.42, s * 0.3);
  }
  if (full <= 0) {
    cloth.forEach((c, i) =>
      r
        .push()
        .move(((i % 2) - 0.5) * w * 0.4, 0.5 + (i > 1 ? 0.28 : 0), ((i % 3) - 1) * 0.24)
        .ry(i * 0.9)
        .up(w * 0.55, 0.36, 0.75, c)
        .pop(),
    );
    r.pop();
    return;
  }
  for (const x of [-1, 1]) {
    for (const z of [-1, 1])
      r.limb(
        x * (w / 2 - 0.06),
        0.9,
        z * 0.62,
        x * 0.42 * (0.4 + full * 0.6),
        MOUTH * (0.45 + full * 0.55),
        z * 0.42 * (0.4 + full * 0.6),
        0.03,
        CREAM,
      );
  }
  // The burner, whenever it wants more.
  r.box(0.3, 0.14, 0.3, IRON, 0, 1.95 * (0.5 + full * 0.5), 0);
  if (full < 1 || Math.sin(t * 1.1) > 0.35) {
    o.glow(true);
    r.up(0.17, 0.42 + Math.sin(t * 31) * 0.08, 0.17, '#ffb03c', 0, 2.02 * (0.5 + full * 0.5), 0).up(
      0.09,
      0.3,
      0.09,
      '#fff3c0',
      0,
      2.04 * (0.5 + full * 0.5),
      0,
    );
    o.glow(false);
  }
  r.move(0, MOUTH * (0.45 + full * 0.55), 0).rz(Math.sin(t * 0.7) * 0.03 + (1 - full) * 0.5);
  ROUND.forEach((q, i) => {
    const d = q * (0.18 + 0.82 * full);
    const h = TIER * (0.25 + 0.75 * full);
    for (let k = 0; k < (far > 1 ? 1 : 2); k++)
      r.push()
        .ry((k * Math.PI) / 4)
        .up(d, h * 1.02, d * 0.72, cloth[(i + k) % 4], 0, i * h, 0)
        .up(d * 0.72, h, d, cloth[(i + k + 1) % 4], 0, i * h, 0)
        .pop();
  });
  r.pop();
}
/**
 * For anyone in a hurry to be higher up: a fistful of party balloons, blown up one after another. The rig is at their
 * feet.
 */
export function bunch(r: Rig, full: number, t: number, far: number) {
  const n = far > 1 ? 5 : 9;
  for (let i = 0; i < n; i++) {
    const u = Math.min(1, Math.max(0, full * n - i));
    const a = i * 2.4 + 0.4;
    const d = i ? 0.38 + (i % 3) * 0.14 : 0;
    const x = 0.36 + Math.cos(a) * d + Math.sin(t * 1.2 + i) * 0.05;
    const z = -0.1 + Math.sin(a) * d;
    const y = 3.1 + (i % 4) * 0.3;
    const s = 0.5 * u;
    const c = ['#e2513f', '#f1c23c', '#3f86d8', '#5fb257', '#c46ad0', '#f08a3a'][i % 6];
    if (u <= 0) continue;
    if (!far) r.limb(0.36, 2.1, -0.1, x, y - s * 0.6, z, 0.012, CREAM);
    r.push()
      .move(x, y, z)
      .ry(a)
      .box(s * 0.8, s * 1.12, s, c)
      .box(s, s * 0.98, s * 0.8, c);
    if (!far) r.box(0.07, 0.06, 0.07, tint(c, 0.8), 0, -s * 0.6, 0);
    r.pop();
  }
}
/**
 * Going forward to -z, with its water at the rig. `row` is how far on in a stroke it is, or null while the oars are in.
 */
export function boat(r: Rig, c: string, row: number | null, o: Setting) {
  const { far } = o;
  const dk = tint(c, 0.75);
  const TRIM = '#f4ecd6';
  r.up(0.95, 0.1, 2.2, '#8a5a34', 0, -0.12, 0.1);
  for (const s of [-1, 1])
    r.push()
      .move(s * 0.52, 0.1, 0.15)
      .rz(-s * 0.16)
      .box(0.08, 0.5, 2.15, c)
      .box(0.12, 0.07, 2.2, TRIM, 0, 0.26, 0)
      .pop()
      .push()
      .move(s * 0.29, 0.14, -1.2)
      .ry(s * 0.72)
      .rz(-s * 0.1)
      .box(0.08, 0.54, 0.85, c)
      .box(0.12, 0.07, 0.9, TRIM, 0, 0.28, 0)
      .pop();
  r.box(1.05, 0.5, 0.08, dk, 0, 0.1, 1.22)
    .box(1.05, 0.07, 0.12, TRIM, 0, 0.36, 1.22)
    .box(0.12, 0.6, 0.12, TRIM, 0, 0.16, -1.5);
  if (far > 1) return;
  r.box(1, 0.06, 0.3, '#a9793f', 0, 0.2, 0.35).box(0.9, 0.06, 0.25, '#a9793f', 0, 0.2, -0.6);
  for (const s of [-1, 1]) {
    r.push().move(s * 0.56, 0.4, 0);
    if (row === null)
      r.move(-s * 0.34, -0.1, 0.1)
        .box(0.05, 0.05, 1.9, DEAL)
        .box(0.16, 0.03, 0.4, DEAL, 0, 0, -0.95);
    else
      r.ry(s * Math.cos(row) * 0.5)
        .rz(-s * (0.16 + Math.max(0, Math.sin(row)) * -0.34))
        .box(1.9, 0.05, 0.05, DEAL, s * 0.55, 0, 0)
        .box(0.42, 0.03, 0.17, DEAL, s * 1.6, 0, 0);
    r.pop();
  }
  if (!far) {
    r.up(0.05, 0.75, 0.05, INK, 0, 0.2, 1.3)
      .box(0.18, 0.05, 0.18, INK, 0, 0.92, 1.3)
      .box(0.18, 0.05, 0.18, INK, 0, 0.66, 1.3);
    if (o.dark) o.glow(true);
    r.box(0.13, 0.2, 0.13, o.dark ? '#ffd98a' : '#cfe3e6', 0, 0.79, 1.3);
    if (o.dark) o.glow(false);
    r.up(0.4, 0.14, 0.4, SAIL, 0, -0.02, 0.85);
  }
}
/**
 * Her line, from the tip of the rod to a float, and how it is getting on. Nobody here has ever had a bite that was not
 * a boot.
 */
export function line(r: Rig, tip: Float64Array, x: number, y: number, z: number, t: number) {
  const bob = Math.sin(t * 1.9) * 0.03 - Math.max(0, Math.sin(t * 0.43)) ** 24 * 0.12;
  let ax = tip[0];
  let ay = tip[1];
  let az = tip[2];
  // Three pieces, so that it hangs.
  for (let i = 1; i <= 3; i++) {
    const u = i / 3;
    const bx = tip[0] + (x - tip[0]) * u;
    const by = tip[1] + (y + 0.1 - tip[1]) * u - (i < 3 ? 0.22 : 0);
    const bz = tip[2] + (z - tip[2]) * u;
    r.reset().limb(ax, ay, az, bx, by, bz, 0.014, CREAM);
    ax = bx;
    ay = by;
    az = bz;
  }
  r.reset()
    .move(x, y + bob, z)
    .up(0.13, 0.1, 0.13, '#ffffff', 0, -0.05, 0)
    .up(0.13, 0.09, 0.13, '#e2513f', 0, 0.05, 0)
    .up(0.03, 0.12, 0.03, INK, 0, 0.13, 0);
}
