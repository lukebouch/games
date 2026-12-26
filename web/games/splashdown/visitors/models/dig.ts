// The dinosaur dig: a giant half out of the ground, to walk up from its tail to its nose, with trenches along it,
// tents, and a dog who has had enough of being told to put it down.
import type { Kit } from '../../../../engine/kit.ts';
import { word } from '../../../../engine/pieces/parts.ts';
import type { Rig } from '../../../../kit/three/rig.ts';
import {
  BONE,
  BULB,
  CREAM,
  DARK,
  EARTH,
  GOLD,
  INK,
  IRON,
  PLANK,
  RED,
  SKY,
  STEEL,
  STRAW,
  TIMBER,
  WHITE,
  both,
  columns,
  glow,
  pennants,
  rod,
  wheel,
  type P3,
  type Visitor,
} from './parts.ts';

const SHADE = '#dccfa8';
const OLD = '#c9b98c';
const LOW = '#8d6238';
const MID = '#a87a4c';
const HIGH = '#bd9060';
/**
 * The line of its back, from the tip of its tail to where its neck meets its head: each a step up or down at the most.
 */
const BACK: readonly P3[] = [
  [-10.4, 0.45, 1.3],
  [-9.6, 0.9, 0.9],
  [-8.8, 1.35, 0.5],
  [-8, 1.8, 0.2],
  [-7.2, 2.25, 0],
  [-6.4, 2.7, -0.1],
  [-5.6, 3.15, -0.15],
  [-4.8, 3.6, -0.2],
  [-4, 4, -0.2],
  [-3.2, 4.35, -0.2],
  [-2.4, 4.65, -0.2],
  [-1.6, 4.85, -0.2],
  [-0.8, 4.95, -0.2],
  [0, 4.95, -0.2],
  [0.8, 4.9, -0.2],
  [1.6, 4.9, -0.15],
  [2.4, 5.05, -0.1],
  [3.2, 5.3, 0],
  [4, 5.6, 0.1],
  [4.8, 5.9, 0.2],
];
/** Where its head hangs, and how much bigger that is than it was drawn. */
const SKULL: P3 = [7.2, 4, 0.3];
const K = 1.22;
const STAGE = 2.9;

/** Its ribs from tail to neck: how high each leaves the back, how far out it goes, and how high it ends. */
const RIBS = [
  [4.1, 1.7, 2],
  [4.35, 2.2, 1.2],
  [4.6, 2.55, 0.5],
  [4.65, 2.7, 0.1],
  [4.6, 2.6, 0.3],
  [4.5, 2.2, 1.1],
  [4.55, 1.6, 2.2],
] as const;
/** The line its hips and ribs are on. */
const SPINE = -0.2;
function backbone(k: Kit) {
  BACK.forEach(([x, y, z], i) => {
    const w = 0.62 + Math.min(i, 8) * 0.05;
    const c = i % 2 ? BONE : SHADE;
    // Each reaches down past the one before, so that none hangs in the air.
    k.box(0.84, 0.34, w, c, x, y - 0.34, z);
    const h = Math.min(0.5, y - 0.34);
    k.off(0.7, h, w * 0.72, c, x, y - 0.34 - h, z);
    k.deco(0.3, 0.6, 0.3, OLD, x + 0.41, y - 0.7, z);
    for (const s of both) k.deco(0.34, 0.16, 0.56, SHADE, x, y - 0.28, z + s * (w / 2 + 0.22), { rx: s * 0.35 });
    // Its spikes stand to one side of where feet go.
    if (i > 5 && i < 18) {
      k.deco(0.26, 0.4, 0.12, BONE, x, y - 0.02, z - w / 2 + 0.06);
      k.deco(0.14, 0.2, 0.1, BONE, x - 0.06, y + 0.38, z - w / 2 + 0.06);
    }
  });
}
/** Ribs, down and round to the earth, big in the middle. */
function ribs(k: Kit) {
  for (const [i, [y, r, end]] of RIBS.entries()) {
    const x = -3.2 + i * 0.95;
    const z = SPINE;
    for (const s of both) {
      const p: P3[] = [
        [x, y - 0.1, z + s * 0.3],
        [x + 0.1, y - 0.25, z + s * r * 0.7],
        [x + 0.2, y - 1.2, z + s * r],
        [x + 0.24, (y - 1.2 + end) / 2, z + s * r * 1.02],
        [x + 0.14, end, z + s * r * 0.72],
      ];
      for (let j = 0; j < 4; j++) rod(k, p[j], p[j + 1], 0.32 - j * 0.03, j & 1 ? SHADE : BONE, {}, 0.28);
      if (i % 2) k.off(0.26, y - 1.2 - end, 0.26, BONE, x + 0.2, end, z + s * r * 0.92, { hide: true });
    }
  }
}
/** Hips, and the legs it stands on: the near one whole, the far one still mostly earth. */
function legs(k: Kit) {
  k.off(1.9, 0.6, 1.9, BONE, -4.4, 2.75, SPINE);
  for (const s of both) {
    k.deco(2.7, 0.5, 0.4, SHADE, -4.4, 3, SPINE + s * 1, { rz: 0.3 });
    k.deco(1, 0.9, 0.36, BONE, -4.3, 2.6, SPINE + s * 1.05, { rz: -0.4 });
  }
  for (const [s, c] of [
    [1, BONE],
    [-1, SHADE],
  ] as const) {
    rod(k, [-4.5, 3.2, SPINE + s * 1.2], [-2.9, 1.8, SPINE + s * 1.8], 0.56, c);
    k.deco(0.7, 0.66, 0.7, OLD, -2.9, 1.5, SPINE + s * 1.8);
    rod(k, [-2.9, 1.8, SPINE + s * 1.8], [-4.3, 0.35, SPINE + s * 1.8], 0.42, c);
    k.off(0.55, 1.8, 0.5, c, -3.5, 0, SPINE + s * 1.72, { hide: true });
    for (const j of [-1, 0, 1]) {
      rod(k, [-4.3, 0.3, SPINE + s * 1.8], [-2.9, 0.12, SPINE + s * 1.8 + j * 0.55], 0.26, c);
      k.deco(0.4, 0.22, 0.16, OLD, -2.7, 0, SPINE + s * 1.8 + j * 0.58);
    }
  }
}
/** Arms much too small for anything. */
function arms(k: Kit) {
  for (const s of both) {
    rod(k, [2.9, 4, s * 0.9], [3.6, 3.3, s * 1.1], 0.24, BONE);
    rod(k, [3.6, 3.3, s * 1.1], [4.3, 3.6, s * 1.05], 0.18, SHADE);
    for (const j of both) rod(k, [4.3, 3.6, s * 1.05], [4.6, 3.35, s * 1.05 + j * 0.14], 0.09, OLD);
  }
  k.deco(0.6, 1.5, 2, SHADE, 2.6, 3.3, -0.1, { rz: -0.2 });
}
/** A part of its head, its size and place as it was drawn, before it was made K times bigger. */
function part(k: Kit, how: 'box' | 'deco', [w, h, d]: P3, c: string, [x, y, z]: P3, flags = {}) {
  k[how](w * K, h * K, d * K, c, SKULL[0] + x * K, SKULL[1] + y * K, SKULL[2] + z * K, flags);
}
/** Its head, held up by a post. The top jaw is a place to stand, and so is the inside of its mouth. */
function skull(k: Kit) {
  part(k, 'box', [1.5, 1.5, 2], BONE, [-1.5, 0, 0]);
  part(k, 'box', [2.8, 0.7, 1.7], BONE, [0.65, 0.8, 0]);
  part(k, 'box', [1, 0.55, 1.3], SHADE, [2.2, 0.75, 0]);
  part(k, 'deco', [1.7, 0.2, 2.2], SHADE, [-1.4, 1.4, 0]);
  part(k, 'deco', [2.4, 0.12, 0.5], SHADE, [0.6, 1.48, 0]);
  part(k, 'deco', [0.5, 0.3, 1.1], BONE, [2.1, 1.28, 0]);
  for (const s of both) {
    part(k, 'deco', [1, 0.3, 0.3], OLD, [-0.6, 1.44, s * 0.8], { rz: -0.2 });
    part(k, 'deco', [0.66, 0.6, 0.08], INK, [-0.95, 0.74, s * 1]);
    part(k, 'deco', [0.44, 0.5, 0.1], INK, [0.1, 0.92, s * 0.83]);
    part(k, 'deco', [0.3, 0.2, 0.1], INK, [2.2, 1, s * 0.64]);
    part(k, 'deco', [0.2, 0.2, 0.1], BULB, [-0.85, 0.96, s * 1.02]);
    part(k, 'deco', [1.3, 0.2, 0.14], OLD, [-0.2, 0.62, s * 0.95]);
  }
}
/** Teeth, some of them missing. */
function teeth(k: Kit) {
  for (let i = 0; i < 9; i++) {
    for (const s of both) {
      if ((i * 5 + s) % 7 === 0) continue;
      const l = 0.34 + (i % 3) * 0.12;
      part(k, 'deco', [0.2, l, 0.16], WHITE, [-0.55 + i * 0.36, 0.82 - l, s * (i > 6 ? 0.55 : 0.74)]);
      part(k, 'deco', [0.1, 0.14, 0.1], WHITE, [-0.55 + i * 0.36, 0.7 - l, s * (i > 6 ? 0.55 : 0.74)]);
    }
  }
  for (const j of [-0.36, 0, 0.36]) part(k, 'deco', [0.16, 0.4, 0.2], WHITE, [2.62, 0.4, j]);
}
/** The platform under its head, on props, with a ladder. */
function stage(k: Kit) {
  const [x, , z] = SKULL;
  k.box(4.2, 0.2, 3.6, PLANK, x + 1.4, STAGE - 0.2, z);
  for (let i = 0; i < 7; i++) k.deco(0.05, 0.02, 3.6, DARK, x - 0.4 + i * 0.6, STAGE, z);
  k.railing([x - 0.7, z - 1.8, x + 3.5, z + 1.8], STAGE, [['n', 0.4, 1.3]], 0.7, TIMBER);
  for (const i of [-0.4, 3.2]) {
    for (const s of both) {
      k.off(0.2, STAGE - 0.2, 0.2, TIMBER, x + i, 0, z + s * 1.6);
      rod(k, [x + i, 0.3, z + s * 1.6], [x + i + (i < 0 ? 1.6 : -1.6), STAGE - 0.3, z + s * 1.6], 0.1, STRAW);
    }
  }
  k.ladder(x + 1.8, z - 1.8, 0, STAGE, 'n', GOLD);
}
/** How high each step of a bank of earth is. */
const STEP = 0.5;
type Edges = readonly [x0: number, z0: number, x1: number, z1: number];
/** A bank of earth `h` high in steps, with grass on. */
function bank(k: Kit, [x0, z0, x1, z1]: Edges, h: number) {
  const n = Math.round(h / STEP);
  for (let i = 0; i < n; i++) {
    const inset = i * 0.03;
    const c = [LOW, MID, HIGH, MID][i % 4];
    k.span(x0 + inset, i * STEP, z0 + inset, x1 - inset, (i + 1) * STEP, z1 - inset, c);
  }
  k.deco(x1 - x0 - 0.3, 0.05, z1 - z0 - 0.3, '#86c353', (x0 + x1) / 2, h, (z0 + z1) / 2);
}
/** Earth cut in steps on two sides, so that there are trenches to run along, shored up with planks. */
function earth(k: Kit) {
  k.deco(21, 0.03, 9, '#9a6c42', 0, 0, 0);
  for (let i = 0; i < 14; i++)
    k.deco(1.4, 0.035, 0.9, i % 2 ? '#8d6238' : '#a87a4c', -9 + ((i * 5.3) % 18), 0, -3.6 + ((i * 2.9) % 7.4));
  // The deep side, to the north, up in steps at both ends, with bones not yet dug out of it.
  bank(k, [-10.6, -9.6, 3.6, -6.6], 1.5);
  bank(k, [-10.6, -6.6, -9, -5], 1.5);
  bank(k, [3.6, -9.6, 4.6, -6.6], 1);
  bank(k, [4.6, -9.6, 5.6, -6.6], 0.5);
  bank(k, [-10.6, -5, -9, -4], 1);
  bank(k, [-10.6, -4, -9, -3], 0.5);
  bank(k, [-7.4, -4.6, -0.4, -3.4], 1);
  bank(k, [1.4, -4.6, 4.4, -3.4], 1);
  shoring(k);
  // The near side is low.
  bank(k, [-8.6, 3.6, -2.2, 4.8], 0.5);
  bank(k, [-0.6, 3.6, 4.4, 4.8], 0.5);
}
/** Planks and posts that hold the trenches up. */
function shoring(k: Kit) {
  for (const [x0, x1, z, h] of [
    [-8.6, 3.4, -6.5, 1.5],
    [-7.2, -0.6, -4.68, 1],
    [1.6, 4.2, -4.68, 1],
  ]) {
    for (let x = x0; x < x1; x += 1.5) {
      k.deco(0.18, h + 0.25, 0.12, TIMBER, x, 0, z + (h > 1 ? 0.03 : 0));
      if (x + 1.5 < x1) {
        for (const y of [0.25, h - 0.35]) k.deco(1.5, 0.2, 0.07, PLANK, x + 0.75, y, z);
      }
    }
  }
}
/** Something with a frill, and shells, in the wall. */
function fossils(k: Kit) {
  k.deco(1.2, 0.8, 0.12, BONE, -4.6, 0.5, -6.56);
  k.deco(0.6, 0.4, 0.14, SHADE, -3.8, 0.45, -6.54);
  for (const [x, y, r] of [
    [-6.6, 0.7, 0.5],
    [0.3, 0.6, 0.6],
    [2, 0.95, 0.36],
  ]) {
    for (let i = 0; i < 3; i++)
      k.deco(r * (1 - i * 0.3), r * (1 - i * 0.3), 0.08 + i * 0.03, i % 2 ? OLD : BONE, x, y + r * i * 0.15, -6.56, {
        rz: i * 0.5,
      });
  }
}
/** String on pegs, in squares. */
function string(k: Kit) {
  for (let i = 0; i < 5; i++) {
    const x = -8 + i * 4;
    for (const z of [2.9, -2.9]) k.deco(0.09, 0.5, 0.09, RED, x, 0, z);
    rod(k, [x, 0.42, -2.9], [x, 0.42, 2.9], 0.025, WHITE);
  }
  for (const z of [2.9, -2.9]) rod(k, [-8, 0.42, z], [8, 0.42, z], 0.025, WHITE);
}
/** A ridge tent to walk through: its middle, how long it is, and how many quarters round. */
type Tent = { x: number; z: number; long: number; turn: number; c: string; trim: string };
function tent(k: Kit, { x, z, long, turn, c, trim }: Tent) {
  k.placed(x, 0, z, turn, () => {
    for (const s of both) {
      for (let i = 0; i < 6; i++)
        k.off(0.5, 0.48, long, i % 3 === 2 ? trim : c, s * (1.88 - i * 0.33), 0.95 + i * 0.32, 0);
    }
    for (const s of both) k.off(0.14, 1.1, long, c, s * 2.05, 0, 0);
    k.deco(0.5, 0.2, long + 0.3, trim, 0, 2.85, 0);
    for (const e of both) {
      k.deco(0.12, 2.8, 0.12, TIMBER, 0, 0, e * (long / 2 - 0.1));
      for (const s of both) {
        rod(k, [s * 2, 1, (e * long) / 2], [s * 2.7, 0.02, e * (long / 2 + 0.5)], 0.04, WHITE);
        k.deco(0.5, 1.6, 0.08, trim, s * 1.7, 0, e * (long / 2 - 0.05), { rz: s * 0.2 });
      }
    }
    k.deco(3.8, 0.03, long - 0.2, '#b58955', 0, 0, 0);
  });
}
/** Where the dog digs, and what she looks like. */
const DOG: P3 = [6.6, 0, 7.4];
const COAT = '#e8a552';
const EARS = '#8a5a34';
/** What they have found, on tables under the first: a tray of toes, a skull, and a boot. */
function found(k: Kit) {
  k.off(2, 0.8, 0.8, PLANK, -7.6, 0, 6.6);
  for (let i = 0; i < 5; i++) k.deco(0.12 + i * 0.03, 0.14, 0.3, BONE, -8.3 + i * 0.3, 0.8, 6.6, { ry: i * 0.3 });
  k.deco(0.34, 0.3, 0.3, SHADE, -6.8, 0.8, 6.6);
}
/** The site's board. */
function board(k: Kit) {
  k.off(3.6, 1.5, 0.14, TIMBER, 0.4, 1, 9.8);
  for (const s of both) k.off(0.18, 2.7, 0.18, DARK, 0.4 + s * 1.6, 0, 9.78);
  word(k, 'DINO DIG', 0.4, 1.95, 9.9, 0.1, CREAM);
  word(k, 'DO NOT LICK', 0.4, 1.35, 9.9, 0.06, '#ffcf3f');
  pennants(k, [-1.2, 2.7, 9.78], [-5, 3, 7.8], 0.4);
  pennants(k, [2, 2.7, 9.78], [6.8, 3.5, 2.1], 0.5);
}
/** Crates to go, one of them labelled by somebody hopeful, a barrow of earth, and lamps for working late. */
function crates(k: Kit) {
  k.crate(4.3, 7.6, 1.5);
  k.crate(4.4, 9.3, 1.1);
  k.crate(4.2, 7.7, 1, 1.5);
  word(k, 'LEGS', 4.3, 0.75, 8.42, 0.08, INK);
  word(k, 'GOLD', 4.4, 0.55, 9.9, 0.055, INK);
  k.placed(-3.4, 0, 6.6, 0, () => {
    k.off(1.1, 0.5, 0.9, SKY, 0, 0.4, 0);
    k.deco(0.9, 0.3, 0.7, EARTH, 0, 0.8, 0);
    k.deco(0.5, 0.2, 0.4, BONE, 0.1, 1.05, 0);
    wheel(k, 0.8, 0, 0, 0.28, INK, STEEL, 'z', 0.12);
    for (const s of both) rod(k, [-0.4, 0.55, s * 0.4], [-1.4, 0.75, s * 0.4], 0.08, PLANK);
  });
  for (const [x, z] of [
    [-9.8, 4.6],
    [9.9, 4.6],
  ]) {
    k.off(0.14, 3, 0.14, IRON, x, 0, z);
    k.deco(0.7, 0.4, 0.4, INK, x, 3, z);
    k.deco(0.56, 0.28, 0.1, BULB, x, 3.06, z - 0.22, glow);
  }
}
/** A heap of earth, with a trowel in it. */
function spoil(k: Kit) {
  columns(
    k,
    1.4,
    0.4,
    (x, z) => {
      const h = 1 - Math.hypot(x, z) * 0.85;
      return h < 0.1 ? null : [x * z > 0 ? MID : LOW, 0, Math.round(h * 5) / 5];
    },
    { off: true },
    8.7,
    7.6,
  );
  rod(k, [8.4, 0.5, 7.4], [8.9, 1.9, 7], 0.08, PLANK);
  k.deco(0.4, 0.1, 0.12, STEEL, 8.92, 1.88, 6.98);
}
/** How far shut its jaw is, `s` seconds after it was splatted. */
function shutAt(s: number) {
  if (s < 0.1) return s / 0.1;
  if (s < 0.7) return 1;
  return s < 2.2 ? 1 - (s - 0.7) / 1.5 : 0;
}
/** Its jaw, which shuts with a snap and creaks open again. */
function drawJaw(r: Rig, s: number) {
  const shut = shutAt(s);
  const [x, y, z] = SKULL;
  r.push()
    .move(x - 1.4 * K, y + 0.35 * K, z)
    .rz(-0.3 + shut * 0.36)
    .scale(K);
  r.box(3.9, 0.32, 0.3, SHADE, 2, -0.2, 0.72)
    .box(3.9, 0.32, 0.3, SHADE, 2, -0.2, -0.72)
    .box(0.5, 0.36, 1.5, BONE, 3.8, -0.2, 0)
    .box(0.5, 0.7, 1.8, BONE, 0.2, 0, 0);
  for (let i = 0; i < 7; i++) {
    for (const e of both) {
      if ((i * 3 + e) % 5) r.box(0.18, 0.34, 0.14, WHITE, 1 + i * 0.42, 0.1, e * 0.7);
    }
  }
  r.pop();
}
/** The dog, with the best bone of all. She digs, and stops to look when she is splatted near. */
function drawDog(r: Rig, t: number, s: number) {
  const up = s < 2 ? 1 : 0;
  const dig = up ? 0 : Math.max(0, Math.sin(t * 0.7)) * Math.sin(t * 13);
  const wag = Math.sin(t * (up ? 16 : 9)) * 0.5;
  r.push()
    .move(DOG[0], 0, DOG[2])
    .ry(2.6)
    .move(0, up * Math.abs(Math.sin(s * 8)) * 0.18, 0);
  r.push()
    .move(0, 0.52, 0)
    .rx(up ? 0 : -0.16)
    .box(0.42, 0.4, 0.86, COAT)
    .box(0.44, 0.24, 0.3, WHITE, 0, -0.1, -0.24)
    .pop();
  for (const a of both) {
    r.up(0.13, 0.42, 0.15, COAT, a * 0.14, 0, 0.32);
    r.up(0.13, 0.4, 0.15, WHITE, a * 0.14, 0, -0.32 - Math.max(0, dig * a) * 0.18);
  }
  r.push().move(0, 0.72, 0.42).rx(0.7).ry(wag).box(0.1, 0.4, 0.1, COAT, 0, 0.18, 0).pop();
  r.push()
    .move(0, up ? 0.92 : 0.78, -0.5)
    .rx(up ? 0.15 : -0.2)
    .box(0.36, 0.34, 0.34, COAT)
    .box(0.2, 0.17, 0.24, WHITE, 0, -0.06, -0.26)
    .box(0.09, 0.08, 0.06, INK, 0, 0, -0.39)
    .box(0.1, 0.24, 0.16, EARS, 0.22, 0, 0.02)
    .box(0.1, 0.24, 0.16, EARS, -0.22, 0, 0.02)
    .box(0.06, 0.07, 0.02, INK, 0.1, 0.06, -0.18)
    .box(0.06, 0.07, 0.02, INK, -0.1, 0.06, -0.18);
  r.box(1.5, 0.13, 0.13, BONE, 0, -0.14, -0.3);
  for (const a of both)
    r.box(0.17, 0.17, 0.17, BONE, a * 0.75, -0.08, -0.3).box(0.17, 0.17, 0.17, BONE, a * 0.75, -0.2, -0.3);
  r.pop();
  r.pop();
}

export const dig: Visitor = {
  id: 'dig',
  name: 'Dinosaur Dig',
  c: '#efe6cd',
  build(k) {
    earth(k);
    fossils(k);
    string(k);
    backbone(k);
    ribs(k);
    legs(k);
    arms(k);
    skull(k);
    teeth(k);
    stage(k);
    tent(k, { x: -7.6, z: 7.8, long: 4.6, turn: 1, c: '#e9dcae', trim: '#c8b67c' });
    tent(k, { x: 8.7, z: -7.6, long: 4.2, turn: 0, c: '#6fae8e', trim: '#4d8c6e' });
    found(k);
    board(k);
    crates(k);
    spoil(k);
    // The hole she has dug for it.
    k.deco(1.2, 0.04, 1, LOW, DOG[0] - 1, 0, DOG[2] + 1.4);
  },
  finds: [
    [SKULL[0] + 1.4, STAGE, SKULL[2], ['goldMachine', 'goldRifle', 'goldSniper']],
    [-7.6, 0.03, 8.2, ['radar', 'boots']],
    [8.7, 0.03, -7.6, ['smock', 'sentry']],
    [0.4, 0, -5.6, ['paint', 'grenades']],
  ],
  answers: [
    { at: [SKULL[0] + 0.4, SKULL[1] + 1, SKULL[2]], r: 2.9, sound: 'roar' },
    { at: [DOG[0], 0.6, DOG[2]], r: 1.4, sound: 'woof' },
  ],
  draw(r, t, since) {
    drawJaw(r, since(0));
    drawDog(r, t, since(1));
  },
};
