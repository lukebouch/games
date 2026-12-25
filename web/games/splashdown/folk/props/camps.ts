// What each of the island's people has pitched beside their work, by day, and by night for those who don't sleep.
import type { Rig } from '../../../../kit/three/rig.ts';
import { tint } from '../../../../engine/look.ts';
import { DOLLY, FINCHES, GUS, HETTY, NELL, NORMAN, OOMPAH, OTTERS, OTTOLINE, PLUM, WICK } from '../people.ts';
import { BRASS, CREAM, DEAL, GILT, HENS, INK, IRON, STEEL, WOOD, hen } from '../things.ts';
import { LOAM, RED, type Setting } from './setting.ts';

const GREEN = '#5f8a4e';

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
/** Nineteen years of a hut that is only as wide as one ranger. */
function plum(r: Rig, o: Setting) {
  const { far } = o;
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
}

/** The spare lamp, which has never been wanted. */
function wick(r: Rig, o: Setting) {
  const { far, t } = o;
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
  if (!far) r.up(0.7, 0.14, 0.7, '#c9b186', 0.85, 0, -0.75).up(0.5, 0.1, 0.5, tint('#c9b186', 0.85), 0.85, 0.13, -0.75);
}

/** It has been going since four. */
function dolly(r: Rig, o: Setting) {
  const { far, t } = o;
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
}

/** Somewhere to sit down, for when that turns out to be a leaf. */
function finches(r: Rig, { far }: Setting) {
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
}

/** Some of the others. They are of somebody else, or a horse. */
function ottoline(r: Rig, { far }: Setting) {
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
}

/** Pots, and a line of what did not get away. */
function nell(r: Rig, { far, t }: Setting) {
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
}

/** A tent that has been mended with other tents, and a barrow for the gold. */
function gus(r: Rig, { far }: Setting) {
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
}

/** It came in a bag, with a picture of how it goes. He held that the wrong way up too. */
function norman(r: Rig, { far }: Setting) {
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
}

/** Six in here, or five. */
function otters(r: Rig, { far, t }: Setting) {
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
}

/** Theirs. She pays them rent. */
function hetty(r: Rig, o: Setting) {
  const { far, t } = o;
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
}

/** One of the seats is taken. */
function oompah(r: Rig, { far, t }: Setting) {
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
}

const CAMPS: Readonly<Record<number, (r: Rig, o: Setting) => void>> = {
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
/** The rig is in the middle of a square two and a half metres across, looking at where they work. */
export function camp(r: Rig, who: number, o: Setting) {
  if (o.dark && o.far < 2) lamp(r, o, -0.95, -1);
  CAMPS[who](r, o);
}
