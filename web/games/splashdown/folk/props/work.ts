// What each of the island's people works at.
import type { Rig } from '../../../../kit/three/rig.ts';
import { tint } from '../../../../engine/look.ts';
import { DOLLY, FINCHES, GUS, HETTY, NELL, NORMAN, OOMPAH, OTTERS, OTTOLINE, PLUM, WICK } from '../people.ts';
import { BRASS, CREAM, DEAL, GILT, HENS, INK, IRON, STEEL, WOOD, hen } from '../things.ts';
import { easel } from './easel.ts';
import { word } from './lettering.ts';
import { LOAM, RED, type Setting } from './setting.ts';

const DIRT = '#7a5638';

const TAU = Math.PI * 2;

/** A folding sign by the paint, all too late: two boards that lean on each other. */
function wetPaint(r: Rig, far: number) {
  r.push().move(-1.0, 0, -1.35).ry(0.35);
  for (const s of [-1, 1]) {
    r.push()
      .move(0, 0.78, 0)
      .rx(-s * 0.2)
      .box(0.56, 0.8, 0.035, '#f0c332', 0, -0.38, s * 0.01);
    if (!far && s < 0) ['WET', 'PAINT'].forEach((l, i) => word(r, l, 0.026, INK, 0, -0.2 - i * 0.22, -0.025));
    r.pop();
  }
  r.pop();
}
const bun = (r: Rig, x: number, y: number, z: number, c = '#d99a4e') =>
  r.up(0.17, 0.08, 0.17, c, x, y, z).up(0.11, 0.05, 0.11, tint(c, 1.18), x, y + 0.075, z);
const loaf = (r: Rig, x: number, y: number, z: number, c = '#c98a45') =>
  r.up(0.18, 0.13, 0.36, c, x, y, z).up(0.13, 0.05, 0.3, tint(c, 1.2), x, y + 0.12, z);

/** Everything you left behind, in a heap, and a bin for it. */
function plum(r: Rig, { far }: Setting) {
  const PAINTS = ['#e2513f', '#3f86d8', '#f1c23c', '#5fb257', '#c46ad0', '#f08a3a'];
  wetPaint(r, far);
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
}

/** On three legs, and turned by whoever has an eye to it. */
function wick(r: Rig, o: Setting) {
  const { far } = o;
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
}

/** A barrow under an awning, with the day's bread in front and what is left of yesterday's behind. */
function dolly(r: Rig, { far }: Setting) {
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
}

/** Out of all that is in front of them, the one thing they have not seen is what is sitting on their bird table. */
function finches(r: Rig, { far, t }: Setting) {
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
}

/** To her right and turned to her, so that she can see round it, and be seen. What is on it is drawn by canvas.ts. */
function ottoline(r: Rig, { far }: Setting) {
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
}

/** An old pot to sit on, and one for whatever comes up. */
function nell(r: Rig, { far, t }: Setting) {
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
}

/** The hole, what has come out of it, and what it is hoped to be. */
function gus(r: Rig, { far }: Setting) {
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
}

/** It has been asked, and does not know either. */
function norman(r: Rig, { far }: Setting) {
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
}

/** A fire that has been laid very well by somebody who is not allowed to light it. */
function otters(r: Rig, { far }: Setting) {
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
  if (!far) r.limb(0.75, 0.02, -1.2, 0.35, 0.5, -1.27, 0.025, DEAL).box(0.09, 0.09, 0.09, '#fff6ec', 0.35, 0.5, -1.27);
}

/** They have come to be fed. One of them has only come to look. */
function hetty(r: Rig, o: Setting) {
  const { far, t } = o;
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
}

/** The music, which is not looked at, and a hat, which is. */
function oompah(r: Rig, { far }: Setting) {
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
}

const WORKS: Readonly<Record<number, (r: Rig, o: Setting) => void>> = {
  [PLUM]: plum,
  [WICK]: wick,
  [DOLLY]: dolly,
  [FINCHES]: finches,
  [OTTOLINE]: ottoline,
  [NELL]: nell,
  [GUS]: gus,
  [NORMAN]: norman,
  [OTTERS]: otters,
  [HETTY]: hetty,
  [OOMPAH]: oompah,
};
/**
 * The rig is where they stand to work, looking the way they do. Nothing but the way ahead is sure to be clear
 * (homes.ts), so most of it goes there.
 */
export const props = (r: Rig, who: number, o: Setting) => WORKS[who](r, o);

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
