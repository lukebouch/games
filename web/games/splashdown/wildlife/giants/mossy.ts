// Mossy, who lives in the lake: humps with a garden on them, and a long neck.
import type { Rig } from '../../../../kit/three/rig.ts';
import { GLINT, INK, SIDES, blocks, mix, nowAndThen, type Block } from '../bones.ts';
import { BLOWS, WIND } from '../legends.ts';
import { coat } from '../splats.ts';
import { HIDE, SPOUT, STAMP, WARN, YIELD } from '../way.ts';
import { hump, smooth, type Big } from './parts.ts';

const MOSS = ['#3f8162', '#2f6550', '#57a077'] as const;
const BELLY = '#d9e6a6';
const WEED = ['#86b84b', '#6a9c3d', '#a7cf63'] as const;
const HUMP: readonly Block[] = [
  [2.4, 0.95, 3.4, MOSS[0], 0, 0.45, 0],
  [1.9, 0.5, 2.7, MOSS[0], 0, 1.1, 0],
];
const HUMPS: readonly Block[] = [
  [1.2, 0.34, 1.8, MOSS[2], 0, 1.48, 0],
  [2.1, 0.3, 3, BELLY, 0, -0.1, 0, 1],
  [1.5, 0.14, 1.9, WEED[0], -0.1, 1.4, 0.1, 1],
  [0.8, 0.12, 0.9, WEED[2], 0.2, 1.68, -0.3, 0],
  [0.5, 0.1, 0.6, WEED[1], -0.4, 1.68, 0.5, 0],
  [0.9, 0.09, 0.8, WEED[1], 0.9, 0.98, 0.7, 0],
  [0.7, 0.09, 0.7, WEED[2], -0.92, 0.98, -0.8, 0],
];
/** How far into each thing it does it is, 0 to 1. It is worked out once, for all of it to go by. */
const does = {
  /** Filling its cheeks with water, and letting go of it. */
  puff: 0,
  blows: 0,
  roar: 0,
  /** Slapping its tail down. */
  slap: 0,
  tired: 0,
  /** Rolling over onto its back when it has given up. */
  over: 0,
};
function work(p: Big) {
  const { act, at } = p;
  const spouts = act === SPOUT;
  const { spout, stamp } = WIND;
  does.puff = spouts ? hump(at / spout, 0, 0.85, 1, 1.12) : 0;
  does.blows = spouts ? hump(at, spout - 0.12, spout, spout + BLOWS - 0.1, spout + BLOWS + 0.3) : 0;
  does.roar = act === WARN ? hump(at, 0, 0.25, 1, 1.3) : 0;
  does.slap = act === STAMP ? hump(at, 0, stamp * 0.7, stamp * 0.86, stamp) : 0;
  does.tired = p.hurt > 0.5 && !p.over ? p.hurt - 0.5 : 0;
  does.over = overBy(p);
}
function overBy({ over, act, at }: Big): number {
  if (!over) return 0;
  return act === YIELD ? smooth(at / 1.1) : 1;
}
/** How far what comes `k`th behind it goes up and down as it swims. */
const wave = (p: Big, k: number) => Math.sin(p.t * 1.5 - k * 0.9 + p.s * 0.9) * 0.16;

export function mossy(r: Rig, p: Big) {
  work(p);
  const { act, at, t } = p;
  const { puff, slap, over } = does;
  const sunk = act === HIDE ? smooth(at / 2.6) * 3.4 : 0;
  const swim = Math.sin(t * 1.3 + p.s * 0.8) * 0.07;
  const splash = act === STAMP ? hump(at, WIND.stamp - 0.05, WIND.stamp, WIND.stamp + 0.1, WIND.stamp + 0.6) * 0.3 : 0;
  r.move(0, swim - sunk + splash, 0)
    .rz(over * Math.PI + (over < 1 ? 0 : Math.sin(t * 1.1) * 0.06))
    .rx(slap * 0.16 - puff * 0.1);
  if (over) r.move(0, -over * 1.1, 0);
  blocks(r, HUMP, p.far);
  blocks(r, HUMPS, p.far);
  if (p.coat.length) coat(r, p, HUMP, 0, [3.4, 2.4, 1.7], 0.52);
  if (!p.far && !over) garden(r, t);
  tail(r, p);
  flippers(r, p);
  neck(r, p);
  head(r, p);
  r.pop();
}
/** What has grown on its back: a little pine, reeds, a lily and a nest. */
function garden(r: Rig, t: number) {
  r.push().move(0.2, 1.6, 0.6).rz(0.12).up(0.12, 0.5, 0.12, '#7a5638');
  for (let i = 0; i < 3; i++)
    r.up(0.7 - i * 0.2, 0.26, 0.7 - i * 0.2, i & 1 ? '#3f7d43' : '#4d9150', 0, 0.3 + i * 0.24, 0);
  r.pop();
  for (let i = 0; i < 4; i++)
    r.push()
      .move(-0.5 + i * 0.1, 1.5, -0.7 + (i % 2) * 0.2)
      .rz(Math.sin(t * 1.2 + i) * 0.08 + (i - 1.5) * 0.1)
      .up(0.05, 0.6 + (i % 2) * 0.2, 0.05, WEED[1])
      .up(0.09, 0.2, 0.09, '#7c4a2a', 0, 0.55 + (i % 2) * 0.2, 0)
      .pop();
  r.up(0.5, 0.05, 0.5, '#4d9a58', 0.6, 1.42, -0.9)
    .up(0.2, 0.14, 0.2, '#ffc0d8', 0.6, 1.46, -0.9)
    .up(0.44, 0.14, 0.44, '#8f6f45', -0.35, 1.62, 1)
    .up(0.24, 0.2, 0.3, '#fff4dc', -0.35, 1.74, 1)
    .box(0.16, 0.16, 0.16, '#fff4dc', -0.35, 2.02, 0.9 + Math.sin(t * 2) * 0.02)
    .box(0.07, 0.05, 0.1, '#ff9f2e', -0.35, 2, 0.78);
}
/** Two more humps and a tail, following on. */
function tail(r: Rig, p: Big) {
  const { slap } = does;
  r.push()
    .move(0, wave(p, 1) - 0.1, 2.9)
    .box(1.7, 0.8, 2.3, MOSS[0], 0, 0.4, 0)
    .box(1.2, 0.42, 1.6, MOSS[2], 0, 0.94, 0);
  if (!p.far) r.up(1, 0.1, 1.1, WEED[0], 0, 1.14, 0.1);
  r.pop();
  r.push()
    .move(0, wave(p, 2) - 0.15 + slap * 0.5, 4.5)
    .rx(slap * 0.75)
    .box(1.15, 0.66, 1.5, MOSS[0], 0, 0.3, 0)
    .move(0, 0.25, 0.7)
    .rx(0.35 + slap * 0.5 + wave(p, 3) * 0.6)
    .box(0.72, 0.5, 1.5, MOSS[1], 0, 0, 0.6)
    .move(0, 0, 1.3)
    .rx(0.2 + slap * 0.4)
    .box(1.7 + slap * 0.6, 0.18, 1.1, MOSS[2], 0, 0, 0.45);
  if (p.far < 2) {
    for (const s of SIDES)
      r.push()
        .move(s * 0.7, 0, 0.8)
        .ry(s * 0.5)
        .box(0.9, 0.16, 0.8, MOSS[1])
        .pop();
  }
  r.pop();
}
/** Paddling, or waved about in the air. */
function flippers(r: Rig, p: Big) {
  const { over } = does;
  const { at, t } = p;
  for (const s of SIDES) {
    for (const z of [-1, 1.2])
      r.push()
        .move(s * 1.15, 0.15, z)
        .rz(-s * (0.3 + Math.sin(t * 2.2 + p.s + z) * 0.3 + (over ? Math.sin(at * 5 + z * 3 + s) * 0.4 : 0)))
        .box(1.3, 0.2, 0.75, MOSS[1], s * 0.6, 0, 0)
        .pop();
  }
}
/** A neck of short pieces, each turned a little on the last. Leaves the rig at the end of it, level and pushed. */
function neck(r: Rig, p: Big) {
  const { puff, blows, roar, slap, tired, over } = does;
  const { t } = p;
  const n = p.far > 1 ? 4 : 7;
  const sway = Math.sin(t * 0.9) * 0.05;
  const long = 4.3 / n;
  r.push()
    .move(0, 0.8, -1.55)
    .ry(p.turn * 0.25 * (1 - over));
  // Straight up is a quarter turn: how far each turns makes the bow of it.
  const base = mix(0.75 + tired * -0.5 + puff * 0.55 - blows * 0.5 + roar * 0.2 + slap * -0.2, -0.05, over);
  const bow = mix(0.1 + puff * 0.08 - blows * 0.12 + roar * 0.05 - tired * 0.12, 0.02, over);
  let up = base;
  r.rx(base);
  for (let i = 0; i < n; i++) {
    const w = 1.02 - (i / n) * 0.38;
    r.box(w, w, long * 1.25, i & 1 && !p.far ? MOSS[2] : MOSS[0], 0, 0, -long / 2);
    if (p.far < 2) r.box(w * 0.72, 0.1, long * 1.1, BELLY, 0, -w / 2, -long / 2);
    if (!p.far)
      r.push()
        .move(i & 1 ? 0.1 : -0.1, w / 2, -long / 2)
        .rz(Math.sin(t * 1.6 + i) * 0.2)
        .up(0.16, 0.34, 0.3, WEED[i % 3])
        .up(0.4, 0.07, 0.42, WEED[1])
        .pop();
    r.move(0, 0, -long)
      .rx(bow + Math.sin(t * 0.8 - i * 0.6) * 0.02 + sway * 0.3)
      .ry(sway * 0.5 + p.turn * 0.08 * (1 - over));
    up += bow;
  }
  r.rx(-up + mix(0.05 + puff * 0.35 - blows * 0.1 + roar * 0.25 - tired * 0.5, 0, over)).ry(p.turn * 0.4 * (1 - over));
}
/** Its head, its cheeks full of lake and then its mouth open. */
function head(r: Rig, p: Big) {
  const { blows, roar, tired, over } = does;
  const gape = Math.max(roar, blows, tired * 0.8, over ? 0.35 : 0);
  r.box(1.02, 0.62, 1.15, MOSS[0], 0, 0.12, -0.35)
    .push()
    .move(0, 0.06, -0.8)
    .rx(gape * 0.12)
    .box(0.92, 0.42, 1, MOSS[2], 0, 0.02, -0.3);
  if (!p.far) {
    for (const s of SIDES) r.box(0.12, 0.1, 0.12, INK, s * 0.2, 0.2, -0.76);
  }
  r.pop();
  r.push()
    .move(0, -0.18, -0.3)
    .rx(-gape * 0.62)
    .box(0.86, 0.2, 1.4, BELLY, 0, -0.06, -0.62);
  if (p.far < 2) r.box(0.6, 0.06, 1.1, '#d9707e', 0, 0.06, -0.55);
  if (over && !p.far) r.box(0.36, 0.08, 0.7, '#e88a94', 0.2, 0.1, -1.3);
  // A beard of weed.
  if (!p.far) {
    for (let i = 0; i < 5; i++)
      r.push()
        .move((i - 2) * 0.17, -0.14, -0.9 + (i & 1) * 0.3)
        .rx(Math.sin(p.t * 1.4 + i) * 0.12)
        .box(0.12, 0.5 + ((i * 3) % 3) * 0.14, 0.06, WEED[i % 3], 0, -0.26, 0)
        .pop();
  }
  r.pop();
  if (p.far > 1) return;
  const shut = nowAndThen(p, 5.1, 0.16);
  for (const s of SIDES) side(r, p, s, shut);
}
/** One side of its head: a cheek, an eye up on top with a mossy brow over it, and a small horn. */
function side(r: Rig, p: Big, s: number, shut: number) {
  const { puff, over } = does;
  const cheek = 1 + puff * 0.75;
  if (puff > 0.05) r.box(0.34 * cheek, 0.5 * cheek, 0.7 * cheek, MOSS[2], s * (0.42 + 0.16 * puff), -0.02, -0.6);
  r.box(0.34, 0.36, 0.36, MOSS[2], s * 0.34, 0.5, -0.42);
  if (over) crossed(r, s);
  else {
    r.box(0.26, shut ? 0.06 : 0.26, 0.04, shut ? MOSS[1] : '#fff9e4', s * 0.34, 0.54, -0.61);
    if (!shut)
      r.box(0.13, 0.17, 0.04, INK, s * 0.34, 0.52, -0.63).box(0.05, 0.05, 0.04, GLINT, s * 0.34 + 0.03, 0.57, -0.65);
  }
  r.push()
    .move(s * 0.34, 0.72, -0.46)
    .rz(s * (p.cross ? 0.35 : -0.1))
    .box(0.46, 0.14, 0.44, WEED[p.cross ? 1 : 0])
    .pop();
  r.push()
    .move(s * 0.3, 0.42, 0.06)
    .rx(0.5)
    .rz(-s * 0.2)
    .up(0.14, 0.42, 0.14, '#e8dcb0')
    .pop();
}
function crossed(r: Rig, s: number) {
  r.push()
    .move(s * 0.34, 0.54, -0.61)
    .rz(0.78)
    .box(0.3, 0.07, 0.03, INK)
    .box(0.07, 0.3, 0.03, INK)
    .pop();
}
