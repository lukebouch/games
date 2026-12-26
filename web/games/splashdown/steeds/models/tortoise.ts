// Giant tortoises, with a bench on top.
import type { Rig } from '../../../../kit/three/rig.ts';
import { tint } from '../../../../engine/look.ts';
import { INK, SIDES, TAU, blocks, mix, nowAndThen, type Block } from '../../wildlife/bones.ts';
import { eyes } from '../../wildlife/faces.ts';
import { stride, strideOf } from '../../wildlife/gaits.ts';
import { coat } from '../../wildlife/splats.ts';
import { SPEC } from '../kinds.ts';
import { CREAM, LEATHER, type Look } from './tack.ts';

const SHELLS = [
  { rim: '#8a6a3c', plate: '#6f7f3e', high: '#8c9c4e', seam: '#4d572f', skin: '#8f8a6a', dark: '#6f6b52' },
  { rim: '#5d4a3a', plate: '#8a5f3c', high: '#b0804e', seam: '#553a28', skin: '#7f8a78', dark: '#616b5c' },
];
const HIP = SPEC.tortoise.hip;
const SKIN: Block[][] = SHELLS.map(q => [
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

export function tortoise(r: Rig, p: Look) {
  const round = (p.s / strideOf(HIP, p.v, 0)) * TAU;
  const hid = p.tucked;
  const y = HIP - hid * SPEC.tortoise.sinks;
  const breath = p.go < 0.1 ? Math.sin(p.t * 0.9 + p.n) * 0.008 : 0;
  const heave = Math.sin(round * 2) * 0.018 * p.go + breath;
  const roll = Math.sin(round) * 0.035 * p.go;
  if (hid < 0.95) {
    for (let i = 0; i < 4; i++) foot(r, p, i, y);
  }
  r.push()
    .move(0, y + heave, 0)
    .rx(p.tilt)
    .rz(roll + p.lean * 0.3);
  blocks(r, SKIN[p.fur], p.far);
  blocks(r, PLATES[p.fur], p.far);
  if (p.coat.length) coat(r, p, SKIN[p.fur], HIP, [2.7, 1.9, 1.6], 0.4);
  if (p.far < 2)
    r.push()
      .move(0, -0.05, 1.18)
      .rx(0.7)
      .ry(Math.sin(p.t * 1.1 + p.n) * 0.3)
      .box(0.16, 0.14, 0.3, SHELLS[p.fur].skin, 0, 0, 0.1 - hid * 0.25)
      .pop();
  bench(r, p);
  if (hid < 0.9) neck(r, p, round);
  else if (p.far < 2) {
    // Two eyes in the dark.
    r.box(0.5, 0.26, 0.05, INK, 0, 0.06, -1.17)
      .box(0.05, 0.05, 0.03, '#fff8ea', -0.09, 0.08, -1.2)
      .box(0.05, 0.05, 0.03, '#fff8ea', 0.09, 0.08, -1.2);
  }
  r.pop();
}
/** The `i`th of its legs, from a hip `y` up. */
function foot(r: Rig, p: Look, i: number, y: number) {
  const { skin, dark } = SHELLS[p.fur];
  const hid = p.tucked;
  const s = i & 1 ? 1 : -1;
  const x = s * (0.74 - hid * 0.3);
  const z = i < 2 ? -0.8 + hid * 0.35 : 0.86 - hid * 0.35;
  const f = stride(p, HIP, x, z, i, 0, 0.3);
  const fy = f.y + f.up;
  const fz = z + f.z;
  if (p.far > 1) {
    r.limb(x, y, z, x, fy, fz, 0.4, skin);
    return;
  }
  r.limb(x * 0.92, y + 0.04, z, x, fy + 0.2, fz - 0.03, 0.4, skin)
    .push()
    .move(x, fy, fz)
    .up(0.42, 0.24, 0.46, dark, 0, 0, -0.03);
  if (!p.far) {
    for (let j = -1; j < 2; j++) r.up(0.09, 0.09, 0.07, CREAM, j * 0.13, 0, -0.27);
  }
  r.pop();
}
/** A bench with a cushion, on a rug. */
function bench(r: Rig, p: Look) {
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
}
/** A neck that comes out a long way, slowly, and its head. */
function neck(r: Rig, p: Look, round: number) {
  const q = SHELLS[p.fur];
  const hid = p.tucked;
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
  if (p.far > 1) return;
  const chews = p.down > 0.5 || nowAndThen(p, 9, 3) > 0 ? Math.max(0, Math.sin(p.t * 4)) * 0.05 : 0;
  r.box(0.29, 0.03, 0.18, INK, 0, -0.07 - chews, -0.32).box(0.3, 0.07, 0.24, q.dark, 0, -0.13 - chews, -0.22);
  eyes(r, p, 0.35, 0.1, -0.18, 0.08, true);
  if (!p.far) r.box(0.36, 0.05, 0.14, q.dark, 0, 0.17, -0.18);
}
