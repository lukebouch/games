// The small ones on the ground and by the water: rabbits, marmots, raccoons, beavers, armadillos, crabs and seals.
import type { Rig } from '../../../kit/three/rig.ts';
import { floating } from '../models.ts';
import { GLINT, INK, SIDES, blocks, clamp01, mix, nowAndThen, type Block, type Pose } from './bones.ts';
import { ears, eyes, type Ears } from './faces.ts';
import { beast, type Bones } from './fourlegs.ts';
import { coat } from './splats.ts';
import { YOUNG } from './kinds.ts';
import { BALL, BOLT, HIDE, SLEEP } from './way.ts';

const CREAM = '#fff6e6';

// ---- Rabbit
const rabbitOf = (c: string, dark: string): Bones => ({
  hip: 0.2,
  fore: 0.13,
  hind: 0.13,
  out: 0.09,
  thick: 0.085,
  thin: 0.06,
  hoof: [0.045, 0.12],
  legs: [c, c, CREAM],
  bound: 0.3,
  neck: { y: 0.13, z: -0.16, long: 0.06, up: 0.7, w: 0.14, h: 0.15, c },
  low: 0.5,
  size: [0.6, 0.35, 0.55],
  skin: [
    [0.21, 0.2, 0.2, c, 0, 0.05, -0.09],
    [0.26, 0.26, 0.26, c, 0, 0.06, 0.09],
  ],
  trim: [
    [0.13, 0.13, 0.1, CREAM, 0, 0.09, 0.25],
    [0.15, 0.13, 0.04, CREAM, 0, 0.02, -0.2, 0],
  ],
  head(r, p) {
    r.box(0.2, 0.18, 0.2, c, 0, 0.05, -0.04);
    if (p.far < 2)
      r.box(0.12, 0.085, 0.05, CREAM, 0, 0.01, -0.155).box(
        0.045,
        0.035,
        0.03,
        '#f08a90',
        0,
        0.045 + Math.sin(p.t * 17 + p.n) * 0.004,
        -0.18,
      );
    eyes(r, p, 0.2, 0.08, -0.07, 0.055);
    // One ear or the other turns to listen.
    const lay = p.gait > 1 ? p.go * 1.1 : 0;
    for (const s of SIDES)
      r.push()
        .move(s * 0.055, 0.13, 0.02)
        .rz(-s * (0.1 + 0.5 * nowAndThen(p, 3.3 + s * 0.8, 0.5, s)))
        .rx(0.18 + lay - p.alert * 0.16)
        .up(0.07, 0.25, 0.045, c)
        .up(0.036, 0.2, 0.02, '#f6b3ac', 0, 0.02, -0.02)
        .pop();
  },
});
const RABBITS = [
  rabbitOf('#b08a66', '#8a6a4c'),
  rabbitOf('#8d8078', '#6d625c'),
  rabbitOf('#fbf7ee', '#dcd6ca'),
  rabbitOf('#7a5236', '#5e3f2a'),
];
export const rabbit = (r: Rig, p: Pose) => {
  // Sits up to see over the grass.
  const up = p.go < 0.05 ? Math.max(p.alert, nowAndThen(p, 9, 1.6)) : 0;
  if (up) r.move(0, up * 0.07, 0).rx(up * 0.75);
  beast(r, p, RABBITS[((p.n * 3) >> 1) % 4]);
};

// ---- Marmot
const MARMOT_C = '#a87a48';
const GRIZZLE = '#d6bd92';
const MARMOT_EARS: Ears = { at: [0.1, 0.12, -0.01], size: [0.08, 0.06, 0.05], c: '#6d4c33', out: 0.3 };
const MARMOT: Bones = {
  hip: 0.17,
  fore: 0.2,
  hind: 0.19,
  out: 0.13,
  thick: 0.11,
  thin: 0.09,
  hoof: [0.05, 0.13],
  legs: ['#7e5631', '#5e4029', '#3a2a24'],
  bound: 0.08,
  neck: { y: 0.11, z: -0.26, long: 0.08, up: 0.3, w: 0.24, h: 0.22, c: GRIZZLE },
  low: 0.6,
  size: [0.7, 0.4, 0.6],
  skin: [
    [0.34, 0.28, 0.32, GRIZZLE, 0, 0.09, -0.12],
    [0.4, 0.32, 0.36, MARMOT_C, 0, 0.09, 0.14],
  ],
  trim: [[0.28, 0.06, 0.5, '#e0a25c', 0, -0.06, 0, 1]],
  head(r, p) {
    r.box(0.24, 0.2, 0.22, '#6d4c33', 0, 0.03, -0.06).box(0.15, 0.11, 0.09, '#f0dcb8', 0, -0.01, -0.2);
    if (p.far < 2) r.box(0.06, 0.05, 0.03, INK, 0, 0.03, -0.25);
    if (!p.far) r.box(0.05, 0.05, 0.02, CREAM, 0, -0.07, -0.225);
    eyes(r, p, 0.24, 0.07, -0.1, 0.05);
    ears(r, p, MARMOT_EARS);
  },
  tail(r, p) {
    r.move(0, 0.1, 0.32)
      .rx(-0.2 + 0.5 * nowAndThen(p, 2.2, 0.5))
      .box(0.12, 0.09, 0.26, '#5e4029', 0, 0, 0.12);
  },
};
export const marmot = (r: Rig, p: Pose) => {
  const up = p.go < 0.05 ? Math.max(p.alert, nowAndThen(p, 8, 2.4)) : 0;
  if (!up) {
    beast(r, p, MARMOT);
    return;
  }
  // Bolt upright on its hind legs, paws on its chest, on the look out.
  r.push()
    .move(0, 0.1 * up, 0.12 * up)
    .rx(up * 1.35);
  blocks(r.move(0, 0.17, 0), MARMOT.skin, p.far);
  blocks(r, MARMOT.trim!, p.far);
  if (p.coat.length) coat(r, p, MARMOT.skin, 0.17, MARMOT.size);
  r.push()
    .move(0, 0.11, -0.3)
    .rx(-up * 1.35)
    .ry(p.turn + Math.sin(p.t * 0.9 + p.n) * 0.5 * (p.alert ? 0.2 : 1));
  MARMOT.head(r, p);
  r.pop();
  for (const s of SIDES) r.box(0.07, 0.16, 0.07, '#5e4029', s * 0.12, -0.12, -0.16);
  r.pop();
  for (const s of SIDES) r.up(0.12, 0.06, 0.22, '#3a2a24', s * 0.14, 0, 0.03);
};

// ---- Raccoon
const COON = '#8b8791';
const RING = '#3a3742';
const FACE = '#efeaf0';
const RACCOON_EARS: Ears = { at: [0.12, 0.14, -0.03], size: [0.1, 0.1, 0.05], c: RING, inner: FACE, out: 0.3 };
const RACCOON: Bones = {
  hip: 0.27,
  fore: 0.2,
  hind: 0.21,
  out: 0.12,
  thick: 0.11,
  thin: 0.08,
  hoof: [0.05, 0.13],
  legs: [COON, RING, RING],
  bound: 0.08,
  neck: { y: 0.12, z: -0.28, long: 0.09, up: 0.25, w: 0.22, h: 0.22, c: COON },
  low: 0.55,
  size: [0.8, 0.45, 0.6],
  skin: [
    [0.3, 0.26, 0.32, COON, 0, 0.08, -0.13],
    [0.36, 0.33, 0.36, COON, 0, 0.1, 0.14],
  ],
  trim: [[0.22, 0.05, 0.5, '#6d6974', 0, 0.26, 0.06, 1]],
  head(r, p) {
    r.box(0.32, 0.25, 0.22, COON, 0, 0.03, -0.07);
    if (p.far > 1) return;
    r.box(0.33, 0.1, 0.16, RING, 0, 0.045, -0.11)
      .box(0.26, 0.05, 0.02, FACE, 0, 0.12, -0.185)
      .box(0.15, 0.1, 0.14, FACE, 0, -0.035, -0.23)
      .box(0.07, 0.05, 0.04, INK, 0, 0.01, -0.31);
    for (const s of SIDES) {
      r.box(0.05, 0.05, 0.02, GLINT, s * 0.085, 0.05, -0.195).box(0.03, 0.035, 0.025, INK, s * 0.085, 0.045, -0.198);
      if (!p.far) r.box(0.08, 0.08, 0.06, FACE, s * 0.13, -0.05, -0.15);
    }
    ears(r, p, RACCOON_EARS);
  },
  tail(r, p) {
    r.move(0, 0.12, 0.32)
      .rx(-0.3 + p.go * 0.35)
      .ry(Math.sin(p.t * 1.5 + p.n) * 0.3);
    for (let i = 0; i < (p.far > 1 ? 2 : 5); i++)
      r.box(
        0.17 - (i === 4 ? 0.05 : 0),
        0.16 - (i === 4 ? 0.05 : 0),
        p.far > 1 ? 0.24 : 0.1,
        i & 1 ? RING : '#a5a1ab',
        0,
        0,
        0.05 + i * (p.far > 1 ? 0.22 : 0.095),
      );
  },
};
export const raccoon = (r: Rig, p: Pose) => {
  if (!p.load) {
    beast(r, p, RACCOON);
    return;
  }
  // Off on its hind legs with somebody's things held over its head.
  const run = p.s * 5.2;
  const bob = Math.abs(Math.sin(run)) * 0.05 * p.go;
  for (const s of SIDES)
    r.push()
      .move(s * 0.1, 0.24 + bob, 0)
      .rx(s * Math.sin(run) * 0.9 * p.go)
      .box(0.1, 0.22, 0.1, RING, 0, -0.1, 0)
      .box(0.1, 0.05, 0.16, RING, 0, -0.2, -0.04)
      .pop();
  r.push()
    .move(0, 0.24 + bob, 0)
    .rx(1.4 - 0.18 * p.go)
    .rz(Math.sin(run) * 0.08 * p.go);
  blocks(r.move(0, -0.08, -0.1), RACCOON.skin, p.far);
  if (p.coat.length) coat(r, p, RACCOON.skin, 0.27, RACCOON.size);
  r.push();
  RACCOON.tail!(r.move(0, 0, -0.06), p);
  r.pop();
  r.push().move(0, 0.1, -0.32).rx(-1.3);
  RACCOON.head(r, p);
  r.pop().pop();
  for (const s of SIDES) r.limb(s * 0.16, 0.56 + bob, 0, s * 0.14, 0.9 + bob, -0.05, 0.075, RING);
  r.push()
    .move(0, 0.22 + bob, -0.02)
    .rz(Math.sin(run) * 0.1 * p.go)
    .scale(0.8);
  floating(r, p.load, 0);
  r.pop();
};

// ---- Beaver
const PELT = '#85552f';
const UNDER = '#b98352';
const BEAVER_EARS: Ears = { at: [0.12, 0.13, 0.02], size: [0.08, 0.06, 0.05], c: '#5e3c25', out: 0.5 };
const BEAVER: Bones = {
  hip: 0.2,
  fore: 0.24,
  hind: 0.22,
  out: 0.15,
  thick: 0.11,
  thin: 0.09,
  hoof: [0.05, 0.15],
  legs: [PELT, '#4c3527', '#3a2a24'],
  neck: { y: 0.12, z: -0.32, long: 0.08, up: 0.15, w: 0.28, h: 0.26, c: PELT },
  low: 0.5,
  size: [0.9, 0.5, 0.5],
  skin: [
    [0.38, 0.32, 0.36, PELT, 0, 0.1, -0.14],
    [0.46, 0.38, 0.42, PELT, 0, 0.11, 0.18],
  ],
  trim: [
    [0.4, 0.1, 0.62, UNDER, 0, -0.06, 0, 1],
    [0.34, 0.06, 0.34, '#6a4024', 0, 0.31, 0.18, 1],
    [0.28, 0.05, 0.3, '#6a4024', 0, 0.27, -0.14, 1],
    [0.3, 0.16, 0.05, UNDER, 0, 0.02, -0.32, 0],
  ],
  head(r, p) {
    r.box(0.28, 0.26, 0.26, PELT, 0, 0.03, -0.07).box(0.2, 0.14, 0.1, UNDER, 0, -0.02, -0.24);
    if (p.far > 1) return;
    r.box(0.1, 0.07, 0.04, INK, 0, 0.05, -0.29)
      .box(0.05, 0.1, 0.03, '#ffb04d', -0.028, -0.125, -0.27)
      .box(0.05, 0.1, 0.03, '#ffa63d', 0.028, -0.125, -0.27);
    eyes(r, p, 0.285, 0.09, -0.12, 0.055);
    ears(r, p, BEAVER_EARS);
  },
  // A slap of it on the water says somebody is coming.
  tail(r, p) {
    r.move(0, 0.02, 0.38)
      .rx(p.wet ? 0.1 + Math.max(p.alert, 0) * 0.9 * Math.max(0, Math.sin(p.t * 7)) : -0.12)
      .box(0.26, 0.055, 0.44, '#4b3a38', 0, 0, 0.22);
    if (!p.far) {
      for (let i = 0; i < 3; i++) r.box(0.27, 0.06, 0.025, '#372a2a', 0, 0.002, 0.1 + i * 0.12);
    }
  },
};
export const beaver = (r: Rig, p: Pose) => {
  beast(r, p, BEAVER);
  // Bringing a branch home.
  if (p.wet && p.go > 0.3 && p.n & 1 && p.far < 2)
    r.push()
      .move(0, 0.24, -0.58)
      .rz(0.1)
      .box(0.95, 0.07, 0.07, '#8f6a45')
      .box(0.24, 0.16, 0.2, '#6fae3f', -0.48, 0.05, 0)
      .box(0.18, 0.13, 0.16, '#8cc653', 0.44, 0.04, 0)
      .pop();
};

// ---- Armadillo
const PLATE = '#c9a184';
const BAND = '#a67c62';
const SKIN = '#e9c3a6';
const ARMADILLO: Bones = {
  hip: 0.19,
  fore: 0.18,
  hind: 0.18,
  out: 0.13,
  thick: 0.09,
  thin: 0.08,
  hoof: [0.05, 0.12],
  legs: [SKIN, SKIN, '#8b6551'],
  bound: 0.04,
  neck: { y: 0.04, z: -0.26, long: 0.07, up: -0.1, w: 0.16, h: 0.15, c: SKIN },
  low: 0.5,
  size: [0.8, 0.5, 0.5],
  skin: [
    [0.4, 0.3, 0.24, PLATE, 0, 0.13, -0.16],
    [0.46, 0.36, 0.2, PLATE, 0, 0.13, 0.02],
    [0.4, 0.3, 0.22, PLATE, 0, 0.12, 0.2],
  ],
  trim: [
    [0.47, 0.37, 0.035, BAND, 0, 0.13, -0.05, 1],
    [0.48, 0.38, 0.035, BAND, 0, 0.13, 0.02, 1],
    [0.47, 0.37, 0.035, BAND, 0, 0.13, 0.09, 1],
    [0.3, 0.06, 0.4, SKIN, 0, -0.06, 0, 0],
  ],
  head(r, p) {
    r.box(0.18, 0.16, 0.16, SKIN, 0, 0.02, -0.05).box(0.09, 0.08, 0.16, SKIN, 0, -0.02, -0.19);
    if (p.far > 1) return;
    r.box(0.19, 0.05, 0.13, BAND, 0, 0.1, -0.05).box(0.05, 0.04, 0.03, '#d98a86', 0, -0.01, -0.28);
    eyes(r, p, 0.18, 0.04, -0.09, 0.04);
    for (const s of SIDES)
      r.push()
        .move(s * 0.06, 0.11, 0.02)
        .rz(-s * 0.25)
        .up(0.07, 0.15, 0.03, SKIN)
        .pop();
  },
  tail(r) {
    r.move(0, 0.02, 0.3).rx(0.25).box(0.09, 0.09, 0.14, BAND, 0, 0, 0.05).box(0.06, 0.06, 0.16, PLATE, 0, 0, 0.19);
  },
};
export const armadillo = (r: Rig, p: Pose) => {
  if (p.act !== BALL && p.act !== BOLT) {
    beast(r, p, ARMADILLO);
    return;
  }
  // A ball, and away it rolls. It looks out once it thinks nobody is looking.
  const peep = p.act === BALL ? clamp01(Math.sin(p.rest * 1.9 - 1.6) * 2 - 1) : 0;
  r.push()
    .move(0, 0.25, 0)
    .rx(-p.s / 0.25);
  for (let i = 0; i < 4; i++)
    r.push()
      .rx((i * Math.PI) / 4)
      .box(0.44 - (i & 1) * 0.03, 0.5, 0.21, i & 1 ? BAND : PLATE)
      .pop();
  if (p.far < 2) {
    for (let i = 0; i < 4; i++)
      r.push()
        .rx((i * Math.PI) / 4 + 0.39)
        .box(0.2, 0.515, 0.12, PLATE)
        .box(0.45, 0.4, 0.05, BAND)
        .pop();
  }
  if (p.coat.length) coat(r, p, [[0.46, 0.44, 0.44, PLATE, 0, 0, 0]], 0.25, ARMADILLO.size);
  r.pop();
  if (peep > 0 && p.far < 2) {
    r.push().move(0, 0.16, -0.2 - peep * 0.12);
    ARMADILLO.head(r, p);
    r.pop();
  }
};

// ---- Crab
const SHELL = ['#e8503a', '#f07a35', '#3f8fc4'];
const crabSkin = (c: string): Block[] => [
  [0.42, 0.15, 0.3, c, 0, 0.2, 0],
  [0.32, 0.08, 0.24, c, 0, 0.3, 0.01],
];
const CRABS = SHELL.map(crabSkin);
export const crab = (r: Rig, p: Pose) => {
  const k = p.n % 3;
  const c = SHELL[k];
  const sunk = p.act === HIDE && p.rest > 0 ? clamp01(p.rest * 1.8) : 0;
  const busy = p.s * 9;
  const show = Math.max(p.alert, nowAndThen(p, 6, 1.4));
  // It goes sideways, whichever way it is going.
  if (p.go > 0.05 || p.act === HIDE) r.ry(p.n & 2 ? 1.57 : -1.57);
  r.move(0, -sunk * 0.27 + Math.abs(Math.sin(busy)) * 0.025 * p.go, 0).rz(Math.sin(busy) * 0.05 * p.go);
  if (sunk < 0.95) {
    blocks(r, CRABS[k], p.far);
    if (p.far < 2) r.box(0.36, 0.05, 0.26, '#ffe0c0', 0, 0.12, 0);
    if (p.coat.length) coat(r, p, CRABS[k], 0, [0.6, 0.6, 0.4]);
    if (!p.far) {
      for (const s of SIDES) {
        for (let i = 0; i < 3; i++) {
          const lift = Math.max(0, Math.sin(busy + i * 2.1 + (s < 0 ? 1 : 0))) * 0.08 * p.go;
          const z = (i - 0.8) * 0.12;
          r.limb(s * 0.18, 0.2, z, s * 0.33, 0.24 + lift, z * 1.4, 0.05, c).limb(
            s * 0.33,
            0.24 + lift,
            z * 1.4,
            s * 0.42,
            0.02 + lift,
            z * 1.7,
            0.035,
            '#c23c2c',
          );
        }
      }
    } else if (p.far < 2) r.box(0.76, 0.05, 0.22, c, 0, 0.1, 0.02);
    // Come any nearer, then.
    for (const s of SIDES) {
      const up = show;
      const snap = Math.max(0, Math.sin(p.t * 6 + s)) * show;
      r.push()
        .move(s * 0.22, 0.22, -0.14)
        .ry(-s * 0.35)
        .rx(up * 1.15)
        .box(0.07, 0.07, 0.16, c, s * 0.02, 0, -0.07)
        .move(s * 0.03, 0, -0.18)
        .box(0.15, 0.13, 0.12, c, 0, 0, -0.02);
      if (p.far < 2)
        r.push()
          .rx(snap * 0.45)
          .box(0.06, 0.05, 0.14, '#ffd9b8', -s * 0.035, 0.035, -0.13)
          .pop()
          .push()
          .rx(-snap * 0.3)
          .box(0.06, 0.05, 0.14, c, s * 0.03, -0.03, -0.13)
          .pop();
      r.pop();
    }
  } else if (p.far < 2) r.up(0.4, 0.05, 0.34, '#e6cb8e', 0, 0.24, 0);
  if (p.far > 1) return;
  for (const s of SIDES)
    r.push()
      .move(s * 0.07, 0.3, -0.13)
      .rz(-s * (0.12 + 0.2 * nowAndThen(p, 3 + s, 0.6, s)))
      .up(0.035, 0.11, 0.035, c)
      .box(0.075, 0.075, 0.075, GLINT, 0, 0.14, 0)
      .box(0.045, 0.05, 0.03, INK, 0, 0.14, -0.035)
      .pop();
};

// ---- Seal
const sealOf = (c: string, belly: string): Block[] => [
  [0.6, 0.48, 0.5, c, 0, 0.27, -0.42],
  [0.7, 0.5, 0.62, c, 0, 0.27, 0.08],
  [0.48, 0.36, 0.34, c, 0, 0.21, 0.5],
  [0.3, 0.22, 0.2, c, 0, 0.17, 0.72],
  [0.5, 0.08, 0.8, c, 0, 0.55, 0, 1],
  [0.64, 0.14, 1.06, belly, 0, 0.08, -0.12, 1],
];
/** The colours of a seal: its back, its belly, and its flippers and folds. */
type Hide = readonly [c: string, belly: string, dark: string];
const SEALS: readonly Hide[] = [
  ['#8d97a8', '#c8d0dc', '#5c6577'],
  ['#6d6a74', '#a8a4ae', '#46434d'],
  ['#b79f86', '#e6d6c0', '#86705c'],
];
const SEAL = SEALS.map(([c, belly]) => sealOf(c, belly));
const WHITECOAT: Hide = ['#f7f5f0', '#ffffff', '#d8d4cc'];
const PUP = sealOf(WHITECOAT[0], WHITECOAT[1]);
export const seal = (r: Rig, p: Pose) => {
  const pup = p.look === YOUNG;
  const hide = pup ? WHITECOAT : SEALS[p.n % 3];
  const skin = pup ? PUP : SEAL[p.n % 3];
  const swims = p.wet > 0.3;
  // On its belly, a heave at a time, or on its back in the sun.
  const hump = swims ? 0 : Math.max(0, Math.sin(p.s * 4.4)) * p.go;
  const back = p.act === SLEEP && p.lie > 0.5 && p.n % 3 === 0;
  r.move(0, hump * 0.12, 0).rx(swims ? Math.sin(p.t * 2 + p.n) * 0.05 : 0);
  if (back) r.move(0, 0.54, 0).rz(Math.PI);
  blocks(r, skin, p.far);
  if (p.coat.length) coat(r, p, skin, 0, [1.8, 0.8, 0.8]);
  if (!p.far) {
    for (let i = 0; i < 6; i++)
      r.box(0.64 + (i & 1) * 0.05, 0.07, 0.09, hide[2], 0, 0.36 - (i % 3) * 0.09, -0.5 + i * 0.17);
  }
  for (const s of SIDES) {
    if (p.far < 2) {
      const wave = back ? 0.5 * nowAndThen(p, 5, 1.2, s) : 0;
      r.push()
        .move(s * 0.3, 0.12, -0.3)
        .rz(-s * (0.35 - hump * 0.6 - wave))
        .ry(-s * (swims ? 0.9 + Math.sin(p.t * 5) * 0.4 * p.go : 0.35))
        .box(0.36, 0.07, 0.2, hide[2], s * 0.16, 0, 0.02)
        .pop();
    }
    r.push()
      .move(s * 0.1, 0.16, 0.74)
      .ry(s * (0.25 + 0.12 * Math.sin(p.t * 2.4 + p.n)))
      .rx(swims ? Math.sin(p.t * 6) * 0.35 * p.go : 0.15)
      .box(0.17, 0.06, 0.34, hide[2], 0, 0, 0.14)
      .pop();
  }
  const up = back ? 0 : mix(0.28, 0.8, Math.max(p.alert, swims ? 0.4 : 0)) * (1 - p.lie * 0.9);
  sealHead(r, p, hide, up);
};
/** Its neck and head, held `up` in radians. */
function sealHead(r: Rig, p: Pose, [c, belly, dark]: Hide, up: number) {
  const bark = p.alert > 0.5 ? Math.max(0, Math.sin(p.t * 5 + p.n)) : 0;
  r.push()
    .move(0, 0.34, -0.62)
    .rx(up)
    .ry(p.turn * 0.6)
    .box(0.42, 0.4, 0.4, c, 0, 0, -0.1)
    .move(0, 0.06, -0.32)
    .rx(-up + bark * 0.35)
    .ry(p.turn * 0.4);
  r.box(0.42, 0.36, 0.36, c, 0, 0.02, -0.02);
  if (p.far < 2) {
    r.box(0.3, 0.17, 0.16, belly, 0, -0.045, -0.25).box(0.09, 0.07, 0.04, INK, 0, 0.04, -0.33);
    const shut = p.act === SLEEP && p.lie > 0.5;
    for (const s of SIDES) {
      r.box(0.1, shut ? 0.025 : 0.11, 0.03, INK, s * 0.125, 0.09, -0.2);
      if (!shut && !p.far)
        r.box(0.035, 0.035, 0.035, GLINT, s * 0.125 + 0.02, 0.12, -0.203)
          .box(0.16, 0.012, 0.012, dark, s * 0.18, -0.04, -0.3)
          .box(0.14, 0.012, 0.012, dark, s * 0.17, -0.075, -0.3);
    }
    if (bark > 0.4) r.box(0.16, 0.08, 0.12, '#c65a62', 0, -0.14, -0.24);
  }
  r.pop();
}
