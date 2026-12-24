// Everything that comes up on a line, out of boxes: each lies along z with its head toward -z and its middle at the rig, about a metre long before it is scaled.
import type { Rig } from '../../../kit/three/rig.ts';
import { C } from '../../paintball/look.ts';
import { gunModel } from '../../paintball/guns.ts';
import { RIFLE } from '../../paintball/rules.ts';
import { CATCHES } from './fish.ts';

const { ink, cream, yellow } = C;
const Q = Math.PI / 4;
const WHITE = '#fffaf0', WEED = '#3f8f4a', WEED2 = '#2f7a3f';
/** Swims in the air by `w`: its back half swings to the side. */
type Draw = (r: Rig, w: number) => void;
const eye = (r: Rig, x: number, y: number, z: number, k = 1) => { for (const s of [-1, 1]) r.ball(0.035, 0.1 * k, 0.1 * k, WHITE, s * x, y, z).ball(0.03, 0.062 * k, 0.062 * k, ink, s * (x + 0.007), y + 0.004, z - 0.01 * k); };
/**
 * A fish in four lengths that bend, each as thick where it starts as the one before it ends: its side, a dark back laid over that and a pale belly under it, a fin along the back, one either side and a tail.
 * `h` and `w` are how tall and wide it is at its middle.
 */
function fish(r: Rig, swing: number, o: { h: number; w: number; back: string; side: string; belly: string; fin: string; tail?: number; dots?: string; bars?: string; dorsal?: number }, more?: (part: number) => void) {
  const { h, w, back, side, belly, fin } = o, lengths = [0.17, 0.26, 0.24, 0.18], thick = [0.62, 0.98, 1, 0.72, 0.34];
  r.push().move(0, 0, -0.36);
  lengths.forEach((len, i) => {
    r.move(0, 0, i ? len / 2 : 0);
    const H = h * Math.max(thick[i], thick[i + 1]), W = w * Math.max(thick[i], thick[i + 1]), a = w * thick[i], b = w * thick[i + 1], tall = h / w, n = len / 2, from = i ? -n : -n + 0.02;
    r.bone(0, 0, from, 0, 0, n, a, b, side, tall).bone(0, h * thick[i] * 0.24, from, 0, h * thick[i + 1] * 0.24, n, a * 0.86, b * 0.86, back, tall * 0.7).bone(0, -h * thick[i] * 0.24, from, 0, -h * thick[i + 1] * 0.24, n, a * 0.88, b * 0.88, belly, tall * 0.68);
    if (o.bars && i) for (const s of [-1, 1]) r.ball(0.02, H * 0.66, len * 0.3, o.bars, s * W * 0.47, H * 0.1, -len * 0.05);
    if (o.dots && i < 3) for (const s of [-1, 1]) for (let k = 0; k < 2; k++) r.ball(0.02, 0.036, 0.036, o.dots, s * W * 0.46, H * (0.14 - k * 0.2), len * (k * 0.5 - 0.25));
    more?.(i);
    r.move(0, 0, len / 2).ry(swing * (0.3 + i * 0.25));
  });
  // Its tail, forked, and the fins from where its middle was.
  for (const s of [-1, 1]) r.push().move(0, 0, -0.03).rx(-s * 0.68).ball(w * 0.2, Math.min(0.13, h * 0.42) * (o.tail ?? 1), 0.34 * (o.tail ?? 1), fin, 0, 0, 0.13 * (o.tail ?? 1)).pop();
  r.pop();
  const d = o.dorsal ?? 1;
  r.push().move(0, h * 0.56, 0.03).rx(-0.22).ball(w * 0.2, 0.26 * d, 0.32, fin, 0, -0.02, 0).pop();
  r.ball(w * 0.18, 0.14, 0.16, fin, 0, -h * 0.46, 0.12);
  for (const s of [-1, 1]) r.push().move(s * w * 0.5, -h * 0.12, -0.15).ry(s * 0.5).rz(s * -0.5).ball(0.035, 0.12, 0.21, fin, 0, -0.02, 0.06).pop();
}
const plain = (o: Parameters<typeof fish>[2], look: { x: number; y: number; z: number; k?: number }, more?: (r: Rig, w: number) => void): Draw => (r, w) => { fish(r, w, o); eye(r, look.x, look.y, look.z, look.k); more?.(r, w); };
const DRAWN: Record<string, Draw> = {
  // Green over pink over silver, speckled all along.
  trout: plain({ h: 0.27, w: 0.15, back: '#5f8f56', side: '#f08a8c', belly: '#eef0e2', fin: '#e2785f', dots: '#2f4a3a' }, { x: 0.056, y: 0.05, z: -0.4 }, r => { for (const s of [-1, 1]) r.ball(0.03, 0.055, 0.56, '#ff5f7a', s * 0.074, 0.005, -0.06); }),
  sunfish: plain({ h: 0.46, w: 0.13, back: '#2f9f9a', side: '#ffb52e', belly: '#ff7a2e', fin: '#2f7f8f', tail: 0.8, dorsal: 1.5 }, { x: 0.05, y: 0.06, z: -0.4, k: 1.1 }, r => { for (const s of [-1, 1]) r.ball(0.03, 0.12, 0.11, '#1f4f8f', s * 0.06, 0.02, -0.24).ball(0.03, 0.06, 0.2, '#39d0d8', s * 0.063, -0.03, -0.07); }),
  perch: plain({ h: 0.34, w: 0.14, back: '#4f7a34', side: '#b9c94a', belly: '#f4efd0', fin: '#f0603c', bars: '#3f5f2c', dorsal: 1.7 }, { x: 0.054, y: 0.05, z: -0.4 }),
  pike(r, w) {
    fish(r, w, { h: 0.2, w: 0.13, back: '#4a6a3a', side: '#7f9f4a', belly: '#eae6c4', fin: '#c0703a', dots: '#e6eaa0', dorsal: 0.6 });
    // A long flat jaw, open, with all its teeth.
    r.push().move(0, 0.03, -0.5).rx(0.12).pill(0.11, 0.05, 0.3, '#5a7a42', 0, 0, -0.06); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) r.push().move(s * 0.035, -0.02, 0 - i * 0.06).rx(Math.PI).can(0.022, 0.045, 0.022, WHITE, 0, 0.018, 0, 0.1).pop(); r.pop();
    r.push().move(0, -0.035, -0.5).rx(-0.28).pill(0.1, 0.04, 0.29, '#d8d6a8', 0, 0, -0.06).ball(0.06, 0.022, 0.2, '#e0607a', 0, 0.018, -0.05); r.pop();
    eye(r, 0.052, 0.055, -0.41, 0.8);
  },
  salmon: plain({ h: 0.29, w: 0.16, back: '#3f7f5a', side: '#ff5a4a', belly: '#ffb09a', fin: '#4f9f6a', dots: '#8f2a2a' }, { x: 0.06, y: 0.05, z: -0.4 }, r => { r.push().move(0, -0.03, -0.5).rx(0.5).pill(0.07, 0.06, 0.15, '#3f7f5a').pop(); r.push().move(0, -0.07, -0.5).rx(-0.5).pill(0.055, 0.05, 0.14, '#5a9f72').pop(); }),
  catfish(r, w) {
    fish(r, w, { h: 0.25, w: 0.22, back: '#4a5568', side: '#6d7a90', belly: '#e8dcc8', fin: '#3d4658', tail: 0.9, dorsal: 0.8 });
    r.ball(0.29, 0.18, 0.27, '#5d6a80', 0, 0, -0.42).ball(0.27, 0.1, 0.25, '#e8dcc8', 0, -0.05, -0.42).pill(0.17, 0.022, 0.03, '#8f3a4a', 0, -0.035, -0.535);
    for (const s of [-1, 1]) for (const [y, a, l] of [[0.02, 0.9, 0.3], [-0.05, 0.4, 0.22], [-0.09, 0.15, 0.16]]) r.push().move(s * 0.1, y, -0.5).ry(-s * a).rx(-0.25 + w * 0.6).bone(0, 0, 0, 0, 0, -l, 0.026, 0.01, '#2d3446').pop();
    eye(r, 0.132, 0.04, -0.44, 0.7);
  },
  eel(r, w) {
    // A long one, in many short lengths, sparking.
    r.push().move(0, 0, -0.62).ball(0.15, 0.14, 0.24, '#4a3f8f', 0, 0, -0.02).ball(0.135, 0.09, 0.22, yellow, 0, -0.03, -0.022); eye(r, 0.066, 0.025, -0.05, 0.6);
    for (let i = 0; i < 11; i++) { const k = 0.13 - i * 0.007; r.move(0, 0, 0.055).ry(Math.sin(i * 0.85 + w * 7) * 0.4).rx(Math.sin(i * 0.6 + w * 4) * 0.12).move(0, 0, 0.055).bone(0, 0, -0.055, 0, 0, 0.055, k, k - 0.007, '#4a3f8f').ball(k * 0.8, k * 0.6, 0.18, yellow, 0, -k * 0.27, 0).ball(0.03, 0.09, 0.16, '#7f74e0', 0, k * 0.5, 0); if (i % 3 === 1) r.push().rz(w * 30 + i).ball(0.03, 0.42 * Math.abs(Math.sin(w * 40 + i * 2)), 0.03, '#fff6a0').rz(1.3).ball(0.03, 0.3 * Math.abs(Math.cos(w * 37 + i)), 0.03, '#bff4ff').pop(); }
    r.pop();
  },
  mackerel: plain({ h: 0.21, w: 0.13, back: '#1f7f9f', side: '#8fd0d8', belly: '#f4faf6', fin: '#2f6f8f', bars: '#174f6f', tail: 1.15 }, { x: 0.05, y: 0.035, z: -0.4, k: 0.9 }),
  snapper: plain({ h: 0.38, w: 0.16, back: '#c8283c', side: '#f0503c', belly: '#ffc0a8', fin: '#e03a30', dorsal: 1.6 }, { x: 0.062, y: 0.07, z: -0.4, k: 1.2 }),
  puffer(r, w) {
    // Blown up like a ball, and cross about it.
    const k = 1 + Math.sin(w * 9) * 0.03;
    r.push().scale(k).ball(0.54, 0.52, 0.56, '#f2b632').ball(0.5, 0.4, 0.52, '#fff3d6', 0, -0.075, 0);
    for (let i = 0; i < 18; i++) { const a = i * 2.4, y = 1 - (i + 0.5) / 9, q = Math.sqrt(1 - y * y); r.push().ry(a).rx(Math.asin(y)).rx(-Math.PI / 2).can(0.045, 0.1, 0.045, y < -0.3 ? '#e8d6a8' : '#a86a1c', 0, 0.28 + q * 0.02, 0, 0.05).pop(); }
    for (const [x, z] of [[-0.12, 0.06], [0.1, 0.1], [0, -0.06], [0.14, -0.1], [-0.14, -0.12]]) r.ball(0.08, 0.03, 0.08, '#a86a1c', x, 0.245 - (x * x + z * z) * 1.1, z);
    for (const s of [-1, 1]) { r.ball(0.1, 0.14, 0.14, WHITE, s * 0.17, 0.08, -0.19).ball(0.06, 0.08, 0.06, ink, s * 0.185, 0.08, -0.24); r.push().move(s * 0.27, 0, 0.04).rz(s * (0.3 + Math.sin(w * 30) * 0.4)).ball(0.18, 0.04, 0.15, '#ff9a2e', s * 0.05, 0, 0).pop(); }
    r.ball(0.12, 0.08, 0.06, '#ff8f7a', 0, -0.02, -0.275).ball(0.07, 0.034, 0.03, ink, 0, -0.02, -0.3); r.push().move(0, 0, 0.27).ry(w).ball(0.04, 0.2, 0.18, '#ff9a2e', 0, 0, 0.06).pop(); r.pop();
  },
  flyer: plain({ h: 0.17, w: 0.13, back: '#2f5fd0', side: '#6fa8f0', belly: '#f0f8ff', fin: '#2f4fb0', tail: 1.2, dorsal: 0.6 }, { x: 0.05, y: 0.03, z: -0.4 }, (r, w) => {
    // Wings of fins, beating.
    for (const s of [-1, 1]) { r.push().move(s * 0.06, 0.03, -0.12).rz(s * (0.35 + Math.sin(w * 22) * 0.5)); for (let i = 0; i < 3; i++) r.push().ry(-s * (0.15 + i * 0.36)).ball(0.5 - i * 0.08, 0.018, 0.15, i & 1 ? '#9fd4ff' : '#c4e8ff', s * (0.23 - i * 0.03), 0, 0.02).bone(0, 0, -0.03, s * (0.47 - i * 0.08), 0, 0, 0.024, 0.014, '#2f4fb0').pop(); r.pop(); }
  }),
  crab(r, w) {
    r.ball(0.58, 0.29, 0.43, '#e8503a', 0, 0.01, 0).ball(0.5, 0.18, 0.38, '#ffd2b0', 0, -0.05, 0);
    for (const s of [-1, 1]) {
      r.can(0.04, 0.16, 0.04, '#e8503a', s * 0.09, 0.16, -0.13).ball(0.095, 0.095, 0.095, WHITE, s * 0.09, 0.25, -0.13).ball(0.055, 0.06, 0.035, ink, s * 0.09, 0.25, -0.17);
      for (let i = 0; i < 3; i++) r.push().move(s * 0.24, -0.03, 0.12 - i * 0.12).rz(s * (-0.25 + Math.sin(w * 24 + i * 2) * 0.25)).bone(0, 0, 0, s * 0.2, 0, 0, 0.055, 0.055, '#d8432f').move(s * 0.2, 0, 0).rz(-s * 0.9).bone(0, 0, 0, s * 0.17, 0, 0, 0.05, 0.02, '#d8432f').pop();
      // Claws up, snapping.
      const open = 0.25 + Math.abs(Math.sin(w * 16 + s)) * 0.4;
      r.push().move(s * 0.26, 0.04, -0.16).ry(-s * 0.5).rx(0.7).bone(0, 0, 0, 0, 0, -0.2, 0.08, 0.1, '#d8432f').move(0, 0, -0.22).ball(0.2, 0.17, 0.19, '#e8503a');
      r.push().move(0, 0.03, -0.06).rx(open).bone(0, 0.02, 0, 0, 0.02, -0.17, 0.12, 0.05, '#e8503a', 0.6).pop().push().move(0, -0.03, -0.06).rx(-open * 0.5).bone(0, -0.02, 0, 0, -0.02, -0.14, 0.1, 0.04, '#ffd2b0', 0.6).pop().pop();
    }
    r.pill(0.14, 0.022, 0.03, ink, 0, 0, -0.208);
  },
  octopus(r, w) {
    r.ball(0.4, 0.5, 0.38, '#b05ad0', 0, 0.23, 0).ball(0.4, 0.18, 0.38, '#b05ad0', 0, 0.02, 0);
    for (const [x, y, z] of [[0.1, 0.4, -0.13], [-0.12, 0.36, 0.1], [0.05, 0.34, 0.15]]) r.ball(0.09, 0.09, 0.09, '#d89af0', x, y - 0.02, z);
    for (const s of [-1, 1]) r.ball(0.13, 0.15, 0.08, WHITE, s * 0.09, 0.17, -0.155).pill(0.08, 0.045, 0.04, ink, s * 0.09, 0.16, -0.19).pill(0.13, 0.045, 0.06, '#8f3ab0', s * 0.09, 0.235, -0.165);
    for (let i = 0; i < 8; i++) { r.push().ry(i * Math.PI / 4 + 0.39).move(0, -0.02, -0.15); for (let j = 0; j < 5; j++) { const k = 0.1 - j * 0.015; r.rx((j ? 0.35 : -0.9) * Math.sin(w * 9 + i * 1.7 + j * 0.8) * 0.8 - (j ? 0.1 : 0.6)).bone(0, 0, 0, 0, 0, -0.1, k * 1.05, k * 1.05 - 0.016, '#b05ad0'); if (j) r.ball(k * 0.6, 0.03, 0.06, '#ffc8e8', 0, -k * 0.46, -0.05); r.move(0, 0, -0.1); } r.pop(); }
  },
  swordfish(r, w) {
    fish(r, w, { h: 0.24, w: 0.16, back: '#23408f', side: '#5f82c8', belly: '#eef2f8', fin: '#1c2f6f', tail: 1.7, dorsal: 1.4 });
    // Its sword, and a tall fin like a sail.
    r.bone(0, 0.02, -0.42, 0, 0.02, -1.02, 0.09, 0.016, '#2f4a94'); r.push().move(0, 0.16, -0.16).rx(-0.35).can(0.04, 0.32, 0.2, '#1c2f6f', 0, 0.08, 0, 0.25, 0.7).pop();
    eye(r, 0.062, 0.035, -0.41, 1);
  },
  lantern(r, w) {
    // Dark, all mouth and teeth, with a light hung out over it and more along its side.
    r.ball(0.41, 0.46, 0.52, '#4a3f94', 0, 0.03, -0.06).bone(0, 0.02, 0.1, 0, 0.02, 0.42, 0.3, 0.12, '#4a3f94');
    r.ball(0.33, 0.19, 0.16, '#7a1f4a', 0, -0.07, -0.245); r.push().move(0, -0.16, -0.24).rx(-0.3).ball(0.38, 0.1, 0.27, '#4a3f94', 0, 0, -0.04); for (let i = 0; i < 5; i++) r.can(0.04, 0.12, 0.03, '#f0fff0', -0.12 + i * 0.06, 0.07, -0.13, 0.1); r.pop();
    for (let i = 0; i < 4; i++) r.push().move(-0.09 + i * 0.06, 0.02, -0.3).rx(Math.PI).can(0.04, 0.1, 0.03, '#f0fff0', 0, 0.03, 0, 0.1).pop();
    for (const s of [-1, 1]) { r.ball(0.07, 0.13, 0.13, '#d8fff4', s * 0.165, 0.1, -0.17).ball(0.04, 0.065, 0.065, ink, s * 0.187, 0.1, -0.195); for (let i = 0; i < 4; i++) r.ball(0.04, 0.05, 0.05, '#5cffd8', s * (0.185 - i * 0.034), -0.03, 0.02 + i * 0.1); r.push().move(s * 0.17, 0, 0.06).ry(s * 0.6).ball(0.035, 0.16, 0.22, '#7a6fd0', 0, 0, 0.08).pop(); }
    r.push().move(0, 0.03, 0.44).ry(w).ball(0.04, 0.32, 0.22, '#7a6fd0', 0, 0, 0.08).pop();
    r.bone(0, 0.23, -0.1, 0, 0.46, -0.22, 0.04, 0.03, '#4a3f94').bone(0, 0.46, -0.22, 0, 0.4, -0.42, 0.03, 0.022, '#4a3f94').ball(0.17, 0.17, 0.17, '#9ffff0', 0, 0.36, -0.44);
  },
  lobster(r, w) {
    r.ball(0.21, 0.19, 0.42, '#e8432a', 0, 0, -0.12); r.push().move(0, 0, 0.05); for (let i = 0; i < 5; i++) r.rx(-0.16 + Math.sin(w * 14) * 0.08).ball(0.18 - i * 0.014, 0.13, 0.13, i & 1 ? '#ff7a4a' : '#e8432a', 0, 0, 0.04).move(0, 0, 0.08); for (const a of [-0.6, 0, 0.6]) r.push().ry(a).ball(0.1, 0.035, 0.19, '#ff7a4a', 0, 0, 0.08).pop(); r.pop();
    for (const s of [-1, 1]) {
      r.ball(0.055, 0.065, 0.055, ink, s * 0.055, 0.1, -0.24); r.push().move(s * 0.04, 0.05, -0.28).ry(-s * 0.3).rx(0.5).bone(0, 0, 0, 0, 0, -0.5, 0.024, 0.01, '#d82a14').pop();
      for (let i = 0; i < 3; i++) r.push().move(s * 0.08, -0.05, -0.18 + i * 0.09).rz(-s * 0.7).bone(0, 0, 0, s * 0.16, 0, 0, 0.035, 0.016, '#d82a14').pop();
      r.push().move(s * 0.09, 0, -0.26).ry(-s * 0.55).bone(0, 0, 0, 0, 0, -0.2, 0.05, 0.075, '#d82a14').move(0, 0, -0.28).ball(0.17, 0.11, 0.25, '#e8432a').bone(-s * 0.04, 0, -0.07, -s * 0.045, 0, -0.21, 0.07, 0.03, '#e8432a').bone(s * 0.05, 0, -0.07, s * 0.035, 0, -0.18, 0.055, 0.025, '#ff7a4a').pop();
    }
  },
  // Pale, with a slice of lemon on it and a sprig of parsley.
  poached: plain({ h: 0.26, w: 0.15, back: '#e8a08a', side: '#ffc4ac', belly: '#fff0e2', fin: '#e08a72' }, { x: 0.056, y: 0.05, z: -0.4 }, r => { r.push().move(0.079, 0.02, 0.02).ry(0.1).rz(Math.PI / 2).can(0.16, 0.03, 0.16, yellow).can(0.11, 0.036, 0.11, '#fff3a8').pop(); r.push().move(0, 0.17, -0.12).rz(0.4).can(0.03, 0.12, 0.03, WEED).ball(0.13, 0.08, 0.11, '#4fb05a', 0, 0.07, 0).pop(); }),
  golden(r, w) {
    fish(r, w, { h: 0.36, w: 0.19, back: '#f0a010', side: '#ffc21a', belly: '#ffe9a0', fin: '#ff9d1a', tail: 1.5, dorsal: 1.5, dots: '#fff2b0' });
    // A little crown, and a shine that turns about it.
    r.push().move(0, 0.17, -0.38).can(0.15, 0.05, 0.15, '#fff2b0'); for (let i = 0; i < 5; i++) r.push().ry(i * Math.PI * 0.4).can(0.05, 0.08, 0.03, '#fff2b0', 0, 0.05, -0.058, 0.1).ball(0.03, 0.03, 0.03, '#ff5a7a', 0, 0.09, -0.058).pop(); r.pop();
    for (const s of [-1, 1]) r.push().move(s * 0.07, -0.07, -0.47).rx(0.7).bone(0, 0, 0.04, 0, 0, -0.1, 0.03, 0.012, '#ff9d1a').pop();
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + w * 5, k = 0.05 * Math.abs(Math.sin(w * 13 + i * 2)); r.push().move(Math.cos(a) * 0.36, Math.sin(a) * 0.3, Math.sin(i * 3.1) * 0.4).rz(a).ball(k * 3.6, k * 0.7, k * 0.6, '#fffbe0').ball(k * 0.7, k * 3.6, k * 0.6, '#fffbe0').pop(); }
    eye(r, 0.072, 0.06, -0.4, 1.1);
  },
  boot(r) {
    r.push().ry(Math.PI).can(0.25, 0.46, 0.28, '#b5763c', 0, 0.1, -0.1, 1.08).can(0.31, 0.1, 0.33, '#6b4226', 0, 0.31, -0.1).pill(0.25, 0.23, 0.5, '#b5763c', 0, -0.12, 0.05).soft(0.27, 0.07, 0.53, '#2d2520', 0, -0.24, 0.05, 0.9).soft(0.26, 0.08, 0.16, '#2d2520', 0, -0.29, -0.13, 0.6);
    for (let i = 0; i < 3; i++) r.pill(0.15, 0.03, 0.03, cream, 0, 0.2 - i * 0.09, 0.043);
    r.can(0.23, 0.012, 0.25, '#1d1814', 0, 0.36, -0.1); r.pop(); weeds(r, 0.32);
  },
  bottle(r) {
    // Green glass, a cork, and a rolled map inside.
    r.push().rx(-Math.PI / 2).can(0.25, 0.42, 0.25, '#4fae8a', 0, -0.13, 0, 1, 0.4).can(0.24, 0.14, 0.24, '#4fae8a', 0, 0.13, 0, 0.4, 0.6).can(0.095, 0.22, 0.095, '#4fae8a', 0, 0.25, 0).can(0.12, 0.05, 0.12, '#6fcaa4', 0, 0.33, 0).can(0.08, 0.09, 0.08, '#c8935a', 0, 0.39, 0).pop();
    r.soft(0.03, 0.15, 0.28, '#f2dfb0', 0.118, 0, 0.12, 0.5).push().move(0.13, 0, 0.12).rx(Q).pill(0.02, 0.03, 0.12, '#d9662f').pill(0.02, 0.12, 0.03, '#d9662f').pop(); weeds(r, 0.2);
  },
  box(r) {
    r.box(0.5, 0.3, 0.36, '#5f7a3a').box(0.54, 0.07, 0.4, '#4a6230', 0, 0.12, 0).box(0.54, 0.05, 0.4, '#4a6230', 0, -0.13, 0); for (const s of [-1, 1]) r.box(0.06, 0.32, 0.38, '#3f5428', s * 0.17, 0, 0).box(0.03, 0.05, 0.16, '#c8a86a', s * 0.27, 0.03, 0);
    r.push().move(0, -0.01, -0.182).rx(Math.PI / 2).can(0.19, 0.02, 0.19, yellow).pop().ball(0.09, 0.12, 0.03, ink, 0, -0.01, -0.186).box(0.07, 0.07, 0.03, '#c0c6d2', 0, 0.12, -0.21); weeds(r, 0.24);
  },
  gun(r) { r.push().move(0, 0, 0.1); gunModel(r, RIFLE, '#2f7de0'); r.pop(); weeds(r, 0.14); },
  duck(r) {
    r.ball(0.38, 0.32, 0.54, yellow, 0, -0.06, 0.05).push().move(0, 0, 0.25).rx(0.6).can(0.18, 0.2, 0.1, yellow, 0, 0.05, 0, 0.3, 0.7).pop().ball(0.29, 0.29, 0.29, yellow, 0, 0.2, -0.12).ball(0.17, 0.08, 0.18, '#ff8a1f', 0, 0.16, -0.27);
    for (const s of [-1, 1]) r.ball(0.08, 0.16, 0.29, '#ffdd6a', s * 0.175, -0.04, 0.09).ball(0.04, 0.075, 0.065, ink, s * 0.115, 0.23, -0.2).ball(0.02, 0.025, 0.025, WHITE, s * 0.13, 0.25, -0.22);
  },
};
/** Weed hung over something that has been down there a while, still dripping. */
function weeds(r: Rig, wide: number) {
  for (let i = 0; i < 4; i++) { const s = i & 1 ? 1 : -1; r.push().move(s * wide * (0.3 + i * 0.12), 0.1, -0.14 + i * 0.09).rz(s * 0.2).pill(0.06, 0.36 - i * 0.04, 0.04, i & 1 ? WEED : WEED2, 0, -0.1, 0).ball(0.1, 0.07, 0.04, i & 1 ? WEED : WEED2, 0.035, -0.12, 0).pop(); }
}
/** Which of these give off light of their own. */
export const GLOWS = new Set(['lantern', 'golden', 'eel']);
/** How long each is in the hand, in metres, from the smallest to the biggest. */
const LONG: Record<string, readonly [number, number]> = { trout: [0.6, 1.1], sunfish: [0.45, 0.75], perch: [0.5, 0.85], pike: [0.95, 1.5], salmon: [0.9, 1.4], catfish: [0.8, 1.5], eel: [0.8, 1.15], mackerel: [0.5, 0.8], snapper: [0.65, 1.15], puffer: [0.7, 1.15], flyer: [0.55, 0.8], crab: [0.6, 1.1], octopus: [0.6, 1], swordfish: [1.35, 1.9], lantern: [0.7, 1.15], lobster: [0.7, 1.15], poached: [0.6, 1], golden: [1, 1.2] };
/** `i` of CATCHES, `size` from 0 to 1, and `w` for how it wriggles. */
export function catching(r: Rig, i: number, size: number, w: number) {
  const { id } = CATCHES[i], [a, b] = LONG[id] ?? [0.8, 0.8];
  r.push().scale(a + (b - a) * size); DRAWN[id](r, w); r.pop();
}
