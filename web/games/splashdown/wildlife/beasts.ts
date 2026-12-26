// The big animals and everything with hooves. Their bodies, heads and tails; how they walk is in bones.ts.
import type { Rig } from '../../../kit/three/rig.ts';
import { tint } from '../../../engine/look.ts';
import { INK, SIDES, mix, nowAndThen, type Block, type Pose } from './bones.ts';
import { ears, eyes, type Ears } from './faces.ts';
import { beast, type Bones } from './fourlegs.ts';
import { LEADER, YOUNG } from './kinds.ts';
import { DRINK } from './way.ts';

/** The same creature in another coat: every colour of it changed by `of`. */
const dyed = (all: readonly Block[], of: (c: string) => string): Block[] =>
  all.map(([w, h, d, c, x, y, z, far]) => [w, h, d, of(c), x, y, z, far ?? 2]);
const HORN = '#e8dcc0';
const CREAM = '#f7ecd2';
const HOOF = '#33303a';

// ---- Bison
const SHAG = '#4b2f23';
const WOOL = '#7a4b2c';
const FLANK = '#b27a48';
const RUMP = '#bd8752';
const BISON_EARS: Ears = { at: [0.36, 0.06, 0.06], size: [0.12, 0.26, 0.08], c: '#5b3827', out: 1.75 };
const BISON: Bones = {
  hip: 0.92,
  fore: 0.72,
  hind: 0.86,
  out: 0.32,
  thick: 0.3,
  thin: 0.17,
  hoof: [0.13, 0.22],
  legs: [SHAG, '#3a2820', HOOF],
  neck: { y: 0.42, z: -1.02, long: 0.42, up: -0.18, w: 0.78, h: 0.86, c: SHAG },
  low: 0.6,
  size: [3, 1.3, 2],
  skin: [
    [1.18, 1.02, 1.02, WOOL, 0, 0.42, -0.6],
    [1, 0.3, 0.98, WOOL, 0, 1.02, -0.5],
    [0.72, 0.22, 0.74, '#8a5835', 0, 1.24, -0.44],
    [1, 0.86, 0.72, FLANK, 0, 0.38, 0.24],
    [0.92, 0.76, 0.72, RUMP, 0, 0.34, 0.9],
  ],
  trim: [
    [1.24, 0.5, 0.92, SHAG, 0, 0.02, -0.78],
    [0.9, 0.3, 0.66, '#3d271c', 0, -0.28, -0.82, 1],
    [0.84, 0.24, 0.5, WOOL, 0, 0.88, 0.16, 1],
    [0.66, 0.12, 0.72, '#caa06a', 0, 0.76, 0.76, 1],
    [1.2, 0.26, 0.2, SHAG, 0, 0.2, -0.04, 0],
    [1.21, 0.22, 0.24, SHAG, 0, -0.02, -0.12, 0],
    [0.24, 0.52, 0.34, SHAG, -0.36, -0.36, -0.72, 0],
    [0.24, 0.52, 0.34, SHAG, 0.36, -0.36, -0.72, 0],
    [0.84, 0.12, 1.2, '#8f5f38', 0, -0.1, 0.5, 0],
  ],
  head(r, p) {
    r.box(0.66, 0.66, 0.6, SHAG, 0, 0, -0.16)
      .box(0.46, 0.44, 0.38, '#6b4531', 0, -0.16, -0.54)
      .box(0.5, 0.2, 0.16, '#2b2025', 0, -0.2, -0.72);
    if (p.far < 2) r.box(0.76, 0.3, 0.5, '#5b3827', 0, 0.38, -0.08).box(0.34, 0.42, 0.26, '#33211a', 0, -0.5, -0.3);
    if (!p.far) {
      r.box(0.2, 0.26, 0.16, '#33211a', 0, -0.78, -0.28).box(0.56, 0.16, 0.2, '#6d4631', 0, 0.44, -0.3);
      for (const s of SIDES) r.box(0.09, 0.08, 0.03, '#0f0c12', s * 0.13, -0.18, -0.81);
    }
    for (const s of SIDES) {
      r.box(0.2, 0.13, 0.13, '#8d8272', s * 0.42, 0.2, -0.1);
      if (p.far < 2)
        r.box(0.1, 0.26, 0.11, HORN, s * 0.51, 0.33, -0.12).box(0.12, 0.1, 0.09, '#4b4038', s * 0.46, 0.47, -0.13);
    }
    eyes(r, p, 0.67, 0.02, -0.34, 0.1, true);
    ears(r, p, BISON_EARS);
  },
  tail(r, p) {
    r.move(0, 0.56, 1.3)
      .rx(-0.25 - p.warn * 1.6 - (p.gait > 1 ? p.go * 1.2 : 0))
      .rz(Math.sin(p.t * 1.9 + p.n) * 0.3);
    r.box(0.09, 0.62, 0.09, FLANK, 0, -0.3, 0);
    if (p.far < 2) r.box(0.17, 0.26, 0.17, SHAG, 0, -0.68, 0);
  },
};
const RED = (c: string) => (c === SHAG || c === WOOL ? '#c47a42' : c === '#3d271c' ? '#a9622f' : '#d48d52');
/** Calves are the colour of a new penny, with no hump and no beard. */
const CALF_EARS: Ears = { at: [0.3, 0.14, 0.02], size: [0.13, 0.28, 0.08], c: '#c47a42', inner: '#f0c49a', out: 1.6 };
const CALF: Bones = {
  ...BISON,
  hip: 1.05,
  thick: 0.24,
  thin: 0.17,
  legs: ['#c47a42', '#a9622f', HOOF],
  neck: { ...BISON.neck, y: 0.5, up: 0.25, w: 0.52, h: 0.56, c: '#c47a42' },
  skin: dyed(
    [
      [0.92, 0.82, 1.1, WOOL, 0, 0.34, -0.5],
      [0.88, 0.78, 1.2, FLANK, 0, 0.32, 0.52],
    ],
    RED,
  ),
  trim: [[0.7, 0.12, 1.9, '#a9622f', 0, 0.76, 0]],
  head(r, p) {
    r.box(0.56, 0.54, 0.56, '#c47a42', 0, 0.04, -0.14).box(0.4, 0.32, 0.3, '#d99a62', 0, -0.08, -0.52);
    if (p.far < 2) r.box(0.3, 0.14, 0.06, '#4b3330', 0, -0.03, -0.68);
    for (const s of SIDES) r.box(0.1, 0.1, 0.1, '#7d6a55', s * 0.26, 0.34, -0.1);
    eyes(r, p, 0.57, 0.08, -0.26, 0.12);
    ears(r, p, CALF_EARS);
  },
  tail(r, p) {
    r.move(0, 0.56, 1.1)
      .rx(-0.3 - p.go * 1.4)
      .rz(Math.sin(p.t * 3 + p.n) * 0.4)
      .box(0.09, 0.5, 0.09, '#a9622f', 0, -0.25, 0);
  },
};
export const bison = (r: Rig, p: Pose) =>
  beast(r.scale(p.look === LEADER ? 1.12 : 1), p, p.look === YOUNG ? CALF : BISON);

// ---- Moose
const BARK = '#5d4133';
const DARK = '#45302a';
const PALE = '#b3a08c';
const PALM = '#d9b883';
const MOOSE_EARS: Ears = { at: [0.2, 0.22, 0.04], size: [0.13, 0.32, 0.08], c: BARK, inner: '#a58a74', out: 1.05 };
const MOOSE: Bones = {
  hip: 1.36,
  fore: 0.68,
  hind: 0.76,
  out: 0.24,
  thick: 0.23,
  thin: 0.13,
  hoof: [0.13, 0.22],
  legs: [DARK, PALE, HOOF],
  neck: { y: 0.42, z: -0.88, long: 0.5, up: 0.2, w: 0.44, h: 0.56, c: BARK },
  low: 0.74,
  size: [2.6, 1.1, 2.4],
  skin: [
    [0.78, 0.94, 0.8, BARK, 0, 0.3, -0.52],
    [0.72, 0.8, 0.62, '#66493a', 0, 0.32, 0.14],
    [0.76, 0.76, 0.62, '#775744', 0, 0.28, 0.7],
    [0.6, 0.24, 0.82, '#66493a', 0, 0.84, -0.5],
    [0.42, 0.14, 0.5, '#775744', 0, 1, -0.5],
  ],
  trim: [
    [0.56, 0.1, 1.1, '#8a6853', 0, 0.72, 0.42, 1],
    [0.6, 0.16, 1.5, DARK, 0, -0.14, 0, 1],
    [0.5, 0.52, 0.5, DARK, 0, 0.04, -0.86, 1],
  ],
  head(r, p) {
    r.box(0.42, 0.44, 0.5, BARK, 0, 0.04, -0.12)
      .push()
      .move(0, -0.02, -0.34)
      .rx(-0.32)
      .box(0.36, 0.38, 0.6, '#6b4c3b', 0, 0, -0.26)
      .box(0.42, 0.42, 0.26, '#8a6b57', 0, -0.05, -0.56);
    if (!p.far) {
      for (const s of SIDES) r.box(0.03, 0.1, 0.1, '#241a1c', s * 0.21, 0.03, -0.62);
      r.box(0.3, 0.05, 0.05, '#3a2a2a', 0, -0.17, -0.69);
    }
    // Up out of the swamp with its mouth full.
    if (p.act === DRINK && p.down < 0.8 && p.far < 2) {
      for (let i = 0; i < 4; i++)
        r.box(
          0.05,
          0.34 + (i % 3) * 0.12,
          0.05,
          i & 1 ? '#5d9a3f' : '#7fb84c',
          (i - 1.5) * 0.12,
          -0.36 - (i % 3) * 0.05,
          -0.62,
        );
    }
    r.pop();
    if (p.far < 2)
      r.push()
        .move(0, -0.24, -0.02)
        .rx(Math.sin(p.t * 1.6 + p.n) * 0.15)
        .box(0.11, 0.42, 0.13, DARK, 0, -0.18, 0)
        .pop();
    eyes(r, p, 0.43, 0.12, -0.24, 0.085);
    ears(r, p, MOOSE_EARS);
    if (p.look !== LEADER) return;
    // Two great hands of bone.
    for (const s of SIDES) {
      r.push()
        .move(s * 0.18, 0.26, 0.02)
        .rz(s * 0.3)
        .box(0.32, 0.09, 0.1, '#b9935f', s * 0.16, 0, 0)
        .move(s * 0.32, 0, 0)
        .rz(s * 0.32)
        .ry(s * 0.25)
        .box(0.66, 0.08, 0.62, PALM, s * 0.32, 0, 0.1);
      if (p.far < 2) {
        for (let i = 0; i < 4; i++)
          r.push()
            .move(s * (0.62 - (i === 3 ? 0.42 : 0)), 0.02, -0.2 + i * 0.2 - (i === 3 ? 0.62 : 0))
            .ry(s * (0.4 - i * 0.28))
            .rz(s * 0.5)
            .box(0.32, 0.07, 0.09, CREAM, s * 0.14, 0, 0)
            .pop();
      }
      r.pop();
    }
  },
  tail(r) {
    r.box(0.12, 0.18, 0.1, DARK, 0, 0.44, 1.12);
  },
};
export const moose = (r: Rig, p: Pose) => beast(r.scale(p.look === LEADER ? 1.06 : 0.96), p, MOOSE);

// ---- Bears, in three colours
const bearOf = (fur: string, back: string, dark: string, snout: string): Bones => {
  const lugs: Ears = { at: [0.24, 0.27, -0.04], size: [0.2, 0.18, 0.11], c: dark, inner: snout, out: 0.35 };
  return {
    hip: 0.7,
    fore: 0.6,
    hind: 0.62,
    out: 0.29,
    thick: 0.31,
    thin: 0.25,
    hoof: [0.14, 0.36],
    legs: [dark, dark, tint(dark, 0.72)],
    neck: { y: 0.38, z: -0.78, long: 0.3, up: 0.12, w: 0.6, h: 0.6, c: fur },
    low: 0.66,
    rears: true,
    size: [2.3, 1.1, 1.5],
    skin: [
      [0.86, 0.8, 0.74, fur, 0, 0.3, -0.46],
      [0.96, 0.78, 0.66, tint(fur, 0.94), 0, 0.22, 0.2],
      [1, 0.84, 0.62, fur, 0, 0.27, 0.6],
      [0.7, 0.26, 0.66, back, 0, 0.76, -0.44],
      [0.46, 0.12, 0.4, tint(back, 1.12), 0, 0.93, -0.42],
      [0.78, 0.6, 0.2, dark, 0, 0.2, 0.94],
    ],
    trim: [
      [0.8, 0.12, 0.66, back, 0, 0.72, 0.5, 1],
      [0.76, 0.1, 0.4, back, 0, 0.62, 0.08, 0],
      [0.8, 0.16, 1.1, dark, 0, -0.18, 0.1, 1],
      [0.7, 0.62, 0.14, dark, 0, 0.18, -0.82, 1],
    ],
    head(r, p) {
      r.box(0.62, 0.56, 0.46, fur, 0, 0.04, -0.14).box(0.34, 0.28, 0.32, snout, 0, -0.08, -0.48);
      if (p.far > 1) return;
      r.box(0.16, 0.12, 0.08, INK, 0, 0.01, -0.65).box(0.7, 0.34, 0.24, fur, 0, -0.08, 0);
      if (!p.far) {
        r.box(0.22, 0.03, 0.02, INK, 0, -0.16, -0.645);
        if (p.warn > 0.3)
          r.box(0.24, 0.1, 0.24, '#7a2f35', 0, -0.26, -0.46)
            .box(0.05, 0.08, 0.04, CREAM, -0.09, -0.21, -0.6)
            .box(0.05, 0.08, 0.04, CREAM, 0.09, -0.21, -0.6);
      }
      // Eyes on the front of a face as broad as this.
      const shut = (p.lie > 0.8 && p.act === 6) || nowAndThen(p, 4.3, 0.13) > 0;
      for (const s of SIDES) {
        r.box(0.085, shut ? 0.025 : 0.09, 0.03, INK, s * 0.17, 0.09, -0.375);
        if (!shut && !p.far) r.box(0.03, 0.03, 0.035, '#fff', s * 0.17 + 0.02, 0.115, -0.378);
        if (p.warn > 0.4)
          r.push()
            .move(s * 0.17, 0.17, -0.38)
            .rz(s * 0.45)
            .box(0.18, 0.045, 0.03, INK)
            .pop();
      }
      ears(r, p, lugs);
    },
    tail(r) {
      r.box(0.18, 0.18, 0.12, dark, 0, 0.44, 1.02);
    },
  };
};
const BEARS = [
  bearOf('#91603a', '#b98a58', '#6d4529', '#d9b382'),
  bearOf('#a96d3a', '#c98d52', '#83502a', '#ecc798'),
  bearOf('#3d3640', '#4f4752', '#2b2630', '#b98d62'),
];
/** Cubs hold their heads up. */
const CUBS = BEARS.map(b => ({ ...b, neck: { ...b.neck, up: 0.35 } }));
export const bear = (r: Rig, p: Pose) => {
  const cub = p.look === YOUNG;
  beast(r.scale(cub ? 0.95 : 1), p, (cub ? CUBS : BEARS)[((p.n * 7) >> 2) % 3]);
};

// ---- Elk and deer
/** Antlers: a beam up, back and out, with points forward along it. */
type Antlers = {
  /** Where the right one grows from, how big they are, how many points each has, and their colour. */
  at: readonly [x: number, y: number, z: number];
  big: number;
  points: number;
  c: string;
};
function antlers(r: Rig, p: Pose, { at: [x, y, z], big: k, points: n, c }: Antlers) {
  if (p.far > 1) {
    for (const s of SIDES)
      r.push()
        .move(s * x, y, z)
        .rz(-s * 0.45)
        .rx(0.5)
        .up(0.07 * k, 1 * k, 0.07 * k, c)
        .pop();
    return;
  }
  for (const s of SIDES) {
    r.push()
      .move(s * x, y, z)
      .rz(-s * 0.5)
      .rx(0.62)
      .up(0.075 * k, 0.5 * k, 0.075 * k, c);
    r.push()
      .move(0, 0.08 * k, 0)
      .rx(-1.5)
      .up(0.055 * k, 0.32 * k, 0.055 * k, CREAM)
      .pop();
    r.move(0, 0.48 * k, 0)
      .rx(-0.5)
      .rz(s * 0.42)
      .up(0.065 * k, 0.56 * k, 0.065 * k, c);
    for (let i = 0; i < n; i++)
      r.push()
        .move(0, (0.02 + (i * 0.52) / n) * k, 0)
        .rx(-1.05 + i * 0.12)
        .rz(-s * 0.2 * i)
        .up(0.05 * k, (0.34 - i * 0.05) * k, 0.05 * k, i ? CREAM : c)
        .pop();
    r.pop();
  }
}
const TAN = '#cf9f68';
const MANE = '#6a4632';
const ELK_ANTLERS: Antlers = { at: [0.09, 0.18, 0], big: 1.28, points: 4, c: '#a07a50' };
const elkOf = (led: boolean): Bones => {
  const lugs: Ears = { at: [0.14, 0.16, 0.04], size: [0.1, 0.28, 0.06], c: '#8a5f42', inner: '#e6c79a', out: 1.15 };
  return {
    hip: 1.16,
    fore: 0.6,
    hind: 0.64,
    out: 0.2,
    thick: 0.18,
    thin: 0.1,
    hoof: [0.11, 0.16],
    legs: ['#8a5f42', MANE, HOOF],
    neck: { y: 0.42, z: -0.76, long: 0.66, up: 0.82, w: 0.34, h: 0.42, c: MANE },
    low: 0.72,
    size: [2.2, 0.8, 2],
    skin: [
      [0.6, 0.76, 0.6, TAN, 0, 0.22, -0.46],
      [0.54, 0.58, 0.5, '#d8ab74', 0, 0.3, 0.06],
      [0.6, 0.66, 0.54, TAN, 0, 0.27, 0.54],
      [0.5, 0.5, 0.18, '#f6e6c0', 0, 0.32, 0.87],
    ],
    trim: [
      [0.46, 0.12, 1.1, '#9c6d44', 0, -0.03, 0.05, 1],
      [0.4, 0.1, 1.4, '#b07d4a', 0, 0.61, 0.06, 1],
      [0.46, 0.56, 0.3, MANE, 0, 0.18, -0.8, 1],
      [0.36, 0.2, 0.3, MANE, 0, -0.14, -0.66, 0],
      [0.4, 0.14, 0.36, '#b07d4a', 0, 0.64, -0.5, 0],
    ],
    head(r, p) {
      r.box(0.29, 0.32, 0.38, '#8a5f42', 0, 0.02, -0.1).box(0.2, 0.22, 0.36, '#9c7050', 0, -0.05, -0.42);
      if (p.far < 2) r.box(0.14, 0.12, 0.05, INK, 0, 0, -0.61).box(0.36, 0.36, 0.2, MANE, 0, -0.14, 0.12);
      eyes(r, p, 0.3, 0.07, -0.16, 0.08);
      ears(r, p, lugs);
      if (led) antlers(r, p, ELK_ANTLERS);
    },
    tail(r, p) {
      r.move(0, 0.5, 0.96)
        .rx(-0.2 - p.alert * 0.5)
        .box(0.13, 0.2, 0.07, '#f3dfb4', 0, -0.08, 0);
    },
  };
};
const ELK = elkOf(false);
const BULL = elkOf(true);
export const elk = (r: Rig, p: Pose) => beast(r, p, p.look === LEADER ? BULL : ELK);

const DOE = '#cc8850';
const FLASH = '#fffaf0';
const BUCK_ANTLERS: Antlers = { at: [0.06, 0.13, 0], big: 0.72, points: 3, c: '#a8855a' };
const deerOf = (led: boolean, spots: boolean): Bones => {
  const lugs: Ears = { at: [0.1, 0.12, 0.02], size: [0.11, 0.26, 0.05], c: DOE, inner: CREAM, out: 0.95 };
  return {
    hip: 0.86,
    fore: 0.42,
    hind: 0.44,
    out: 0.14,
    thick: 0.13,
    thin: 0.075,
    hoof: [0.08, 0.12],
    legs: [DOE, '#9c6238', HOOF],
    bound: 0.42,
    neck: { y: 0.3, z: -0.52, long: 0.5, up: 0.95, w: 0.2, h: 0.26, c: DOE },
    low: 0.72,
    size: [1.6, 0.6, 1.5],
    skin: [
      [0.38, 0.5, 0.42, DOE, 0, 0.14, -0.33],
      [0.35, 0.4, 0.4, '#d59560', 0, 0.19, 0.04],
      [0.42, 0.46, 0.42, DOE, 0, 0.17, 0.38],
    ],
    trim: [
      [0.3, 0.1, 0.86, CREAM, 0, -0.03, 0.06, 1],
      [0.24, 0.07, 1.04, '#b06d3b', 0, 0.41, 0.04, 1],
      [0.24, 0.3, 0.08, CREAM, 0, 0.06, -0.55, 0],
      [0.32, 0.36, 0.05, FLASH, 0, 0.16, 0.6, 1],
      ...(spots
        ? [-0.34, -0.1, 0.16, 0.4].flatMap((z, i): Block[] =>
            SIDES.map(s => [
              0.02,
              0.07,
              0.08,
              CREAM,
              s * (z > 0.2 || z < -0.2 ? 0.205 : 0.18),
              0.3 - (i % 2) * 0.13,
              z,
              0,
            ]),
          )
        : []),
    ],
    head(r, p) {
      r.box(0.22, 0.23, 0.28, DOE, 0, 0.02, -0.08).box(0.14, 0.14, 0.22, '#dba06c', 0, -0.03, -0.31);
      if (p.far < 2) r.box(0.1, 0.08, 0.05, INK, 0, 0.01, -0.43);
      if (!p.far) r.box(0.12, 0.05, 0.16, CREAM, 0, -0.1, -0.31);
      eyes(r, p, 0.225, 0.05, -0.13, 0.085, true);
      ears(r, p, lugs, p.gait > 1 ? 0.7 : 0);
      if (led) antlers(r, p, BUCK_ANTLERS);
    },
    // Up like a flag when they run, which is what is seen of them from far off.
    tail(r, p) {
      const up = Math.max(p.alert * 0.4, p.gait ? p.go : 0);
      r.move(0, 0.34, 0.58)
        .rx(mix(-0.25, -2.5, up))
        .rz(up * Math.sin(p.t * 9) * 0.25)
        .box(0.13 + up * 0.08, 0.26 + up * 0.08, 0.05, DOE, 0, -0.12, 0.02)
        .box(0.12 + up * 0.1, 0.26 + up * 0.1, 0.05, FLASH, 0, -0.12, -0.02);
    },
  };
};
const DEER = deerOf(false, false);
const BUCK = deerOf(true, false);
const FAWN = deerOf(false, true);
export const deer = (r: Rig, p: Pose) => beast(r, p, p.look === LEADER ? BUCK : p.look === YOUNG ? FAWN : DEER);

// ---- Mountain goat
const FLEECE = '#f8f4e8';
const FOLD = '#dcd6c6';
const GOAT_EARS: Ears = { at: [0.14, 0.1, 0.02], size: [0.08, 0.2, 0.05], c: FLEECE, inner: '#e8bfae', out: 1.5 };
const GOAT: Bones = {
  hip: 0.72,
  fore: 0.4,
  hind: 0.42,
  out: 0.18,
  thick: 0.22,
  thin: 0.1,
  hoof: [0.1, 0.15],
  legs: [FLEECE, FOLD, HOOF],
  neck: { y: 0.4, z: -0.52, long: 0.32, up: 0.62, w: 0.36, h: 0.42, c: FLEECE },
  low: 0.64,
  size: [1.5, 0.7, 1.4],
  skin: [
    [0.6, 0.62, 0.7, FLEECE, 0, 0.24, -0.3],
    [0.44, 0.18, 0.5, FLEECE, 0, 0.6, -0.32],
    [0.56, 0.56, 0.68, FLEECE, 0, 0.2, 0.34],
  ],
  trim: [
    [0.64, 0.2, 1.2, FOLD, 0, -0.14, 0, 1],
    [0.1, 0.14, 1.2, '#ffffff', 0, 0.54, 0.1, 0],
    ...[-0.5, -0.2, 0.1, 0.4].flatMap((z, i): Block[] =>
      SIDES.map(s => [0.06, 0.2, 0.18, i & 1 ? FLEECE : FOLD, s * 0.31, -0.24, z, 0]),
    ),
  ],
  head(r, p) {
    r.box(0.28, 0.3, 0.34, FLEECE, 0, 0.03, -0.1).box(0.2, 0.2, 0.26, FOLD, 0, -0.04, -0.36);
    if (p.far < 2) r.box(0.14, 0.09, 0.04, INK, 0, 0.01, -0.5).box(0.13, 0.3, 0.1, FLEECE, 0, -0.27, -0.24);
    for (const s of SIDES)
      r.push()
        .move(s * 0.08, 0.16, 0)
        .rx(0.45)
        .up(0.065, 0.2, 0.07, INK)
        .move(0, 0.19, 0)
        .rx(0.5)
        .up(0.045, 0.16, 0.05, INK)
        .pop();
    eyes(r, p, 0.285, 0.07, -0.18, 0.07);
    ears(r, p, GOAT_EARS);
  },
  tail(r) {
    r.box(0.12, 0.12, 0.16, FLEECE, 0, 0.42, 0.72);
  },
};
export const goat = (r: Rig, p: Pose) => beast(r, p, GOAT);

// ---- Cow
const cowOf = (hide: string, patch: string, legs: string): Bones => {
  const lugs: Ears = { at: [0.22, 0.12, 0], size: [0.13, 0.26, 0.07], c: hide, inner: '#f5b3aa', out: 1.75 };
  return {
    hip: 0.86,
    fore: 0.7,
    hind: 0.72,
    out: 0.28,
    thick: 0.22,
    thin: 0.15,
    hoof: [0.12, 0.19],
    legs: [hide, legs, HOOF],
    neck: { y: 0.4, z: -0.88, long: 0.42, up: 0.3, w: 0.38, h: 0.46, c: hide },
    low: 0.7,
    size: [2.4, 1, 1.6],
    skin: [
      [0.84, 0.78, 0.92, hide, 0, 0.24, -0.46],
      [0.88, 0.8, 0.96, hide, 0, 0.23, 0.46],
    ],
    trim: [
      [0.86, 0.4, 0.5, patch, 0, 0.42, -0.42],
      [0.9, 0.46, 0.42, patch, 0, 0.2, 0.42],
      [0.6, 0.06, 0.5, patch, 0, 0.62, 0.3, 1],
      [0.9, 0.2, 0.26, patch, 0, -0.02, -0.16, 1],
      [0.4, 0.2, 0.36, '#f5a9a4', 0, -0.24, 0.5, 1],
      [0.05, 0.1, 0.05, '#e98d8a', -0.1, -0.36, 0.42, 0],
      [0.05, 0.1, 0.05, '#e98d8a', 0.1, -0.36, 0.42, 0],
      [0.05, 0.1, 0.05, '#e98d8a', -0.1, -0.36, 0.58, 0],
      [0.05, 0.1, 0.05, '#e98d8a', 0.1, -0.36, 0.58, 0],
    ],
    head(r, p) {
      r.box(0.42, 0.42, 0.44, hide, 0, 0.03, -0.12)
        .box(0.2, 0.43, 0.32, patch === '#fbf5e6' ? patch : hide, 0, 0.032, -0.2)
        .box(0.4, 0.28, 0.2, '#f5b3aa', 0, -0.09, -0.42);
      if (p.far < 2) {
        for (const s of SIDES)
          r.box(0.08, 0.07, 0.02, '#b8635f', s * 0.1, -0.04, -0.525)
            .push()
            .move(s * 0.18, 0.22, -0.02)
            .rz(-s * 0.5)
            .up(0.08, 0.2, 0.08, HORN)
            .pop();
        r.box(0.46, 0.09, 0.5, '#d9503c', 0, -0.2, 0.12);
      }
      if (!p.far) {
        const swing = Math.sin(p.t * 2.2 + p.n) * 0.12 + Math.sin(p.s * 4) * 0.2 * p.go;
        r.push()
          .move(0, -0.26, 0.02)
          .rz(swing)
          .box(0.2, 0.2, 0.16, '#ffcf3f', 0, -0.12, 0)
          .box(0.07, 0.07, 0.07, INK, 0, -0.24, 0)
          .pop();
        if (p.down > 0.6 || p.lie > 0.5)
          r.box(0.24, 0.05, 0.12, '#7fc04a', 0.08, -0.2 + Math.sin(p.t * 5) * 0.02, -0.52);
      }
      eyes(r, p, 0.43, 0.1, -0.2, 0.1, true);
      ears(r, p, lugs);
    },
    tail(r, p) {
      r.move(0, 0.56, 0.96)
        .rx(-0.12)
        .rz(Math.sin(p.t * 1.6 + p.n * 2) * 0.35 + nowAndThen(p, 5, 0.6) * 0.8)
        .box(0.06, 0.6, 0.06, hide, 0, -0.3, 0);
      if (p.far < 2) r.box(0.13, 0.22, 0.13, patch, 0, -0.66, 0);
    },
  };
};
const COWS = [
  cowOf('#fbf5e6', '#33303a', '#fbf5e6'),
  cowOf('#b8683c', '#fbf5e6', '#fbf5e6'),
  cowOf('#fbf5e6', '#a55a34', '#fbf5e6'),
];
export const cow = (r: Rig, p: Pose) => beast(r, p, COWS[p.n % 3]);

// ---- Fox
const FOX_C = '#ee7a2c';
const SOCK = '#3a2a2e';
const WHITE = '#fff6e6';
const foxOf = (c: string, sock: string, bib: string): Bones => ({
  hip: 0.36,
  fore: 0.26,
  hind: 0.27,
  out: 0.11,
  thick: 0.11,
  thin: 0.08,
  hoof: [0.06, 0.12],
  legs: [c, sock, sock],
  bound: 0.12,
  neck: { y: 0.16, z: -0.34, long: 0.16, up: 0.7, w: 0.2, h: 0.22, c },
  low: 0.62,
  size: [1.1, 0.4, 0.7],
  skin: [
    [0.27, 0.27, 0.4, c, 0, 0.07, -0.17],
    [0.25, 0.25, 0.38, c, 0, 0.06, 0.18],
  ],
  trim: [
    [0.22, 0.24, 0.12, bib, 0, 0.04, -0.36, 1],
    [0.18, 0.05, 0.6, bib, 0, -0.08, 0, 0],
  ],
  head(r, p) {
    r.box(0.29, 0.25, 0.23, c, 0, 0.03, -0.08).box(0.13, 0.11, 0.2, bib, 0, -0.03, -0.27);
    if (p.far < 2) r.box(0.065, 0.055, 0.04, INK, 0, 0.015, -0.38);
    if (!p.far) {
      for (const s of SIDES) r.box(0.09, 0.12, 0.1, bib, s * 0.115, -0.05, -0.155);
    }
    if (p.far < 2) {
      const shut = p.lie > 0.8;
      for (const s of SIDES) r.box(0.045, shut ? 0.015 : 0.055, 0.02, INK, s * 0.08, 0.06, -0.2);
    }
    for (const s of SIDES)
      r.push()
        .move(s * 0.1, 0.13, -0.04)
        .rz(-s * (0.16 + 0.25 * nowAndThen(p, 2.9 + s, 0.2, s)))
        .up(0.13, 0.09, 0.06, c)
        .up(0.09, 0.14, 0.055, c)
        .up(0.05, 0.19, 0.05, sock)
        .pop();
  },
  // Half of a fox is its tail.
  tail(r, p) {
    r.move(0, 0.12, 0.36)
      .rx(mix(-0.45, 0.06, p.gait ? p.go : 0) - p.lie * 0.2)
      .ry(Math.sin(p.t * 1.7 + p.n) * 0.25 + p.lie * 1.5);
    r.box(0.13, 0.13, 0.16, c, 0, 0, 0.06).box(0.21, 0.2, 0.34, c, 0, 0, 0.27).box(0.15, 0.14, 0.15, bib, 0, 0, 0.49);
  },
});
const FOXES = [foxOf(FOX_C, SOCK, WHITE), foxOf('#e58a3a', SOCK, WHITE), foxOf('#5b5a66', '#2c2b33', '#c9c7d2')];
export const fox = (r: Rig, p: Pose) => {
  // Up on its toes and down nose first into the grass after something only it can hear.
  const leap = p.go < 0.05 && p.act === 0 ? nowAndThen(p, 11, 0.7) : 0;
  if (leap) r.move(0, leap * 0.55, -leap * 0.3).rx((((p.t + p.n * 7.31) % 11) / 0.7 - 0.5) * -1.7);
  beast(r, p, FOXES[((p.n * 5) >> 1) % 3]);
};
