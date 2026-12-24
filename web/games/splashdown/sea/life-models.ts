// The bigger things that live in the sea, each a few round shapes: rays, turtles, jellyfish, crabs and the rest. Each is drawn from its middle with its nose toward -Z, and `t` is seconds.
import type { Rig } from '../../../kit/three/rig.ts';

const both = [-1, 1], sin = Math.sin;

export type RayLook = { top: string; under: string; spot: string; tail: number };
export const RAYS = {
  sting: { top: '#c49a5c', under: '#fbf0d6', spot: '#2f86c9', tail: 1.5 }, eagle: { top: '#2f3c5c', under: '#fbf6ec', spot: '#dfeaf5', tail: 2 }, manta: { top: '#1f2a3d', under: '#fbf6ec', spot: '#fbf6ec', tail: 0.9 },
} satisfies Record<string, RayLook>;
/** About 1.8 m across at a size of 1. The beat runs out along its wings. */
export function ray(r: Rig, q: RayLook, t: number, horned = false) {
  const beat = (n: number) => sin(t * 2.6 - n * 0.75) * (0.16 + 0.1 * n);
  r.ball(0.56, 0.26, 1.16, q.top, 0, 0, -0.06).ball(0.48, 0.16, 1, q.under, 0, -0.075, -0.06);
  for (const s of both) {
    r.ball(0.09, 0.1, 0.12, q.top, s * 0.16, 0.1, -0.4).ball(0.045, 0.06, 0.07, '#14202b', s * 0.195, 0.11, -0.43);
    // Its wing in three, each lapping over the next, so that it bends in a curve.
    r.push().move(s * 0.2, 0, 0).rz(s * beat(0)).ball(0.66, 0.14, 0.98, q.top, s * 0.12, 0, -0.02).ball(0.56, 0.08, 0.84, q.under, s * 0.12, -0.045, -0.02).ball(0.1, 0.03, 0.1, q.spot, s * 0.16, 0.06, 0.14).ball(0.08, 0.03, 0.08, q.spot, s * 0.24, 0.05, -0.12)
      .move(s * 0.31, 0, 0).rz(s * beat(1)).ball(0.56, 0.1, 0.68, q.top, s * 0.1, 0, 0.04).ball(0.48, 0.06, 0.56, q.under, s * 0.1, -0.034, 0.04).ball(0.08, 0.03, 0.08, q.spot, s * 0.08, 0.044, 0.08)
      .move(s * 0.27, 0, 0).rz(s * beat(2)).ry(s * -0.35).ball(0.46, 0.055, 0.3, q.top, s * 0.08, 0, 0.1).pop();
    if (horned) r.push().move(s * 0.2, -0.02, -0.6).ry(s * 0.2).ball(0.09, 0.18, 0.38, q.top, 0, 0, -0.08).pop();
  }
  r.push().move(0, 0.02, 0.44);
  for (let i = 0; i < 4; i++) { const l = q.tail / 4; r.ry(sin(t * 1.7 - i * 0.8) * 0.16).bone(0, 0, 0, 0, 0, l, 0.09 - i * 0.018, 0.072 - i * 0.018, q.top).move(0, 0, l); }
  r.pop();
}

const SHELL = '#5f7d34', PLATE = '#3f5f2c', FLESH = '#a9bd62';
/** 1.1 m of shell at a size of 1. It rows with its front flippers and steers with the back ones. */
export function turtle(r: Rig, t: number) {
  const stroke = sin(t * 1.9), late = sin(t * 1.9 - 0.9);
  // A dome of dark plates with a pale rim, pale under that.
  r.ball(0.92, 0.6, 1.16, SHELL, 0, 0.06, 0).ball(0.98, 0.2, 1.2, '#c9d08a', 0, -0.02, 0).ball(0.8, 0.22, 1, '#f2e6b0', 0, -0.07, 0);
  for (let i = 0; i < 3; i++) for (const s of both) r.push().move(s * 0.22, 0.27, (i - 1) * 0.3).rz(-s * 0.5).rx((i - 1) * 0.35).ball(0.27, 0.08, 0.25, PLATE).pop();
  r.push().move(0, 0.03, -0.5).rx(0.1 * late).bone(0, 0, 0.08, 0, 0.01, -0.2, 0.22, 0.2, FLESH).ball(0.28, 0.25, 0.36, FLESH, 0, 0.02, -0.26);
  for (const s of both) r.ball(0.045, 0.085, 0.085, '#17222b', s * 0.125, 0.05, -0.31);
  r.pop();
  for (const s of both) {
    r.push().move(s * 0.36, 0, -0.32).rz(s * -0.55 * stroke).ry(s * (-0.35 - 0.45 * late)).ball(0.66, 0.08, 0.28, FLESH, s * 0.24, 0, 0.02).move(s * 0.46, 0, 0.04).ry(s * -0.45).ball(0.6, 0.055, 0.21, FLESH, s * 0.15, 0, 0.03).pop();
    r.push().move(s * 0.28, -0.02, 0.44).ry(s * (0.8 + 0.25 * stroke)).ball(0.2, 0.06, 0.46, FLESH, 0, 0, 0.14).pop();
  }
  r.push().move(0, -0.02, 0.5).rx(Math.PI / 2).can(0.12, 0.24, 0.09, FLESH, 0, 0.1, 0, 0.2).pop();
}

/** How far shut a jellyfish's bell is, 0 to 1: a quick squeeze and a slow opening. */
export const pulse = (t: number) => { const u = ((t % 1) + 1) % 1; return u < 0.28 ? 0.5 - 0.5 * Math.cos(u / 0.28 * Math.PI) : 0.5 + 0.5 * Math.cos((u - 0.28) / 0.72 * Math.PI); };
/** Its bell, clear enough to see the light in it through: into boxes that let light by. */
export function bell(r: Rig, c: string, rim: string, shut: number) {
  const w = 1 - 0.24 * shut, h = 1 + 0.22 * shut;
  r.ball(0.96 * w, 0.72 * h, 0.96 * w, c, 0, 0.1 * h, 0).can(1 * w, 0.12 * h, 1 * w, rim, 0, -0.03, 0, 0.94, 0.9);
}
/** What glows in the middle of it, and what trails under it. */
export function trails(r: Rig, c: string, tip: string, t: number, shut: number, n: number) {
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; r.ball(0.24, 0.22, 0.24, tip, 0.12 * Math.cos(a), 0.14, 0.12 * sin(a)); }
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.283, d = i % 2 ? 0.34 : 0.13, thin = i % 2 ? 0.045 : 0.1; r.push().move(Math.cos(a) * d, -0.04, sin(a) * d);
    for (let j = 0; j < 3; j++) { const l = (i % 2 ? 0.5 : 0.34) * (1 - 0.2 * shut); r.rx(sin(t * 1.3 - j * 0.9 + i) * 0.2).rz(Math.cos(t * 1.1 - j * 0.8 + i * 2) * 0.2).bone(0, 0, 0, 0, -l, 0, thin * (1 - j * 0.28), thin * (0.72 - j * 0.28), j === 2 ? tip : c).move(0, -l, 0); }
    r.pop();
  }
}

/** Upright, 0.55 m tall at a size of 1, its tail curled round. */
export function seahorse(r: Rig, c: string, pale: string, t: number) {
  r.rx(0.08 * sin(t * 1.4)).ball(0.15, 0.3, 0.18, c, 0, 0.05, 0).ball(0.1, 0.22, 0.09, pale, 0, 0.04, -0.06).bone(0, 0.13, 0, 0, 0.24, -0.02, 0.11, 0.08, c);
  r.push().move(0, 0.25, -0.02).rx(0.25).ball(0.11, 0.12, 0.15, c).bone(0, -0.01, -0.04, 0, -0.02, -0.17, 0.055, 0.04, c).ball(0.05, 0.1, 0.05, pale, 0, 0.07, 0.02);
  for (const s of both) r.ball(0.025, 0.04, 0.04, '#17222b', s * 0.047, 0.015, -0.035);
  r.pop();
  r.push().move(0, 0.09, 0.08).ry(sin(t * 17) * 0.5).ball(0.02, 0.15, 0.13, pale, 0, 0, 0.04).pop();
  // Its tail curls round forward.
  r.move(0, -0.06, 0); for (let i = 0; i < 5; i++) r.rx(i < 2 ? 0.12 : -0.75).bone(0, 0, 0, 0, -0.08, 0, 0.095 - i * 0.014, 0.081 - i * 0.014, c).move(0, -0.08, 0);
}

/** An eel up out of its hole by `up` metres, leaning into the flow. */
export function eel(r: Rig, c: string, up: number, t: number, id: number) {
  if (up < 0.04) return;
  const l = up / 4; r.ry(0.5 * sin(t * 0.4 + id));
  for (let i = 0; i < 4; i++) r.rx(-0.13 * i + 0.13 * sin(t * 1.6 - i * 0.7 + id * 1.7)).bone(0, 0, 0, 0, l, 0, 0.09, 0.09, i % 2 ? '#fdf6e2' : c).move(0, l, 0);
  r.ball(0.11, 0.11, 0.19, c, 0, 0.02, -0.04); for (const s of both) r.ball(0.025, 0.035, 0.035, '#17222b', s * 0.044, 0.04, -0.075);
}

/** `gait` runs on as it goes sideways, and `cross` is how high it holds its claws. */
export function crab(r: Rig, c: string, pale: string, gait: number, cross: number) {
  r.ball(0.48, 0.25, 0.36, c, 0, 0.21, 0).ball(0.36, 0.12, 0.26, pale, 0, 0.29, 0.01);
  for (const s of both) {
    r.pill(0.035, 0.13, 0.035, c, s * 0.08, 0.32, -0.13).ball(0.07, 0.07, 0.07, '#17222b', s * 0.08, 0.39, -0.13);
    for (let i = 0; i < 3; i++) { const step = sin(gait + i * 2.1 + (s > 0 ? 1 : 0)); r.push().move(s * 0.2, 0.2, (i - 0.7) * 0.11).ry(s * (0.35 - i * 0.35)).rz(s * (0.42 + 0.22 * step)).bone(0, 0, 0, s * 0.2, 0, 0, 0.06, 0.05, c).move(s * 0.2, 0, 0).rz(s * -1.35).bone(0, 0, 0, s * 0.22, 0, 0, 0.05, 0.02, pale).pop(); }
    r.push().move(s * 0.2, 0.19, -0.14).ry(s * 0.7).rz(s * cross).bone(0, 0, 0, s * 0.2, 0, 0, 0.07, 0.07, c).move(s * 0.2, 0, 0).ry(s * 0.9).ball(0.24, 0.17, 0.14, c, s * 0.08, 0, 0).ball(0.18, 0.07, 0.08, pale, s * 0.21, 0.045, 0).ball(0.16, 0.06, 0.08, pale, s * 0.2, -0.04, 0).pop();
  }
}

/** Sitting with its arms about it, or, as `jet` goes to 1, streaming off head first. */
export function octopus(r: Rig, c: string, pale: string, t: number, jet: number) {
  const breath = 1 + 0.06 * sin(t * 2.2);
  r.push().rx(-1.25 * jet).ball(0.52 * breath, 0.78, 0.6 * breath, c, 0, 0.58, 0.08).ball(0.44, 0.36, 0.44, c, 0, 0.24, 0);
  for (const s of both) r.ball(0.17, 0.18, 0.16, c, s * 0.15, 0.46, -0.17).ball(0.11, 0.1, 0.06, '#fdf3cf', s * 0.155, 0.47, -0.235).pill(0.07, 0.03, 0.03, '#17222b', s * 0.155, 0.47, -0.262);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * 6.283 + 0.39, curl = 0.3 * sin(t * 1.1 + i * 1.9); r.push().move(0.15 * sin(a), 0.12, 0.15 * Math.cos(a)).ry(a).rx(0.35 + 1.1 * jet);
    for (let j = 0; j < 3; j++) { const l = 0.3 - j * 0.03; r.rx((1 - jet) * (j ? -0.3 : 0) + (0.12 + 0.2 * (1 - jet)) * sin(t * (1.4 + 4 * jet) - j + i)).ry((1 - jet) * (0.25 + curl)).bone(0, 0, 0, 0, 0, l, 0.15 - j * 0.045, 0.105 - j * 0.042, j === 2 ? pale : c).move(0, 0, l); }
    r.pop();
  }
  r.pop();
}

/** A round little fish that swells up when it is worried, `big` 0 to 1. */
export function puffer(r: Rig, t: number, big: number) {
  const w = 0.24 + 0.34 * big, c = '#f0c030';
  r.ball(w * 1.1, w * 1.02, w * 1.24, c).ball(w * 0.98, w * 0.8, w * 1.1, '#fff8e4', 0, -w * 0.14, -0.01).ball(w * 0.34, w * 0.24, w * 0.3, '#fff8e4', 0, -0.01, -w * 0.58);
  for (const s of both) r.ball(0.05, 0.1 + 0.06 * big, 0.1 + 0.06 * big, '#ffffff', s * w * 0.42, w * 0.2, -w * 0.36).ball(0.045, 0.055 + 0.02 * big, 0.055 + 0.02 * big, '#17222b', s * w * 0.455, w * 0.2, -w * 0.4).push().move(s * w * 0.5, -0.02, 0).ry(s * (0.7 + 0.5 * sin(t * 15))).ball(0.18, 0.14, 0.03, '#e8912f', s * 0.06, 0, 0).pop();
  for (let i = 0; i < 3; i++) r.ball(w * 0.24, w * 0.08, w * 0.24, '#a8703c', (i - 1) * w * 0.26, w * (i === 1 ? 0.48 : 0.42), (i % 2 - 0.4) * w * 0.44);
  if (big > 0.15) for (let i = 0; i < 12; i++) { const a = i * 2.4, y = 1 - 2 * (i + 0.5) / 12, q = Math.sqrt(1 - y * y), k = 0.55 + 0.12 * big; r.bone(q * Math.cos(a) * w * 0.48, y * w * 0.46, q * sin(a) * w * 0.52, q * Math.cos(a) * w * k * 1.05, y * w * k, q * sin(a) * w * k * 1.1, 0.045, 0.012, '#fff3cf'); }
  r.push().move(0, 0, w * 0.55).ry(sin(t * 9) * 0.5).ball(0.05, 0.17, 0.22, '#e8912f', 0, 0, 0.07).pop();
}

/** The one with a lamp on a rod, from where it is dark. Its lure is drawn apart, as a lamp. */
export function angler(r: Rig, t: number, gape: number) {
  const c = '#4d3a5e', fin = '#7a5f92', tooth = '#fdf6e2';
  r.ball(0.62, 0.62, 0.98, c, 0, 0.06, 0.08);
  r.push().move(0, -0.08, -0.1).rx(-0.2 - 0.5 * gape).ball(0.6, 0.26, 0.72, c, 0, -0.06, -0.2); for (let i = 0; i < 4; i++) r.can(0.05, 0.18, 0.05, tooth, (i - 1.5) * 0.115, 0.06, -0.46 + Math.abs(i - 1.5) * 0.05, 0.1); r.pop();
  for (let i = 0; i < 4; i++) r.push().move((i - 1.5) * 0.12, 0.14, -0.33 + Math.abs(i - 1.5) * 0.04).rx(Math.PI).can(0.05, 0.16, 0.05, tooth, 0, 0.02, 0, 0.1).pop();
  for (const s of both) r.ball(0.09, 0.13, 0.13, '#d9fff4', s * 0.23, 0.22, -0.24).ball(0.045, 0.06, 0.06, '#17222b', s * 0.265, 0.22, -0.265).push().move(s * 0.26, -0.04, 0.12).ry(s * (0.7 + 0.3 * sin(t * 5))).ball(0.26, 0.2, 0.04, fin, s * 0.09, 0, 0).pop();
  r.push().move(0, 0.04, 0.56).ry(sin(t * 4) * 0.4).ball(0.06, 0.46, 0.36, fin, 0, 0, 0.08).pop();
  r.bone(0, 0.3, -0.1, 0, 0.62, -0.3, 0.05, 0.035, c).bone(0, 0.62, -0.3, 0, 0.58, -0.62, 0.035, 0.025, c);
}

/** Grey above and white below, 2.4 m long at a size of 1. `flex` bends it as it goes: nose up, tail down. */
export function dolphin(r: Rig, t: number, flex: number) {
  const top = '#5f82a6', low = '#fbf6ec';
  // A long smooth body with its white belly showing under it, a beak, and a tail that bends in three.
  r.push().rx(flex * 0.12).ball(0.5, 0.46, 1.24, top, 0, 0.01, -0.2).ball(0.44, 0.34, 1.1, low, 0, -0.075, -0.26).move(0, 0, -0.62).rx(flex * 0.1).ball(0.38, 0.36, 0.52, top, 0, 0.03, -0.06).ball(0.32, 0.22, 0.44, low, 0, -0.065, -0.08).bone(0, -0.045, -0.24, 0, -0.06, -0.47, 0.15, 0.1, top).bone(0, -0.09, -0.22, 0, -0.095, -0.44, 0.12, 0.08, low);
  for (const s of both) r.ball(0.04, 0.055, 0.055, '#17222b', s * 0.17, 0.02, -0.17);
  r.pop();
  for (const s of both) r.push().move(s * 0.2, -0.12, -0.36).rz(s * -0.5).ry(s * -0.5).ball(0.46, 0.06, 0.19, top, s * 0.16, 0, 0.03).pop();
  r.push().move(0, 0.2, 0.02).rx(-0.62).ball(0.07, 0.42, 0.24, top, 0, 0.1, 0.05).pop();
  r.push().rx(-flex * 0.22 + 0.06 * sin(t * 9)).bone(0, 0, -0.02, 0, 0.02, 0.44, 0.42, 0.28, top).ball(0.3, 0.2, 0.62, low, 0, -0.1, 0.12).move(0, 0, 0.44).rx(-flex * 0.26 + 0.14 * sin(t * 9 - 0.8)).bone(0, 0.02, 0, 0, 0.01, 0.36, 0.28, 0.13, top).move(0, 0, 0.36).rx(-flex * 0.3 + 0.24 * sin(t * 9 - 1.6));
  for (const s of both) r.push().ry(s * -0.45).ball(0.46, 0.06, 0.2, top, s * 0.17, 0.02, 0.06).pop();
  r.pop();
}

/** Somebody very big, far off: 17 m of shape and no more, in one colour. */
export function whale(r: Rig, c: string, pale: string, t: number) {
  r.ball(3.4, 3.2, 10.6, c, 0, 0, -3).ball(2.6, 1.8, 7.6, pale, 0, -0.85, -4.2).bone(0, 0.05, -0.4, 0, 0.1, 3.2, 2.7, 1.8, c);
  for (const s of both) r.push().move(s * 1.4, -0.7, -3.4).ry(s * -0.6).rz(s * (-0.35 + 0.18 * sin(t * 0.7))).ball(4.4, 0.34, 1.2, c, s * 1.6, 0, 0.3).pop();
  r.push().move(0, 0.1, 3.2).rx(0.1 * sin(t * 0.8)).bone(0, 0, 0, 0, 0, 2.4, 1.8, 1.05, c).ball(0.34, 1.1, 1.3, c, 0, 0.9, 0).move(0, 0, 2.4).rx(0.17 * sin(t * 0.8 - 0.8)).bone(0, 0, 0, 0, 0, 1.9, 1.05, 0.5, c).move(0, 0, 1.9).rx(0.24 * sin(t * 0.8 - 1.5));
  for (const s of both) r.push().ry(s * -0.42).ball(3.2, 0.26, 1.2, c, s * 1.2, 0, 0.5).pop();
  r.pop();
}
