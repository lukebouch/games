// The instruments left about the island, and what has been brought for people to sit on, out of the same boxes as
// everything else.
// Whatever is played stands where whoever plays it would: they are at the rig, on their own two feet, and look along -z
// with their right to +x. What they take in their hands is drawn from the middle of their hips instead (`lap`), as
// their hands are (screen/models.ts Pose.hands), so that the two always meet.
import type { Rig } from '../../../kit/three/rig.ts';
import { tint } from '../../../engine/look.ts';
import {
  BRASS,
  CREAM,
  DARK,
  GOLD,
  INK,
  IRON,
  RED,
  STEEL,
  TAU,
  WHITE,
  WOOD,
  ball,
  both,
  disc,
  drum,
  hash,
} from '../toys/craft.ts';
import { PLANK } from './company.ts';
import type { Kind } from './kinds.ts';

/** How one is drawn now. */
export type Drawn = {
  /** Which of its few looks it has: 0 to 3. */ look: number;
  /** Beats of the music so far, or how far on they were when it stopped. */ beat: number;
  /** How busily it is played. */ busy: number;
  /** From 1 as they show off, down to 0. */ flash: number;
  /** It is far enough off for less to do. */ far: boolean;
};
const Q = Math.PI / 2;
const GUTS = '#f1e6c8';
const SNOW = '#f7f3e8';
/** To the middle of the hips of somebody standing at the rig, and to the size they are drawn at. */
export const lap = (r: Rig) => r.scale(0.94).move(0, 0.67, 0);
/** To and fro in time: 1 on each beat at one stroke to a beat, and -1 between. */
export const stroke = (beat: number, each: number) => Math.cos(beat * each * TAU);

// ---- What is held, about its own middle

const GUITARS = [
  ['#d98f3f', '#7a4320'],
  ['#b5382c', '#4a1c18'],
  ['#2f7f95', '#1f4552'],
  ['#5f3a26', '#2f1d14'],
] as const;
/** Its neck to the left, its face to -z. */
export function guitar(r: Rig, o: Drawn) {
  const [c, rim] = GUITARS[o.look & 3];
  for (const [x, w, h] of [
    [0.2, 0.26, 0.44],
    [0.02, 0.2, 0.3],
    [-0.13, 0.2, 0.35],
  ] as const)
    r.box(w, h, 0.115, rim, x, 0, 0.004).box(w - 0.03, h - 0.03, 0.125, c, x, 0, 0);
  r.box(0.1, 0.36, 0.115, rim, 0.33, 0, 0.004).box(0.08, 0.33, 0.125, c, 0.33, 0, 0);
  if (!o.far) {
    disc(r, 0.085, 0.012, tint(c, 1.35), -0.02, 0, -0.064);
    r.box(0.2, 0.075, 0.012, rim, 0.12, -0.13, -0.066);
  }
  disc(r, 0.062, 0.014, '#2a1a12', -0.02, 0, -0.066);
  r.box(0.04, 0.17, 0.03, rim, 0.2, 0, -0.07);
  r.box(0.66, 0.06, 0.04, DARK, -0.4, 0, -0.045).box(0.17, 0.095, 0.03, rim, -0.79, 0, -0.035);
  if (o.far) return;
  for (const x of [-0.26, -0.36, -0.45, -0.53, -0.6, -0.66]) r.box(0.008, 0.062, 0.008, STEEL, x, 0, -0.066);
  for (const y of [-0.018, 0, 0.018]) r.box(0.92, 0.005, 0.005, WHITE, -0.25, y, -0.076);
  for (const x of [-0.75, -0.8, -0.85]) {
    for (const s of both) r.box(0.022, 0.03, 0.022, STEEL, x, s * 0.062, -0.035);
  }
}
const BASSES = [
  ['#a8622c', '#5a3015'],
  ['#8a3a24', '#43180f'],
  ['#c98a45', '#6b431d'],
  ['#5b3524', '#2a170f'],
] as const;
/** Standing on its spike, its strings to -z. */
export function bass(r: Rig, o: Drawn) {
  const [c, rim] = BASSES[o.look & 3];
  r.up(0.035, 0.16, 0.035, STEEL);
  for (const [y, w, h] of [
    [0.13, 0.62, 0.36],
    [0.46, 0.42, 0.22],
    [0.66, 0.52, 0.34],
  ] as const)
    r.up(w, h, 0.22, rim, 0, y, 0).up(w - 0.05, h - 0.05, 0.235, c, 0, y + 0.025, 0);
  r.up(0.44, 0.07, 0.2, rim, 0, 0.09, 0).up(0.34, 0.07, 0.2, rim, 0, 0.98, 0);
  r.up(0.07, 0.8, 0.07, DARK, 0, 0.92, -0.09).up(0.1, 0.16, 0.09, rim, 0, 1.68, -0.08);
  ball(r, 0.065, c, 0, 1.87, -0.1);
  // The tailpiece, the bridge, and a pair of curly holes.
  r.up(0.09, 0.26, 0.03, INK, 0, 0.17, -0.13).box(0.17, 0.09, 0.03, GUTS, 0, 0.55, -0.135);
  if (o.far) return;
  for (const s of both) {
    r.push()
      .move(s * 0.13, 0.56, -0.12)
      .rz(s * 0.16)
      .box(0.016, 0.17, 0.008, '#22130c')
      .box(0.035, 0.035, 0.008, '#22130c', s * 0.012, 0.08, 0)
      .box(0.035, 0.035, 0.008, '#22130c', -s * 0.012, -0.08, 0)
      .pop();
    for (const y of [1.72, 1.79]) r.box(0.07, 0.025, 0.025, STEEL, s * 0.08, y, -0.07);
  }
  // The string they last pulled is still going.
  const hum = stroke(o.beat, 8) * 0.006;
  for (let i = 0; i < 4; i++)
    r.box(0.006, 1.34, 0.006, STEEL, (i - 1.5) * 0.016 + (i === Math.floor(o.beat) % 4 ? hum : 0), 1.08, -0.142);
}
const BOARDS = ['#c9a06a', '#7fa9a0', '#c4705a', '#e5d3a4'] as const;
/** Its ribs to -z, with a hooter and a little cymbal on its top. */
export function washboard(r: Rig, o: Drawn) {
  const c = BOARDS[o.look & 3];
  const ring = o.flash > 0 ? Math.sin(o.flash * 30) * 0.2 * o.flash : 0;
  for (const s of both) r.box(0.045, 0.66, 0.045, c, s * 0.19, -0.05, 0);
  r.box(0.34, 0.1, 0.035, c, 0, 0.2, 0)
    .box(0.34, 0.035, 0.035, c, 0, -0.24, 0)
    .box(0.35, 0.4, 0.02, '#8f9aa6', 0, -0.03, 0.002);
  const n = o.far ? 4 : 9;
  for (let i = 0; i < n; i++)
    r.box(0.33, 0.2 / n, 0.03, i & 1 ? '#dfe6ec' : '#c2ccd5', 0, -0.2 + ((i + 0.5) * 0.36) / n, -0.012);
  if (o.far) return;
  r.box(0.2, 0.045, 0.008, tint(c, 0.6), 0, 0.2, -0.02);
  r.push().move(0.15, 0.31, 0).rz(ring);
  disc(r.rx(Q - 0.2), 0.085, 0.012, GOLD);
  r.pop();
  r.box(0.02, 0.08, 0.02, IRON, 0.15, 0.27, 0)
    .box(0.05, 0.05, 0.16, BRASS, -0.15, 0.27, -0.04)
    .box(0.1, 0.1, 0.03, BRASS, -0.15, 0.27, -0.13);
  ball(r, 0.05, RED, -0.15, 0.27, 0.07);
}
const FIDDLES = [
  ['#a34e1f', '#4d210d'],
  ['#c47a30', '#5e3512'],
  ['#7a2d1c', '#38130b'],
  ['#d9a04c', '#7a5220'],
] as const;
/** Its neck to -z, its strings up. The chin goes on the near end, at the rig. */
export function fiddle(r: Rig, o: Drawn) {
  const [c, rim] = FIDDLES[o.look & 3];
  for (const [z, w, d] of [
    [-0.07, 0.22, 0.14],
    [-0.17, 0.14, 0.1],
    [-0.26, 0.18, 0.13],
  ] as const)
    r.box(w, 0.055, d, rim, 0, -0.002, z).box(w - 0.02, 0.06, d - 0.015, c, 0, 0, z);
  r.box(0.034, 0.03, 0.34, INK, 0, 0.035, -0.4).box(0.04, 0.05, 0.08, rim, 0, 0.02, -0.59);
  ball(r, 0.03, c, 0, 0.03, -0.64);
  r.box(0.07, 0.035, 0.05, INK, -0.05, 0.03, -0.03);
  if (o.far) return;
  r.box(0.06, 0.05, 0.012, GUTS, 0, 0.05, -0.18).box(0.028, 0.02, 0.11, INK, 0, 0.04, -0.09);
  for (const s of both)
    r.box(0.008, 0.064, 0.07, '#200f08', s * 0.042, 0, -0.18).box(
      0.05,
      0.014,
      0.014,
      INK,
      s * 0.035,
      0.025,
      -0.57 - s * 0.015,
    );
  for (const x of [-0.009, 0.009]) r.box(0.004, 0.004, 0.46, WHITE, x, 0.058, -0.34);
}
/** Its hairs to -y, held at the rig, its tip a good way to the left. */
export function bow(r: Rig) {
  r.box(0.72, 0.016, 0.018, '#7a4426', -0.32, 0.02, 0)
    .box(0.7, 0.006, 0.02, SNOW, -0.32, -0.012, 0)
    .box(0.05, 0.04, 0.022, INK, 0, 0, 0)
    .box(0.02, 0.045, 0.02, CREAM, -0.68, 0.002, 0);
}
const REEDS = [
  ['#c2342c', CREAM],
  ['#1f6f78', GOLD],
  ['#2d3a6a', '#e8d9b0'],
  ['#3c8a4c', CREAM],
] as const;
/** Its keys to the right, `open` from 0 to 1. */
export function accordion(r: Rig, o: Drawn, open: number) {
  const [c, c2] = REEDS[o.look & 3];
  const wide = 0.16 + open * 0.3;
  const folds = o.far ? 5 : 9;
  for (const s of both) {
    r.push()
      .move(s * (wide / 2 + 0.07), 0, 0)
      .rz(-s * open * 0.1);
    r.box(0.14, 0.46, 0.22, c).box(0.145, 0.03, 0.225, BRASS, 0, 0.17, 0).box(0.145, 0.03, 0.225, BRASS, 0, -0.17, 0);
    if (s > 0) {
      r.box(0.06, 0.42, 0.06, SNOW, 0.09, 0, -0.1);
      if (!o.far) {
        for (let i = 0; i < 7; i++)
          r.box(0.045, 0.03, 0.035, INK, 0.075, -0.17 + i * 0.056 + (i % 3 ? 0 : 0.004), -0.125);
      }
    } else if (!o.far) {
      for (let i = 0; i < 12; i++)
        r.box(
          0.02,
          0.022,
          0.022,
          i % 4 ? SNOW : GOLD,
          -0.072,
          -0.11 + (i % 6) * 0.044,
          -0.05 + Math.floor(i / 6) * 0.05,
        );
    }
    if (!o.far) r.box(0.1, 0.2, 0.012, c2, 0, 0, -0.112).box(0.05, 0.14, 0.014, c, 0, 0, -0.114);
    r.pop();
  }
  for (let i = 0; i < folds; i++) {
    const x = ((i + 0.5) / folds - 0.5) * wide;
    const big = i & 1 ? 1 : 0.9;
    r.box(
      wide / folds + 0.004,
      0.42 * big + 0.012 * open * Math.cos(x * 6),
      0.2 * big,
      i & 1 ? c2 : tint(c, 0.62),
      x,
      0,
      0,
    );
  }
}
const SHELLS = [
  ['#f3d9b8', '#c98a5a', '#f58f86'],
  ['#f6e6d8', '#b86f6a', '#ff9d9d'],
  ['#e9cfa0', '#8a5b38', '#ffb08a'],
  ['#dfe4e4', '#7a8fa0', '#f2a0b4'],
] as const;
/** Blown at the rig, its mouth out to the right and its spire to -z. */
export function conch(r: Rig, o: Drawn) {
  const [c, band, pink] = SHELLS[o.look & 3];
  r.box(0.06, 0.06, 0.1, band, 0, 0, -0.03);
  // Round, and wider and then narrower, with a row of knobs where it is widest.
  for (const [i, [z, k]] of (
    [
      [-0.11, 0.075],
      [-0.19, 0.13],
      [-0.27, 0.155],
      [-0.345, 0.12],
      [-0.41, 0.085],
      [-0.465, 0.05],
      [-0.51, 0.025],
    ] as const
  ).entries())
    disc(r, k, 0.085, i & 1 ? band : c, 0, 0, z);
  if (!o.far) {
    for (let n = 0; n < 7; n++) {
      const a = (n * TAU) / 7 + 0.3;
      r.push()
        .move(Math.sin(a) * 0.15, Math.cos(a) * 0.15, -0.28)
        .rz(-a)
        .box(0.045, 0.07, 0.05, c)
        .pop();
    }
  }
  // The lip it is all heard out of.
  r.push()
    .move(0.15, -0.02, -0.2)
    .ry(-0.3)
    .box(0.07, 0.3, 0.27, c)
    .box(0.075, 0.23, 0.2, pink, 0.006, 0, 0)
    .box(0.08, 0.13, 0.11, tint(pink, 0.55), 0.008, 0, 0)
    .pop();
}

// ---- What each stands on, leans on or hangs from

/** A round of a log with a cushion on, its top `h` up. */
export function stool(r: Rig, h: number, c: string) {
  drum(r, 0.21, h - 0.06, '#7a5233');
  drum(r, 0.215, 0.03, '#5d3c25', h - 0.12);
  drum(r, 0.2, 0.06, c, h - 0.06);
}
/** Turned by `yaw`, out in front of whoever has it. */
function box(r: Rig, yaw: number, w: number, h: number, d: number) {
  r.push()
    .move(0, 0, -0.62)
    .ry(yaw)
    .up(w, h, d, '#a8764a')
    .up(w + 0.03, 0.07, d + 0.03, WOOD, 0, 0.02, 0)
    .up(w + 0.03, 0.07, d + 0.03, WOOD, 0, h - 0.08, 0);
  for (const s of both) r.up(0.06, h, 0.03, WOOD, s * (w / 2 - 0.03), 0, -d / 2 - 0.008);
  r.pop();
}
/** Three drums, the one in the middle the biggest, carved and strung. */
export function drums(r: Rig, o: Drawn) {
  const SKIN = '#f0e2c0';
  const hit = (n: number) => (o.beat > 0 ? 0.02 * Math.max(0, stroke(o.beat + n / 3, 1 + o.busy)) ** 6 : 0);
  for (const s of both) {
    r.push()
      .move(s * 0.62, 0, -0.62)
      .rz(-s * 0.05)
      .rx(0.07);
    const c = s < 0 ? '#b5522f' : '#2f7f78';
    drum(r, 0.21, 0.24, DARK);
    drum(r, 0.17, 0.14, '#6b452c', 0.22);
    drum(r, 0.29, 0.52, c, 0.34);
    drum(r, 0.3, 0.05, BRASS, 0.42);
    drum(r, 0.31, 0.06, CREAM, 0.82);
    drum(r, 0.275, 0.05, SKIN, 0.855 - hit(s));
    if (!o.far) {
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8;
        r.push()
          .ry(a)
          .rz(i & 1 ? 0.22 : -0.22)
          .box(0.02, 0.4, 0.02, CREAM, 0, 0.64, -0.29)
          .pop();
      }
    }
    r.pop();
  }
  r.push().move(0, 0, -0.9);
  for (const a of [0.6, 2.7, 4.7]) r.push().ry(a).move(0, 0, -0.32).up(0.12, 0.34, 0.12, DARK).pop();
  drum(r, 0.42, 0.56, '#7a4a2a', 0.26);
  drum(r, 0.46, 0.07, '#4a2c1a', 0.3);
  drum(r, 0.46, 0.09, '#d8a43c', 0.76);
  drum(r, 0.4, 0.05, SKIN, 0.825 - hit(0));
  // A face on it, like those on the temple.
  r.push().move(0, 0.56, -0.4);
  for (const s of both) {
    r.box(0.12, 0.09, 0.04, '#e0b04a', s * 0.13, 0.05, 0).box(0.05, 0.05, 0.05, INK, s * 0.13, 0.05, -0.004);
    if (!o.far) r.box(0.14, 0.03, 0.05, '#4a2c1a', s * 0.13, 0.12, 0);
  }
  r.box(0.3, 0.07, 0.04, '#e0b04a', 0, -0.1, 0);
  if (!o.far) {
    for (let i = 0; i < 5; i++) r.box(0.035, 0.05, 0.05, CREAM, (i - 2) * 0.058, -0.1, -0.004);
  }
  r.pop();
  r.pop();
}
const PANS = ['#e85f3c', '#2f8fc0', '#f0b429', '#36a06a'] as const;
export function pan(r: Rig, o: Drawn) {
  const c = PANS[o.look & 3];
  r.push().move(0, 0, -0.62);
  for (let i = 0; i < 3; i++)
    r.push()
      .ry((i * TAU) / 3 + 0.5)
      .limb(0, 0.62, 0, 0, 0.02, -0.38, 0.035, IRON)
      .box(0.07, 0.03, 0.07, INK, 0, 0.02, -0.38)
      .pop();
  r.up(0.05, 0.34, 0.05, IRON, 0, 0.5, 0);
  r.push().move(0, 0.72, 0).rx(-0.12);
  drum(r, 0.36, 0.24, c, 0);
  drum(r, 0.37, 0.03, tint(c, 0.7), 0.05);
  drum(r, 0.385, 0.045, '#e8eef2', 0.22);
  drum(r, 0.345, 0.012, '#c3ced6', 0.26);
  drum(r, 0.24, 0.012, '#aebbc6', 0.263);
  if (!o.far) {
    for (let i = 0; i < 9; i++) {
      const a = (i * TAU) / 9;
      const on = i === Math.floor(hash(Math.floor(o.beat * (o.busy + 1)), 3) * 9) && o.beat > 0;
      r.box(i & 1 ? 0.11 : 0.14, 0.016, 0.11, on ? WHITE : '#dfe7ec', Math.sin(a) * 0.25, 0.268, Math.cos(a) * 0.25);
    }
  }
  if (!o.far) {
    for (let i = 0; i < 3; i++)
      r.box(0.09, 0.016, 0.08, '#dfe7ec', Math.sin(i * 2.1) * 0.08, 0.27, Math.cos(i * 2.1) * 0.08);
  }
  r.pop();
  r.pop();
}
/** A stick with a rubber end, held at the rig and pointing to -z. */
export function mallet(r: Rig, c: string) {
  r.box(0.022, 0.022, 0.34, '#d6b27a', 0, 0, -0.13).box(0.055, 0.055, 0.07, c, 0, 0, -0.31);
}
/** The chapel's: keys and stops, and its pipes up the wall behind. */
export function organ(r: Rig, o: Drawn) {
  const OAK = '#7a4c2c';
  const OAK2 = '#5c3720';
  const TIN = '#d9dfe3';
  const keys = (y: number, z: number) => {
    r.box(0.96, 0.035, 0.17, SNOW, 0, y, z);
    if (!o.far) {
      for (let i = 0; i < 14; i++) {
        if (i % 7 !== 2 && i % 7 !== 6) r.box(0.03, 0.03, 0.1, INK, (i - 6.5) * 0.066, y + 0.025, z - 0.03);
      }
    }
  };
  r.up(1.3, 0.74, 0.44, OAK, 0, 0, -0.78)
    .up(1.36, 0.08, 0.5, OAK2, 0, 0, -0.78)
    .box(1.24, 0.06, 0.52, OAK2, 0, 0.74, -0.6);
  keys(0.79, -0.44);
  keys(0.89, -0.58);
  for (const s of both) r.up(0.08, 0.42, 0.5, OAK2, s * 0.6, 0.72, -0.62);
  r.up(1.24, 0.36, 0.1, OAK, 0, 0.9, -0.74);
  if (!o.far) {
    for (const s of both) {
      for (let i = 0; i < 6; i++)
        r.box(0.045, 0.045, 0.05, i % 3 ? SNOW : RED, s * (0.36 + (i % 2) * 0.1), 1 + Math.floor(i / 2) * 0.08, -0.68);
    }
  }
  // A hymn to be getting on with.
  r.push().move(0, 1.18, -0.68).rx(-0.2).box(0.5, 0.28, 0.02, OAK2).box(0.4, 0.24, 0.025, CREAM);
  if (!o.far) {
    for (let i = 0; i < 4; i++) {
      for (const s of both) r.box(0.15, 0.01, 0.03, INK, s * 0.1, 0.08 - i * 0.05, 0.002);
    }
  }
  r.pop();
  // The pipes, tallest at the sides, breathing out as they are played.
  r.up(1.44, 0.1, 0.42, OAK2, 0, 1.24, -0.98);
  for (let i = 0; i < 9; i++) {
    const k = Math.abs(i - 4);
    const h = 0.62 + k * 0.13;
    const x = (i - 4) * 0.155;
    drum(r, 0.066, h, i & 1 ? '#c5ced4' : TIN, 1.34, x, -0.98);
    if (!o.far) r.box(0.07, 0.05, 0.03, INK, x, 1.44, -1.05).box(0.09, 0.018, 0.035, BRASS, x, 1.41, -1.05);
    drum(r, 0.075, 0.03, BRASS, 1.34 + h, x, -0.98);
  }
  // The bench is where they are.
  for (const s of both) r.up(0.07, 0.44, 0.3, OAK2, s * 0.42, 0, 0);
  r.up(1, 0.07, 0.34, OAK, 0, 0.42, 0).up(0.92, 0.04, 0.3, '#8f2f3a', 0, 0.48, 0);
}
/** Over three metres of it, from the lips of whoever stands at the rig down to its bell on the grass. */
export function alphorn(r: Rig, o: Drawn, y: number, z: number) {
  const c = ['#c98f58', '#b5763f', '#d8a86c', '#9a6238'][o.look & 3];
  const END = -3.05;
  const LOW = 0.2;
  const n = 5;
  r.limb(0, y, z, 0, y - 0.01, z - 0.09, 0.05, DARK);
  for (let i = 0; i < n; i++) {
    const a = i / n;
    const b = (i + 1) / n;
    const at = (k: number) => [0, y + (LOW - y) * (k + 0.08 * Math.sin(k * Math.PI)), z + (END - z) * k] as const;
    const thick = 0.07 + 0.085 * b;
    r.limb(...at(a), ...at(b), thick, c);
    if (!o.far) r.limb(...at(b - 0.02), ...at(b), thick + 0.025, DARK);
  }
  // It turns up at the end.
  r.push().move(0, LOW, END).rx(0.35);
  drum(r.push().move(0, 0.02, -0.08).rx(-Q), 0.13, 0.16, c);
  r.pop();
  r.push().move(0, 0.06, -0.24).rx(0.6);
  for (const [i, k] of [0.19, 0.24, 0.3].entries()) r.box(k * 1.3, k * 1.3, 0.09, c, 0, i * 0.02, -i * 0.08);
  r.box(0.44, 0.44, 0.03, DARK, 0, 0.06, -0.215).box(0.34, 0.34, 0.03, '#33221a', 0, 0.06, -0.222);
  if (!o.far) {
    for (const [f, x, q] of [
      ['#d8303a', -0.14, 0.1],
      [WHITE, 0.15, 0.02],
      ['#3f62c8', -0.02, 0.22],
    ] as const)
      ball(r, 0.04, f, x, q, -0.12);
  }
  r.pop();
  r.pop();
  r.up(0.42, 0.09, 0.3, WOOD, 0, 0, END + 0.05);
}
/** The forked stick it rests on. */
function fork(r: Rig, z: number, h: number) {
  for (const s of both) r.limb(s * 0.24, 0, z, -s * 0.1, h + 0.12, z, 0.045, DARK);
}

const CUSHION = ['#c0503e', '#2f7f95', '#d9a13a', '#4f8a57'] as const;
/** The part of each that stays where it is, whether or not anybody is at it. */
export function stands(r: Rig, kind: Kind, o: Drawn) {
  switch (kind) {
    case 'guitar':
      stool(r, 0.44, CUSHION[o.look & 3]);
      break;
    case 'washboard':
      r.push().move(0, 0, -0.62);
      drum(r, 0.36, 0.4, '#9aa6b0');
      drum(r, 0.37, 0.04, '#7f8b96', 0.05);
      drum(r, 0.37, 0.04, '#7f8b96', 0.3);
      drum(r, 0.33, 0.02, '#b7c2ca', 0.4);
      r.pop();
      break;
    case 'fiddle':
      box(r, 0.12, 0.7, 0.42, 0.42);
      r.push()
        .move(0, 0.42, -0.62)
        .ry(0.12)
        .up(0.82, 0.1, 0.27, INK)
        .up(0.76, 0.02, 0.21, '#a52f3a', 0, 0.092, 0)
        .push()
        .move(0, 0.1, -0.13)
        .rx(-1.15)
        .up(0.82, 0.27, 0.05, INK)
        .up(0.76, 0.22, 0.02, '#8a2430', 0, 0.025, 0.03)
        .pop()
        .pop();
      break;
    case 'accordion':
      box(r, -0.1, 0.62, 0.44, 0.5);
      break;
    case 'conch':
      r.push().move(0, 0, -0.62).rz(0.04).up(0.18, 0.92, 0.18, '#8a6a4a').up(0.28, 0.06, 0.28, '#a58560', 0, 0.9, 0);
      if (!o.far) {
        for (const y of [0.5, 0.56, 0.62]) drum(r, 0.13, 0.045, '#d9c08a', y);
        r.limb(0.12, 0.56, 0, 0.2, 0.2, 0.05, 0.03, '#d9c08a');
      }
      r.pop();
      break;
    case 'pan':
      pan(r, o);
      break;
    case 'drums':
      drums(r, o);
      break;
    case 'organ':
      organ(r, o);
      break;
    case 'alphorn':
      fork(r, -1.35, 0.72);
      break;
    case 'bass':
      break;
  }
}
/** The rest of it, where it was left. */
export function left(r: Rig, kind: Kind, o: Drawn) {
  switch (kind) {
    // Stood up against its stool.
    case 'guitar':
      r.push().move(0.06, 0.34, -0.34).rx(0.28).rz(-Q);
      guitar(r, o);
      r.pop();
      break;
    case 'bass':
      for (const s of both) r.limb(s * 0.3, 0, -0.62, s * 0.05, 1.16, -0.3, 0.045, DARK);
      r.limb(0, 0, 0.12, 0, 1.12, -0.26, 0.045, DARK).box(0.34, 0.05, 0.05, DARK, 0, 1.12, -0.36);
      r.push().move(0, 0, -0.62).rx(0.17);
      bass(r, o);
      r.pop();
      break;
    case 'washboard':
      r.push().move(0, 0.8, -0.52).rx(0.24);
      washboard(r, o);
      r.pop();
      if (!o.far) {
        for (let i = 0; i < 5; i++)
          drum(r, 0.024, 0.045, '#dfe6ec', 0.42, -0.2 + i * 0.07 + (i & 1) * 0.02, -0.83 + (i % 3) * 0.03);
      }
      break;
    case 'fiddle':
      r.push()
        .move(-0.31, 0.56, -0.58)
        .ry(-Q + 0.12);
      fiddle(r, o);
      r.pop();
      r.push().move(0.34, 0.545, -0.72).ry(0.12);
      bow(r);
      r.pop();
      break;
    case 'accordion':
      r.push().move(0, 0.67, -0.62).ry(-0.1);
      accordion(r, o, 0);
      r.pop();
      break;
    case 'conch':
      r.push().move(0.13, 1.12, -0.4).ry(0.5).rx(-0.1);
      conch(r, o);
      r.pop();
      break;
    case 'pan':
      for (const s of both) {
        r.push()
          .move(s * 0.1, 1.02, -0.58)
          .ry(s * 0.5 + 0.2)
          .rx(-0.1);
        mallet(r, RED);
        r.pop();
      }
      break;
    case 'drums':
      for (const s of both) {
        r.push()
          .move(s * 0.1 + 0.05, 0.9, -0.8)
          .ry(0.5 + s * 0.12);
        mallet(r, CREAM);
        r.pop();
      }
      break;
    case 'alphorn':
      alphorn(r, o, 1.1, -0.42);
      break;
    case 'organ':
      break;
  }
}

// ---- To sit on

/** For whoever holds the Sea Fort: coral, gold and a good deal of shell, looking along -z. Its seat is 0.62 m up. */
export function throne(r: Rig, far: boolean) {
  const CORAL = '#ef6f61';
  const SEA = '#1f8f97';
  const PEARL = '#fdf3e6';
  r.up(1.3, 0.14, 1.2, '#8f9aa0', 0, 0, -0.06).up(1.12, 0.14, 1.02, '#a9b3b6', 0, 0.14, -0.02);
  r.up(0.92, 0.3, 0.72, SEA, 0, 0.28, 0)
    .up(0.98, 0.06, 0.78, GOLD, 0, 0.5, 0)
    .up(0.76, 0.08, 0.6, '#b3324a', 0, 0.54, -0.04);
  for (const s of both) {
    r.up(0.17, 0.4, 0.74, SEA, s * 0.5, 0.5, 0).up(0.21, 0.07, 0.78, GOLD, s * 0.5, 0.86, 0);
    ball(r, 0.1, PEARL, s * 0.5, 0.98, -0.32);
    r.up(0.13, 0.36, 0.13, CORAL, s * 0.5, 0.28, -0.4);
  }
  // Its back is a great shell.
  for (let i = -3; i <= 3; i++) {
    r.push()
      .move(0, 0.62, 0.36)
      .rz(-i * 0.24)
      .up(0.2, 1.32 - Math.abs(i) * 0.12, 0.12, i & 1 ? '#f6a79a' : CORAL, 0, 0.02, Math.abs(i) * 0.014);
    if (!far) r.up(0.05, 1.16 - Math.abs(i) * 0.12, 0.03, PEARL, 0, 0.06, -0.07 + Math.abs(i) * 0.014);
    ball(r, 0.1, i & 1 ? GOLD : PEARL, 0, 1.38 - Math.abs(i) * 0.12, 0);
    r.pop();
  }
  r.up(0.62, 0.7, 0.06, '#b3324a', 0, 0.62, 0.27);
  if (far) return;
  for (const s of both) {
    for (let i = 0; i < 4; i++)
      r.push()
        .move(s * (0.62 + (i & 1) * 0.06), 0.14, 0.3 - i * 0.2)
        .rz(-s * (0.3 + (i % 3) * 0.2))
        .up(0.07, 0.34 + (i % 3) * 0.14, 0.07, i & 1 ? CORAL : '#ffb35c')
        .up(0.05, 0.16, 0.05, i & 1 ? CORAL : '#ffb35c', s * 0.07, 0.2, 0)
        .pop();
  }
  r.push()
    .move(0.4, 0.29, -0.48)
    .ry(0.5)
    .box(0.22, 0.05, 0.07, GOLD)
    .box(0.07, 0.05, 0.22, GOLD)
    .box(0.14, 0.052, 0.14, GOLD)
    .pop();
}
/** Its near end down by `tilt` radians, and that end at -z. */
export function seesaw(r: Rig, tilt: number, look: number, far: boolean) {
  const [c, c2] = [
    ['#e8503c', '#ffcf3f'],
    ['#2f8fc0', '#ff8a1f'],
    ['#4fa04a', '#f7f3e8'],
  ][look % 3];
  const { out, up } = PLANK;
  for (const s of both) {
    r.limb(s * 0.17, up - 0.06, 0, s * 0.24, 0, 0.3, 0.09, WOOD).limb(
      s * 0.17,
      up - 0.06,
      0,
      s * 0.24,
      0,
      -0.3,
      0.09,
      WOOD,
    );
    r.box(0.07, 0.12, 0.12, DARK, s * 0.2, up - 0.05, 0);
  }
  r.box(0.5, 0.07, 0.07, STEEL, 0, up - 0.05, 0);
  r.push()
    .move(0, up, 0)
    .rx(-tilt)
    .box(0.28, 0.07, out * 2 + 0.55, c, 0, 0, 0);
  for (const s of both) {
    r.box(0.285, 0.075, 0.3, c2, 0, 0.001, s * 0.75).box(0.34, 0.05, 0.4, c2, 0, 0.045, s * out);
    r.up(0.05, 0.3, 0.05, STEEL, 0, 0.03, s * (out - 0.36)).box(0.4, 0.05, 0.05, c2, 0, 0.34, s * (out - 0.36));
    if (!far) {
      for (const x of both) r.box(0.08, 0.06, 0.06, INK, x * 0.19, 0.34, s * (out - 0.36));
    }
    // Half an old tyre under each end, to land on.
    r.push()
      .move(0, -0.07, s * (out + 0.1))
      .box(0.2, 0.1, 0.3, INK)
      .box(0.2, 0.06, 0.16, INK, 0, -0.06, 0)
      .pop();
  }
  r.pop();
}
/** How big the circle is that a rocking chair's rockers are part of, in metres. */
export const ROUND = 0.9;
/** Looking along -z and leaning back by `tilt`. Its seat is 0.46 m up. */
export function rocker(r: Rig, tilt: number, look: number, far: boolean) {
  const [c, c2] = [
    ['#8a5a36', '#c0503e'],
    ['#f2ead8', '#2f7f95'],
    ['#4f7a5a', '#e0b04a'],
    ['#7a3f35', '#e5d3a4'],
  ][look & 3];
  // About the middle of the circle its rockers are part of, which rolls along.
  r.push()
    .move(0, ROUND, ROUND * tilt)
    .rx(tilt)
    .move(0, -ROUND, 0);
  for (const s of both) {
    r.box(0.055, 0.055, 0.5, c, s * 0.29, 0.035, 0);
    for (const t of both)
      r.push()
        .move(s * 0.29, 0.075, t * 0.36)
        .rx(-t * 0.3)
        .box(0.055, 0.055, 0.3, c)
        .pop();
    r.up(0.05, 0.6, 0.05, c, s * 0.29, 0.06, -0.24)
      .up(0.05, 0.42, 0.05, c, s * 0.29, 0.06, 0.24)
      .box(0.085, 0.045, 0.6, c, s * 0.29, 0.68, -0.02);
    r.push()
      .move(s * 0.27, 0.42, 0.24)
      .rx(0.2)
      .up(0.055, 0.84, 0.055, c);
    ball(r, 0.045, c, 0, 0.88, 0);
    r.pop();
  }
  r.box(0.62, 0.05, 0.56, c, 0, 0.4, 0).box(0.52, 0.06, 0.48, c2, 0, 0.44, 0);
  r.push().move(0, 0.42, 0.24).rx(0.2).box(0.54, 0.12, 0.045, c, 0, 0.76, 0).box(0.54, 0.06, 0.045, c, 0, 0.12, 0);
  if (far) {
    r.box(0.36, 0.52, 0.03, c, 0, 0.44, 0);
  } else {
    for (let i = -2; i <= 2; i++) r.box(0.05, 0.56, 0.03, c, i * 0.1, 0.44, 0);
  }
  r.pop();
  r.pop();
}
