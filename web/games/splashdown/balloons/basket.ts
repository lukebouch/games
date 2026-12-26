// Everything of a balloon under its cloth, out of boxes: the basket, its burner and flame, its bottles of gas, its
// ropes, and whoever odd is along for the ride. Each is drawn at the middle of the basket's floor, in the same wicker
// as the baskets at the balloon meet.
import type { Rig } from '../../../kit/three/rig.ts';
import type { GUESTS } from './designs.ts';
import { BASKET } from './shape.ts';

const WICKER = '#b98548';
const WICKER2 = '#a06f38';
const DARK = '#7d5529';
const LEATHER = '#5f3b22';
const STEEL = '#b9c4cc';
const IRON = '#5b6670';
const ROPE = '#e8d5a8';
const SACK = '#d3b67e';
const WHITE = '#fffdf6';
const INK = '#26282f';
const GOLD = '#ffc93c';
const RED = '#e2413a';
const ORANGE = '#f58a2c';
const both = [-1, 1] as const;
const { half: H, high, floor } = BASKET;
/** How high the burner's frame is, and where the cloth's mouth is and how wide. */
const FRAME = 2.42;
const MOUTH = 5.65;
const LIP = 1.12;

/** What of it is drawn: 0 is near, 1 further off and 2 far away. */
export type Far = 0 | 1 | 2;
export function basket(r: Rig, far: Far, gas: number, trim: string) {
  r.box(H * 2, 0.16, H * 2, DARK, 0, 0.08, 0);
  const tall = high - 0.12;
  if (far) {
    for (const s of both)
      r.box(H * 2, tall, 0.14, WICKER, 0, tall / 2, s * (H - 0.07)).box(
        0.14,
        tall,
        H * 2 - 0.28,
        WICKER,
        s * (H - 0.07),
        tall / 2,
        0,
      );
  } else {
    // Woven: rows that stand a little proud of each other, turn about.
    const n = 7;
    const h = (tall - 0.1) / n;
    for (let i = 0; i < n; i++) {
      const c = i % 2 ? WICKER : WICKER2;
      const q = i % 2 ? 0 : 0.035;
      const y = 0.1 + (i + 0.5) * h;
      for (const s of both)
        r.box(H * 2 + q, h, 0.12, c, 0, y, s * (H - 0.06)).box(
          0.12,
          h,
          H * 2 - 0.24,
          i % 2 ? WICKER2 : WICKER,
          s * (H - 0.06 + q / 2),
          y,
          0,
        );
    }
    for (const s of both) {
      for (const u of [-0.55, 0, 0.55])
        r.box(0.07, tall, 0.05, DARK, u, tall / 2, s * (H + 0.005)).box(
          0.05,
          tall,
          0.07,
          DARK,
          s * (H + 0.005),
          tall / 2,
          u,
        );
    }
  }
  // A padded rim, in the balloon's own colour at the corners.
  for (const s of both)
    r.box(H * 2 + 0.1, 0.16, 0.2, LEATHER, 0, high - 0.06, s * (H - 0.06)).box(
      0.2,
      0.16,
      H * 2 - 0.2,
      LEATHER,
      s * (H - 0.06),
      high - 0.06,
      0,
    );
  for (const x of both) {
    for (const z of both) {
      r.box(0.26, 0.2, 0.26, trim, x * (H - 0.06), high - 0.05, z * (H - 0.06));
      r.box(0.09, FRAME - high, 0.09, LEATHER, x * (H - 0.1), (FRAME + high) / 2, z * (H - 0.1));
    }
  }
  if (far < 2) {
    // Two bottles, strapped in the back corners, with how full they are to be seen on the outside of the basket as
    // well.
    for (const s of both) {
      r.box(0.34, 0.86, 0.34, STEEL, s * 0.82, floor + 0.43, 0.82)
        .box(0.2, 0.1, 0.2, IRON, s * 0.82, floor + 0.91, 0.82)
        .box(0.36, 0.06, 0.36, LEATHER, s * 0.82, floor + 0.6, 0.82);
    }
    const c = gas > 0.5 ? '#6cc04a' : gas > 0.2 ? GOLD : RED;
    for (const s of both) {
      r.box(0.09, 0.72, 0.03, INK, 0.3 * s, 0.56, s * (H + 0.045));
      if (gas > 0) r.box(0.055, 0.66 * gas, 0.035, c, 0.3 * s, 0.23 + 0.33 * gas, s * (H + 0.05));
    }
    // Bags of sand, over the side.
    for (const s of both) {
      for (const u of [-0.72, 0.72]) {
        r.box(0.03, 0.34, 0.03, ROPE, s * (H + 0.07), high - 0.2, u).box(0.2, 0.3, 0.28, SACK, s * (H + 0.13), 0.62, u);
        if (!far)
          r.box(0.14, 0.07, 0.18, '#b89a63', s * (H + 0.13), 0.8, u).box(
            0.03,
            0.06,
            0.16,
            trim,
            s * (H + 0.24),
            0.62,
            u,
          );
      }
    }
  }
}
/**
 * The burner on its frame, and the ropes up to the cloth, which leans with the basket. `lit` is how hard it burns, 0 to
 * 1, and `t` runs on.
 */
export function burner(r: Rig, far: Far, lit: number, pilot: boolean, t: number, glow: (on: boolean) => void) {
  const W = H - 0.1;
  for (const s of both)
    r.box(W * 2 + 0.1, 0.08, 0.08, IRON, 0, FRAME, s * W).box(0.08, 0.08, W * 2, IRON, s * W, FRAME, 0);
  if (far < 2) {
    r.box(W * 2, 0.06, 0.08, IRON, 0, FRAME, 0);
    for (const s of both) {
      r.box(0.3, 0.34, 0.3, STEEL, s * 0.24, FRAME + 0.16, 0).box(0.38, 0.05, 0.38, IRON, s * 0.24, FRAME + 0.34, 0);
      if (!far)
        r.box(0.05, 0.05, 0.5, GOLD, s * 0.24, FRAME - 0.09, 0.1).box(
          0.04,
          0.4,
          0.04,
          RED,
          s * 0.24,
          FRAME - 0.26,
          0.32,
        );
    }
  }
  for (const x of both) {
    for (const z of both) {
      r.limb(x * W, FRAME, z * W, x * LIP * 0.75, MOUTH, z * LIP * 0.75, far ? 0.06 : 0.04, ROPE);
      if (!far)
        r.limb(x * W, FRAME, z * W, x * LIP, MOUTH, 0, 0.03, ROPE).limb(
          x * W,
          FRAME,
          z * W,
          0,
          MOUTH,
          z * LIP,
          0.03,
          ROPE,
        );
    }
  }
  // A skirt that keeps the wind off the flame.
  if (lit <= 0.02 && !pilot) return;
  glow(true);
  for (const s of both) {
    const x = s * 0.24;
    const k = 0.86 + 0.14 * Math.sin(t * 41 + s) * Math.sin(t * 23);
    const h = lit * 2.9 * k;
    if (lit > 0.02) {
      r.box(0.34, h * 0.42, 0.34, ORANGE, x, FRAME + 0.36 + h * 0.21, 0)
        .box(0.25, h * 0.4, 0.25, GOLD, x + 0.03 * Math.sin(t * 31), FRAME + 0.36 + h * 0.5, 0)
        .box(0.13, h * 0.34, 0.13, '#fff3b8', x + 0.05 * Math.sin(t * 37 + 1), FRAME + 0.36 + h * 0.8, 0)
        .box(0.3, 0.16, 0.3, '#6fb7ff', x, FRAME + 0.44, 0);
    } else {
      r.box(0.07, 0.13 + 0.03 * Math.sin(t * 17 + s), 0.07, '#7fc4ff', x, FRAME + 0.42, 0);
    }
  }
  glow(false);
}
/** Its ropes to four pegs while it is tied down, or what is left of them hanging from it, `long` of it. */
export function tethers(r: Rig, tied: boolean, long: number, trim: string, at: (x: number, z: number) => number) {
  for (const x of both) {
    for (const z of both) {
      if (tied) {
        const g = at(x * 2.3, z * 2.3);
        r.limb(x * (H - 0.02), high - 0.05, z * (H - 0.02), x * 2.3, g + 0.18, z * 2.3, 0.05, ROPE);
        r.push()
          .move(x * 2.3, g + 0.14, z * 2.3)
          .rz(-x * 0.3)
          .rx(z * 0.3)
          .box(0.12, 0.46, 0.12, trim)
          .box(0.17, 0.09, 0.17, WHITE, 0, 0.17, 0)
          .pop();
      } else if (long > 0.3)
        r.box(
          0.045,
          Math.min(1.3, long),
          0.045,
          ROPE,
          x * (H + 0.06),
          high - 0.1 - Math.min(1.3, long) / 2,
          z * (H + 0.06),
        );
    }
  }
}
/** Something that streams out along `x`, `z`, the wind it feels, from where the rig is: it hangs when there is none. */
export function streamer(r: Rig, x: number, z: number, long: number, wide: number, c: string, t: number, bits = 4) {
  const v = Math.sqrt(x * x + z * z);
  const out = Math.min(1, v / 2.2);
  const hang = 1.45 * (1 - out) + 0.06;
  const l = long / bits;
  r.push().ry(v > 0.02 ? Math.atan2(-x, -z) : 0);
  for (let i = 0; i < bits; i++) {
    r.rx((i ? 0 : -hang) + Math.sin(t * (5 + v) - i * 1.1) * 0.13 * (0.25 + out));
    r.box(wide * (1 - (i / bits) * 0.55), 0.03, l * 1.04, c, 0, 0, -l / 2).move(0, 0, -l);
  }
  r.pop();
}

type Guest = Exclude<(typeof GUESTS)[number], ''>;
/**
 * Whoever is along, in the back of the basket, looking about. `t` runs on, `n` is which balloon it is, so that no two
 * do the same, and `low` is how far it has made itself small, 0 to 1, for people who want to see out.
 */
export function guest(r: Rig, who: Guest, t: number, n: number, low: number) {
  const look = Math.sin(t * 0.37 + n * 2) * 0.9 + Math.sin(t * 0.13 + n) * 0.5;
  const nod = Math.sin(t * 0.61 + n) * 0.12;
  r.push().move(0, floor, 0.62);
  if (who === 'goose') r.move(0, high - floor + 0.02, 0.44);
  r.scale(1 - 0.42 * low);
  if (who === 'sheep') {
    // Sitting up, all wool.
    r.up(0.46, 0.78, 0.42, '#e9e2d0', 0, 0.2);
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4;
      const y = 0.24 + (i % 5) * 0.16;
      r.box(0.21, 0.19, 0.21, i % 3 ? '#f7f2e6' : '#ded5bf', Math.sin(a) * 0.23, y, Math.cos(a) * 0.2);
    }
    for (const s of both) r.up(0.1, 0.22, 0.1, INK, s * 0.14, 0).box(0.1, 0.3, 0.1, INK, s * 0.2, 0.7, -0.26);
    r.move(0, 1.12, -0.06)
      .ry(look)
      .rx(nod)
      .box(0.26, 0.28, 0.32, INK, 0, 0, -0.1)
      .box(0.22, 0.16, 0.1, '#3d3f47', 0, -0.07, -0.28)
      .box(0.32, 0.14, 0.26, '#f7f2e6', 0, 0.18, 0)
      .box(0.2, 0.1, 0.18, '#ded5bf', 0.02, 0.26, -0.02);
    for (const s of both)
      r.box(0.15, 0.06, 0.1, INK, s * 0.2, 0.06, 0)
        .box(0.09, 0.09, 0.03, '#9fd4ea', s * 0.075, 0.05, -0.265)
        .box(0.035, 0.05, 0.035, INK, s * 0.075, 0.045, -0.27);
    // Goggles. She has done this before.
    r.box(0.275, 0.045, 0.335, LEATHER, 0, 0.05, -0.095);
  } else if (who === 'gnome') {
    r.move(0, 0.5, 0).up(0.42, 0.5, 0.34, '#3a7bd5').up(0.44, 0.07, 0.36, LEATHER, 0, 0.12);
    for (const s of both) r.box(0.12, 0.36, 0.14, '#3a7bd5', s * 0.27, 0.3, -0.04);
    r.move(0, 0.66, 0)
      .ry(look)
      .box(0.32, 0.28, 0.3, '#f0b98d')
      .box(0.34, 0.34, 0.14, WHITE, 0, -0.15, -0.14)
      .box(0.1, 0.09, 0.1, '#e08a6a', 0, 0, -0.18);
    for (const s of both) r.box(0.05, 0.05, 0.02, INK, s * 0.08, 0.06, -0.155);
    r.up(0.38, 0.14, 0.36, RED, 0, 0.12)
      .up(0.28, 0.16, 0.26, RED, 0, 0.26, 0.02)
      .up(0.16, 0.18, 0.16, RED, 0, 0.42, 0.05);
  } else if (who === 'goose') {
    // On the rim, thinking of flying, and thinking better of it.
    const f = Math.max(0, Math.sin(t * 0.7 + n)) ** 8;
    r.ry(look * 0.5)
      .up(0.34, 0.32, 0.6, WHITE, 0, 0.12)
      .up(0.2, 0.16, 0.2, '#e9e4d6', 0, 0.22, 0.36);
    for (const s of both)
      r.push()
        .move(s * 0.18, 0.36, 0.04)
        .rz(s * f * 1.5)
        .box(0.06 + f * 0.5, 0.24 - f * 0.18, 0.46, '#e9e4d6', s * (0.02 + f * 0.24), 0, 0)
        .pop()
        .up(0.05, 0.13, 0.05, ORANGE, s * 0.08, 0);
    r.move(0, 0.4, -0.26)
      .rx(nod)
      .up(0.13, 0.42, 0.13, WHITE)
      .move(0, 0.48, -0.03)
      .ry(look)
      .box(0.18, 0.17, 0.22, WHITE)
      .box(0.1, 0.07, 0.15, ORANGE, 0, -0.02, -0.17);
    for (const s of both) r.box(0.02, 0.04, 0.04, INK, s * 0.095, 0.03, -0.04);
  } else if (who === 'scarecrow') {
    r.box(0.08, 1.5, 0.08, DARK, 0, 0.75)
      .box(1.36, 0.07, 0.07, DARK, 0, 1.12)
      .up(0.44, 0.6, 0.26, '#6a86c9', 0, 0.62)
      .box(0.12, 0.12, 0.02, GOLD, 0.1, 0.95, -0.14);
    for (const s of both) r.box(0.42, 0.15, 0.17, '#6a86c9', s * 0.42, 1.12).box(0.14, 0.1, 0.12, GOLD, s * 0.68, 1.12);
    r.move(0, 1.5, 0)
      .ry(look * 0.4)
      .rz(nod)
      .box(0.32, 0.32, 0.3, SACK)
      .box(0.2, 0.03, 0.02, INK, 0, -0.08, -0.155)
      .box(0.06, 0.06, 0.1, ORANGE, 0, 0, -0.18);
    for (const s of both) r.box(0.06, 0.06, 0.02, INK, s * 0.08, 0.06, -0.155);
    r.box(0.62, 0.05, 0.6, DARK, 0, 0.18).up(0.34, 0.2, 0.32, DARK, 0, 0.2).box(0.36, 0.05, 0.34, RED, 0, 0.23);
  } else {
    r.up(0.4, 0.62, 0.36, '#8b8f98', 0, 0.42).up(0.26, 0.4, 0.05, '#c9ccd2', 0, 0.48, -0.17);
    for (let i = 0; i < 4; i++) r.box(0.16, 0.16, 0.16, i % 2 ? INK : '#8b8f98', 0.2 + i * 0.06, 0.5 + i * 0.13, 0.2);
    r.move(0, 1.18, -0.02)
      .ry(look)
      .rx(nod)
      .box(0.38, 0.28, 0.3, '#9a9ea7')
      .box(0.4, 0.1, 0.24, INK, 0, 0.02, -0.05)
      .box(0.16, 0.12, 0.14, WHITE, 0, -0.06, -0.19)
      .box(0.06, 0.05, 0.05, INK, 0, -0.03, -0.27);
    for (const s of both)
      r.box(0.05, 0.05, 0.02, WHITE, s * 0.1, 0.02, -0.175).up(0.1, 0.12, 0.06, '#8b8f98', s * 0.14, 0.13);
    // Its paws are on the rim. It would like to know what the red handle does.
    for (const s of both) r.box(0.07, 0.07, 0.2, INK, s * 0.16, -0.16, -0.24);
  }
  r.pop();
}
/** A child's balloon on its string, let go to see which way it goes. */
export function toy(r: Rig, c: string, t: number) {
  r.rz(Math.sin(t * 1.7) * 0.08)
    .box(0.36, 0.4, 0.36, c)
    .box(0.24, 0.5, 0.24, c, 0, -0.01)
    .box(0.42, 0.24, 0.24, c, 0, 0.03)
    .box(0.24, 0.24, 0.42, c, 0, 0.03)
    .box(0.08, 0.06, 0.08, c, 0, -0.27)
    .box(0.1, 0.1, 0.03, WHITE, 0.09, 0.1, -0.2)
    .box(0.02, 0.8, 0.02, ROPE, 0, -0.7);
}
