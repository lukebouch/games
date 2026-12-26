// How what is thrown or set down looks, out of boxes like everything else: in the hand, lying about and doing what it
// does. Each stands with its foot at the rig, looking along -z.
import { STEEL, C, tint } from '../../../engine/look.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import type { Thing } from '../gear.ts';
import { roll } from '../../../engine/splat.ts';
import { PAD, SPRINKLER } from './rules.ts';
import { GLEAM, WATER } from './soakers.ts';
import { bag } from './tent.ts';

const { ink, cream, yellow } = C;
const RED = '#f0503c';
const PINK = '#ff5fa2';
const HIDE = '#7a4526';
const LEAF = ['#3f9148', '#4faa52', '#66bd5c'] as const;
const Q = Math.PI / 4;
/** Eight sides from four boxes laid across each other, standing at `y`. */
const post = (r: Rig, w: number, h: number, c: string, y: number) => {
  for (let i = 0; i < 2; i++)
    r.push()
      .ry(i * Q)
      .up(w, h, w * 0.414, c, 0, y, 0)
      .up(w * 0.414, h, w, c, 0, y, 0)
      .pop();
};

/** A squat pot with a wick, about 0.4 high. `lit` is seconds since the wick caught, or null. */
export function pot(r: Rig, c: string, lit: number | null) {
  post(r, 0.25, 0.05, ink, 0);
  post(r, 0.3, 0.2, c, 0.04);
  post(r, 0.315, 0.06, cream, 0.11);
  post(r, 0.25, 0.05, tint(c, 0.75), 0.24);
  post(r, 0.16, 0.05, ink, 0.28);
  // A puff of a cloud on its front, so that it says what is in it.
  r.box(0.1, 0.07, 0.02, '#fff', 0, 0.15, -0.165)
    .box(0.05, 0.05, 0.022, '#fff', -0.05, 0.135, -0.165)
    .box(0.06, 0.05, 0.022, '#fff', 0.05, 0.135, -0.165);
  r.limb(0, 0.32, 0, 0.05, 0.42, 0.02, 0.025, cream);
  if (lit !== null) {
    const s = 0.06 + 0.03 * Math.abs(Math.sin(lit * 31));
    r.push()
      .move(0.06, 0.44, 0.025)
      .rz(lit * 9)
      .box(s, s, s, yellow)
      .box(s * 1.6, s * 0.4, s * 0.4, '#fff3b8')
      .pop();
  }
}

/**
 * A rubber duck, a head shorter than a person, with a cap in their colour. `air` is how full of it it is, 0 to 1,
 * `flap` how far its wings are out, and `bill` how far its bill is open.
 */
export function duck(r: Rig, c: string, air = 1, flap = 0, bill = 0) {
  const body = '#ffcf2e';
  const shade = '#f2b21c';
  const beak = '#ff7f27';
  r.push().scale(Math.max(0.05, 0.35 + 0.65 * air));
  r.up(0.78, 0.14, 0.95, shade, 0, 0, 0.02)
    .up(0.98, 0.4, 1.16, body, 0, 0.1, 0.02)
    .up(0.84, 0.16, 0.98, body, 0, 0.5, 0.05)
    .up(0.6, 0.12, 0.26, body, 0, 0.62, 0.42);
  r.push().move(0, 0.62, 0.62).rx(0.7).box(0.4, 0.13, 0.32, body).box(0.26, 0.11, 0.2, shade, 0, 0.02, 0.17).pop();
  for (const s of [-1, 1])
    r.push()
      .move(s * 0.48, 0.5, -0.02)
      .rz(-s * flap * 0.9)
      .box(0.1, 0.27, 0.56, shade, s * 0.03, -0.1, 0.06)
      .box(0.09, 0.16, 0.24, shade, s * 0.03, -0.06, 0.42)
      .pop();
  // The valve it is blown up by.
  r.box(0.1, 0.08, 0.1, cream, 0.2, 0.7, 0.24);
  r.push()
    .move(0, 0.72, -0.27)
    .rx(-bill * 0.12);
  r.up(0.48, 0.12, 0.46, shade, 0, -0.06, 0)
    .up(0.62, 0.5, 0.58, body, 0, 0.02, -0.03)
    .up(0.5, 0.08, 0.46, body, 0, 0.5, -0.03);
  r.box(0.34, 0.08, 0.26, beak, 0, 0.22, -0.42)
    .push()
    .move(0, 0.17, -0.3)
    .rx(-bill * 0.6)
    .box(0.3, 0.06, 0.22, '#e0601a', 0, -0.02, -0.1)
    .pop();
  for (const s of [-1, 1])
    r.box(0.03, 0.17, 0.14, ink, s * 0.315, 0.32, -0.17).box(0.035, 0.07, 0.06, '#fff', s * 0.316, 0.36, -0.19);
  // A cap, so that from far off it is somebody.
  r.up(0.66, 0.15, 0.62, c, 0, 0.45, -0.03)
    .up(0.5, 0.1, 0.48, c, 0, 0.58, -0.01)
    .box(0.5, 0.05, 0.28, tint(c, 0.72), 0, 0.47, -0.45)
    .box(0.1, 0.05, 0.1, cream, 0, 0.7, 0);
  r.pop();
  r.pop();
}

/**
 * A little trampoline. `press` is how far down its mat is pushed, below 0 for up, and `worn` how worn out it is, 0 to
 * 1.
 */
export function pad(r: Rig, c: string, press = 0, worn = 0) {
  const w = PAD.half;
  const top = 0.24;
  const y = top - 0.02 - press * 0.13;
  for (let i = 0; i < 8; i++) {
    r.push().ry(i * Q);
    r.box(w * 0.86, 0.09, 0.13, i & 1 ? cream : c, 0, top, w)
      .box(0.05, 0.2, 0.05, STEEL, 0, 0.11, w)
      .box(0.16, 0.03, 0.12, ink, 0, 0.015, w);
    r.limb(0, y, w * 0.8, 0, top, w - 0.03, 0.03, '#c9d2e0').pop();
  }
  for (let i = 0; i < 4; i++)
    r.push()
      .ry(i * Q)
      .box(w * 1.55, 0.035, w * 0.64, ink, 0, y, 0)
      .pop();
  // Two arrows, up and away.
  for (const [z, k] of [
    [-0.06, yellow],
    [0.3, PINK],
  ] as const) {
    for (const e of [-1, 1])
      r.push()
        .move(e * 0.165, y + 0.02, z)
        .ry(e * -Q)
        .box(0.52, 0.02, 0.13, k)
        .pop();
  }
  // Patched where it is going through.
  for (let i = 0; i < Math.floor(worn * 5); i++)
    r.push()
      .move(0.3 - 0.6 * roll(i, 3), y + 0.032 + i * 0.002, 0.3 - 0.6 * roll(i, 5))
      .ry(i * 1.9)
      .box(0.34, 0.012, 0.09, cream)
      .box(0.09, 0.012, 0.34, cream)
      .pop();
}

/**
 * A tub of water on three legs under a pair of spinning arms, turned to `aim`. `hits` is how battered it is, 0 to 1.
 */
export function sprinkler(r: Rig, c: string, aim = 0, hits = 0, spray = false) {
  const { out, up } = SPRINKLER;
  const y = up - 0.02;
  r.push()
    .rz(hits * 0.22)
    .rx(hits * 0.1);
  for (let i = 0; i < 3; i++)
    r.push()
      .ry((i * Math.PI * 2) / 3)
      .limb(0, 0.42, 0, 0, 0.03, -0.42, 0.07, STEEL)
      .box(0.13, 0.04, 0.17, ink, 0, 0.02, -0.43)
      .pop();
  post(r, 0.34, 0.34, cream, 0.33);
  post(r, 0.355, 0.17, c, 0.36);
  post(r, 0.38, 0.05, ink, 0.66);
  post(r, 0.38, 0.05, ink, 0.3);
  post(r, 0.12, 0.24, STEEL, 0.7);
  r.box(0.05, 0.22, 0.03, WATER, 0.08, 0.38, -0.19).box(0.05, 0.14, 0.03, WATER, -0.06, 0.42, -0.19);
  r.push().move(0, y, 0).ry(aim);
  post(r, 0.17, 0.12, RED, -0.07);
  r.box(0.07, 0.07, out * 2 - 0.1, '#d9a441').box(0.03, 0.09, 0.3, RED, 0, 0.09, 0);
  for (const s of [-1, 1]) {
    r.push()
      .move(0, 0, s * (out - 0.07))
      .rx(s * 0.5)
      .box(0.12, 0.12, 0.16, '#d9a441')
      .box(0.09, 0.09, 0.04, ink, 0, 0, s * 0.09);
    if (spray) {
      for (let i = 0; i < 3; i++)
        r.box(
          0.05,
          0.05,
          0.05,
          i ? WATER : GLEAM,
          (roll(Math.floor(aim * 8) + i, 1) - 0.5) * 0.2,
          (roll(Math.floor(aim * 8) + i, 2) - 0.5) * 0.2,
          s * (0.18 + i * 0.1),
        );
    }
    r.pop();
  }
  r.pop();
  r.pop();
}

/**
 * Whoever is a bush, from their feet: leaves, berries and a flower or two. `peek` is how wide open the eyes in it are,
 * 0 for shut.
 */
export function bush(r: Rig, seed: number, t: number, low = 0, peek = 1) {
  const sway = Math.sin(t * 1.4 + seed) * 0.03;
  const k = 1 - low * 0.28;
  r.push().scale(k);
  r.up(1.5, 0.85, 1.3, LEAF[0], 0, 0, 0.05).up(1.15, 0.72, 1.55, LEAF[0], 0.06, 0.05, 0.02).push().move(sway, 0, sway);
  r.up(1.25, 0.62, 1.1, LEAF[1], -0.03, 0.8, 0.04)
    .up(0.9, 0.42, 0.85, LEAF[2], 0.04, 1.34, 0.04)
    .up(0.45, 0.2, 0.45, LEAF[2], -0.06, 1.72, 0.05);
  r.pop();
  // Tufts all round it, so that it isn't square.
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4 + 0.4;
    const y = 0.2 + ((i * 0.618) % 1) * 1.25;
    const d = (y < 0.85 ? 0.78 : 0.58) + 0.06 * roll(seed + i, 1);
    const q = 0.26 + 0.14 * roll(seed + i, 2);
    // Not over its eyes.
    if (y > 0.75 && y < 1.4 && Math.sin(a) < -0.45) continue;
    r.push()
      .move(Math.cos(a) * d + sway * y, y, Math.sin(a) * d)
      .ry(a * 1.7)
      .rx(0.4)
      .box(q, q, q, LEAF[(i + 1) % 3]);
    if (i % 3 === 0)
      r.box(0.09, 0.09, 0.09, RED, q * 0.4, q * 0.2, -q * 0.42).box(
        0.08,
        0.08,
        0.08,
        RED,
        q * 0.1,
        -q * 0.2,
        -q * 0.52,
      );
    else if (i % 7 === 1) r.box(0.19, 0.06, 0.19, '#fff', 0, q * 0.52, 0).box(0.08, 0.07, 0.08, yellow, 0, q * 0.56, 0);
    r.pop();
  }
  // Somebody is in there.
  if (peek > 0.05) {
    for (const s of [-1, 1])
      r.box(0.17, 0.15 * peek + 0.02, 0.05, ink, s * 0.14, 1.1, -0.64)
        .box(0.13, 0.12 * peek, 0.05, '#fff', s * 0.14, 1.1, -0.655)
        .box(0.055, 0.07 * peek, 0.05, ink, s * 0.14 + Math.sin(t * 0.7 + seed) * 0.03, 1.1, -0.668);
  }
  r.pop();
}
/** What whoever wears one has on while they go about: leaves on their head, shoulders and back. */
export function sprigs(r: Rig) {
  r.up(0.62, 0.13, 0.6, LEAF[0], 0, 1.76, 0).up(0.44, 0.15, 0.42, LEAF[1], 0.03, 1.86, 0.03);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + 0.3;
    r.push()
      .move(Math.cos(a) * 0.31, 1.82, Math.sin(a) * 0.3)
      .ry(-a)
      .rz(-0.5)
      .box(0.2, 0.05, 0.13, LEAF[i % 3])
      .pop();
  }
  for (const s of [-1, 1])
    r.push()
      .move(s * 0.36, 1.35, 0.02)
      .rz(-s * 0.35)
      .box(0.3, 0.14, 0.38, LEAF[0])
      .box(0.2, 0.12, 0.26, LEAF[2], s * 0.05, 0.1, 0.02)
      .box(0.08, 0.08, 0.08, RED, s * 0.12, 0.13, -0.13)
      .pop();
  r.box(0.6, 0.62, 0.16, LEAF[0], 0, 1.05, 0.3)
    .box(0.4, 0.42, 0.14, LEAF[1], 0.03, 1.12, 0.39)
    .push()
    .move(0.05, 1.95, -0.05)
    .rz(0.3)
    .up(0.03, 0.22, 0.03, HIDE, 0, 0, 0)
    .up(0.15, 0.13, 0.05, LEAF[2], 0.04, 0.16, 0)
    .pop();
  r.box(0.14, 0.05, 0.14, '#fff', -0.12, 1.99, 0.1).box(0.06, 0.06, 0.06, yellow, -0.12, 2, 0.1);
}

/** Drops of sound, to go with a quack: three little bars fanning out from a bill. */
export function noise(r: Rig, t: number) {
  for (let i = -1; i <= 1; i++)
    r.push()
      .rz(i * 0.6)
      .box(0.05, 0.05, 0.05 + 0.2 * t, '#fff', i * 0.1, i ? 0 : 0.06, -0.1 - t * 0.35)
      .pop();
}

/** One of a kind in the palm of their hand. */
export function inHand(r: Rig, kind: Thing, c: string) {
  if (kind === 'smoke') pot(r.move(0, -0.07, 0).scale(0.95), c, null);
  else if (kind === 'duck') duck(r.move(0, -0.08, -0.04).ry(0.5).scale(0.36), c);
  else if (kind === 'pad') pad(r.move(0, 0.06, -0.2).rx(0.95).scale(0.44), c);
  else if (kind === 'tent') bag(r.move(0, 0.03, -0.12).ry(0.35).scale(0.62), c);
  else sprinkler(r.move(0, -0.08, -0.1).scale(0.42), c, 0.5);
}
/** What of a kind floats over where it lies, from its middle. */
export function lying(r: Rig, kind: Thing | 'bush', c: string, t: number) {
  if (kind === 'smoke') {
    for (const s of [-1, 1]) {
      r.push()
        .move(s * 0.24, -0.3 + s * 0.06, 0)
        .rz(-s * 0.2)
        .scale(1.25);
      pot(r, s < 0 ? c : '#ff5fa2', t);
      r.pop();
    }
  } else if (kind === 'duck') duck(r.move(0, -0.35, 0).scale(0.62), RED, 1, 0.15 + 0.15 * Math.sin(t * 5));
  else if (kind === 'pad') pad(r.move(0, -0.12, 0).rx(0.5).scale(0.72), c, Math.sin(t * 4) * 0.5);
  else if (kind === 'tent') bag(r.scale(1.25), c);
  else if (kind === 'sprinkler') sprinkler(r.move(0, -0.45, 0).scale(0.85), c, t * 3);
  else bush(r.move(0, -0.42, 0).scale(0.58), 3, t, 0, 0);
}
