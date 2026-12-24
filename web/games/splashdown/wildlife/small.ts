// The small ones on the ground and by the water: rabbits, marmots, raccoons, beavers, armadillos, crabs and seals.
import type { Rig } from '../../../kit/three/rig.ts';
import { floating } from '../models.ts';
import { GLINT, INK, SIDES, beast, clamp01, coat, blocks, ears, egg, eyes, mix, nowAndThen, stem, type Block, type Bones, type Pose } from './bones.ts';
import { YOUNG } from './kinds.ts';
import { BALL, BOLT, HIDE, SLEEP } from './way.ts';

const CREAM = '#fff6e6';

// ---- Rabbit
const rabbitOf = (c: string): Bones => ({
  hip: 0.2, fore: 0.13, hind: 0.13, out: 0.085, thick: 0.08, thin: 0.052, hoof: [0.045, 0.13], legs: [c, c, c], haunch: [c, 1.9], bound: 0.3,
  neck: { y: 0.11, z: -0.13, long: 0.09, up: 0.8, w: 0.15, h: 0.16, c }, low: 0.5, size: [0.6, 0.35, 0.55],
  skin: [egg(0.29, 0.32, 0.5, c, 0, 0.05, 0.03)], trim: [egg(0.15, 0.15, 0.14, CREAM, 0, 0.1, 0.28), egg(0.18, 0.2, 0.18, CREAM, 0, 0, -0.14, 1)],
  head(r, p) {
    r.ball(0.22, 0.2, 0.27, c, 0, 0.05, -0.06); if (p.far < 2) r.ball(0.14, 0.1, 0.12, CREAM, 0, 0.005, -0.145).ball(0.05, 0.04, 0.04, '#f08a90', 0, 0.05 + Math.sin(p.t * 17 + p.n) * 0.004, -0.195);
    eyes(r, p, 0.2, 0.08, -0.08, 0.06);
    // One ear or the other turns to listen.
    const lay = p.gait > 1 ? p.go * 1.1 : 0;
    for (const s of SIDES) { r.push().move(s * 0.05, 0.12, 0.01).rz(-s * (0.12 + 0.5 * nowAndThen(p, 3.3 + s * 0.8, 0.5, s))).rx(0.18 + lay - p.alert * 0.16).ball(0.085, 0.31, 0.055, c, 0, 0.14, 0); if (!p.far) r.ball(0.045, 0.22, 0.03, '#f6b3ac', 0, 0.145, -0.018); r.pop(); }
  },
});
const RABBITS = [rabbitOf('#b5763c'), rabbitOf('#8d8a94'), rabbitOf('#fbf7ee'), rabbitOf('#6b4226')];
export const rabbit = (r: Rig, p: Pose) => {
  // Sits up to see over the grass.
  const up = p.go < 0.05 ? Math.max(p.alert, nowAndThen(p, 9, 1.6)) : 0;
  if (up) r.move(0, up * 0.07, 0).rx(up * 0.75);
  beast(r, p, RABBITS[(p.n * 3 >> 1) % 4]);
};

// ---- Marmot
const MARMOT_C = '#b5763c', GRIZZLE = '#e3c48c', CAP = '#5e4029', PAW = '#3a2a24';
const MARMOT: Bones = {
  hip: 0.17, fore: 0.2, hind: 0.19, out: 0.13, thick: 0.11, thin: 0.08, hoof: [0.05, 0.13], legs: [MARMOT_C, CAP, PAW], bound: 0.08,
  neck: { y: 0.11, z: -0.22, long: 0.12, up: 0.35, w: 0.24, h: 0.24, c: MARMOT_C }, slim: 0.86, low: 0.6, size: [0.7, 0.4, 0.6],
  skin: [egg(0.42, 0.36, 0.72, MARMOT_C, 0, 0.08, 0.02)], trim: [egg(0.34, 0.3, 0.36, GRIZZLE, 0, 0.05, -0.18, 1)],
  head(r, p) {
    r.ball(0.26, 0.23, 0.28, CAP, 0, 0.04, -0.07).ball(0.18, 0.13, 0.14, '#f0dcb8', 0, -0.005, -0.18); if (p.far < 2) r.ball(0.07, 0.055, 0.05, INK, 0, 0.035, -0.245);
    if (!p.far) r.soft(0.055, 0.055, 0.02, CREAM, 0, -0.07, -0.22, 0.4);
    eyes(r, p, 0.235, 0.075, -0.11, 0.055); ears(r, p, 0.1, 0.12, -0.01, 0.08, 0.07, 0.04, CAP, null, 0.3);
  },
  tail(r, p) { r.move(0, 0.1, 0.32).rx(-0.2 + 0.5 * nowAndThen(p, 2.2, 0.5)).ball(0.14, 0.11, 0.32, CAP, 0, 0, 0.12); },
};
export const marmot = (r: Rig, p: Pose) => {
  const up = p.go < 0.05 ? Math.max(p.alert, nowAndThen(p, 8, 2.4)) : 0;
  if (!up) { beast(r, p, MARMOT); return; }
  // Bolt upright on its hind legs, paws on its chest, on the look out.
  r.push().move(0, 0.1 * up, 0.12 * up).rx(up * 1.35);
  blocks(r.move(0, 0.17, 0), MARMOT.skin, p.far); blocks(r, MARMOT.trim!, p.far); if (p.coat.length) coat(r, p, MARMOT.skin, 0.17, MARMOT.size);
  r.push().move(0, 0.11, -0.3).rx(-up * 1.35).ry(p.turn + Math.sin(p.t * 0.9 + p.n) * 0.5 * (p.alert ? 0.2 : 1)); MARMOT.head(r, p); r.pop();
  for (const s of SIDES) r.pill(0.07, 0.2, 0.07, CAP, s * 0.11, -0.12, -0.16); r.pop();
  for (const s of SIDES) r.ball(0.13, 0.08, 0.25, PAW, s * 0.14, 0.035, 0.02);
};

// ---- Raccoon
const COON = '#8b8791', RING = '#33303a', FACE = '#f5f0ea';
const RACCOON: Bones = {
  hip: 0.27, fore: 0.2, hind: 0.21, out: 0.115, thick: 0.11, thin: 0.07, hoof: [0.05, 0.13], legs: [COON, RING, RING], bound: 0.08,
  neck: { y: 0.12, z: -0.24, long: 0.13, up: 0.3, w: 0.2, h: 0.2, c: COON }, slim: 0.86, low: 0.55, size: [0.8, 0.45, 0.6],
  skin: [egg(0.38, 0.38, 0.72, COON, 0, 0.1, 0.02)],
  head(r, p) {
    r.ball(0.34, 0.28, 0.29, COON, 0, 0.03, -0.06); if (p.far > 1) return;
    // A white face with a robber's mask across it.
    r.ball(0.29, 0.21, 0.13, FACE, 0, 0.035, -0.155).pill(0.31, 0.085, 0.12, RING, 0, 0.045, -0.17).ball(0.14, 0.11, 0.18, FACE, 0, -0.03, -0.24).ball(0.075, 0.055, 0.055, INK, 0, 0.005, -0.32);
    if (!p.far) for (const s of SIDES) r.ball(0.045, 0.045, 0.025, GLINT, s * 0.08, 0.052, -0.226).ball(0.026, 0.032, 0.02, INK, s * 0.08, 0.05, -0.236);
    ears(r, p, 0.12, 0.13, -0.03, 0.11, 0.12, 0.05, RING, FACE, 0.3);
  },
  tail(r, p) {
    r.move(0, 0.12, 0.32).rx(-0.3 + p.go * 0.35).ry(Math.sin(p.t * 1.5 + p.n) * 0.3); if (p.far > 1) { r.ball(0.18, 0.18, 0.5, RING, 0, 0, 0.2); return; }
    r.ball(0.18, 0.18, 0.56, COON, 0, 0, 0.22); for (let i = 0; i < 3; i++) r.push().move(0, 0, 0.13 + i * 0.135).rx(Math.PI / 2).can(0.19 - i * 0.012, 0.065, 0.19 - i * 0.012, RING, 0, 0, 0, 1, 0.6).pop();
  },
};
export const raccoon = (r: Rig, p: Pose) => {
  if (!p.load) { beast(r, p, RACCOON); return; }
  // Off on its hind legs with somebody's things held over its head.
  const run = p.s * 5.2, bob = Math.abs(Math.sin(run)) * 0.05 * p.go;
  for (const s of SIDES) r.push().move(s * 0.1, 0.24 + bob, 0).rx(s * Math.sin(run) * 0.9 * p.go).pill(0.1, 0.26, 0.1, RING, 0, -0.1, 0).ball(0.11, 0.07, 0.18, RING, 0, -0.2, -0.04).pop();
  r.push().move(0, 0.24 + bob, 0).rx(1.4 - 0.18 * p.go).rz(Math.sin(run) * 0.08 * p.go);
  blocks(r.move(0, -0.08, -0.1), RACCOON.skin, p.far); if (p.coat.length) coat(r, p, RACCOON.skin, 0.27, RACCOON.size);
  r.push(); RACCOON.tail!(r.move(0, 0, -0.06), p); r.pop();
  r.push().move(0, 0.1, -0.32).rx(-1.3); RACCOON.head(r, p); r.pop().pop();
  for (const s of SIDES) r.limb(s * 0.16, 0.56 + bob, 0, s * 0.14, 0.9 + bob, -0.05, 0.075, RING);
  r.push().move(0, 0.22 + bob, -0.02).rz(Math.sin(run) * 0.1 * p.go).scale(0.8); floating(r, p.load, 0); r.pop();
};

// ---- Beaver
const PELT = '#6b4226', UNDER = '#b98352', PADDLE = '#33272a';
const BEAVER: Bones = {
  hip: 0.2, fore: 0.24, hind: 0.22, out: 0.15, thick: 0.11, thin: 0.08, hoof: [0.05, 0.16], legs: [PELT, PADDLE, PADDLE],
  neck: { y: 0.12, z: -0.26, long: 0.14, up: 0.15, w: 0.27, h: 0.26, c: PELT }, slim: 0.86, low: 0.5, size: [0.9, 0.5, 0.5],
  skin: [egg(0.5, 0.46, 0.86, PELT, 0, 0.1, 0.05)], trim: [egg(0.42, 0.24, 0.7, UNDER, 0, -0.045, -0.04, 1)],
  head(r, p) {
    r.ball(0.31, 0.29, 0.33, PELT, 0, 0.04, -0.07).ball(0.22, 0.15, 0.16, UNDER, 0, -0.01, -0.21); if (p.far > 1) return;
    r.ball(0.11, 0.075, 0.06, INK, 0, 0.05, -0.28).soft(0.09, 0.1, 0.03, '#ffb52e', 0, -0.105, -0.25, 0.35);
    eyes(r, p, 0.285, 0.1, -0.13, 0.06); ears(r, p, 0.12, 0.14, 0.02, 0.08, 0.07, 0.04, PELT, null, 0.5);
  },
  // A slap of it on the water says somebody is coming.
  tail(r, p) { r.move(0, 0.02, 0.38).rx(p.wet ? 0.1 + Math.max(p.alert, 0) * 0.9 * Math.max(0, Math.sin(p.t * 7)) : -0.12).ball(0.3, 0.07, 0.56, PADDLE, 0, 0, 0.24); },
};
export const beaver = (r: Rig, p: Pose) => {
  beast(r, p, BEAVER);
  // Bringing a branch home.
  if (p.wet && p.go > 0.3 && p.n & 1 && p.far < 2) r.push().move(0, 0.24, -0.58).rz(0.1).pill(0.95, 0.07, 0.07, '#8f6a45').ball(0.28, 0.2, 0.24, '#6fae3f', -0.48, 0.05, 0).ball(0.22, 0.16, 0.2, '#6fae3f', 0.44, 0.04, 0).pop();
};

// ---- Armadillo
const PLATE = '#b98d62', BAND = '#6b4a30', SKIN = '#ecd0a0', CLAW = '#5b4430';
/** One of the hoops round it, `z` along it and `w` wide. */
const hoop = (z: number, w: number): Block => egg(w, w * 0.855, 0.055, BAND, 0, 0.1, z, 1);
const ARMADILLO: Bones = {
  hip: 0.19, fore: 0.18, hind: 0.18, out: 0.13, thick: 0.09, thin: 0.07, hoof: [0.05, 0.12], legs: [SKIN, SKIN, CLAW], bound: 0.04,
  neck: { y: 0.04, z: -0.24, long: 0.09, up: -0.1, w: 0.14, h: 0.14, c: SKIN }, slim: 0.9, low: 0.5, size: [0.8, 0.5, 0.5],
  skin: [egg(0.47, 0.4, 0.68, PLATE, 0, 0.1, 0.01)], trim: [hoop(-0.09, 0.475), hoop(0.01, 0.495), hoop(0.11, 0.475)],
  head(r, p) {
    r.ball(0.19, 0.17, 0.22, PLATE, 0, 0.03, -0.05); r.push().move(0, -0.01, -0.1); stem(r, 0.12, 0.11, 0.2, SKIN, 0.5); r.pop(); if (p.far > 1) return;
    r.ball(0.055, 0.045, 0.04, '#d98a86', 0, -0.01, -0.3); eyes(r, p, 0.165, 0.045, -0.1, 0.045);
    for (const s of SIDES) r.push().move(s * 0.06, 0.1, 0.02).rz(-s * 0.25).ball(0.08, 0.19, 0.035, SKIN, 0, 0.08, 0).pop();
  },
  tail(r) { r.move(0, 0.03, 0.3).rx(0.25 + Math.PI / 2).pill(0.1, 0.34, 0.1, PLATE, 0, 0.13, 0, 0.35); },
};
export const armadillo = (r: Rig, p: Pose) => {
  if (p.act !== BALL && p.act !== BOLT) { beast(r, p, ARMADILLO); return; }
  // A ball, and away it rolls. It looks out once it thinks nobody is looking.
  const peep = p.act === BALL ? clamp01(Math.sin(p.rest * 1.9 - 1.6) * 2 - 1) : 0;
  r.push().move(0, 0.25, 0).rx(-p.s / 0.25);
  r.ball(0.46, 0.52, 0.52, PLATE);
  if (p.far < 2) for (let i = 0; i < 3; i++) r.push().rx(i * Math.PI / 3).ball(0.485, 0.545, 0.06, BAND).pop();
  if (p.coat.length) coat(r, p, [egg(0.46, 0.52, 0.52, PLATE, 0, 0, 0)], 0.25, ARMADILLO.size);
  r.pop();
  if (peep > 0 && p.far < 2) { r.push().move(0, 0.16, -0.2 - peep * 0.12); ARMADILLO.head(r, p); r.pop(); }
};

// ---- Crab
const SHELL = ['#e8562f', '#f5a52e', '#2f9f9a'];
const crabSkin = (c: string): Block[] => [egg(0.48, 0.25, 0.36, c, 0, 0.21, 0)];
const CRABS = SHELL.map(crabSkin);
export const crab = (r: Rig, p: Pose) => {
  const k = p.n % 3, c = SHELL[k], sunk = p.act === HIDE && p.rest > 0 ? clamp01(p.rest * 1.8) : 0, busy = p.s * 9, show = Math.max(p.alert, nowAndThen(p, 6, 1.4));
  // It goes sideways, whichever way it is going.
  if (p.go > 0.05 || p.act === HIDE) r.ry(p.n & 2 ? 1.57 : -1.57);
  r.move(0, -sunk * 0.27 + Math.abs(Math.sin(busy)) * 0.025 * p.go, 0).rz(Math.sin(busy) * 0.05 * p.go);
  if (sunk < 0.95) {
    blocks(r, CRABS[k], p.far); if (p.far < 2) r.ball(0.4, 0.16, 0.3, '#ffe0c0', 0, 0.16, 0);
    if (p.coat.length) coat(r, p, CRABS[k], 0, [0.6, 0.6, 0.4]);
    if (!p.far) for (const s of SIDES) for (let i = 0; i < 3; i++) {
      const lift = Math.max(0, Math.sin(busy + i * 2.1 + (s < 0 ? 1 : 0))) * 0.08 * p.go, z = (i - 0.8) * 0.12;
      r.bone(s * 0.18, 0.18, z, s * 0.34, 0.24 + lift, z * 1.4, 0.06, 0.05, c); r.bone(s * 0.34, 0.24 + lift, z * 1.4, s * 0.43, 0.01 + lift, z * 1.7, 0.05, 0.018, c);
    } else if (p.far < 2) r.ball(0.78, 0.1, 0.26, c, 0, 0.1, 0.02);
    // Come any nearer, then.
    for (const s of SIDES) {
      const up = show, snap = Math.max(0, Math.sin(p.t * 6 + s)) * show;
      r.push().move(s * 0.22, 0.22, -0.14).ry(-s * 0.35).rx(up * 1.15).pill(0.075, 0.075, 0.2, c, s * 0.02, 0, -0.07).move(s * 0.03, 0, -0.18).ball(0.18, 0.16, 0.17, c, 0, 0, -0.02);
      if (p.far < 2) r.push().rx(snap * 0.45).ball(0.08, 0.075, 0.18, '#ffd9b8', -s * 0.035, 0.03, -0.12).pop().push().rx(-snap * 0.3).ball(0.08, 0.07, 0.18, c, s * 0.03, -0.035, -0.12).pop();
      r.pop();
    }
  } else if (p.far < 2) r.ball(0.46, 0.08, 0.4, '#e6cb8e', 0, 0.26, 0);
  if (p.far > 1) return;
  for (const s of SIDES) r.push().move(s * 0.07, 0.3, -0.13).rz(-s * (0.12 + 0.2 * nowAndThen(p, 3 + s, 0.6, s))).pill(0.035, 0.14, 0.035, c, 0, 0.055, 0).ball(0.09, 0.09, 0.09, GLINT, 0, 0.14, 0).ball(0.045, 0.055, 0.03, INK, 0, 0.14, -0.038).pop();
};

// ---- Seal
/** One long smooth body, thick at the chest and drawn out to its tail, and what is pale under it. */
const sealOf = (c: string, belly: string): Block[] => [egg(0.76, 0.6, 1.5, c, 0, 0.3, -0.04), egg(0.4, 0.3, 0.7, c, 0, 0.19, 0.56), egg(0.64, 0.36, 1.2, belly, 0, 0.17, -0.12, 1)];
const SEALS = [['#7f8794', '#d5dae2', '#555b68'], ['#33333d', '#a8a4ae', '#22222a'], ['#c9a56a', '#f0dcb4', '#8a6a42']] as const, SEAL = SEALS.map(([c, b]) => sealOf(c, b));
export const seal = (r: Rig, p: Pose) => {
  const pup = p.look === YOUNG, [c, belly, dark] = pup ? ['#f7f5f0', '#ffffff', '#d8d4cc'] as const : SEALS[p.n % 3], skin = pup ? PUP : SEAL[p.n % 3], swims = p.wet > 0.3;
  // On its belly, a heave at a time, or on its back in the sun.
  const hump = swims ? 0 : Math.max(0, Math.sin(p.s * 4.4)) * p.go, back = p.act === SLEEP && p.lie > 0.5 && p.n % 3 === 0;
  r.move(0, hump * 0.12, 0).rx(swims ? Math.sin(p.t * 2 + p.n) * 0.05 : 0);
  if (back) r.move(0, 0.54, 0).rz(Math.PI);
  blocks(r, skin, p.far); if (p.coat.length) coat(r, p, skin, 0, [1.8, 0.8, 0.8]);
  if (!p.far) for (let i = 0; i < 5; i++) { const s = i & 1 ? 1 : -1; r.push().move(s * (0.3 - i % 3 * 0.05), 0.42 + i % 3 * 0.05, -0.36 + i * 0.19).rz(-s * 0.7).ball(0.13, 0.05, 0.15, dark).pop(); }
  for (const s of SIDES) {
    const wave = back ? 0.5 * nowAndThen(p, 5, 1.2, s) : 0;
    if (p.far < 2) r.push().move(s * 0.3, 0.12, -0.3).rz(-s * (0.35 - hump * 0.6 - wave)).ry(-s * (swims ? 0.9 + Math.sin(p.t * 5) * 0.4 * p.go : 0.35)).ball(0.46, 0.08, 0.22, dark, s * 0.17, 0, 0.02).pop();
    r.push().move(s * 0.1, 0.16, 0.74).ry(s * (0.25 + 0.12 * Math.sin(p.t * 2.4 + p.n))).rx(swims ? Math.sin(p.t * 6) * 0.35 * p.go : 0.15).ball(0.2, 0.07, 0.44, dark, 0, 0, 0.15).pop();
  }
  const up = back ? 0 : mix(0.28, 0.8, Math.max(p.alert, swims ? 0.4 : 0)) * (1 - p.lie * 0.9), bark = p.alert > 0.5 ? Math.max(0, Math.sin(p.t * 5 + p.n)) : 0;
  r.push().move(0, 0.34, -0.62).rx(up).ry(p.turn * 0.6).ball(0.5, 0.5, 0.74, c, 0, -0.03, -0.06).move(0, 0.06, -0.32).rx(-up + bark * 0.35).ry(p.turn * 0.4);
  r.ball(0.44, 0.4, 0.46, c, 0, 0.02, -0.03); if (p.far < 2) {
    r.ball(0.3, 0.19, 0.22, belly, 0, -0.04, -0.21).ball(0.1, 0.075, 0.06, INK, 0, 0.035, -0.305);
    const shut = p.act === SLEEP && p.lie > 0.5;
    for (const s of SIDES) { r.ball(0.1, shut ? 0.025 : 0.115, 0.06, INK, s * 0.125, 0.09, -0.19); if (!shut && !p.far) r.ball(0.035, 0.035, 0.035, GLINT, s * 0.125 + 0.018, 0.115, -0.212); }
    if (bark > 0.4) r.ball(0.17, 0.1, 0.16, '#c65a62', 0, -0.13, -0.22);
  }
  r.pop();
};
const PUP = sealOf('#f7f5f0', '#ffffff');
