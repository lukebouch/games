// Horses, in six coats, with a saddle and a bridle.
import type { Rig } from '../../../../kit/three/rig.ts';
import { tint } from '../../../../engine/look.ts';
import { INK, SIDES, nowAndThen, type Block, type Pose } from '../../wildlife/bones.ts';
import { ears, eyes, type Ears } from '../../wildlife/faces.ts';
import { beast, type Bones } from '../../wildlife/fourlegs.ts';
import { SPEC } from '../kinds.ts';
import { BRASS, DARK, IRON, LEATHER, blanket, mark, reins, type Cloth, type Look } from './tack.ts';

const HOOF = '#33303a';
type Hide = {
  hide: string;
  back: string;
  mane: string;
  shin: string;
  nose: string;
  face: 'blaze' | 'star' | null;
  blanket: string;
  trim: string;
  spots?: string;
  dapple?: string;
};
/** Bay, palomino, dapple grey, black, chestnut and pinto. */
const HIDES: readonly Hide[] = [
  {
    hide: '#a5612f',
    back: '#96562a',
    mane: '#2b2024',
    shin: '#352529',
    nose: '#5b3626',
    face: 'star',
    blanket: '#e2452f',
    trim: '#ffcf3f',
  },
  {
    hide: '#e6b05a',
    back: '#dba24a',
    mane: '#fdf3d8',
    shin: '#f3dcae',
    nose: '#c08c4c',
    face: 'blaze',
    blanket: '#2f86c9',
    trim: '#fff1d0',
  },
  {
    hide: '#cfd2da',
    back: '#bcc0cb',
    mane: '#7d8291',
    shin: '#8a8f9e',
    nose: '#8a8f9e',
    face: null,
    blanket: '#7a4fb5',
    trim: '#ffd23f',
    dapple: '#e6e8ee',
  },
  {
    hide: '#3d3944',
    back: '#35313c',
    mane: '#1f1c25',
    shin: '#f4f0ea',
    nose: '#29262f',
    face: 'star',
    blanket: '#1fa58f',
    trim: '#fff1d0',
  },
  {
    hide: '#c0602c',
    back: '#b35626',
    mane: '#e9a05a',
    shin: '#fff4e2',
    nose: '#8d431f',
    face: 'blaze',
    blanket: '#2b4f9e',
    trim: '#ffffff',
  },
  {
    hide: '#f8f1e2',
    back: '#efe5d0',
    mane: '#6d3d25',
    shin: '#f8f1e2',
    nose: '#e0b6a4',
    face: null,
    blanket: '#3d9a4c',
    trim: '#ffe08a',
    spots: '#a9592d',
  },
];
const HIP = SPEC.horse.hip;
/** Its spots, or its dapples, if it has any. */
function patchesOf(h: Hide): Block[] {
  const patch: Block[] = !h.spots
    ? []
    : [
        [0.625, 0.42, 0.44, h.spots, 0, 0.36, -0.72],
        [0.67, 0.5, 0.4, h.spots, 0, 0.4, 0.44],
        [0.645, 0.2, 0.3, h.spots, 0, 0.12, -0.02, 1],
        [0.3, 0.02, 0.5, h.spots, 0.1, 0.625, 0.5, 1],
        [0.2, 0.34, 0.03, h.spots, -0.1, 0.3, 0.945, 1],
      ];
  if (h.dapple) {
    for (let i = 0; i < 9; i++) {
      for (const s of SIDES)
        patch.push([
          0.02,
          0.1 - (i % 3) * 0.02,
          0.11 - (i % 2) * 0.03,
          h.dapple,
          s * 0.326,
          0.44 - ((i * 5) % 4) * 0.11,
          0.3 + (i % 5) * 0.12,
          0,
        ]);
    }
  }
  return patch;
}
const maneOf = (h: Hide) => (r: Rig, long: number, p: Pose) => {
  const flows = p.go * p.gait * 0.16;
  // A crest, and locks of it down one side.
  r.box(0.07, 0.2, long + 0.1, h.mane, 0, 0.26, -long / 2 + 0.06);
  if (p.far < 2) {
    for (let i = 0; i < 4; i++)
      r.push()
        .move(0.13, 0.27, -long * (0.08 + i * 0.24))
        .rz(0.12 + flows)
        .rx(-flows * 2)
        .box(0.05, 0.36 - (i % 2) * 0.08, long * 0.23, h.mane, 0.01, -0.15, 0)
        .pop();
  }
};
/** The bridle, and the bit in its mouth. */
function bridle(r: Rig, p: Pose) {
  r.box(0.235, 0.27, 0.05, DARK, 0, -0.02, -0.5)
    .box(0.285, 0.05, 0.05, DARK, 0, 0.13, -0.25)
    .box(0.285, 0.36, 0.04, DARK, 0, 0.03, 0.06);
  for (const s of SIDES) {
    r.box(0.03, 0.07, 0.07, BRASS, s * 0.125, -0.06, -0.5);
    mark(r, s < 0 ? 0 : 1, s * 0.13, -0.08, -0.5);
    if (!p.far)
      r.box(0.02, 0.05, 0.06, INK, s * 0.112, -0.01, -0.655).box(0.02, 0.05, 0.36, DARK, s * 0.12, 0.03, -0.26);
  }
}
const headOf = (h: Hide) => {
  const lugs: Ears = { at: [0.09, 0.19, 0], size: [0.09, 0.22, 0.06], c: h.hide, inner: '#d9a58c', out: 0.18 };
  return (r: Rig, p: Pose) => {
    const toss = p.act === 4 ? Math.sin(p.rest * 13) * 0.16 : 0;
    r.rx(-0.42 + p.go * p.gait * 0.13 + toss)
      .box(0.27, 0.34, 0.36, h.hide, 0, 0.03, -0.08)
      .box(0.21, 0.25, 0.4, h.hide, 0, -0.02, -0.4)
      .box(0.22, 0.22, 0.17, h.nose, 0, -0.04, -0.62);
    if (h.spots) r.box(0.276, 0.2, 0.2, h.spots, 0, 0.09, -0.02);
    if (h.face === 'blaze')
      r.box(0.09, 0.03, 0.44, '#fffaf0', 0, 0.105, -0.42).box(0.1, 0.17, 0.02, '#fffaf0', 0, 0.12, -0.262);
    else if (h.face) r.box(0.1, 0.1, 0.02, '#fffaf0', 0, 0.13, -0.265);
    if (p.far > 1) return;
    bridle(r, p);
    if (!p.far) r.box(0.223, 0.02, 0.1, tint(h.nose, 0.6), 0, -0.1, -0.665);
    r.box(0.13, 0.05, 0.2, h.mane, 0, 0.215, -0.1)
      .push()
      .move(0, 0.2, -0.2)
      .rx(0.25)
      .box(0.11, 0.24, 0.05, h.mane, 0, -0.07, -0.06)
      .pop();
    eyes(r, p, 0.275, 0.07, -0.17, 0.085, true);
    const lay = p.alert > 0.5 ? 0.9 : 0.4;
    ears(r, p, lugs, p.gait > 1 ? lay : 0);
  };
};
const tailOf = (h: Hide) => (r: Rig, p: Pose) => {
  const runs = p.go * p.gait * 0.5;
  const swish = Math.sin(p.t * 1.7 + p.n) * 0.1 + nowAndThen(p, 5.3, 0.7) * 0.6 * Math.sin(p.t * 7);
  r.move(0, 0.5, 0.9)
    .rx(-0.3 - runs * 0.9)
    .rz(swish * (1 - runs * 0.6))
    .box(0.13, 0.36, 0.13, h.mane, 0, -0.14, 0.02)
    .move(0, -0.3, 0.02)
    .rx(0.12 + runs * 0.25 * Math.sin(p.t * 9))
    .box(0.19, 0.44, 0.15, h.mane, 0, -0.18, 0);
  if (p.far < 2) r.box(0.12, 0.2, 0.1, h.mane, 0, -0.46, 0);
};
function horseOf(h: Hide): Bones {
  return {
    hip: HIP,
    fore: 0.7,
    hind: 0.7,
    out: 0.19,
    thick: 0.2,
    thin: 0.115,
    hoof: [0.13, 0.19],
    legs: [h.hide, h.shin, HOOF],
    haunch: [h.back, 1.7],
    neck: { y: 0.42, z: -0.8, long: 0.74, up: 0.86, w: 0.25, h: 0.42, c: h.hide },
    low: 0.7,
    rears: true,
    size: [2.6, 0.72, 2.2],
    skin: [
      [0.6, 0.7, 0.56, h.hide, 0, 0.23, -0.68],
      [0.65, 0.66, 0.74, h.back, 0, 0.24, -0.08],
      [0.65, 0.72, 0.62, h.hide, 0, 0.26, 0.52],
      [0.52, 0.56, 0.14, h.hide, 0, 0.24, 0.87],
    ],
    trim: [
      [0.34, 0.14, 0.5, h.hide, 0, 0.6, -0.62],
      [0.44, 0.5, 0.16, h.hide, 0, 0.2, -1, 1],
      [0.5, 0.08, 1.2, h.back, 0, -0.12, 0, 1],
      ...patchesOf(h),
    ],
    mane: maneOf(h),
    head: headOf(h),
    tail: tailOf(h),
  };
}
const HORSES = HIDES.map(horseOf);
const saddleOf = (h: Hide) => {
  const cloth: Cloth = { wide: 0.68, long: 0.72, down: 0.4, y: 0.6, z: 0.04, c: h.blanket, trim: h.trim, mid: h.trim };
  return (r: Rig, p: Pose) => {
    blanket(r, p, cloth);
    r.box(0.4, 0.09, 0.46, LEATHER, 0, 0.655, 0.08);
    if (p.far > 1) return;
    // The seat between its horn and its back, the flaps, the stirrups and the strap that holds it all on.
    r.push()
      .move(0, 0.7, 0.3)
      .rx(-0.3)
      .box(0.4, 0.17, 0.08, DARK, 0, 0.05, 0)
      .pop()
      .box(0.26, 0.14, 0.12, DARK, 0, 0.71, -0.17)
      .box(0.07, 0.12, 0.07, LEATHER, 0, 0.82, -0.2)
      .box(0.12, 0.05, 0.12, LEATHER, 0, 0.88, -0.2);
    for (const s of SIDES) {
      r.box(0.05, 0.34, 0.3, LEATHER, s * 0.365, 0.46, 0.04);
      if (!p.far)
        r.box(0.03, 0.34, 0.05, DARK, s * 0.39, 0.16, 0)
          .box(0.1, 0.03, 0.14, IRON, s * 0.41, -0.02, 0)
          .box(0.02, 0.09, 0.03, IRON, s * 0.45, 0.03, 0)
          .box(0.02, 0.09, 0.03, IRON, s * 0.37, 0.03, 0);
    }
    r.box(0.665, 0.7, 0.09, DARK, 0, 0.23, -0.2).box(0.7, 0.07, 0.07, DARK, 0, 0.38, -0.98);
    reins(r, 0, 0.86, -0.24, DARK);
  };
};
const TACK = HIDES.map(saddleOf);

/** Draws the one in the coat it wears. */
export function horse(r: Rig, p: Look) {
  p.tack = TACK[p.fur];
  beast(r, p, HORSES[p.fur]);
}
