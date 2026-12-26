// What the animals people ride look like, and what is on their backs. The bison and the moose are the wild ones
// (wildlife/beasts.ts), and the dolphin is one of those out at sea, so that a tame one is the same animal with a
// blanket on. How anything on four legs walks is in wildlife/bones.ts.
import type { Frame, Rig } from '../../../kit/three/rig.ts';
import { tint } from '../../../engine/look.ts';
import { dolphin } from '../sea/life-models.ts';
import {
  INK,
  SIDES,
  beast,
  blocks,
  coat,
  ears,
  eyes,
  leg,
  mix,
  nowAndThen,
  rock,
  rocking,
  stride,
  strideOf,
  type Block,
  type Bones,
  type Pose,
} from '../wildlife/bones.ts';
import { LEADER, PLAIN } from '../wildlife/kinds.ts';
import { animal } from '../wildlife/models.ts';
import { RAIL, SPEC, type Name } from './kinds.ts';

/**
 * What a steed's model needs besides: which coat it has, how far it has drawn in or sat down, 0 to 1, whether somebody
 * is on it, and how far it bends as it swims.
 */
export type Look = Pose & { tilt: number; fur: number; tucked: number; ridden: boolean; flex: number };
const LEATHER = '#7d4a26';
const DARK = '#54301b';
const BRASS = '#e8b83a';
const CREAM = '#f7ecd2';
const HOOF = '#33303a';
const IRON = '#a9b0bc';

/** Where the bit is on either side of its mouth, in the world, for the reins to run back from. */
const BIT: readonly [Frame, Frame] = [new Float64Array(12), new Float64Array(12)];
const FLAT = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
const mark = (r: Rig, i: number, x: number, y: number, z: number) => {
  r.push().move(x, y, z);
  BIT[i].set(r.m);
  r.pop();
};
/** A rein from each side of the bit to where a hand would have them. */
function reins(r: Rig, x: number, y: number, z: number, c: string) {
  r.push().move(x, y, z);
  const hx = r.m[9];
  const hy = r.m[10];
  const hz = r.m[11];
  const k = Math.hypot(r.m[0], r.m[1], r.m[2]);
  r.m.set(FLAT);
  // They hang a little in the middle.
  for (const b of BIT) {
    const mx = (b[9] + hx) / 2;
    const my = (b[10] + hy) / 2 - 0.07 * k;
    const mz = (b[11] + hz) / 2;
    r.limb(b[9], b[10], b[11], mx, my, mz, 0.028 * k, c).limb(mx, my, mz, hx, hy, hz, 0.028 * k, c);
  }
  r.pop();
}

// ---- Horses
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
function horseOf(h: Hide): Bones {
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
      ...patch,
    ],
    mane(r, long, p) {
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
    },
    head(r, p) {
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
      // The bridle, and the bit in its mouth.
      r.box(0.235, 0.27, 0.05, DARK, 0, -0.02, -0.5)
        .box(0.285, 0.05, 0.05, DARK, 0, 0.13, -0.25)
        .box(0.285, 0.36, 0.04, DARK, 0, 0.03, 0.06);
      for (const s of SIDES) {
        r.box(0.03, 0.07, 0.07, BRASS, s * 0.125, -0.06, -0.5);
        mark(r, s < 0 ? 0 : 1, s * 0.13, -0.08, -0.5);
        if (!p.far)
          r.box(0.02, 0.05, 0.06, INK, s * 0.112, -0.01, -0.655).box(0.02, 0.05, 0.36, DARK, s * 0.12, 0.03, -0.26);
      }
      if (!p.far) r.box(0.223, 0.02, 0.1, tint(h.nose, 0.6), 0, -0.1, -0.665);
      r.box(0.13, 0.05, 0.2, h.mane, 0, 0.215, -0.1)
        .push()
        .move(0, 0.2, -0.2)
        .rx(0.25)
        .box(0.11, 0.24, 0.05, h.mane, 0, -0.07, -0.06)
        .pop();
      eyes(r, p, 0.275, 0.07, -0.17, 0.085, true);
      ears(
        r,
        p,
        0.09,
        0.19,
        0,
        0.09,
        0.22,
        0.06,
        h.hide,
        '#d9a58c',
        0.18,
        p.alert > 0.5 && p.gait > 1 ? 0.9 : p.gait > 1 ? 0.4 : 0,
      );
    },
    tail(r, p) {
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
    },
  };
}
const HORSES = HIDES.map(horseOf);
/**
 * A blanket over its back: how wide, how long and how far down either side, from `y` up to its back. Striped along its
 * edges.
 */
function blanket(
  r: Rig,
  p: Pose,
  w: number,
  long: number,
  y: number,
  z: number,
  down: number,
  c: string,
  trim: string,
  mid = trim,
) {
  r.box(w, 0.05, long, c, 0, y, z).box(w + 0.02, down, long, c, 0, y - down / 2 + 0.02, z);
  if (p.far > 1) return;
  r.box(w + 0.03, 0.055, long + 0.01, trim, 0, y - down + 0.08, z);
  if (!p.far) {
    for (const s of SIDES)
      r.box(w + 0.03, down * 0.7, 0.045, mid, 0, y - down * 0.42, z + s * long * 0.36).box(
        w + 0.01,
        0.055,
        0.045,
        mid,
        0,
        y,
        z + s * long * 0.36,
      );
    r.box(w + 0.032, 0.05, long * 0.6, mid, 0, y - down * 0.5, z);
  }
}
const saddles = (h: Hide) => (r: Rig, p: Pose) => {
  blanket(r, p, 0.68, 0.72, 0.6, 0.04, 0.4, h.blanket, h.trim);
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
const TACK = HIDES.map(saddles);

// ---- The wild ones, with something bright on
/** Woven, in one of two patterns, with a roll of bedding behind. */
const WOVEN = [
  ['#d8432f', '#ffd23f', '#fff1d0'],
  ['#1f8f9e', '#ff8a3c', '#fff1d0'],
] as const;
const rug =
  (w: number, long: number, y: number, z: number, down: number, roll: number, pick: number) => (r: Rig, p: Pose) => {
    const [c, trim, mid] = WOVEN[pick];
    blanket(r, p, w, long, y, z, down, c, trim, mid);
    if (p.far > 1) return;
    r.box(w * 0.72, 0.17, 0.17, trim, 0, y + 0.1, roll).box(w * 0.735, 0.18, 0.06, mid, 0, y + 0.1, roll);
    if (!p.far) {
      for (const s of SIDES) {
        for (let i = -1; i < 2; i++)
          r.box(0.03, 0.09, 0.07, trim, s * (w / 2 + 0.01), y - down - 0.02, z + i * long * 0.3);
        r.box(0.05, 0.19, 0.05, DARK, s * w * 0.22, y + 0.1, roll);
      }
    }
  };
const BISON_RUG = [rug(1.03, 0.74, 0.84, 0.5, 0.52, 0.98, 0), rug(1.03, 0.74, 0.84, 0.5, 0.52, 0.98, 1)];
const MOOSE_RUG = rug(0.8, 0.7, 0.79, 0.26, 0.5, 0.72, 1);

// ---- Ostriches
/** Him in black with white plumes, and her in brown. */
const PLUMES = [
  { body: '#2f2b35', back: '#3b3642', wing: '#26232b', tip: '#fffaf0', skin: '#f0a58c', bald: '#e88f76' },
  { body: '#94785c', back: '#a58a6c', wing: '#846a50', tip: '#eadfca', skin: '#dcb99a', bald: '#cda584' },
];
const LEGS = SPEC.ostrich.hip;
const OSTRICH_SKIN: Block[][] = PLUMES.map(q => [
  [0.72, 0.56, 0.86, q.body, 0, 0.2, 0.04],
  [0.6, 0.4, 0.24, q.body, 0, 0.2, -0.48],
  [0.58, 0.16, 0.7, q.back, 0, 0.5, 0.02],
]);
function ostrich(r: Rig, p: Look) {
  const q = PLUMES[p.fur];
  const beat = p.gait;
  const round = (p.s / strideOf(LEGS, p.v, beat)) * Math.PI * 2;
  const air = p.off > 0;
  const runs = p.go * p.gait * 0.5;
  const y = LEGS - p.tucked * 0.6;
  rock(p, LEGS, beat, round);
  const bob = beat > 1 ? Math.abs(Math.sin(round)) * 0.09 * p.go : rocking.y;
  const sway = beat < 2 ? Math.sin(round) * 0.05 * p.go : 0;
  for (let i = 0; i < 2; i++) {
    const s = SIDES[i];
    const x = s * 0.17;
    const f = stride(p, LEGS, x, 0.02, beat > 1 ? i * 2 : i, beat, beat > 1 ? 0.52 : 0.34);
    let fy = f.y + f.up;
    let fz = 0.02 + f.z;
    if (air) {
      fy = 0.34 + i * 0.16;
      fz = i ? 0.42 : -0.3;
    }
    // No further than its leg is long.
    const most = LEGS * 1.03;
    const far = Math.hypot(y + 0.06 - fy - 0.09, fz - 0.02);
    if (far > most) {
      fy = y - 0.03 + ((fy + 0.03 - y) * most) / far;
      fz = 0.02 + ((fz - 0.02) * most) / far;
    }
    if (p.far > 1) {
      r.limb(x, y, 0, x, fy, fz, 0.12, q.skin);
      continue;
    }
    // Thighs like drumsticks, and below them hardly anything.
    leg(r, x, y + 0.06, 0.02, fy + 0.09, fz, LEGS * 1.04, 1, 0.15, 0.075, q.skin, q.skin, 0.46, q.bald, 1.7);
    r.push()
      .move(x, fy, fz)
      .rx(f.up || air ? -0.6 : 0)
      .up(0.1, 0.07, 0.3, q.skin, -s * 0.02, 0, -0.1);
    if (!p.far) r.up(0.07, 0.06, 0.16, q.skin, s * 0.07, 0, -0.03).up(0.06, 0.05, 0.05, INK, -s * 0.02, 0, -0.26);
    r.pop();
  }
  r.push()
    .move(0, y + bob, 0)
    .rx(p.tilt - p.down * 0.12 - runs * 0.04)
    .rz(p.lean + sway);
  blocks(r, OSTRICH_SKIN[p.fur], p.far);
  r.box(0.6, 0.12, 0.6, q.wing, 0, -0.1, 0.05).box(0.5, 0.36, 0.2, q.body, 0, 0.26, 0.55);
  // Its tail, and the wings it throws out when it runs, jumps or has had enough.
  const flaps = p.spread > 0.3 ? Math.sin(p.t * 17 + p.n) * 0.3 * p.spread : 0;
  r.push()
    .move(0, 0.4, 0.62)
    .rx(0.55 + runs * 0.2 + Math.sin(p.t * 2.1 + p.n) * 0.06)
    .box(0.42, 0.13, 0.4, q.tip, 0, 0, 0.12);
  if (p.far < 2) r.box(0.26, 0.12, 0.3, q.tip, -0.12, 0.07, 0.24).box(0.26, 0.12, 0.3, q.tip, 0.12, 0.06, 0.2);
  r.pop();
  for (const s of SIDES) {
    r.push()
      .move(s * 0.35, 0.36, -0.2)
      .rz(s * (p.spread * 1.15 + flaps))
      .ry(-s * p.spread * 0.35)
      .box(0.1, 0.42, 0.6, q.wing, s * 0.03, -0.16, 0.22);
    if (p.far < 2)
      r.box(0.11, 0.17, 0.62, q.tip, s * 0.035, -0.4, 0.26).box(0.09, 0.12, 0.3, q.tip, s * 0.035, -0.34, 0.6);
    r.pop();
  }
  if (p.coat.length) coat(r, p, OSTRICH_SKIN[p.fur], LEGS, [1.5, 0.76, 2.4]);
  // Bright padding strapped round it, with a loop to hold on by.
  const [c, trim] = p.fur ? ['#8a3fb0', '#ffd23f'] : ['#ff5a4d', '#fff1d0'];
  r.box(0.64, 0.1, 0.56, c, 0, 0.6, 0.12).box(0.765, 0.6, 0.12, trim, 0, 0.21, -0.1);
  if (p.far < 2)
    r.box(0.5, 0.1, 0.12, c, 0, 0.68, 0.36)
      .box(0.66, 0.04, 0.46, trim, 0, 0.565, 0.12)
      .box(0.05, 0.14, 0.05, DARK, -0.12, 0.66, -0.14)
      .box(0.05, 0.14, 0.05, DARK, 0.12, 0.66, -0.14)
      .box(0.29, 0.05, 0.05, DARK, 0, 0.74, -0.14);
  // A neck that sways the other way, so that its head goes along level whatever the rest of it does.
  const low = p.down;
  const peers = p.alert * 0.1;
  const up = mix(1.25 + peers - runs * 0.42, -1.02, low) - p.tilt * 0.6;
  const crane = mix(0.32 + runs * 0.2, -0.2, low);
  const snake =
    low < 0.5
      ? Math.sin(p.t * 2.2 + p.n) * 0.05 + Math.sin(round * (beat > 1 ? 2 : 1)) * 0.07 * p.go
      : Math.sin(p.t * 5) * 0.03;
  r.move(0, 0.3 - bob * 0.5, -0.5)
    .ry(p.turn * 0.7)
    .rx(up - crane)
    .box(0.25, 0.25, 0.3, q.body, 0, 0, -0.08)
    .box(0.15, 0.17, 0.62, q.skin, 0, 0, -0.36)
    .move(0, 0, -0.62)
    .rx(crane * 1.5 + snake)
    .box(0.125, 0.14, 0.62, q.skin, 0, 0, -0.28)
    .move(0, 0, -0.56)
    .rx(-(up + crane * 0.5 + snake) + mix(-0.06, -1.1, low) - p.tilt * 0.4)
    .ry(p.turn * 0.5 + nowAndThen(p, 3.7, 0.5, 2) * 0.7);
  r.box(0.2, 0.18, 0.25, q.skin, 0, 0.04, -0.04).box(0.14, 0.075, 0.2, '#e8a24c', 0, 0.02, -0.24);
  if (p.far > 1) {
    r.pop();
    return;
  }
  const gape = p.warn > 0.4 || p.alert > 0.8 ? 0.35 : 0;
  r.push()
    .move(0, -0.015, -0.13)
    .rx(-gape)
    .box(0.12, 0.045, 0.18, '#c9803a', 0, -0.02, -0.09)
    .pop()
    .box(0.12, 0.07, 0.16, q.wing, 0, 0.15, 0.02);
  // Eyes bigger than its brain.
  const shut = nowAndThen(p, 3.1, 0.12) > 0;
  for (const s of SIDES) {
    r.box(0.03, 0.12, 0.12, shut ? q.bald : '#fff8ea', s * 0.1, 0.07, -0.07);
    if (!shut) r.box(0.04, 0.075, 0.075, INK, s * 0.105, 0.07, -0.085);
    if (!p.far) r.box(0.05, 0.03, 0.14, INK, s * 0.105, 0.14, -0.07);
  }
  r.pop();
}

// ---- Giant tortoises
const SHELLS = [
  { rim: '#8a6a3c', plate: '#6f7f3e', high: '#8c9c4e', seam: '#4d572f', skin: '#8f8a6a', dark: '#6f6b52' },
  { rim: '#5d4a3a', plate: '#8a5f3c', high: '#b0804e', seam: '#553a28', skin: '#7f8a78', dark: '#616b5c' },
];
const SHORT = SPEC.tortoise.hip;
const SHELL_SKIN: Block[][] = SHELLS.map(q => [
  [1.9, 0.34, 2.36, q.rim, 0, 0.08, 0.02],
  [1.72, 0.36, 2.06, q.plate, 0, 0.4, 0.02],
  [1.36, 0.24, 1.66, q.high, 0, 0.66, 0.03],
]);
/** The plates that stand a little proud of each layer of its shell. */
const PLATES: Block[][] = SHELLS.map(q => {
  const all: Block[] = [];
  for (let i = 0; i < 4; i++) {
    for (const s of SIDES)
      all.push(
        [0.05, 0.27, 0.42, i % 2 ? q.high : tint(q.plate, 1.16), s * 0.86, 0.4, -0.75 + i * 0.52, 0],
        [0.05, 0.2, 0.36, i % 2 ? tint(q.rim, 1.2) : tint(q.rim, 1.08), s * 0.95, 0.09, -0.86 + i * 0.59, 0],
      );
  }
  for (const s of SIDES) {
    for (let i = 0; i < 3; i++)
      all.push([0.5, 0.05, 0.42, tint(q.high, i % 2 ? 1.14 : 0.94), s * 0.36, 0.775, -0.5 + i * 0.54, 1]);
  }
  for (const z of [-1, 1]) {
    for (const x of [-0.52, 0, 0.52])
      all.push([0.42, 0.27, 0.05, x ? q.high : tint(q.plate, 1.16), x, 0.4, 0.02 + z * 1.035, 0]);
  }
  return [...all, [1.5, 0.2, 2, q.skin, 0, -0.16, 0.05, 1]];
});
function tortoise(r: Rig, p: Look) {
  const q = SHELLS[p.fur];
  const round = (p.s / strideOf(SHORT, p.v, 0)) * Math.PI * 2;
  const hid = p.tucked;
  const sink = hid * SPEC.tortoise.sinks;
  const y = SHORT - sink;
  const heave = Math.sin(round * 2) * 0.018 * p.go + (p.go < 0.1 ? Math.sin(p.t * 0.9 + p.n) * 0.008 : 0);
  const roll = Math.sin(round) * 0.035 * p.go;
  if (hid < 0.95) {
    for (let i = 0; i < 4; i++) {
      const s = i & 1 ? 1 : -1;
      const x = s * (0.74 - hid * 0.3);
      const z = i < 2 ? -0.8 + hid * 0.35 : 0.86 - hid * 0.35;
      const f = stride(p, SHORT, x, z, i, 0, 0.3);
      const fy = f.y + f.up;
      const fz = z + f.z;
      if (p.far > 1) {
        r.limb(x, y, z, x, fy, fz, 0.4, q.skin);
        continue;
      }
      r.limb(x * 0.92, y + 0.04, z, x, fy + 0.2, fz - 0.03, 0.4, q.skin)
        .push()
        .move(x, fy, fz)
        .up(0.42, 0.24, 0.46, q.dark, 0, 0, -0.03);
      if (!p.far) {
        for (let j = -1; j < 2; j++) r.up(0.09, 0.09, 0.07, CREAM, j * 0.13, 0, -0.27);
      }
      r.pop();
    }
  }
  r.push()
    .move(0, y + heave, 0)
    .rx(p.tilt)
    .rz(roll + p.lean * 0.3);
  blocks(r, SHELL_SKIN[p.fur], p.far);
  blocks(r, PLATES[p.fur], p.far);
  if (p.coat.length) coat(r, p, SHELL_SKIN[p.fur], SHORT, [2.7, 1.9, 1.6], 0.4);
  if (p.far < 2)
    r.push()
      .move(0, -0.05, 1.18)
      .rx(0.7)
      .ry(Math.sin(p.t * 1.1 + p.n) * 0.3)
      .box(0.16, 0.14, 0.3, q.skin, 0, 0, 0.1 - hid * 0.25)
      .pop();
  // A bench with a cushion, on a rug.
  r.box(1.02, 0.05, 1.14, '#b5452f', 0, 0.8, 0.12)
    .box(0.6, 0.26, 0.4, LEATHER, 0, 0.9, 0.2)
    .box(0.64, 0.1, 0.46, '#ffcf3f', 0, 1.03, 0.2);
  if (p.far < 2) {
    r.box(1.03, 0.055, 0.1, '#ffd97a', 0, 0.8, -0.36)
      .box(1.03, 0.055, 0.1, '#ffd97a', 0, 0.8, 0.6)
      .push()
      .move(0, 1.08, 0.44)
      .rx(-0.2)
      .box(0.6, 0.34, 0.08, LEATHER, 0, 0.12, 0)
      .pop();
    if (!p.far) {
      for (const s of SIDES) {
        for (let i = 0; i < 4; i++)
          r.box(0.05, 0.03, 0.08, '#ffd97a', s * (0.18 + (i % 2) * 0.24), 0.8, i < 2 ? -0.48 : 0.72);
      }
    }
  }
  // A neck that comes out a long way, slowly.
  if (hid < 0.9) {
    const out = (1 - hid) * (0.72 + p.alert * 0.2 + Math.sin(p.t * 0.5 + p.n) * 0.05);
    const up = mix(mix(0.5, 0.95, p.alert), -0.42, p.down) - p.tilt * 0.6 + Math.sin(round) * 0.05 * p.go;
    r.move(0, 0.06, -1.08 + hid * 0.4)
      .ry(p.turn * 0.7)
      .rx(up)
      .box(0.29, 0.29, out + 0.2, q.skin, 0, 0, -out / 2 + 0.1);
    if (!p.far) {
      for (let i = 0; i < 3; i++) r.box(0.3, 0.3, 0.03, q.dark, 0, 0, -out * (0.25 + i * 0.25));
    }
    r.move(0, 0, -out)
      .rx(-up + mix(0, -0.35, p.down))
      .box(0.34, 0.3, 0.36, q.skin, 0, 0.04, -0.1)
      .box(0.28, 0.18, 0.16, q.dark, 0, -0.01, -0.32);
    if (p.far < 2) {
      const chews = p.down > 0.5 || nowAndThen(p, 9, 3) > 0 ? Math.max(0, Math.sin(p.t * 4)) * 0.05 : 0;
      r.box(0.29, 0.03, 0.18, INK, 0, -0.07 - chews, -0.32).box(0.3, 0.07, 0.24, q.dark, 0, -0.13 - chews, -0.22);
      eyes(r, p, 0.35, 0.1, -0.18, 0.08, true);
      if (!p.far) r.box(0.36, 0.05, 0.14, q.dark, 0, 0.17, -0.18);
    }
  } else if (p.far < 2)
    r.box(0.5, 0.26, 0.05, INK, 0, 0.06, -1.17)
      .box(0.05, 0.05, 0.03, '#fff8ea', -0.09, 0.08, -1.2)
      .box(0.05, 0.05, 0.03, '#fff8ea', 0.09, 0.08, -1.2);
  r.pop();
}

/** How much smaller the moose people ride is than the biggest of the wild ones, whose antlers it has. */
const TAME = 0.96 / 1.06;
/**
 * How big each is drawn, beside how its model is worked out: its pose has to be told of its speed and the ground in
 * those.
 */
export const SIZE: Record<Name, number> = { horse: 1, bison: 1, ostrich: 1, tortoise: 1, moose: 0.96, dolphin: 1 };
const DOLPHIN: Block[] = [
  [0.46, 0.4, 0.9, '#6f8ba6', 0, 0.02, -0.4],
  [0.38, 0.34, 0.9, '#6f8ba6', 0, 0.02, 0.4],
];

/** Draws one where the rig is, facing the way it does, its feet on the ground there. */
export function steed(r: Rig, kind: Name, p: Look) {
  if (kind === 'horse') {
    p.tack = TACK[p.fur];
    beast(r, p, HORSES[p.fur]);
  } else if (kind === 'bison') {
    p.look = PLAIN;
    p.tack = BISON_RUG[p.fur];
    animal(r, 'bison', p);
  } else if (kind === 'moose') {
    p.look = LEADER;
    p.tack = MOOSE_RUG;
    p.lie = p.tucked;
    r.scale(TAME);
    animal(r, 'moose', p);
  } else if (kind === 'ostrich') ostrich(r, p);
  else if (kind === 'tortoise') {
    tortoise(r, p);
  } else {
    r.rx(p.tilt).rz(p.lean);
    dolphin(r, p.t, p.flex);
    if (p.coat.length) coat(r, p, DOLPHIN, 0.25, [2.6, 0.68, 0.5], 0.17);
  }
  p.tack = undefined;
  p.lie = 0;
}

/** Where horses are hitched: two posts and a rail, with a trough beyond it. */
export function rail(r: Rig, far: number) {
  const { long, high } = RAIL;
  const wood = '#8b5a33';
  const worn = '#a87145';
  for (const s of SIDES) r.up(0.17, high + 0.08, 0.17, wood, s * (long - 0.25), 0, 0);
  r.box(long * 2, 0.13, 0.13, worn, 0, high - 0.08, 0);
  if (far > 1) return;
  for (const s of SIDES)
    r.box(0.21, 0.06, 0.21, '#6d4425', s * (long - 0.25), high + 0.08, 0).box(
      0.16,
      0.16,
      0.16,
      '#d9c08a',
      s * 0.95,
      high - 0.08,
      0,
    );
  // A horseshoe, nailed up the lucky way.
  if (!far) {
    r.box(0.03, 0.15, 0.02, IRON, -0.06, high - 0.2, 0.08)
      .box(0.03, 0.15, 0.02, IRON, 0.06, high - 0.2, 0.08)
      .box(0.13, 0.035, 0.02, IRON, 0, high - 0.27, 0.08);
    for (const s of SIDES) {
      for (let i = 0; i < 4; i++)
        r.push()
          .move(s * (long - 0.25) + (i - 1.5) * 0.1, 0, 0.14 - (i % 2) * 0.28)
          .rz((i - 1.5) * 0.2)
          .up(0.04, 0.22 + (i % 2) * 0.1, 0.04, '#b9a04e')
          .pop();
    }
  }
}
