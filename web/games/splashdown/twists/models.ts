// The day's surprises, out of boxes: falling stars, the runaway parade's balloons, and the crown of whoever is wanted.
import type { Rig } from '../../../kit/three/rig.ts';
import { C } from '../../../engine/look.ts';
import { GOLD } from '../screen/look.ts';
import type { Balloon } from './sky.ts';

const { ink, cream, yellow } = C;

// ---- Falling stars
/** Lit from within. */
export const GLOW = [0.42, 0.3, 0.14, 1] as const;
const HOT = ['#fff7d0', '#ffd75a', '#ffa03c', '#ff6a3c'];
const ROCK = '#4b4052';
export const EMBER = '#ff8a3c';
/** One on its way, its middle at the rig, which is turned so that it has come from +y. `n` tells one from another. */
export function star(r: Rig, t: number, n: number) {
  for (let i = 1; i < 18; i++) {
    const u = i / 18;
    const wag = Math.sin(t * 9 + i * 1.7 + n) * 0.35 * u;
    const k = 1.9 * (1 - u) + 0.15;
    r.push()
      .move(wag, i * 1.45, Math.cos(t * 8 + i * 2.1) * 0.35 * u)
      .ry(i + t * 3)
      .box(k, 1.3, k, HOT[Math.min(3, Math.floor(u * 4.6))])
      .pop();
  }
  r.push()
    .rx(t * 5)
    .ry(t * 4 + n);
  for (let i = 0; i < 3; i++)
    r.box(1.7, 1.7, 1.7, HOT[i & 1])
      .rx(0.8)
      .rz(0.7);
  r.pop();
}
/** Where one is about to land: a ring on the ground, `u` going from 0 to 1 as it closes in from `reach` metres out. */
export function warning(r: Rig, u: number, reach: number, t: number) {
  const d = reach * (1 - 0.72 * u);
  for (let i = 0; i < 16; i++)
    r.push()
      .ry((i * Math.PI) / 8 + t * 0.6)
      .move(d, 0.05, 0)
      .box(0.22, 0.06, 0.9 * (1 - 0.5 * u), i & 1 ? '#fff0b0' : EMBER)
      .pop();
}
/**
 * What it leaves: thrown up rock round a piece of star that still glows, all low enough to walk over. The glow is
 * `glowing`'s.
 */
export function crater(r: Rig, n: number) {
  for (let i = 0; i < 11; i++) {
    const k = 0.5 + ((i * 7 + n) % 5) * 0.11;
    r.push()
      .ry(i * 0.571 + n)
      .move(2.7 + ((i * 3 + n) % 4) * 0.12, 0.06, 0)
      .rz(0.35)
      .ry(i)
      .box(k, 0.3, k * 1.3, i % 3 ? ROCK : '#665669')
      .pop();
  }
  r.up(3.4, 0.05, 3.4, '#584a55')
    .push()
    .ry(Math.PI / 4)
    .up(3.4, 0.04, 3.4, '#584a55')
    .pop();
}
export function glowing(r: Rig, t: number, n: number) {
  const k = 1 + Math.sin(t * 2.2 + n) * 0.06;
  r.push().move(0, 0.42, 0).ry(n).scale(k).rx(0.6);
  for (let i = 0; i < 3; i++)
    r.box(0.62, 0.62, 0.62, HOT[1 + (i & 1)])
      .rx(0.8)
      .rz(0.7);
  r.pop();
  // Sparks go up from it.
  for (let i = 0; i < 6; i++) {
    const u = (i / 6 + t * 0.22) % 1;
    r.push()
      .move(Math.sin(i * 2.6 + t) * 0.5, 0.6 + u * 3.4, Math.cos(i * 1.9 + t) * 0.5)
      .ry(t * 3)
      .box(0.13 * (1 - u), 0.13 * (1 - u), 0.13 * (1 - u), HOT[i % 3])
      .pop();
  }
}

// ---- Most Wanted
/** Over the head of whoever stands at the rig, to be seen from a long way off. */
export function crown(r: Rig, t: number) {
  r.push()
    .move(0, 2.32 + Math.sin(t * 2.4) * 0.05, 0)
    .ry(t * 1.4);
  for (let i = 0; i < 4; i++) {
    r.push()
      .ry((i * Math.PI) / 2)
      .up(0.52, 0.17, 0.07, GOLD, 0, 0, -0.23);
    for (const x of [-0.2, 0, 0.2]) r.up(0.1, x ? 0.13 : 0.2, 0.07, GOLD, x, 0.17, -0.23);
    r.box(0.09, 0.09, 0.03, i & 1 ? '#e8465a' : '#3aa7e0', 0, 0.085, -0.28).pop();
  }
  r.pop();
}

// ---- The runaway parade
/** Blown up: a box with every edge stepped in. */
const blob = (r: Rig, w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0) =>
  r
    .box(w * 0.78, h, d * 0.78, c, x, y, z)
    .box(w, h * 0.78, d * 0.78, c, x, y, z)
    .box(w * 0.78, h * 0.78, d, c, x, y, z);
const eyes = (r: Rig, x: number, y: number, z: number, k = 0.7) => {
  for (const s of [-1, 1])
    r.box(k, k * 1.25, 0.2, '#fff', s * x, y, z).box(k * 0.5, k * 0.7, 0.24, ink, s * x * 0.92, y - k * 0.08, z - 0.03);
};
/** Each looks along -z, its middle at the rig, inside sky.ts SIZE as near as it can. */
const SHAPES: Record<Balloon, (r: Rig, t: number) => void> = {
  bison(r, t) {
    const HIDE = '#94592f';
    const MANE = '#5d3620';
    const DARK = '#3b2318';
    blob(r, 4.3, 4.4, 5, HIDE, 0, 0, 2);
    blob(r, 4.9, 5.4, 4.2, MANE, 0, 0.55, -0.9);
    blob(r, 3.3, 3.4, 2.8, MANE, 0, -0.2, -3.6);
    blob(r, 2.1, 1.5, 1.3, DARK, 0, -1, -5);
    r.box(0.4, 0.3, 0.2, ink, -0.5, -0.8, -5.65).box(0.4, 0.3, 0.2, ink, 0.5, -0.8, -5.65);
    r.box(1.5, 1.5, 1.1, DARK, 0, -2.3, -4);
    for (const s of [-1, 1]) {
      r.box(1.2, 0.6, 0.6, cream, s * 2, 0.9, -3.7).box(0.55, 1.2, 0.55, cream, s * 2.6, 1.5, -3.7);
      for (const z of [-1.2, 3.2]) blob(r, 1.4, 2, 1.4, z < 0 ? MANE : HIDE, s * 1.3, -2.7, z);
    }
    eyes(r, 1, 0.3, -5);
    r.box(4.42, 3.5, 0.9, yellow, 0, 0, 2.4).box(3.5, 4.5, 0.9, yellow, 0, 0, 2.4);
    r.push()
      .move(0, 1, 4.4)
      .rx(-0.7 + Math.sin(t * 1.6) * 0.2)
      .box(0.35, 2, 0.35, HIDE, 0, -0.9, 0)
      .box(0.6, 0.7, 0.6, MANE, 0, -2, 0)
      .pop();
  },
  trout(r, t) {
    const BACK = '#4f8a62';
    const PINK = '#f07c86';
    const BELLY = '#f3ead0';
    const FIN = '#e8923e';
    blob(r, 3.1, 4.1, 6.6, BACK, 0, 0.3, -0.7);
    blob(r, 2.7, 3, 7, BELLY, 0, -0.7, -0.7);
    for (const s of [-1, 1]) {
      r.box(0.12, 0.7, 5, PINK, s * 1.56, 0.1, -0.8);
      for (let i = 0; i < 7; i++)
        r.box(0.1, 0.36, 0.36, '#2f5a40', s * (i & 1 ? 1.57 : 1.5), 0.85 + ((i * 5) % 3) * 0.4, -2.4 + i * 0.72);
      r.push()
        .move(s * 1.5, -0.8, -2)
        .rz(s * (0.7 + Math.sin(t * 2) * 0.15))
        .box(1.6, 0.25, 1.2, FIN, s * 0.8, 0, 0.3)
        .pop();
    }
    r.push().move(0, 2.3, 0).rx(-0.3).box(0.3, 1.2, 2.4, FIN).pop();
    r.push()
      .move(0, 0.1, 2.4)
      .ry(Math.sin(t * 2.3) * 0.28);
    blob(r, 1.9, 2.6, 2.2, BACK, 0, 0, 0.5);
    r.move(0, 0, 1.4).ry(Math.sin(t * 2.3 - 0.8) * 0.3);
    for (const s of [-1, 1])
      r.push()
        .rx(s * 0.5)
        .box(0.35, 2.4, 1.3, FIN, 0, s * 1.1, 0.7)
        .pop();
    r.pop();
    for (const s of [-1, 1])
      r.box(0.16, 0.95, 0.95, '#fff', s * 1.5, 0.8, -3).box(0.2, 0.5, 0.5, ink, s * 1.52, 0.8, -3.05);
    r.box(1.5, 0.3, 0.3, '#b84a55', 0, -0.4, -4.1);
  },
  duck(r, t) {
    const DUCK = '#ffd23a';
    const DEEP = '#f2b51e';
    const BEAK = '#ff8a2b';
    blob(r, 5, 3.7, 6.8, DUCK, 0, -1, 0.5);
    blob(r, 3.4, 3.3, 3.4, DUCK, 0, 1.6, -1.9);
    r.box(2, 0.55, 1.5, BEAK, 0, 1.2, -4.1).box(1.5, 0.4, 1.1, '#e06f1a', 0, 0.8, -3.9);
    r.push().move(0, 0.4, 3.7).rx(-0.7);
    blob(r, 2.2, 1.2, 2.2, DEEP);
    r.pop();
    for (const s of [-1, 1]) {
      r.push()
        .move(s * 2.4, -0.6, 0.8)
        .rz(s * (0.1 + Math.sin(t * 2.6) * 0.12));
      blob(r, 0.9, 2.2, 3.6, DEEP);
      r.pop();
    }
    eyes(r, 0.95, 2, -3.55, 0.6);
    blob(r, 2.6, 0.9, 2.6, '#fff', 0, 3.5, -1.8);
    r.box(2.7, 0.35, 2.7, '#3a7bd5', 0, 3.15, -1.8).box(0.3, 1.2, 0.12, '#3a7bd5', 0.6, 2.7, -0.4);
  },
  bear(r, t) {
    const FUR = '#8b5a36';
    const PALE = '#d9b286';
    const FELT = '#c9a25e';
    r.move(0, -0.7, 0.4);
    blob(r, 4.5, 4.6, 4.2, FUR, 0, -0.3, 0.4);
    blob(r, 3.1, 3.2, 1.2, PALE, 0, -0.4, -1.5);
    blob(r, 3.5, 3, 3, FUR, 0, 2.5, -0.5);
    blob(r, 1.7, 1.2, 1.2, PALE, 0, 2, -2);
    r.box(0.7, 0.45, 0.3, ink, 0, 2.35, -2.6);
    eyes(r, 0.8, 2.9, -2, 0.45);
    for (const s of [-1, 1]) {
      blob(r, 1.1, 1.1, 0.7, FUR, s * 1.6, 3.6, -0.1);
      blob(r, 1.6, 1.6, 2.6, FUR, s * 1.5, -2.2, -1.7);
      blob(r, 1.2, 1.2, 0.5, PALE, s * 1.5, -2.2, -3);
    }
    r.push().move(-2.2, 0.9, -0.3).rz(-0.5);
    blob(r, 1.2, 2.6, 1.3, FUR, 0, -0.9, -0.4);
    r.pop();
    // Waving to whoever looks up.
    r.push()
      .move(2.2, 1.1, -0.3)
      .rz(-2.3 + Math.sin(t * 3) * 0.3);
    blob(r, 1.2, 2.8, 1.3, FUR, 0, -1.2, 0);
    r.pop();
    r.box(4.6, 0.28, 4.6, FELT, 0, 4, -0.5);
    blob(r, 2.5, 1.3, 2.5, FELT, 0, 4.7, -0.5);
    r.box(2.56, 0.35, 2.56, '#5b3a22', 0, 4.3, -0.5);
    r.box(1.1, 0.5, 0.3, '#e8465a', 0, 0.9, -2.2);
  },
  hotdog(r) {
    const BUN = '#e6aa5c';
    const CRUMB = '#f7d79b';
    const DOG = '#d1492f';
    for (const s of [-1, 1]) {
      r.push()
        .move(s * 1.35, -0.4, 0)
        .rz(s * 0.25);
      blob(r, 1.9, 2.8, 7, BUN);
      r.box(0.3, 2.2, 5.2, CRUMB, -s * 0.85, 0.2, 0).pop();
    }
    r.box(2.6, 0.9, 5.4, BUN, 0, -1.4, 0);
    blob(r, 2.3, 2.5, 10.4, DOG, 0, 0.9, 0);
    blob(r, 1.5, 1.6, 11.2, '#b93a24', 0, 0.9, 0);
    // Mustard, run down both its sides.
    for (let i = 0; i < 9; i++)
      r.push()
        .move(0, 2.18, -3.6 + i * 0.9)
        .ry(i & 1 ? 0.8 : -0.8)
        .box(1.9, 0.3, 0.45, yellow)
        .pop()
        .box(0.2, 0.9 - ((i * 3) % 4) * 0.18, 0.4, yellow, i & 1 ? 1.16 : -1.16, 1.55, -3.6 + i * 0.9);
    // On a stick, with a flag, as at the fair.
    r.box(0.16, 2.6, 0.16, cream, 0, 2.7, 3)
      .box(0.08, 0.9, 1.5, '#3aa7e0', 0, 3.5, 3.8)
      .box(0.1, 0.4, 0.4, '#fff', 0, 3.5, 3.8);
  },
  beaver(r, t) {
    const FUR = '#a2683b';
    const PALE = '#d8a877';
    const TAIL = '#4b382c';
    blob(r, 3.9, 3.9, 5, FUR, 0, -0.2, 0.7);
    blob(r, 2.9, 2.6, 4.6, PALE, 0, -0.9, 0.3);
    blob(r, 3.2, 2.9, 2.9, FUR, 0, 1.1, -2.6);
    blob(r, 1.9, 1.2, 1, PALE, 0, 0.6, -4.1);
    r.box(0.8, 0.5, 0.3, ink, 0, 1.1, -4.6);
    r.box(0.45, 0.8, 0.25, '#fff', -0.25, -0.2, -4.4).box(0.45, 0.8, 0.25, '#fff', 0.25, -0.2, -4.4);
    eyes(r, 0.95, 1.7, -4, 0.5);
    for (const s of [-1, 1]) {
      blob(r, 0.8, 0.8, 0.5, FUR, s * 1.3, 2.5, -2.1);
      blob(r, 1.2, 0.9, 1.9, TAIL, s * 1.2, -2.2, -0.6);
      blob(r, 0.9, 1.7, 0.9, FUR, s * 1.6, -0.9, -2.4);
    }
    r.push()
      .move(0, -1.6, -3.4)
      .rz(Math.PI / 2)
      .box(0.8, 4.2, 0.8, '#b98a55')
      .box(0.6, 4.3, 0.6, '#e8cfa0')
      .pop();
    r.push()
      .move(0, -0.6, 2.9)
      .rx(-0.15 + Math.sin(t * 2.2) * 0.22)
      .box(2.8, 0.5, 3.4, TAIL, 0, 0, 1.6);
    for (let i = -1; i <= 1; i++)
      r.box(2.6, 0.06, 0.14, '#6d5442', 0, 0.27, 1.6 + i).box(0.14, 0.07, 3.1, '#6d5442', i * 0.8, 0.27, 1.6);
    r.pop();
  },
};
const FLAGS = ['#e8465a', yellow, '#3aa7e0', '#4fbf4a'];
/** How far under its middle a balloon's prize hangs. */
export const UNDER = 6.6;
/** One of the parade's, its middle at the rig. `full` is 1 blown up tight and less as the air goes out of it. */
export function balloon(r: Rig, kind: Balloon, t: number, full: number, ropes = true) {
  r.push()
    .rz((1 - full) * 0.5)
    .scale(0.82 + 0.18 * full);
  SHAPES[kind](r, t);
  r.pop();
  if (!ropes) return;
  for (let i = 0; i < 4; i++) {
    const x = i & 1 ? 1.6 : -1.6;
    const z = i & 2 ? 2 : -2;
    r.limb(x, -2.6, z, x * 0.38, -UNDER + 1.3, z * 0.3, 0.07, cream);
    // Two that got away trail behind, with pennants.
    const s = Math.sin(t * 1.3 + i) * 0.7;
    if (i & 2) {
      r.limb(x * 1.1, -1.6, z * 1.9, x * 1.5 + s, -5.5, z * 3.4, 0.07, cream);
      for (let n = 0; n < 4; n++) {
        const u = 0.25 + n * 0.22;
        r.push()
          .move(x * (1.1 + 0.4 * u) + s * u, -1.6 - 3.9 * u, z * (1.9 + 1.5 * u))
          .ry(t + n)
          .box(0.05, 0.55, 0.7, FLAGS[(n + i) % 4], 0, -0.1, 0.35)
          .pop();
      }
    }
  }
}
