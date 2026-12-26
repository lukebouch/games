// What of the rides moves, in boxes: what runs along a zip line, the cable cars and their pylons, a cannon's barrel,
// what bounces, and water going up.
import type { Rig } from '../../../kit/three/rig.ts';
import type { Light } from '../../../kit/three/boxes.ts';
import { CAR } from './lines.ts';
import { GATE, LONG, WIDE } from './hull.ts';

export const CREAM = '#fbf3df';
export const SUN = '#ffc933';
export const CORAL = '#ee4f3a';
export const TEAL = '#1fae9f';
export const INK = '#2b2f40';
export const STEEL = '#8d97a8';
export const STEEL2 = '#5f6878';
export const GILT = '#e8b23c';
export const NAVY = '#2a3f8f';
/** The flags along a line, in turn. */
export const FLAGS = [CORAL, SUN, TEAL, CREAM, '#2f7de0'];
/** What gives its own light. */
export const GLOW: Light = [0.6, 0.6, 0.6, 1];
const both = [-1, 1];

/** A round thing lying flat, `r` from its middle to its edge and `h` thick, its middle at y. */
export function round(r: Rig, R: number, h: number, c: string, y = 0, n = 4) {
  const l = 2 * R * Math.cos(Math.PI / 2 / n);
  const w = 2 * R * Math.sin(Math.PI / 2 / n);
  for (let i = 0; i < n; i++) {
    r.push()
      .move(0, y, 0)
      .ry((i * Math.PI) / n);
    r.box(l, h - i * 0.005 * Math.max(1, R), w, c);
    r.pop();
  }
}
/** The same standing up, turning about x. */
function wheel(r: Rig, R: number, t: number, c: string, n = 3) {
  const l = 2 * R * Math.cos(Math.PI / 2 / n);
  const w = 2 * R * Math.sin(Math.PI / 2 / n);
  for (let i = 0; i < n; i++)
    r.push()
      .rx((i * Math.PI) / n)
      .box(t - i * 0.004, w, l, c)
      .pop();
}

/** How far under a zip line's cable the bar is that they hold. */
export const BAR = 0.34;
/**
 * What runs along a zip line, hung from the cable at the rig, which looks along it. `spin` turns its wheels, and `sway`
 * is how far the strap leans back.
 */
export function trolley(r: Rig, spin: number, sway: number, near: boolean) {
  for (const s of both) {
    r.push()
      .move(0, 0.05, s * 0.13)
      .rx(spin);
    wheel(r, 0.085, 0.07, INK, near ? 3 : 2);
    r.box(0.09, 0.05, 0.05, SUN);
    r.pop();
  }
  for (const s of both) r.box(0.03, 0.2, 0.44, SUN, s * 0.07, 0.03, 0);
  r.box(0.17, 0.05, 0.3, CORAL, 0, 0.14, 0);
  r.push().move(0, -0.06, 0).rx(-sway);
  for (const s of both) r.limb(0, 0, 0, s * 0.17, -BAR + 0.08, 0, 0.035, INK);
  r.box(0.44, 0.07, 0.07, CREAM, 0, -BAR + 0.06, 0);
  for (const s of both) r.box(0.14, 0.09, 0.09, CORAL, s * 0.17, -BAR + 0.06, 0);
  r.pop();
}
/**
 * Something for a line's end to be made fast to where the map has nothing: two posts and a beam, its floor at the rig,
 * with the line going off along -z.
 */
export function gantry(r: Rig) {
  for (const s of both) {
    r.up(0.6, 0.3, 0.7, '#a29c90', s * 1.8, -0.1, 0)
      .up(0.24, 5.4, 0.24, CREAM, s * 1.8, 0, 0)
      .up(0.36, 0.36, 0.36, GILT, s * 1.8, 5.4, 0);
    for (let i = 0; i < 6; i++) r.up(0.27, 0.34, 0.27, CORAL, s * 1.8, 0.4 + i * 0.85, 0);
    r.limb(s * 1.8, 2.8, 0, s * 1.8, 0, 1.5, 0.13, '#9a6238').limb(s * 1.8, 2.2, 0, s * 1, 2.95, 0, 0.13, '#9a6238');
    for (let i = 0; i < 3; i++)
      r.box(0.6, 0.75 - i * 0.2, 0.05, i % 2 ? CREAM : s > 0 ? SUN : CORAL, s * (2.25 + i * 0.58), 4.8, 0);
  }
  r.box(4, 0.32, 0.32, '#9a6238', 0, 3.1, 0).box(0.16, 0.44, 0.4, STEEL2, 0, 2.8, 0.1);
}

/**
 * A cable car, the middle of its floor at the rig, ahead along -z. `open` is how far back its gates are, `spin` how far
 * its wheels have turned, and `bell` how far its bell has swung.
 */
export function gondola(r: Rig, n: number, open: number, spin: number, bell: number, near: boolean) {
  const c = n ? TEAL : CORAL;
  const c2 = n ? '#178277' : '#c93b28';
  const L = LONG;
  const W = WIDE;
  const S = CAR.side;
  const R = CAR.roof;
  // The floor, on a frame, and its two ends, rounded off.
  r.box(2 * W, 0.14, 2 * L, '#b98148', 0, -0.07, 0)
    .box(2 * W + 0.08, 0.2, 2 * L + 0.08, c2, 0, -0.2, 0)
    .box(2 * W - 0.4, 0.16, 2 * L - 0.5, INK, 0, -0.36, 0);
  if (near) {
    for (let i = -4; i <= 4; i++) r.box(2 * W - 0.2, 0.012, 0.03, '#8f6033', 0, 0.004, i * 0.37);
  }
  for (const s of both) {
    // Ends: a panel with a stripe, a lamp and a number.
    r.box(2 * W, S, 0.1, c, 0, S / 2, s * (L - 0.05))
      .box(2 * W + 0.05, 0.12, 0.17, CREAM, 0, S - 0.02, s * (L - 0.05))
      .box(2 * W - 0.3, 0.14, 0.13, CREAM, 0, 0.36, s * (L - 0.04))
      .box(1.7, S - 0.2, 0.1, c2, 0, S / 2 - 0.06, s * (L + 0.03));
    r.box(0.34, 0.34, 0.12, GILT, 0, 0.58, s * (L + 0.1));
    r.box(0.24, 0.24, 0.14, '#fff6d8', 0, 0.58, s * (L + 0.11));
    for (const q of both) {
      // Panels either side of the gates, posts, and the roof's brackets.
      const l = L - GATE;
      r.box(0.1, S, l, c, s * (W - 0.05), S / 2, q * (GATE + l / 2))
        .box(0.16, 0.12, l, CREAM, s * (W - 0.05), S - 0.02, q * (GATE + l / 2))
        .box(0.13, 0.14, l - 0.06, CREAM, s * (W - 0.04), 0.36, q * (GATE + l / 2));
      r.box(0.13, R, 0.13, CREAM, s * (W - 0.07), R / 2, q * (L - 0.07)).box(
        0.08,
        R - S,
        0.08,
        GILT,
        s * (W - 0.06),
        (R + S) / 2,
        q * GATE,
      );
      if (near) r.limb(s * (W - 0.07), R - 0.35, q * (L - 0.1), s * (W - 0.07), R - 0.02, q * (L - 0.5), 0.07, c);
      // The gates fold back against them.
      const g = GATE * (1 - open * 0.86);
      r.box(0.06, S - 0.12, g, c2, s * (W - 0.02), S / 2, q * (GATE - g / 2)).box(
        0.09,
        0.07,
        g,
        GILT,
        s * (W - 0.02),
        S - 0.08,
        q * (GATE - g / 2),
      );
      if (near && open < 0.5) r.box(0.08, S - 0.3, 0.05, GILT, s * (W - 0.02), S / 2, q * (GATE - g / 2));
    }
  }
  // Poles to hold on to, and a lantern between them.
  for (const s of both) r.box(0.05, R, 0.05, GILT, 0, R / 2, s * 0.62);
  if (near)
    r.box(0.05, 0.05, 2 * L - 0.3, GILT, 0, R - 0.22, 0)
      .box(0.2, 0.26, 0.2, INK, 0, R - 0.4, 0)
      .box(0.14, 0.18, 0.22, '#fff0b0', 0, R - 0.4, 0);
  // Its roof, with scallops round it, and the arm up to the rope.
  r.box(2 * W + 0.34, 0.14, 2 * L + 0.34, CREAM, 0, R + 0.06, 0)
    .box(2 * W + 0.1, 0.16, 2 * L + 0.1, c, 0, R + 0.2, 0)
    .box(2 * W - 0.4, 0.14, 2 * L - 0.5, c2, 0, R + 0.34, 0);
  if (near) {
    for (const s of both) {
      for (let i = 0; i < 8; i++)
        r.box(0.03, 0.17, 0.45, i % 2 ? CREAM : c, s * (W + 0.15), R - 0.06, (i - 3.5) * 0.45);
      for (let i = 0; i < 6; i++)
        r.box(0.43, 0.17, 0.03, i % 2 ? c : CREAM, (i - 2.5) * 0.43, R - 0.06, s * (L + 0.15));
    }
  }
  r.box(0.5, 0.16, 0.9, STEEL2, 0, R + 0.46, 0);
  for (const s of both) r.limb(0, R + 0.44, s * 0.42, 0, CAR.rope - 0.12, s * 0.14, 0.12, STEEL);
  r.box(0.2, 0.24, 1.3, SUN, 0, CAR.rope - 0.08, 0);
  for (const s of [-0.45, -0.15, 0.15, 0.45]) {
    r.push()
      .move(0, CAR.rope + 0.12, s)
      .rx(spin);
    wheel(r, 0.14, 0.12, INK, near ? 3 : 2);
    if (near) r.box(0.14, 0.06, 0.06, SUN);
    r.pop();
  }
  // A bell on the front, to say it is off.
  if (near) {
    r.push()
      .move(0.75, R - 0.1, -L - 0.2)
      .rx(bell)
      .box(0.03, 0.12, 0.03, INK, 0, -0.05, 0)
      .box(0.16, 0.14, 0.16, GILT, 0, -0.17, 0)
      .box(0.22, 0.05, 0.22, GILT, 0, -0.25, 0);
    r.pop();
  }
}
/** The big wheel over a station that its rope goes round, its middle at the rig. */
export function bullwheel(r: Rig, a: number, R: number) {
  r.push().ry(a);
  const n = 14;
  const l = 2 * R * Math.sin(Math.PI / n) + 0.06;
  for (let i = 0; i < n; i++) {
    r.push()
      .ry((i * 2 * Math.PI) / n)
      .move(0, 0, R - 0.13);
    r.box(l, 0.2, 0.26, i % 2 ? CORAL : CREAM)
      .box(l, 0.07, 0.34, STEEL2, 0, 0.12, 0)
      .box(l, 0.07, 0.34, STEEL2, 0, -0.12, 0);
    r.pop();
  }
  for (let i = 0; i < 3; i++)
    r.push()
      .ry((i * Math.PI) / 3)
      .box(0.18, 0.12, 2 * R - 0.3, SUN)
      .pop();
  r.box(0.6, 0.36, 0.6, GILT);
  r.pop();
  r.up(0.24, 0.9, 0.24, STEEL2, 0, 0.1, 0);
}
/**
 * What holds the rope up on its way: `h` from the ground, at the rig, to the ropes, which run along -z `lane` either
 * side.
 */
export function pylon(r: Rig, h: number, lane: number, near: boolean) {
  r.up(1.5, 0.7, 1.5, '#c9c6bd', 0, -0.35, 0).up(1.1, 0.25, 1.1, '#a29c90', 0, 0.35, 0);
  const n = Math.max(2, Math.round(h / 3));
  const b = (h + 0.7) / n;
  for (let i = 0; i < n; i++) r.up(0.62 - (0.2 * i) / n, b, 0.62 - (0.2 * i) / n, i % 2 ? CREAM : CORAL, 0, i * b, 0);
  if (near) {
    for (let i = 0; i < h / 0.5 - 2; i++) r.box(0.4, 0.05, 0.06, STEEL, 0, 1 + i * 0.5, 0.36 - (0.1 * i * 0.5) / h);
  }
  r.box(2 * lane + 1, 0.3, 0.42, STEEL2, 0, h + 0.8, 0)
    .box(2 * lane + 1.1, 0.08, 0.5, SUN, 0, h + 0.98, 0)
    .up(0.3, 0.3, 0.3, '#ff5a4a', 0, h + 1.02, 0);
  for (const s of both) {
    r.limb(0, h - 0.9, 0, s * lane * 0.75, h + 0.68, 0, 0.16, STEEL2);
    r.box(0.12, 0.8, 0.3, STEEL2, s * (lane + 0.34), h + 0.36, 0)
      .box(0.36, 0.12, 0.3, STEEL2, s * (lane + 0.2), h + 0.02, 0)
      .box(0.2, 0.14, 2.2, SUN, s * (lane + 0.05), h - 0.1, 0);
    if (near) {
      for (let i = 0; i < 4; i++) r.box(0.16, 0.2, 0.2, INK, s * lane, h - 0.06, (i - 1.5) * 0.52);
    }
  }
}

/**
 * A cannon's barrel, from the pivot at the rig along -z. `fat` is how far it swells, `kick` how far it has jumped back,
 * and `fuse` how much of its fuse is left.
 */
export function barrel(r: Rig, fat: number, kick: number, fuse: number) {
  const RED = '#e2382f';
  const RED2 = '#c02b26';
  const from = -1.3;
  const to = 2.55;
  const l = to - from;
  const n = 8;
  r.push().move(0, 0, kick);
  const k = 1 + fat * 0.24;
  const tube = (R: number, len: number, z: number, t: number, a: string, b: string, swell = k) => {
    const q = R * swell;
    const w = 2 * (q + t / 2) * Math.tan(Math.PI / n) + 0.02;
    for (let i = 0; i < n; i++) {
      r.push()
        .rz((i * 2 * Math.PI) / n)
        .move(0, q, z)
        .box(w, t, len, i % 2 ? b : a);
      r.pop();
    }
  };
  // Staves, so that there is an inside to look up, held by gold hoops.
  tube(0.62, l * 0.5, -(from + l * 0.25), 0.14, RED, RED2);
  tube(0.6, l * 0.5 + 0.02, -(from + l * 0.75), 0.14, RED, RED2, 1 + fat * 0.5);
  for (const [z, R, t] of [
    [from + 0.12, 0.66, 0.24],
    [0, 0.65, 0.3],
    [1.25, 0.64, 0.2],
  ] as const)
    tube(R, t, -z, 0.16, SUN, GILT);
  tube(0.66, 0.34, -(to - 0.12), 0.24, SUN, GILT, 1 + fat * 0.7);
  tube(0.63, 0.1, -(to - 0.42), 0.18, CREAM, CREAM, 1 + fat * 0.6);
  for (const s of both) {
    for (const [z, S] of [
      [0.62, 0.3],
      [1.85, 0.24],
      [-0.62, 0.22],
    ] as const) {
      for (let i = 0; i < 3; i++) {
        r.push()
          .move(s * 0.72 * k, 0, -z)
          .rx((i * Math.PI) / 3 + 0.5)
          .box(0.05, 0.6 * S, 1.9 * S, CREAM);
        r.pop();
      }
    }
  }
  // The fuse curls out of the top at the back.
  r.box(0.2, 0.14, 0.2, INK, 0, 0.78 * k, 0.86);
  const f = Math.max(0, fuse);
  if (f > 0) {
    for (let i = 0; i < 4; i++) {
      if (f > i / 4)
        r.box(
          0.06,
          0.2 * Math.min(1, f * 4 - i),
          0.06,
          i % 2 ? CREAM : '#b08a5a',
          0.05 * i * (i % 2 ? 1 : -1),
          0.92 * k + i * 0.17,
          0.86 + i * 0.07,
        );
    }
  }
  r.pop();
}
/** Where the end of the fuse is, from the pivot along the barrel, as barrel draws it. */
export const FUSE = { up: 0.95, back: 0.88 };

const CAPS = {
  red: ['#e8412f', '#f0604a', '#c93423'],
  gold: ['#f2a531', '#ffc04d', '#d98a1e'],
  violet: ['#9a55c8', '#b574dd', '#7f3fae'],
  teal: ['#1fae9f', '#43c9b8', '#178277'],
} as const;
/**
 * A mushroom's cap, its top at the rig. `q` is how far it is pressed down, below 0 while it springs up past where it
 * rests, and `lean` how far it wobbles over.
 */
export function cap(r: Rig, is: string, q: number, lean: number, turn: number, near: boolean) {
  const [c, light, dark] = CAPS[is as keyof typeof CAPS] ?? CAPS.red;
  const wide = 1 + 0.2 * q;
  const tall = 1 - 0.62 * q;
  r.push()
    .move(0, -0.7, 0)
    .rx(lean * Math.cos(turn))
    .rz(lean * Math.sin(turn))
    .ry(0.2);
  for (const [R, y, h, col] of [
    [2.34, 0.06, 0.2, dark],
    [2.26, 0.2, 0.2, c],
    [1.98, 0.37, 0.2, c],
    [1.52, 0.53, 0.18, c],
    [0.94, 0.645, 0.11, light],
  ] as const)
    round(r, R * wide, h * tall, col, y * tall);
  // Spots, the biggest on top.
  const spot = (a: number, R: number, y: number, s: number, tip: number) => {
    r.push()
      .ry(a)
      .move(0, y * tall, R * wide)
      .rx(tip);
    round(r, s, 0.09, CREAM, 0, near ? 3 : 2);
    r.pop();
  };
  spot(0, 0.12, 0.7, 0.46, 0);
  for (let i = 0; i < 5; i++) spot(i * 1.257 + 0.5, 1.28, 0.62, 0.3, 0.35);
  if (near) {
    for (let i = 0; i < 7; i++) spot(i * 0.898 + 0.1, 2.02, 0.4, 0.2, 0.75);
  }
  r.pop();
}
/** A rubber raft, its floor at the rig. */
export function raft(r: Rig, q: number) {
  const O = '#ff7a29';
  const O2 = '#e4631a';
  const n = 10;
  const R = 1.86 * (1 + 0.06 * q);
  const l = 2 * R * Math.tan(Math.PI / n) + 0.1;
  r.push().move(0, -0.6, 0);
  for (let i = 0; i < n; i++) {
    r.push()
      .ry((i * 2 * Math.PI) / n)
      .move(0, 0, R);
    r.box(l, 0.42, 0.5, i % 2 ? O : O2, 0, 0.24, 0)
      .box(l - 0.1, 0.36, 0.4, i % 2 ? CREAM : O, 0, 0.56 - 0.1 * q, 0)
      .box(0.08, 0.1, 0.56, INK, 0, 0.44, 0);
    r.pop();
  }
  r.push().move(0, 0.44 - 0.3 * q, 0);
  round(r, 1.7, 0.1, '#31404f');
  round(r, 1.15, 0.12, SUN, 0.01);
  round(r, 0.7, 0.14, '#31404f', 0.01);
  r.pop();
  r.pop();
}
