// The animals, the exhibits and the furniture, out of boxes. Each stands with its feet at the rig, looking along -z. No three.js here, so the tutorial can draw them too.
import { COLORS } from '../../shared/protocol.ts';
import type { Rig } from '../../kit/three/rig.ts';

const INK = '#191427';
type Fur = { fur: string; dark: string; light: string; eye: string; nose: string };
const LIVE: Fur = { fur: '#8d8a98', dark: '#2a2635', light: '#d9d6de', eye: '#f4f1ea', nose: INK };
const MARBLE: Fur = { fur: '#e3ded5', dark: '#bab3aa', light: '#f2efe8', eye: '#e3ded5', nose: '#bab3aa' };

/** Where each statue pose puts the hands, from the shoulder: [left, right] as [sideways out, up, forward]. */
const ARMS: [left: [number, number, number], right: [number, number, number]][] = [
  [[0.04, -0.2, 0.1], [0.02, 0.14, 0.22]], // the thinker: one hand at the chin
  [[0.3, 0.02, 0], [0.3, 0.02, 0]], // arms out
  [[0.06, -0.22, 0.05], [0.12, 0.34, 0.02]], // waving
  [[0.02, -0.12, 0.18], [0.02, -0.12, 0.18]], // hands folded
  [[0.08, 0.32, 0], [0.08, 0.32, 0]], // both up, under a hat
  [[0.3, -0.04, 0], [0.06, 0.3, 0.18]], // pointing the way
];
export const POSES = ARMS.length;

export type Raccoon = {
  /** A room colour, for the scarf. Statues have none, unless someone is posing who can be told apart. */
  color?: number;
  /** A statue's pose. */
  pose?: number;
  /** How far through a stride, and how fast. */
  stride?: number; pace?: number;
  /** Holding treasure up over its head: which. */
  carry?: number;
  /** Rattling the bars of the cell. */
  rattle?: number;
};
/** A raccoon on its hind legs, about 1 m tall. With a pose it is marble, whoever is inside. */
export function raccoon(r: Rig, o: Raccoon) {
  const c = o.pose === undefined ? LIVE : MARBLE, pace = o.pace ?? 0, stride = o.stride ?? 0, bob = Math.abs(Math.sin(stride)) * 0.04 * pace;
  r.push().move(0, bob, 0);
  // Legs and feet.
  for (const s of [-1, 1]) {
    const swing = Math.sin(stride + (s > 0 ? 0 : Math.PI)) * 0.6 * pace;
    r.push().move(s * 0.1, 0.32, 0).rx(swing).box(0.12, 0.3, 0.13, c.fur, 0, -0.15, 0).box(0.13, 0.05, 0.2, c.dark, 0, -0.3, -0.03).pop();
  }
  // Body, belly and the tail with its rings.
  r.box(0.4, 0.4, 0.3, c.fur, 0, 0.52, 0).box(0.26, 0.3, 0.02, c.light, 0, 0.5, -0.155);
  r.push().move(0, 0.38, 0.15).rx(-0.7 + Math.sin(stride * 0.5) * 0.15 * pace);
  for (let i = 0; i < 5; i++) r.box(0.13 - i * 0.008, 0.13 - i * 0.008, 0.11, i % 2 ? c.dark : c.fur, 0, 0, 0.06 + i * 0.1);
  r.pop();
  // A scarf in their colour.
  if (o.color !== undefined) r.box(0.42, 0.07, 0.32, COLORS[o.color] ?? COLORS[0], 0, 0.71, 0);
  // Arms: walking, holding treasure up, gripping the bars, or posed.
  const sh = 0.66;
  for (const s of [-1, 1]) {
    const i = s < 0 ? 0 : 1;
    let hand: [number, number, number];
    if (o.pose !== undefined) { const [x, y, z] = ARMS[o.pose % POSES][i]; hand = [s * (0.2 + x), sh + y, -z]; }
    else if (o.carry !== undefined) hand = [s * 0.14, sh + 0.36, -0.06];
    else if (o.rattle !== undefined) hand = [s * 0.16, sh + 0.05 + Math.sin(o.rattle * 60 + s) * 0.03, -0.3];
    else hand = [s * 0.26, sh - 0.24, Math.sin(stride + (s > 0 ? Math.PI : 0)) * 0.12 * pace];
    r.limb(s * 0.2, sh, 0, hand[0], hand[1], hand[2], 0.085, c.fur);
    r.box(0.09, 0.09, 0.09, c.dark, hand[0], hand[1], hand[2]);
  }
  if (o.carry !== undefined) { r.push().move(0, sh + 0.46, -0.06); loot(r, o.carry, 0.8); r.pop(); }
  // Head: grey, with the mask, white brows and cheeks, a snout and round ears.
  r.push().move(0, 0.9, 0);
  r.box(0.36, 0.28, 0.3, c.fur);
  r.box(0.38, 0.09, 0.04, c.dark, 0, 0.01, -0.15);
  r.box(0.3, 0.04, 0.04, c.light, 0, 0.08, -0.155).box(0.12, 0.06, 0.04, c.light, -0.11, -0.08, -0.155).box(0.12, 0.06, 0.04, c.light, 0.11, -0.08, -0.155);
  for (const s of [-1, 1]) {
    r.box(0.06, 0.05, 0.02, c.eye, s * 0.09, 0.01, -0.172);
    if (o.pose === undefined) r.box(0.03, 0.035, 0.02, INK, s * 0.09, 0.01, -0.18);
    r.box(0.1, 0.1, 0.06, c.dark, s * 0.13, 0.18, 0.02).box(0.06, 0.06, 0.065, c.light, s * 0.13, 0.17, 0.02);
  }
  r.box(0.14, 0.1, 0.12, c.light, 0, -0.07, -0.2).box(0.06, 0.04, 0.04, c.nose, 0, -0.04, -0.27);
  if (o.pose === 4) r.box(0.32, 0.03, 0.32, c.dark, 0, 0.16, 0).box(0.2, 0.14, 0.2, c.dark, 0, 0.24, 0);
  r.pop();
  r.pop();
}

export type Badger = { color: number; stride: number; pace: number; stunned: boolean; now: number; /** How far the flashlight tips up or down. */ pitch: number };
/** The guard: a badger in a uniform and cap, with a flashlight, about 1.6 m tall. */
export function badger(r: Rig, o: Badger) {
  const suit = shadeOf(COLORS[o.color] ?? COLORS[6], -0.55), cap = COLORS[o.color] ?? COLORS[6], fur = '#2a2732', white = '#efeae0', bob = Math.abs(Math.sin(o.stride)) * 0.04 * o.pace;
  r.push().move(0, bob, 0);
  for (const s of [-1, 1]) {
    const swing = Math.sin(o.stride + (s > 0 ? 0 : Math.PI)) * 0.55 * o.pace;
    r.push().move(s * 0.14, 0.55, 0).rx(swing).box(0.17, 0.5, 0.18, suit, 0, -0.25, 0).box(0.18, 0.08, 0.27, INK, 0, -0.51, -0.04).pop();
  }
  r.box(0.54, 0.62, 0.36, suit, 0, 0.86, 0);
  r.box(0.56, 0.06, 0.38, INK, 0, 0.58, 0).box(0.08, 0.06, 0.02, '#d8b45f', 0, 0.58, -0.2); // belt
  r.box(0.09, 0.1, 0.02, '#f5c65a', 0.14, 1.04, -0.19); // badge
  // The left arm swings, and the right holds the flashlight out ahead.
  const swing = Math.sin(o.stride + Math.PI) * 0.4 * o.pace;
  r.push().move(-0.32, 1.1, 0).rx(swing).box(0.14, 0.46, 0.15, suit, 0, -0.22, 0).box(0.12, 0.1, 0.12, fur, 0, -0.48, 0).pop();
  r.push().move(0.3, 1.1, 0).rx(Math.PI / 2 - 0.2 + o.pitch);
  r.box(0.14, 0.42, 0.15, suit, 0, -0.2, 0).box(0.12, 0.1, 0.12, fur, 0, -0.44, 0);
  r.push().move(0, -0.5, -0.02).rx(-Math.PI / 2);
  torch(r);
  r.pop();
  r.pop();
  // Head: white with the two black stripes, a snout, small ears and a cap.
  r.push().move(0, 1.38, 0);
  r.box(0.42, 0.36, 0.38, white);
  for (const s of [-1, 1]) {
    r.box(0.09, 0.3, 0.4, fur, s * 0.11, 0.02, 0);
    r.box(0.09, 0.08, 0.06, fur, s * 0.2, 0.16, 0.06);
    if (o.stunned) r.box(0.07, 0.02, 0.02, white, s * 0.11, 0.02, -0.205); else r.box(0.04, 0.04, 0.02, white, s * 0.11, 0.02, -0.205);
  }
  r.box(0.16, 0.12, 0.14, white, 0, -0.1, -0.24).box(0.07, 0.05, 0.04, INK, 0, -0.06, -0.31);
  r.box(0.46, 0.12, 0.42, cap, 0, 0.23, 0.01).box(0.42, 0.03, 0.18, cap, 0, 0.18, -0.26).box(0.07, 0.07, 0.02, '#f5c65a', 0, 0.24, -0.205);
  if (o.stunned) for (let i = 0; i < 3; i++) { const a = o.now * 4 + i * 2.1; r.box(0.07, 0.07, 0.07, '#f5c65a', Math.cos(a) * 0.32, 0.42, Math.sin(a) * 0.32); }
  r.pop();
  r.pop();
}
/** A flashlight pointing along -z, its lens at the front. */
export function torch(r: Rig) { r.box(0.08, 0.08, 0.26, '#22202b', 0, 0, 0).box(0.12, 0.12, 0.06, '#4b4650', 0, 0, -0.14).box(0.1, 0.1, 0.02, '#fff3c4', 0, 0, -0.175); }

/** Each exhibit's colour and what it is made of, in the order of LOOT in rules.ts. */
export const LOOT_COLORS = ['#f5c65a', '#e8b877', '#e05f7c', '#b9c4d0', '#e9e4da', '#8fe3ff', '#d5f2ff', '#d98a3f', '#d3dbe3', '#f2d25c', '#f5f1e6', '#e2402b', '#b5763f', '#f6eef8', '#9adfc0', '#cdb6ff', '#dcc39a', '#f2ead8'];
/** An exhibit, about 30 cm at scale 1, sitting on the rig. Every one has its own shape. */
export function loot(r: Rig, kind: number, k = 1) {
  const c = LOOT_COLORS[kind % LOOT_COLORS.length], d = shadeOf(c, -0.35), s = kind % 6;
  r.push().scale(k);
  if (s === 0) r.box(0.2, 0.24, 0.2, c, 0, 0.12, 0).box(0.26, 0.04, 0.26, d, 0, 0.26, 0); // a bin, with its lid
  else if (s === 1) r.box(0.26, 0.06, 0.18, c, 0, 0.03, 0).box(0.26, 0.05, 0.18, d, 0, 0.085, 0).box(0.26, 0.07, 0.18, c, 0, 0.145, 0); // layers
  else if (s === 2) r.box(0.08, 0.22, 0.08, c, 0, 0.11, 0).box(0.2, 0.08, 0.12, d, 0, 0.26, 0); // a tool
  else if (s === 3) r.push().move(0, 0.13, 0).rx(0.6).ry(0.6).box(0.17, 0.17, 0.17, c).pop(); // a gem
  else if (s === 4) r.box(0.22, 0.16, 0.22, c, 0, 0.08, 0).box(0.12, 0.12, 0.12, d, 0, 0.2, 0); // a crown
  else r.box(0.28, 0.08, 0.08, c, 0, 0.04, 0).box(0.08, 0.2, 0.08, c, 0.1, 0.14, 0).box(0.06, 0.06, 0.06, d, -0.1, 0.11, 0); // a bone
  r.pop();
}

/** A colour lighter (f > 0) or darker (f < 0). */
export function shadeOf(c: string, f: number) {
  const n = parseInt(c.slice(1), 16), t = f < 0 ? 0 : 255, p = Math.abs(f), m = (v: number) => Math.round((t - v) * p + v);
  return '#' + [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => m(v).toString(16).padStart(2, '0')).join('');
}
