// The Thunderbird, with its lightning and its own weather, and without its feathers.
import type { Rig } from '../../../../kit/three/rig.ts';
import { INK, SIDES, blocks, type Block } from '../bones.ts';
import { coat } from '../splats.ts';
import { YIELD } from '../way.ts';
import { wings, type Wing } from '../wings.ts';
import { LET, type Big } from './parts.ts';

const NIGHT = ['#2e3270', '#454fa6', '#7f9ff0'] as const;
const FIRE = '#ffd23f';
const PLUCKED = ['#f6aca2', '#e88f88'] as const;
const SKIN: readonly Block[] = [[1.3, 1.15, 2.7, NIGHT[0], 0, 0, 0]];
const SPAN: Wing = {
  at: [0.6, 0.25, -0.3],
  inner: 2.5,
  outer: 2.9,
  broad: 2.1,
  tip: 1.5,
  c: [NIGHT[0], NIGHT[1]],
  beat: 0.55,
  glide: 0.45,
  fingers: NIGHT[0],
  edge: FIRE,
};
const BALD: Wing = {
  at: [0.5, 0.2, -0.3],
  inner: 1.5,
  outer: 1.3,
  broad: 0.7,
  tip: 0.5,
  c: PLUCKED,
  beat: 3.6,
  glide: 0,
};

export function thunderbird(r: Rig, p: Big) {
  const { t } = p;
  // Without its feathers, from when it has given them up.
  const bare = p.over && (p.at > LET || p.act !== YIELD) && p.hurt >= 1;
  r.rx(Math.sin(t * 0.7) * 0.04 - p.climb * 0.3).rz(p.lean * 0.8 + (p.over && !bare ? Math.sin(t * 9) * 0.5 : 0));
  if (bare) plucked(r, p);
  else feathered(r, p);
  head(r, p, bare);
  if (!bare) weather(r, p);
}
function plucked(r: Rig, p: Big) {
  r.box(1, 0.9, 2, PLUCKED[0]).box(0.8, 0.7, 0.6, PLUCKED[1], 0, 0, 1.1);
  // What it wears under all that.
  r.box(1.1, 0.96, 0.8, '#ffffff', 0, -0.02, 0.62);
  if (p.far < 2) {
    for (let i = 0; i < 8; i++) {
      const z = 0.36 + ((i * 3) % 4) * 0.17;
      if (i & 1) r.box(1.14, 0.16, 0.18, '#e4493f', 0, 0.24 - (i >> 1) * 0.2, z);
      else r.box(0.18, 1, 0.18, '#e4493f', (i - 3) * 0.13, 0, z);
    }
  }
  for (let i = 0; i < 3; i++)
    r.push()
      .move((i - 1) * 0.2, 0.2, 1.4)
      .ry((i - 1) * -0.4)
      .box(0.16, 0.05, 0.7, NIGHT[1], 0, 0, 0.3)
      .pop();
  for (const s of SIDES)
    r.limb(s * 0.25, -0.4, 0.5, s * 0.3, -1.2 + Math.sin(p.t * 16 + s) * 0.2, 0.7, 0.12, '#f0a030');
  wings(r, p, BALD);
}
function feathered(r: Rig, p: Big) {
  blocks(r, SKIN, p.far);
  if (p.coat.length) coat(r, p, SKIN, 0.75, [4.4, 1.5, 1.5], 0.42);
  r.box(1.05, 0.9, 1, NIGHT[1], 0, 0.02, 1.6).box(1.1, 0.4, 2.2, NIGHT[2], 0, -0.44, -0.1);
  if (p.far < 2) {
    for (let i = 0; i < 3; i++)
      r.push()
        .move(0, -0.62, -0.7 + i * 0.6)
        .box(0.9, 0.1, 0.14, FIRE)
        .pop();
  }
  fan(r, p.far > 1);
  wings(r, p, SPAN);
  if (p.far < 2) lightning(r, p);
  for (const s of SIDES)
    r.push()
      .move(s * 0.4, -0.6, 0.7)
      .rx(0.7)
      .box(0.24, 0.6, 0.24, NIGHT[1], 0, -0.1, 0)
      .box(0.14, 0.4, 0.14, '#f0a030', 0, -0.5, 0)
      .box(0.4, 0.12, 0.5, '#f0a030', 0, -0.72, -0.1)
      .pop();
}
/** A tail like a fan, each feather tipped with gold. */
function fan(r: Rig, few: boolean) {
  const n = few ? 3 : 7;
  const wide = few ? 0.8 : 0.42;
  for (let i = 0; i < n; i++) {
    const a = (i - (n - 1) / 2) * (few ? 0.4 : 0.2);
    r.push()
      .move(0, 0, 1.9)
      .ry(-a)
      .rx(-0.08 + Math.abs(a) * 0.1)
      .box(wide, 0.08, 2.1, i & 1 ? NIGHT[1] : NIGHT[0], 0, 0, 1)
      .box(few ? 0.82 : 0.44, 0.09, 0.4, FIRE, 0, 0, 1.95)
      .pop();
  }
}
/** Worked into its wings, and beating with them. */
function lightning(r: Rig, p: Big) {
  for (const s of SIDES) {
    r.push()
      .move(s * 0.6, 0.25, -0.3)
      .rz(s * (Math.sin(p.t * SPAN.beat * Math.PI * 2 + p.n * 2.1) * 0.62 + 0.1) * p.spread);
    for (let i = 0; i < 4; i++)
      r.push()
        .move(s * (0.5 + i * 0.52), 0.09, i & 1 ? -0.3 : 0.25)
        .ry(i & 1 ? 0.7 : -0.7)
        .box(0.16, 0.06, 0.95, FIRE)
        .pop();
    r.pop();
  }
}
/** A hooked beak, a crest, and eyes that light up. */
function head(r: Rig, p: Big, bare: boolean) {
  const angry = p.cross;
  const open = angry ? 0.3 + Math.max(0, Math.sin(p.t * 5)) * 0.3 : 0.05;
  const c = bare ? PLUCKED : NIGHT;
  r.push()
    .move(0, 0.35, -1.5)
    .rx(-0.1)
    .ry(p.turn * 0.5)
    .box(0.8, 0.8, 0.9, c[0], 0, 0.1, -0.2)
    .box(0.5, 0.36, 0.7, '#ffb52e', 0, 0.08, -0.9)
    .box(0.4, 0.4, 0.24, '#f0951e', 0, -0.06, -1.24)
    .push()
    .move(0, -0.12, -0.6)
    .rx(-open)
    .box(0.4, 0.14, 0.6, '#f0951e', 0, -0.04, -0.3)
    .pop();
  for (const s of SIDES) {
    r.box(0.05, 0.24, 0.26, angry ? '#fff7b0' : '#ffffff', s * 0.41, 0.22, -0.4);
    if (!angry && p.far < 2) r.box(0.06, 0.13, 0.12, INK, s * 0.42, 0.21, -0.44);
    if (p.far < 2)
      r.push()
        .move(s * 0.42, 0.4, -0.4)
        .rx(-0.4)
        .box(0.12, 0.12, 0.5, c[1])
        .pop();
  }
  if (!bare) {
    for (let i = 0; i < 3; i++)
      r.push()
        .move(0, 0.48 - i * 0.04, -0.1 + i * 0.26)
        .rx(0.75 + i * 0.2 + angry * -0.4)
        .up(0.14 - i * 0.02, 0.8 - i * 0.12, 0.2, i & 1 ? FIRE : NIGHT[1])
        .pop();
  } else {
    r.push().move(0, 0.5, 0).rz(0.3).up(0.08, 0.5, 0.12, NIGHT[1]).pop();
  }
  r.pop();
}
/** Clouds that come with it. */
function weather(r: Rig, p: Big) {
  const n = p.far > 1 ? 3 : 6;
  for (let i = 0; i < n; i++) {
    const a = (i * Math.PI * 2) / n + p.t * 0.3;
    const d = 2.7 + (i % 3) * 0.6;
    const k = p.far > 1 ? 1.5 : 1.1 - (i % 3) * 0.16;
    r.push()
      .move(Math.cos(a) * d, -1.1 - (i % 3) * 0.2, 0.8 + Math.sin(a) * d)
      .ry(a * 0.4)
      .box(1.9 * k, 0.55 * k, 1.4 * k, '#5d6484');
    if (p.far < 2)
      r.box(1.3 * k, 0.5 * k, 1 * k, '#8b92b0', 0.15, 0.4 * k, 0).box(
        0.8 * k,
        0.4 * k,
        0.7 * k,
        '#747b9c',
        -0.7 * k,
        0.24 * k,
        0.4 * k,
      );
    r.pop();
  }
}
