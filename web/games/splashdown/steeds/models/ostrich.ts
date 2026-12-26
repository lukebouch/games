// Ostriches, bright padding strapped round them.
import type { Rig } from '../../../../kit/three/rig.ts';
import { INK, SIDES, TAU, blocks, mix, nowAndThen, type Block } from '../../wildlife/bones.ts';
import { leg, rock, rocking, stride, strideOf, type Leg } from '../../wildlife/gaits.ts';
import { coat } from '../../wildlife/splats.ts';
import { SPEC } from '../kinds.ts';
import { DARK, type Look } from './tack.ts';

/** Him in black with white plumes, and her in brown. */
const PLUMES = [
  { body: '#2f2b35', back: '#3b3642', wing: '#26232b', tip: '#fffaf0', skin: '#f0a58c', bald: '#e88f76' },
  { body: '#94785c', back: '#a58a6c', wing: '#846a50', tip: '#eadfca', skin: '#dcb99a', bald: '#cda584' },
];
const HIP = SPEC.ostrich.hip;
const SKIN: Block[][] = PLUMES.map(q => [
  [0.72, 0.56, 0.86, q.body, 0, 0.2, 0.04],
  [0.6, 0.4, 0.24, q.body, 0, 0.2, -0.48],
  [0.58, 0.16, 0.7, q.back, 0, 0.5, 0.02],
]);
const LEGS: readonly Leg[] = PLUMES.map(q => ({
  long: HIP * 1.04,
  bend: 1,
  thick: 0.15,
  thin: 0.075,
  upper: q.skin,
  lower: q.skin,
  half: 0.46,
  haunch: q.bald,
  big: 1.7,
}));
/** The padding strapped round each. */
const PADS = [
  ['#ff5a4d', '#fff1d0'],
  ['#8a3fb0', '#ffd23f'],
] as const;

export function ostrich(r: Rig, p: Look) {
  const round = (p.s / strideOf(HIP, p.v, p.gait)) * TAU;
  const runs = p.go * p.gait * 0.5;
  const y = HIP - p.tucked * 0.6;
  const gallops = p.gait > 1;
  rock(p, HIP, p.gait, round);
  const bob = gallops ? Math.abs(Math.sin(round)) * 0.09 * p.go : rocking.y;
  const sway = gallops ? 0 : Math.sin(round) * 0.05 * p.go;
  for (let i = 0; i < 2; i++) foot(r, p, i, y);
  r.push()
    .move(0, y + bob, 0)
    .rx(p.tilt - p.down * 0.12 - runs * 0.04)
    .rz(p.lean + sway);
  body(r, p, runs);
  if (p.coat.length) coat(r, p, SKIN[p.fur], HIP, [1.5, 0.76, 2.4]);
  pad(r, p);
  neck(r, p, round, runs, bob);
  head(r, p);
  r.pop();
}
/** One leg, `i` being 0 for the left, from a hip `y` up. */
function foot(r: Rig, p: Look, i: number, y: number) {
  const { skin } = PLUMES[p.fur];
  const s = SIDES[i];
  const x = s * 0.17;
  const gallops = p.gait > 1;
  const air = p.off > 0;
  const f = stride(p, HIP, x, 0.02, gallops ? i * 2 : i, p.gait, gallops ? 0.52 : 0.34);
  let fy = f.y + f.up;
  let fz = 0.02 + f.z;
  if (air) {
    fy = 0.34 + i * 0.16;
    fz = i ? 0.42 : -0.3;
  }
  // No further than its leg is long.
  const most = HIP * 1.03;
  const far = Math.hypot(y + 0.06 - fy - 0.09, fz - 0.02);
  if (far > most) {
    fy = y - 0.03 + ((fy + 0.03 - y) * most) / far;
    fz = 0.02 + ((fz - 0.02) * most) / far;
  }
  if (p.far > 1) {
    r.limb(x, y, 0, x, fy, fz, 0.12, skin);
    return;
  }
  // Thighs like drumsticks, and below them hardly anything.
  leg(r, LEGS[p.fur], x, y + 0.06, 0.02, fy + 0.09, fz);
  r.push()
    .move(x, fy, fz)
    .rx(f.up || air ? -0.6 : 0)
    .up(0.1, 0.07, 0.3, skin, -s * 0.02, 0, -0.1);
  if (!p.far) r.up(0.07, 0.06, 0.16, skin, s * 0.07, 0, -0.03).up(0.06, 0.05, 0.05, INK, -s * 0.02, 0, -0.26);
  r.pop();
}
/** Its body, its tail, and the wings it throws out when it runs, jumps or has had enough. */
function body(r: Rig, p: Look, runs: number) {
  const q = PLUMES[p.fur];
  blocks(r, SKIN[p.fur], p.far);
  r.box(0.6, 0.12, 0.6, q.wing, 0, -0.1, 0.05).box(0.5, 0.36, 0.2, q.body, 0, 0.26, 0.55);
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
}
/** Bright padding strapped round it, with a loop to hold on by. */
function pad(r: Rig, p: Look) {
  const [c, trim] = PADS[p.fur ? 1 : 0];
  r.box(0.64, 0.1, 0.56, c, 0, 0.6, 0.12).box(0.765, 0.6, 0.12, trim, 0, 0.21, -0.1);
  if (p.far < 2)
    r.box(0.5, 0.1, 0.12, c, 0, 0.68, 0.36)
      .box(0.66, 0.04, 0.46, trim, 0, 0.565, 0.12)
      .box(0.05, 0.14, 0.05, DARK, -0.12, 0.66, -0.14)
      .box(0.05, 0.14, 0.05, DARK, 0.12, 0.66, -0.14)
      .box(0.29, 0.05, 0.05, DARK, 0, 0.74, -0.14);
}
/**
 * Takes the rig to where its head is, along a neck that sways the other way, so that its head goes along level whatever
 * the rest of it does.
 */
function neck(r: Rig, p: Look, round: number, runs: number, bob: number) {
  const q = PLUMES[p.fur];
  const low = p.down;
  const peers = p.alert * 0.1;
  const up = mix(1.25 + peers - runs * 0.42, -1.02, low) - p.tilt * 0.6;
  const crane = mix(0.32 + runs * 0.2, -0.2, low);
  const snake =
    low < 0.5
      ? Math.sin(p.t * 2.2 + p.n) * 0.05 + Math.sin(round * (p.gait > 1 ? 2 : 1)) * 0.07 * p.go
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
}
function head(r: Rig, p: Look) {
  const q = PLUMES[p.fur];
  r.box(0.2, 0.18, 0.25, q.skin, 0, 0.04, -0.04).box(0.14, 0.075, 0.2, '#e8a24c', 0, 0.02, -0.24);
  if (p.far > 1) return;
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
}
