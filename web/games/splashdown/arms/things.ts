// How what is thrown or set down looks, out of boxes like everything else: in the hand, lying about and doing what it
// does. Each stands with its foot at the rig, looking along -z.
import { STEEL, C, tint } from '../../../engine/look.ts';
import type { World } from '../../../engine/world.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import type { Thing } from '../gear.ts';
import { roll } from '../../../engine/splat.ts';
import { CLOUD, PAD, SPRINKLER, TENT } from './rules.ts';
import { GLEAM, WATER } from './soakers.ts';

const { ink, cream, yellow } = C;
const RED = '#f0503c';
const PINK = '#ff5fa2';
const HIDE = '#7a4526';
const WOOD = '#b0764a';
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
 * A tent of striped cloth with a flag on it, its doorway toward +z. `up` is how much of its height it stands to, `lean`
 * how far it hangs over, and `hits` how much water has hit it.
 */
export function tent(r: Rig, c: string, up = 1, lean = 0, hits = 0, t = 0) {
  const { w, d, door, high } = TENT;
  const wall = TENT.wall * up;
  const top = TENT.top * up;
  const t2 = 0.06;
  const n = 5;
  const s = d / n;
  const a = Math.atan2(top - wall, w / 2);
  const l = Math.hypot(top - wall, w / 2) + 0.12;
  const cloth = (i: number) => (i & 1 ? cream : c);
  r.push().rz(lean);
  r.up(w - 0.1, 0.03, d - 0.1, tint(c, 0.6), 0, 0.01, 0);
  for (let i = 0; i < n; i++) {
    const z = (i + 0.5) * s - d / 2;
    for (const e of [-1, 1]) {
      r.up(t2, wall, s, cloth(i), e * (w / 2 - t2 / 2), 0, z);
      r.push()
        .move(0, top, z)
        .rz(-e * a)
        .box(l, t2, s, cloth(i), (e * l) / 2, -t2 / 2, 0)
        .box(0.03, 0.13, s * 0.86, cloth(i + 1), e * (l - 0.02), -0.09, 0)
        .pop();
    }
  }
  // The gable in steps that keep inside the roof, all of it at the back and round the doorway in front.
  const steps = 7;
  const back = tint(c, 0.86);
  for (const [z, open] of [
    [-d / 2 + t2 / 2, false],
    [d / 2 - t2 / 2, true],
  ] as const) {
    if (!open) {
      r.up(w - 0.08, wall, t2, back, 0, 0, z);
    } else {
      for (const e of [-1, 1]) r.up((w - door) / 2, wall, t2, cream, (e * (door + (w - door) / 2)) / 2, 0, z);
    }
    for (let i = 0; i < steps - 1; i++) {
      const h = (top - wall) / steps;
      const y0 = wall + h * i;
      const wide = w * (1 - (i + 1) / steps) - 0.02;
      if (!open || y0 + h > high * up) r.up(wide, h + 0.01, t2, open ? cream : back, 0, y0, z);
      else if (wide > door) {
        for (const e of [-1, 1])
          r.up((wide - door) / 2, h + 0.01, t2, cream, (e * (door + (wide - door) / 2)) / 2, y0, z);
      }
    }
    // A deep hem along the edge of the roof covers the steps.
    for (const e of [-1, 1])
      r.push()
        .move(0, top, z)
        .rz(-e * a)
        .box(l, 0.24, 0.09, open ? c : cream, (e * l) / 2, -0.1, 0)
        .pop();
  }
  // A pine tree on the back, which is what most people see of it.
  const pine = d / 2 + 0.012;
  r.up(0.12, 0.2 * up, 0.02, cream, 0, 0.28 * up, -pine);
  for (const [wide, y] of [
    [0.86, 0.46],
    [0.62, 0.72],
    [0.36, 0.98],
  ])
    r.up(wide, 0.2 * up, 0.02, cream, 0, y * up, -pine).up(
      wide * 0.62,
      0.1 * up,
      0.02,
      cream,
      0,
      (y + 0.18) * up,
      -pine - 0.002,
    );
  // Its flaps, tied back, a window with a patch, the ridge pole, and a flag.
  if (up > 0.5) {
    for (const e of [-1, 1])
      r.push()
        .move((e * door) / 2, 0, d / 2 + 0.05)
        .ry(e * 0.5)
        .up(0.12, wall * 1.1, 0.16, c, 0, 0.02, 0)
        .box(0.16, 0.06, 0.2, yellow, 0, wall * 0.62, 0)
        .pop();
  }
  r.box(0.07, 0.07, d + 0.4, WOOD, 0, top + 0.02, 0)
    .box(0.09, 0.09, 0.09, yellow, 0, top + 0.02, -d / 2 - 0.2)
    .box(0.09, 0.09, 0.09, yellow, 0, top + 0.02, d / 2 + 0.2);
  if (up > 0.5)
    r.up(0.03, 0.42, 0.03, STEEL, 0, top, d / 2 + 0.12)
      .push()
      .move(0, top + 0.33, d / 2 + 0.12)
      .ry(Math.sin(t * 3) * 0.2 + 0.4)
      .box(0.26, 0.17, 0.02, c, 0.14, 0, 0)
      .pop();
  for (const e of [-1, 1]) {
    for (const f of [-1, 1]) {
      if (up > 0.5)
        r.limb((e * w) / 2, wall, f * (d / 2 - 0.1), e * (w / 2 + 0.55), 0.03, f * (d / 2 + 0.35), 0.022, cream).up(
          0.06,
          0.12,
          0.06,
          ink,
          e * (w / 2 + 0.55),
          0,
          f * (d / 2 + 0.35),
        );
    }
  }
  // What has hit it, more and more of it, mostly on the back.
  for (let i = 0; i < hits; i++) {
    const k = [tint(WATER, 0.7), WATER, GLEAM][i % 3];
    const q = 0.2 + 0.16 * roll(i, 2);
    const u = roll(i, 7) - 0.5;
    const v = roll(i, 9);
    if (i % 4) {
      r.box(q, q, 0.02, k, u * (w - 0.7), 0.2 + v * (top * 0.62), -d / 2 - 0.032 - i * 0.002).box(
        q * 0.4,
        q * 1.5,
        0.016,
        k,
        u * (w - 0.7) + q * 0.2,
        0.1 + v * (top * 0.62),
        -d / 2 - 0.031 - i * 0.002,
      );
    } else {
      const e = i % 2 ? 1 : -1;
      r.push()
        .move(0, top, u * (d - 0.4))
        .rz(-e * a)
        .box(q * 1.2, 0.02, q * 1.2, k, e * (0.35 + v * (l - 0.7)), 0.012, 0)
        .pop();
    }
  }
  r.pop();
}
/** The same rolled up in its bag, about its middle. */
function bag(r: Rig, c: string) {
  for (let i = 0; i < 2; i++)
    r.push()
      .rx(i * Q)
      .box(0.78, 0.25, 0.25, c)
      .box(0.8, 0.19, 0.19, cream)
      .pop();
  for (const x of [-0.2, 0.2]) {
    for (let i = 0; i < 2; i++)
      r.push()
        .rx(i * Q)
        .box(0.06, 0.27, 0.27, HIDE, x, 0, 0)
        .pop();
  }
  r.limb(-0.2, 0.13, 0, 0.2, 0.13, 0, 0.03, HIDE)
    .box(0.24, 0.05, 0.05, HIDE, 0, 0.2, 0)
    .limb(-0.2, 0.13, 0, -0.1, 0.2, 0, 0.03, HIDE)
    .limb(0.2, 0.13, 0, 0.1, 0.2, 0, 0.03, HIDE);
  for (const [y, z] of [
    [0.04, 0.05],
    [-0.04, 0.02],
    [0.02, -0.05],
  ])
    r.box(0.98, 0.035, 0.035, STEEL, 0, y, z);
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

/** Where each puff of a cloud is, on a ball as wide as 1, with its size and how it is turned. */
const PUFFS = (() => {
  const out: { x: number; y: number; z: number; s: number; a: number }[] = [];
  const count = 130;
  for (let i = 0; i < count; i++) {
    const y = 1 - ((i + 0.5) * 2) / count;
    const w = Math.sqrt(1 - y * y);
    const a = i * 2.39996;
    const k = 0.86 + 0.16 * roll(i, 1);
    // What would be under the ground is left out.
    if (y * k * CLOUD.tall > -CLOUD.up - 0.2)
      out.push({
        x: Math.cos(a) * w * k,
        y: y * k,
        z: Math.sin(a) * w * k,
        s: 1.7 + 0.9 * roll(i, 4),
        a: roll(i, 5) * 6,
      });
  }
  return out;
})();
/**
 * From the foot of a cloud to its top, as shares of the way to white. Then darker, as it is nearly all lit by `haze`.
 */
const RISE = [1.14, 1.26, 1.38, 1.5, 1.62].map(k => (c: string) => tint(tint(c, k), 0.36));
const rise = (y: number) => RISE[Math.max(0, Math.min(4, Math.round((y + 0.5) * 3)))];
/**
 * The sheets a cloud is solid with: how far each is from its middle towards whoever looks, and its share of the cloud's
 * size.
 */
const SHEETS = [
  [0, 0.95],
  [0.45, 0.85],
  [0.78, 0.58],
] as const;
/** How far ahead anything can be made out from inside. */
const ARM = 1.45;
/**
 * Smoke from the middle of its cloud, `k` of its full size, for an eye at `ex`, `ey`, `ez` from there that looks by
 * `yaw` and `pitch`, seeing `wide` and `high` metres to each side at a metre off.
 * What is solid of it is always flat on to that eye, as boxes that meet at an angle would be drawn with a crease
 * between them, which makes rock of it. The rest is panes of it on `film`.
 */
export function smoke(
  r: Rig,
  film: Rig,
  c: string,
  k: number,
  t: number,
  ex: number,
  ey: number,
  ez: number,
  yaw: number,
  pitch: number,
  wide: number,
  high: number,
) {
  const w = CLOUD.wide * k;
  const h = CLOUD.tall * k;
  const within = (x: number, y: number, z: number) => (x * x + z * z) / (w * w) + (y * y) / (h * h) < 1;
  if (within(ex, ey, ez)) {
    // A wall of tiles at arm's length, wherever there is still smoke that far ahead.
    r.move(ex, ey, ez).ry(yaw).rx(pitch);
    const sy = Math.sin(yaw);
    const cy = Math.cos(yaw);
    const sp = Math.sin(pitch);
    const cp = Math.cos(pitch);
    const W = (wide * ARM * 1.15) / 6;
    const H = (high * ARM * 1.15) / 4;
    for (let i = -6; i <= 6; i++) {
      for (let j = -4; j <= 4; j++) {
        const x = i * W;
        const y = j * H;
        const up = y * cp + ARM * sp;
        const back = y * sp - ARM * cp;
        if (within(ex + x * cy + back * sy, ey + up, ez - x * sy + back * cy))
          r.box(W * 1.04, H * 1.04, 0.02, RISE[2](c), x, y, -ARM);
      }
    }
    for (let i = 0; i < 26; i++) {
      const y = 1 - (i + 0.5) / 13;
      const q = Math.sqrt(1 - y * y);
      const a = i * 2.39996 + t * 0.12;
      const d = 0.75 + 0.6 * roll(i, 7);
      film
        .push()
        .move(ex + Math.cos(a) * q * d, ey + y * d, ez + Math.sin(a) * q * d)
        .ry(Math.atan2(-Math.cos(a), -Math.sin(a)) + Math.PI)
        .rx(-Math.asin(y))
        .rz(Math.sin(t * 0.4 + i) * 0.09)
        .box(d * 1.3, d * 1.05, 0.02, RISE[i % 5](c))
        .pop();
    }
    return;
  }
  const away = Math.hypot(ex, ey, ez);
  const x = ex / away;
  const y = ey / away;
  const z = ez / away;
  const turn = Math.atan2(ex, ez);
  const lean = Math.asin(y);
  const deep = 1 / Math.sqrt((x * x + z * z) / (w * w) + (y * y) / (h * h));
  const tall = Math.hypot(h * Math.cos(lean), w * y);
  for (const [f, size] of SHEETS) {
    r.push()
      .move(x * deep * f, y * deep * f, z * deep * f)
      .ry(turn)
      .rx(-lean);
    // As round as steps can be.
    for (let i = 0; i < 5; i++) {
      const a = 0.22 + i * 0.28;
      r.box(2 * w * size * Math.cos(a), 2 * tall * size * Math.sin(a), 0.02, RISE[2](c), 0, 0, i * 0.004);
    }
    r.pop();
  }
  // All of them near enough upright, as the clouds in the sky are.
  for (const p of PUFFS) {
    // None is seen on its far side.
    if (p.x * x + p.y * y + p.z * z < -0.25) continue;
    const s = p.s * (0.35 + 0.65 * k);
    film
      .push()
      .move(
        p.x * w + Math.sin(t * 0.7 + p.a) * 0.18,
        p.y * h + Math.sin(t * 0.9 + p.a * 2) * 0.14,
        p.z * w + Math.cos(t * 0.6 + p.a) * 0.18,
      )
      .ry(turn + Math.PI)
      .rx(lean)
      .rz(Math.sin(t * 0.5 + p.a) * 0.09)
      .box(s, s * 0.8, 0.02, rise(p.y)(c))
      .pop();
  }
}
/** What smoke is lit by: much the same from every side, and as bright as the hour is. */
export function haze(w: World | null): readonly [number, number, number, number] {
  const [sky, sun] = w?.heavens?.light ?? NOON;
  const k = (5 * (sky + sun / 2)) / (NOON[0] + NOON[1] / 2);
  return [k, k, k, 0.6];
}
const NOON = [1.95, 3.7] as const;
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
