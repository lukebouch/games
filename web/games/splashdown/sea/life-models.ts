// The bigger things that live in the sea, a box at a time: rays, turtles, jellyfish, crabs and the rest. Each is drawn
// from its middle with its nose toward -Z, and `t` is seconds.
import type { Rig } from '../../../kit/three/rig.ts';

const both = [-1, 1];
const sin = Math.sin;

export type RayLook = { top: string; under: string; spot: string; tail: number };
export const RAYS = {
  sting: { top: '#b8976a', under: '#efe2c4', spot: '#4f9df0', tail: 1.5 },
  eagle: { top: '#33415f', under: '#eef3f7', spot: '#dfeaf5', tail: 2 },
  manta: { top: '#1f2a3d', under: '#f3f6f8', spot: '#8fa3b8', tail: 0.9 },
} satisfies Record<string, RayLook>;
/** About 1.8 m across at a size of 1. The beat runs out along its wings. */
export function ray(r: Rig, q: RayLook, t: number, horned = false) {
  const beat = (n: number) => sin(t * 2.6 - n * 0.75) * (0.16 + 0.1 * n);
  r.box(0.42, 0.17, 0.92, q.top, 0, 0, 0)
    .box(0.34, 0.05, 0.8, q.under, 0, -0.1, -0.02)
    .box(0.3, 0.12, 0.2, q.top, 0, 0, -0.52);
  for (const s of both) {
    r.box(0.07, 0.08, 0.09, '#f7efc9', s * 0.17, 0.1, -0.42).box(0.04, 0.06, 0.05, '#14202b', s * 0.19, 0.11, -0.45);
    r.push()
      .move(s * 0.2, 0, 0)
      .rz(s * beat(0))
      .box(0.32, 0.11, 0.8, q.top, s * 0.15, 0, -0.02)
      .box(0.3, 0.03, 0.7, q.under, s * 0.15, -0.065, -0.02)
      .box(0.08, 0.02, 0.08, q.spot, s * 0.12, 0.06, 0.16)
      .box(0.06, 0.02, 0.06, q.spot, s * 0.22, 0.06, -0.14)
      .move(s * 0.31, 0, 0)
      .rz(s * beat(1))
      .box(0.28, 0.08, 0.56, q.top, s * 0.13, 0, 0.03)
      .box(0.26, 0.025, 0.48, q.under, s * 0.13, -0.05, 0.03)
      .box(0.06, 0.02, 0.06, q.spot, s * 0.1, 0.045, 0.06)
      .move(s * 0.27, 0, 0)
      .rz(s * beat(2))
      .box(0.24, 0.05, 0.28, q.top, s * 0.1, 0, 0.1)
      .pop();
    if (horned)
      r.push()
        .move(s * 0.2, -0.02, -0.62)
        .ry(s * 0.2)
        .box(0.07, 0.16, 0.26, q.top, 0, 0, -0.08)
        .pop();
  }
  r.push().move(0, 0.02, 0.44);
  for (let i = 0; i < 4; i++) {
    const l = q.tail / 4;
    r.ry(sin(t * 1.7 - i * 0.8) * 0.16)
      .box(0.09 - i * 0.017, 0.07 - i * 0.012, l * 1.06, q.top, 0, 0, l / 2)
      .move(0, 0, l);
  }
  r.pop();
}

/** 1.1 m of shell at a size of 1. It rows with its front flippers and steers with the back ones. */
export function turtle(r: Rig, t: number) {
  const stroke = sin(t * 1.9);
  const late = sin(t * 1.9 - 0.9);
  r.box(0.78, 0.2, 0.96, '#6d8a3c', 0, 0.04, 0)
    .box(0.62, 0.14, 0.76, '#83a14a', 0, 0.17, 0)
    .box(0.34, 0.09, 0.5, '#94b25a', 0, 0.27, 0)
    .box(0.7, 0.1, 0.88, '#eadf9f', 0, -0.1, 0);
  for (let i = 0; i < 3; i++) {
    for (const s of both)
      r.box(0.2, 0.03, 0.18, i % 2 ? '#55702e' : '#a9c26b', s * 0.2, 0.25 - (i % 2) * 0.004, (i - 1) * 0.25);
  }
  r.push()
    .move(0, 0.03, -0.5)
    .rx(0.1 * late)
    .box(0.24, 0.2, 0.22, '#9fae5e', 0, 0, -0.06)
    .box(0.28, 0.24, 0.26, '#b0bd6b', 0, 0.02, -0.24)
    .box(0.2, 0.08, 0.1, '#e4d791', 0, -0.05, -0.37);
  for (const s of both) r.box(0.03, 0.08, 0.08, '#17222b', s * 0.145, 0.05, -0.29);
  r.pop();
  for (const s of both) {
    r.push()
      .move(s * 0.36, 0, -0.32)
      .rz(s * -0.55 * stroke)
      .ry(s * (-0.35 - 0.45 * late))
      .box(0.5, 0.06, 0.26, '#8fa355', s * 0.24, 0, 0.02)
      .move(s * 0.46, 0, 0.04)
      .ry(s * -0.45)
      .box(0.42, 0.045, 0.19, '#a5b868', s * 0.17, 0, 0.03)
      .pop();
    r.push()
      .move(s * 0.28, -0.02, 0.44)
      .ry(s * (0.8 + 0.25 * stroke))
      .box(0.17, 0.05, 0.34, '#8fa355', 0, 0, 0.14)
      .pop();
  }
  r.box(0.1, 0.07, 0.16, '#8fa355', 0, -0.02, 0.54);
}

/** How far shut a jellyfish's bell is, 0 to 1: a quick squeeze and a slow opening. */
export const pulse = (t: number) => {
  const u = ((t % 1) + 1) % 1;
  return u < 0.28 ? 0.5 - 0.5 * Math.cos((u / 0.28) * Math.PI) : 0.5 + 0.5 * Math.cos(((u - 0.28) / 0.72) * Math.PI);
};
/** Its bell, clear enough to see the light in it through: into boxes that let light by. */
export function bell(r: Rig, c: string, rim: string, shut: number) {
  const w = 1 - 0.24 * shut;
  const h = 1 + 0.22 * shut;
  r.box(0.5 * w, 0.14 * h, 0.5 * w, c, 0, 0.3 * h, 0)
    .box(0.8 * w, 0.2 * h, 0.8 * w, c, 0, 0.14 * h, 0)
    .push()
    .ry(0.785)
    .box(0.76 * w, 0.18 * h, 0.76 * w, c, 0, 0.13 * h, 0)
    .pop()
    .box(0.94 * w, 0.1 * h, 0.94 * w, rim, 0, -0.01, 0);
}
/** What glows in the middle of it, and what trails under it. */
export function trails(r: Rig, c: string, tip: string, t: number, shut: number, n: number) {
  r.box(0.22, 0.2, 0.22, tip, 0, 0.12, 0);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.571 + 0.785;
    r.box(0.12, 0.05, 0.12, tip, 0.2 * Math.cos(a), 0.2, 0.2 * sin(a));
  }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283;
    const d = i % 2 ? 0.34 : 0.13;
    const thin = i % 2 ? 0.03 : 0.07;
    r.push().move(Math.cos(a) * d, -0.04, sin(a) * d);
    for (let j = 0; j < 3; j++) {
      const l = (i % 2 ? 0.5 : 0.34) * (1 - 0.2 * shut);
      r.rx(sin(t * 1.3 - j * 0.9 + i) * 0.2)
        .rz(Math.cos(t * 1.1 - j * 0.8 + i * 2) * 0.2)
        .box(thin, l, thin, j === 2 ? tip : c, 0, -l / 2, 0)
        .move(0, -l, 0);
    }
    r.pop();
  }
}

/** Upright, 0.55 m tall at a size of 1, its tail curled round. */
export function seahorse(r: Rig, c: string, pale: string, t: number) {
  r.rx(0.08 * sin(t * 1.4))
    .box(0.12, 0.2, 0.13, c, 0, 0.04, 0)
    .box(0.09, 0.14, 0.04, pale, 0, 0.03, -0.075)
    .box(0.09, 0.1, 0.1, c, 0, 0.17, -0.01);
  r.push()
    .move(0, 0.25, -0.02)
    .rx(0.25)
    .box(0.09, 0.1, 0.12, c)
    .box(0.04, 0.045, 0.13, c, 0, -0.015, -0.11)
    .box(0.05, 0.06, 0.035, pale, 0, 0.075, 0.02);
  for (const s of both) r.box(0.015, 0.03, 0.03, '#17222b', s * 0.05, 0.015, -0.03);
  r.pop();
  r.push()
    .move(0, 0.09, 0.08)
    .ry(sin(t * 17) * 0.5)
    .box(0.015, 0.12, 0.09, pale, 0, 0, 0.04)
    .pop();
  r.move(0, -0.06, 0);
  for (let i = 0; i < 5; i++)
    r.rx(i < 2 ? 0.12 : -0.75)
      .box(0.08 - i * 0.012, 0.1, 0.08 - i * 0.012, i % 2 ? pale : c, 0, -0.045, 0)
      .move(0, -0.08, 0);
}

/** An eel up out of its hole by `up` metres, leaning into the flow. */
export function eel(r: Rig, c: string, up: number, t: number, id: number) {
  if (up < 0.04) return;
  const l = up / 4;
  r.ry(0.5 * sin(t * 0.4 + id));
  for (let i = 0; i < 4; i++)
    r.rx(-0.13 * i + 0.13 * sin(t * 1.6 - i * 0.7 + id * 1.7))
      .box(0.07, l * 1.08, 0.07, i % 2 ? '#fdf6e2' : c, 0, l / 2, 0)
      .move(0, l, 0);
  r.box(0.08, 0.08, 0.13, '#fdf6e2', 0, 0.02, -0.03).box(0.085, 0.03, 0.03, '#17222b', 0, 0.035, -0.05);
}

/** `gait` runs on as it goes sideways, and `cross` is how high it holds its claws. */
export function crab(r: Rig, c: string, pale: string, gait: number, cross: number) {
  r.box(0.42, 0.15, 0.3, c, 0, 0.2, 0).box(0.32, 0.07, 0.22, pale, 0, 0.29, 0.01);
  for (const s of both) {
    r.box(0.03, 0.1, 0.03, c, s * 0.08, 0.32, -0.13).box(0.055, 0.055, 0.055, '#17222b', s * 0.08, 0.38, -0.13);
    for (let i = 0; i < 3; i++) {
      const step = sin(gait + i * 2.1 + (s > 0 ? 1 : 0));
      r.push()
        .move(s * 0.2, 0.2, (i - 0.7) * 0.11)
        .ry(s * (0.35 - i * 0.35))
        .rz(s * (0.42 + 0.22 * step))
        .box(0.2, 0.05, 0.05, c, s * 0.1, 0, 0)
        .move(s * 0.2, 0, 0)
        .rz(s * -1.35)
        .box(0.22, 0.04, 0.04, pale, s * 0.1, 0, 0)
        .pop();
    }
    r.push()
      .move(s * 0.2, 0.19, -0.14)
      .ry(s * 0.7)
      .rz(s * cross)
      .box(0.18, 0.06, 0.06, c, s * 0.09, 0, 0)
      .move(s * 0.2, 0, 0)
      .ry(s * 0.9)
      .box(0.2, 0.13, 0.1, c, s * 0.08, 0, 0)
      .box(0.12, 0.04, 0.06, pale, s * 0.22, 0.05, 0)
      .box(0.1, 0.035, 0.06, pale, s * 0.21, -0.04, 0)
      .pop();
  }
}

/** Sitting with its arms about it, or, as `jet` goes to 1, streaming off head first. */
export function octopus(r: Rig, c: string, pale: string, t: number, jet: number) {
  const breath = 1 + 0.06 * sin(t * 2.2);
  r.push()
    .rx(-1.25 * jet)
    .box(0.42 * breath, 0.44, 0.46 * breath, c, 0, 0.42, 0.05)
    .box(0.34, 0.24, 0.36, c, 0, 0.72, 0.1)
    .box(0.36, 0.16, 0.36, pale, 0, 0.16, 0);
  for (const s of both)
    r.box(0.13, 0.13, 0.1, c, s * 0.15, 0.5, -0.2)
      .box(0.09, 0.05, 0.03, '#fdf3cf', s * 0.15, 0.51, -0.26)
      .box(0.05, 0.025, 0.02, '#17222b', s * 0.15, 0.51, -0.28);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283 + 0.39;
    const curl = 0.3 * sin(t * 1.1 + i * 1.9);
    r.push()
      .move(0.15 * sin(a), 0.12, 0.15 * Math.cos(a))
      .ry(a)
      .rx(0.35 + 1.1 * jet);
    for (let j = 0; j < 3; j++) {
      const l = 0.3 - j * 0.03;
      r.rx((1 - jet) * (j ? -0.3 : 0) + (0.12 + 0.2 * (1 - jet)) * sin(t * (1.4 + 4 * jet) - j + i))
        .ry((1 - jet) * (0.25 + curl))
        .box(0.12 - j * 0.03, 0.1 - j * 0.025, l * 1.1, j % 2 ? pale : c, 0, 0, l / 2)
        .move(0, 0, l);
    }
    r.pop();
  }
  r.pop();
}

/** A round little fish that swells up when it is worried, `big` 0 to 1. */
export function puffer(r: Rig, t: number, big: number) {
  const w = 0.24 + 0.34 * big;
  const c = '#f0c558';
  r.box(w, w * 0.94, w * 1.1, c)
    .box(w * 0.86, w * 0.4, w * 0.96, '#fff8e4', 0, -w * 0.36, -0.01)
    .box(w * 1.08, w * 0.7, w * 0.66, c)
    .box(w * 0.4, w * 0.26, 0.1, '#f7d987', 0, -0.01, -w * 0.58);
  for (const s of both)
    r.box(0.035, 0.1 + 0.04 * big, 0.1 + 0.04 * big, '#ffffff', s * w * 0.52, w * 0.2, -w * 0.36)
      .box(0.04, 0.05, 0.05, '#17222b', s * w * 0.53, w * 0.2, -w * 0.4)
      .push()
      .move(s * w * 0.5, -0.02, 0)
      .ry(s * (0.7 + 0.5 * sin(t * 15)))
      .box(0.13, 0.12, 0.03, '#e09b3a', s * 0.06, 0, 0)
      .pop();
  for (let i = 0; i < 3; i++)
    r.box(0.09, 0.02, 0.09, '#a87432', (i - 1) * w * 0.32, w * 0.48, ((i % 2) - 0.4) * w * 0.5);
  if (big > 0.15) {
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4;
      const y = 1 - (2 * (i + 0.5)) / 14;
      const q = Math.sqrt(1 - y * y);
      r.box(
        0.03,
        0.03,
        0.03,
        '#fff3cf',
        q * Math.cos(a) * w * (0.62 + 0.12 * big),
        y * w * 0.64,
        q * sin(a) * w * 0.68,
      );
    }
  }
  r.push()
    .move(0, 0, w * 0.55)
    .ry(sin(t * 9) * 0.5)
    .box(0.05, 0.14, 0.16, '#e09b3a', 0, 0, 0.07)
    .pop();
}

/** The one with a lamp on a rod, from where it is dark. Its lure is drawn apart, as a lamp. */
export function angler(r: Rig, t: number, gape: number) {
  const c = '#4a3b52';
  r.box(0.52, 0.5, 0.6, c, 0, 0.05, 0.05)
    .box(0.4, 0.38, 0.3, '#40334a', 0, 0.04, 0.44)
    .box(0.5, 0.16, 0.4, '#58465f', 0, 0.24, -0.2);
  r.push()
    .move(0, -0.08, -0.1)
    .rx(-0.2 - 0.5 * gape)
    .box(0.54, 0.14, 0.52, '#58465f', 0, -0.06, -0.24);
  for (let i = 0; i < 5; i++) r.box(0.03, 0.14, 0.03, '#fdf6e2', (i - 2) * 0.105, 0.06, -0.47);
  r.pop();
  for (let i = 0; i < 4; i++) r.box(0.03, 0.12, 0.03, '#fdf6e2', (i - 1.5) * 0.12, 0.12, -0.39);
  for (const s of both)
    r.box(0.05, 0.09, 0.09, '#d9fff4', s * 0.26, 0.24, -0.26)
      .box(0.02, 0.05, 0.05, '#17222b', s * 0.285, 0.24, -0.28)
      .push()
      .move(s * 0.26, -0.04, 0.12)
      .ry(s * (0.7 + 0.3 * sin(t * 5)))
      .box(0.18, 0.16, 0.03, '#6d5878', s * 0.09, 0, 0)
      .pop();
  r.push()
    .move(0, 0.02, 0.56)
    .ry(sin(t * 4) * 0.4)
    .box(0.06, 0.38, 0.24, '#6d5878', 0, 0, 0.1)
    .pop();
  r.limb(0, 0.3, -0.1, 0, 0.62, -0.3, 0.035, c).limb(0, 0.62, -0.3, 0, 0.58, -0.62, 0.03, c);
}

/** Grey above and white below, 2.4 m long at a size of 1. `flex` bends it as it goes: nose up, tail down. */
export function dolphin(r: Rig, t: number, flex: number) {
  const top = '#6f8ba6';
  const side = '#a9bfd0';
  const low = '#f2f6f8';
  r.push()
    .rx(flex * 0.12)
    .box(0.44, 0.34, 0.66, top, 0, 0.05, -0.3)
    .box(0.4, 0.2, 0.64, low, 0, -0.14, -0.3)
    .box(0.46, 0.12, 0.6, side, 0, -0.04, -0.28)
    .move(0, 0, -0.62)
    .rx(flex * 0.1)
    .box(0.34, 0.3, 0.3, top, 0, 0.04, -0.1)
    .box(0.3, 0.12, 0.28, low, 0, -0.12, -0.1)
    .box(0.15, 0.1, 0.3, side, 0, -0.06, -0.36)
    .box(0.13, 0.05, 0.28, low, 0, -0.12, -0.35);
  for (const s of both) r.box(0.02, 0.05, 0.05, '#17222b', s * 0.175, 0.02, -0.16);
  r.pop();
  for (const s of both)
    r.push()
      .move(s * 0.2, -0.12, -0.36)
      .rz(s * -0.5)
      .ry(s * -0.5)
      .box(0.36, 0.05, 0.17, top, s * 0.16, 0, 0.03)
      .pop();
  r.push().move(0, 0.24, 0.02).rx(-0.5).box(0.06, 0.32, 0.2, top, 0, 0.1, 0.04).pop();
  r.push()
    .rx(-flex * 0.22 + 0.06 * sin(t * 9))
    .box(0.36, 0.32, 0.5, top, 0, 0.03, 0.2)
    .box(0.3, 0.12, 0.46, low, 0, -0.13, 0.18)
    .move(0, 0, 0.44)
    .rx(-flex * 0.26 + 0.14 * sin(t * 9 - 0.8))
    .box(0.22, 0.22, 0.42, top, 0, 0.02, 0.16)
    .move(0, 0, 0.36)
    .rx(-flex * 0.3 + 0.24 * sin(t * 9 - 1.6));
  for (const s of both)
    r.push()
      .ry(s * 0.45)
      .box(0.34, 0.05, 0.2, top, s * 0.16, 0.02, 0.06)
      .pop();
  r.pop();
}

/** Somebody very big, far off: 17 m of shape and no more, in one colour. */
export function whale(r: Rig, c: string, pale: string, t: number) {
  r.box(3, 2.7, 5.4, c, 0, 0, -2)
    .box(2.5, 2.2, 3, c, 0, 0.1, -5.8)
    .box(2.1, 1, 1.6, c, 0, 0.5, -7.9)
    .box(2.4, 0.9, 6, pale, 0, -1.2, -4.4)
    .box(2.4, 2.1, 3, c, 0, 0.1, 1.9);
  for (const s of both)
    r.push()
      .move(s * 1.4, -0.7, -3.4)
      .ry(s * -0.6)
      .rz(s * (-0.35 + 0.18 * sin(t * 0.7)))
      .box(3.4, 0.24, 1.1, c, s * 1.6, 0, 0.3)
      .pop();
  r.push()
    .move(0, 0.1, 3.2)
    .rx(0.1 * sin(t * 0.8))
    .box(1.6, 1.5, 2.8, c, 0, 0, 1.2)
    .box(0.24, 0.8, 0.9, c, 0, 1, 0)
    .move(0, 0, 2.4)
    .rx(0.17 * sin(t * 0.8 - 0.8))
    .box(0.8, 0.8, 2.2, c, 0, 0, 1)
    .move(0, 0, 1.9)
    .rx(0.24 * sin(t * 0.8 - 1.5));
  for (const s of both)
    r.push()
      .ry(s * 0.42)
      .box(2.6, 0.18, 1.1, c, s * 1.2, 0, 0.5)
      .pop();
  r.pop();
}
