// Everything that comes up on a line, out of boxes: each lies along z with its head toward -z and its middle at the
// rig, about a metre long before it is scaled.
import type { Rig } from '../../../kit/three/rig.ts';
import { C } from '../../../engine/look.ts';
import { gunModel } from '../screen/guns.ts';
import { RIFLE } from '../fight/numbers.ts';
import { CATCHES } from './fish.ts';

const { ink, cream, yellow } = C;
const WHITE = '#fffaf0';
const WEED = '#3f8f4a';
const WEED2 = '#2f7a3f';
/** Swims in the air by `w`: its back half swings to the side. */
type Draw = (r: Rig, w: number) => void;
const eye = (r: Rig, x: number, y: number, z: number, k = 1) => {
  for (const s of [-1, 1])
    r.box(0.02, 0.09 * k, 0.09 * k, WHITE, s * x, y, z).box(
      0.026,
      0.055 * k,
      0.055 * k,
      ink,
      s * x,
      y + 0.004,
      z - 0.012 * k,
    );
};
/**
 * A fish in four lengths, from the nose back, each narrower at the ends, with a pale belly, a fin along the back, one
 * either side and a tail.
 * `h` and `w` are how tall and wide it is at its middle.
 */
function fish(
  r: Rig,
  swing: number,
  o: {
    h: number;
    w: number;
    back: string;
    side: string;
    belly: string;
    fin: string;
    tail?: number;
    dots?: string;
    bars?: string;
    dorsal?: number;
  },
  more?: (part: number) => void,
) {
  const { h, w, back, side, belly, fin } = o;
  const lengths = [
    [0.17, 0.62, 0.7],
    [0.26, 1, 1],
    [0.24, 0.86, 0.86],
    [0.18, 0.5, 0.5],
  ];
  r.push().move(0, 0, -0.36);
  // The snout, before the first.
  r.box(w * 0.5, h * 0.34, 0.08, side, 0, -h * 0.02, -0.105).box(w * 0.42, h * 0.1, 0.07, belly, 0, -h * 0.2, -0.1);
  lengths.forEach(([len, tall, wide], i) => {
    r.move(0, 0, i ? len / 2 : 0);
    const H = h * tall;
    const W = w * wide;
    r.box(W, H * 0.42, len + 0.015, side, 0, H * 0.04, 0)
      .box(W * 0.8, H * 0.3, len + 0.01, back, 0, H * 0.36, 0)
      .box(W * 0.42, H * 0.14, len, back, 0, H * 0.54, 0)
      .box(W * 0.82, H * 0.28, len + 0.008, belly, 0, -H * 0.28, 0)
      .box(W * 0.44, H * 0.12, len - 0.02, belly, 0, -H * 0.46, 0);
    if (o.bars && i) {
      for (const s of [-1, 1]) r.box(0.012, H * 0.62, len * 0.26, o.bars, (s * W) / 2, H * 0.12, -len * 0.12);
    }
    if (o.dots) {
      for (const s of [-1, 1]) {
        for (let k = 0; k < 3; k++)
          r.box(0.012, 0.028, 0.028, o.dots, s * (W / 2), H * (0.18 - (k % 2) * 0.22), len * (k / 3 - 0.3));
      }
    }
    more?.(i);
    r.move(0, 0, len / 2).ry(swing * (0.3 + i * 0.25));
  });
  // Its tail, forked, and the fins from where its middle was.
  for (const s of [-1, 1])
    r.push()
      .rx(s * 0.62)
      .box(w * 0.22, h * 0.3 * (o.tail ?? 1), 0.2 * (o.tail ?? 1), fin, 0, s * h * 0.12, 0.1 * (o.tail ?? 1))
      .pop();
  r.pop();
  const d = o.dorsal ?? 1;
  r.push()
    .move(0, h * 0.56, 0.03)
    .rx(-0.22)
    .box(w * 0.14, 0.11 * d, 0.24, fin, 0, 0.03 * d, 0)
    .box(w * 0.12, 0.07 * d, 0.1, fin, 0, 0.09 * d, -0.05)
    .pop();
  r.box(w * 0.14, 0.08, 0.12, fin, 0, -h * 0.5, 0.12);
  for (const s of [-1, 1])
    r.push()
      .move(s * w * 0.5, -h * 0.12, -0.15)
      .ry(s * 0.5)
      .rz(s * -0.5)
      .box(0.025, 0.09, 0.16, fin, 0, -0.02, 0.06)
      .pop();
}
const plain =
  (
    o: Parameters<typeof fish>[2],
    look: { x: number; y: number; z: number; k?: number },
    more?: (r: Rig, w: number) => void,
  ): Draw =>
  (r, w) => {
    fish(r, w, o);
    eye(r, look.x, look.y, look.z, look.k);
    more?.(r, w);
  };
const DRAWN: Record<string, Draw> = {
  // Green over pink over silver, speckled all along.
  trout: plain(
    { h: 0.27, w: 0.15, back: '#5f8f56', side: '#f08a8c', belly: '#eef0e2', fin: '#e2785f', dots: '#2f4a3a' },
    { x: 0.056, y: 0.05, z: -0.4 },
    r => {
      for (const s of [-1, 1]) r.box(0.012, 0.05, 0.5, '#ff5f7a', s * 0.077, 0.012, -0.05);
    },
  ),
  sunfish: plain(
    { h: 0.46, w: 0.13, back: '#2f9f9a', side: '#ffb52e', belly: '#ff7a2e', fin: '#2f7f8f', tail: 0.8, dorsal: 1.5 },
    { x: 0.05, y: 0.06, z: -0.4, k: 1.1 },
    r => {
      for (const s of [-1, 1])
        r.box(0.014, 0.1, 0.09, '#1f4f8f', s * 0.062, 0.02, -0.24)
          .box(0.014, 0.05, 0.16, '#39d0d8', s * 0.067, -0.06, -0.1)
          .box(0.014, 0.05, 0.12, '#39d0d8', s * 0.067, 0.08, 0);
    },
  ),
  perch: plain(
    {
      h: 0.34,
      w: 0.14,
      back: '#4f7a34',
      side: '#b9c94a',
      belly: '#f4efd0',
      fin: '#f0603c',
      bars: '#3f5f2c',
      dorsal: 1.7,
    },
    { x: 0.054, y: 0.05, z: -0.4 },
  ),
  pike(r, w) {
    fish(r, w, {
      h: 0.2,
      w: 0.13,
      back: '#4a6a3a',
      side: '#7f9f4a',
      belly: '#eae6c4',
      fin: '#c0703a',
      dots: '#e6eaa0',
      dorsal: 0.6,
    });
    // A long flat jaw, open, with all its teeth.
    r.push().move(0, 0.03, -0.5).rx(0.12).box(0.1, 0.035, 0.26, '#5a7a42', 0, 0, -0.06);
    for (let i = 0; i < 5; i++) {
      for (const s of [-1, 1]) r.box(0.014, 0.035, 0.014, WHITE, s * 0.04, -0.03, 0.03 - i * 0.045);
    }
    r.pop();
    r.push()
      .move(0, -0.035, -0.5)
      .rx(-0.28)
      .box(0.09, 0.03, 0.25, '#d8d6a8', 0, 0, -0.06)
      .box(0.06, 0.012, 0.2, '#e0607a', 0, 0.018, -0.05);
    for (let i = 0; i < 4; i++) {
      for (const s of [-1, 1]) r.box(0.014, 0.035, 0.014, WHITE, s * 0.035, 0.026, 0 - i * 0.045);
    }
    r.pop();
    eye(r, 0.052, 0.055, -0.41, 0.8);
  },
  salmon: plain(
    { h: 0.29, w: 0.16, back: '#3f7f5a', side: '#ff5a4a', belly: '#ffb09a', fin: '#4f9f6a', dots: '#8f2a2a' },
    { x: 0.06, y: 0.05, z: -0.4 },
    r => {
      r.push().move(0, -0.03, -0.5).rx(0.5).box(0.06, 0.05, 0.12, '#3f7f5a').pop();
      r.push().move(0, -0.07, -0.5).rx(-0.5).box(0.05, 0.04, 0.11, '#5a9f72').pop();
    },
  ),
  catfish(r, w) {
    fish(r, w, {
      h: 0.25,
      w: 0.22,
      back: '#4a5568',
      side: '#6d7a90',
      belly: '#e8dcc8',
      fin: '#3d4658',
      tail: 0.9,
      dorsal: 0.8,
    });
    r.box(0.26, 0.14, 0.18, '#5d6a80', 0, 0, -0.42)
      .box(0.24, 0.05, 0.17, '#e8dcc8', 0, -0.075, -0.42)
      .box(0.2, 0.02, 0.02, '#8f3a4a', 0, -0.04, -0.515);
    for (const s of [-1, 1]) {
      for (const [y, a, l] of [
        [0.02, 0.9, 0.3],
        [-0.05, 0.4, 0.22],
        [-0.09, 0.15, 0.16],
      ])
        r.push()
          .move(s * 0.1, y, -0.5)
          .ry(-s * a)
          .rx(-0.25 + w * 0.6)
          .box(0.016, 0.016, l, '#2d3446', 0, 0, -l / 2)
          .pop();
    }
    eye(r, 0.132, 0.04, -0.44, 0.7);
  },
  eel(r, w) {
    // A long one, in many short lengths, sparking.
    r.push()
      .move(0, 0, -0.62)
      .box(0.13, 0.12, 0.17, '#4a3f8f', 0, 0, -0.02)
      .box(0.12, 0.04, 0.16, yellow, 0, -0.05, -0.02);
    eye(r, 0.068, 0.025, -0.05, 0.6);
    r.box(0.09, 0.012, 0.03, ink, 0, -0.03, -0.105);
    for (let i = 0; i < 11; i++) {
      const k = 0.13 - i * 0.007;
      r.move(0, 0, 0.055)
        .ry(Math.sin(i * 0.85 + w * 7) * 0.4)
        .rx(Math.sin(i * 0.6 + w * 4) * 0.12)
        .move(0, 0, 0.055)
        .box(k, k, 0.125, i & 1 ? '#5a4fb0' : '#4a3f8f')
        .box(k * 0.7, 0.03, 0.12, yellow, 0, -k * 0.48, 0)
        .box(0.02, 0.05, 0.12, '#7f74e0', 0, k * 0.6, 0);
      if (i % 3 === 1)
        r.push()
          .rz(w * 30 + i)
          .box(0.02, 0.36 * Math.abs(Math.sin(w * 40 + i * 2)), 0.02, '#fff6a0')
          .rz(1.3)
          .box(0.02, 0.26 * Math.abs(Math.cos(w * 37 + i)), 0.02, '#bff4ff')
          .pop();
    }
    r.pop();
  },
  mackerel: plain(
    {
      h: 0.21,
      w: 0.13,
      back: '#1f7f9f',
      side: '#8fd0d8',
      belly: '#f4faf6',
      fin: '#2f6f8f',
      bars: '#174f6f',
      tail: 1.15,
    },
    { x: 0.05, y: 0.035, z: -0.4, k: 0.9 },
  ),
  snapper: plain(
    { h: 0.38, w: 0.16, back: '#c8283c', side: '#f0503c', belly: '#ffc0a8', fin: '#e03a30', dorsal: 1.6 },
    { x: 0.062, y: 0.07, z: -0.4, k: 1.2 },
  ),
  puffer(r, w) {
    // Blown up like a ball, and cross about it.
    const k = 1 + Math.sin(w * 9) * 0.03;
    r.push()
      .scale(k)
      .box(0.5, 0.36, 0.44, '#f2b632')
      .box(0.4, 0.5, 0.36, '#f2b632')
      .box(0.36, 0.36, 0.54, '#f2b632')
      .box(0.44, 0.16, 0.42, '#fff3d6', 0, -0.17, 0)
      .box(0.34, 0.1, 0.3, '#fff3d6', 0, -0.23, 0);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const y = 1 - (i + 0.5) / 13;
      const q = Math.sqrt(1 - y * y);
      r.push()
        .ry(a)
        .rx(Math.asin(y))
        .box(0.022, 0.022, 0.09, y < -0.3 ? '#e8d6a8' : '#a86a1c', 0, 0, -0.27 - q * 0.02)
        .pop();
    }
    for (const [x, z] of [
      [-0.12, 0.06],
      [0.1, 0.1],
      [0, -0.06],
      [0.14, -0.1],
      [-0.14, -0.12],
    ])
      r.box(0.07, 0.012, 0.07, '#a86a1c', x, 0.25, z);
    for (const s of [-1, 1]) {
      r.box(0.03, 0.12, 0.12, WHITE, s * 0.2, 0.08, -0.22).box(0.036, 0.06, 0.06, ink, s * 0.2, 0.08, -0.245);
      r.push()
        .move(s * 0.27, 0, 0.04)
        .rz(s * (0.3 + Math.sin(w * 30) * 0.4))
        .box(0.14, 0.03, 0.12, '#ff9a2e', s * 0.05, 0, 0)
        .pop();
    }
    r.box(0.1, 0.06, 0.05, '#ff8f7a', 0, -0.02, -0.29).box(0.06, 0.024, 0.052, ink, 0, -0.02, -0.295);
    r.push().move(0, 0, 0.27).ry(w).box(0.03, 0.16, 0.13, '#ff9a2e', 0, 0, 0.07).pop();
    r.pop();
  },
  flyer: plain(
    { h: 0.17, w: 0.13, back: '#2f5fd0', side: '#6fa8f0', belly: '#f0f8ff', fin: '#2f4fb0', tail: 1.2, dorsal: 0.6 },
    { x: 0.05, y: 0.03, z: -0.4 },
    (r, w) => {
      // Wings of fins, beating.
      for (const s of [-1, 1]) {
        r.push()
          .move(s * 0.06, 0.03, -0.12)
          .rz(s * (0.35 + Math.sin(w * 22) * 0.5));
        for (let i = 0; i < 4; i++)
          r.push()
            .ry(-s * (0.15 + i * 0.28))
            .box(0.44 - i * 0.06, 0.012, 0.075, i & 1 ? '#9fd4ff' : '#c4e8ff', s * (0.22 - i * 0.03), 0, 0.02)
            .box(0.46 - i * 0.06, 0.018, 0.014, '#2f4fb0', s * (0.23 - i * 0.03), 0, -0.02)
            .pop();
        r.pop();
      }
    },
  ),
  crab(r, w) {
    r.box(0.5, 0.16, 0.34, '#e8503a')
      .box(0.42, 0.1, 0.38, '#f06a4a', 0, 0.06, 0)
      .box(0.3, 0.05, 0.26, '#ff8a66', 0, 0.12, 0)
      .box(0.44, 0.06, 0.3, '#ffd2b0', 0, -0.09, 0);
    for (const s of [-1, 1]) {
      r.box(0.035, 0.12, 0.035, '#e8503a', s * 0.09, 0.17, -0.15)
        .box(0.08, 0.08, 0.08, WHITE, s * 0.09, 0.25, -0.15)
        .box(0.045, 0.045, 0.02, ink, s * 0.09, 0.25, -0.195);
      for (let i = 0; i < 3; i++)
        r.push()
          .move(s * 0.24, -0.03, 0.12 - i * 0.12)
          .rz(s * (-0.25 + Math.sin(w * 24 + i * 2) * 0.25))
          .box(0.2, 0.05, 0.05, '#d8432f', s * 0.1, 0, 0)
          .move(s * 0.2, 0, 0)
          .rz(-s * 0.9)
          .box(0.18, 0.04, 0.04, '#b8331f', s * 0.08, 0, 0)
          .pop();
      // Claws up, snapping.
      const open = 0.25 + Math.abs(Math.sin(w * 16 + s)) * 0.4;
      r.push()
        .move(s * 0.26, 0.04, -0.16)
        .ry(-s * 0.5)
        .rx(0.7)
        .box(0.08, 0.08, 0.2, '#d8432f', 0, 0, -0.1)
        .move(0, 0, -0.22)
        .box(0.17, 0.14, 0.14, '#f0563e');
      r.push()
        .move(0, 0.03, -0.06)
        .rx(open)
        .box(0.13, 0.05, 0.18, '#f0563e', 0, 0.02, -0.08)
        .box(0.08, 0.04, 0.05, cream, 0, 0.01, -0.18)
        .pop()
        .push()
        .move(0, -0.03, -0.06)
        .rx(-open * 0.5)
        .box(0.12, 0.045, 0.15, '#f0563e', 0, -0.02, -0.07)
        .box(0.07, 0.035, 0.04, cream, 0, -0.01, -0.15)
        .pop()
        .pop();
    }
    r.box(0.14, 0.02, 0.02, ink, 0, 0.0, -0.176);
  },
  octopus(r, w) {
    r.box(0.34, 0.36, 0.32, '#b05ad0', 0, 0.2, 0)
      .box(0.28, 0.42, 0.26, '#b05ad0', 0, 0.23, 0)
      .box(0.24, 0.05, 0.22, '#c87ae4', 0, 0.45, 0)
      .box(0.38, 0.14, 0.36, '#a04ac0', 0, 0.02, 0);
    for (const [x, y, z] of [
      [0.1, 0.4, -0.13],
      [-0.12, 0.36, 0.1],
      [0.05, 0.34, 0.15],
    ])
      r.box(0.07, 0.07, 0.07, '#d89af0', x, y, z);
    for (const s of [-1, 1])
      r.box(0.11, 0.13, 0.04, WHITE, s * 0.09, 0.17, -0.165)
        .box(0.07, 0.035, 0.05, ink, s * 0.09, 0.16, -0.17)
        .box(0.12, 0.04, 0.05, '#8f3ab0', s * 0.09, 0.225, -0.17);
    for (let i = 0; i < 8; i++) {
      r.push()
        .ry((i * Math.PI) / 4 + 0.39)
        .move(0, -0.02, -0.15);
      for (let j = 0; j < 5; j++) {
        const k = 0.1 - j * 0.015;
        r.rx((j ? 0.35 : -0.9) * Math.sin(w * 9 + i * 1.7 + j * 0.8) * 0.8 - (j ? 0.1 : 0.6))
          .box(k, k, 0.12, j & 1 ? '#a04ac0' : '#b05ad0', 0, 0, -0.05)
          .box(k * 0.6, 0.02, 0.05, '#ffc8e8', 0, -k / 2, -0.05)
          .move(0, 0, -0.1);
      }
      r.pop();
    }
  },
  swordfish(r, w) {
    fish(r, w, {
      h: 0.24,
      w: 0.16,
      back: '#23408f',
      side: '#5f82c8',
      belly: '#eef2f8',
      fin: '#1c2f6f',
      tail: 1.7,
      dorsal: 1.4,
    });
    // Its sword, and a tall fin like a sail.
    r.box(0.045, 0.035, 0.26, '#2f4a94', 0, 0.02, -0.6).box(0.03, 0.022, 0.36, '#8fa8d8', 0, 0.02, -0.86);
    r.push()
      .move(0, 0.16, -0.16)
      .rx(-0.35)
      .box(0.026, 0.28, 0.15, '#1c2f6f', 0, 0.06, 0)
      .box(0.022, 0.16, 0.1, '#2f4a94', 0, 0.16, 0.05)
      .pop();
    eye(r, 0.062, 0.035, -0.41, 1);
  },
  lantern(r, w) {
    // Dark, all mouth and teeth, with a light hung out over it and more along its side.
    r.box(0.36, 0.34, 0.36, '#2a2350', 0, 0.02, -0.1)
      .box(0.3, 0.42, 0.28, '#2a2350', 0, 0.03, -0.06)
      .box(0.24, 0.26, 0.26, '#332a62', 0, 0.02, 0.18)
      .box(0.16, 0.16, 0.16, '#332a62', 0, 0.02, 0.36);
    r.box(0.3, 0.14, 0.05, '#7a1f4a', 0, -0.06, -0.275);
    r.push().move(0, -0.16, -0.24).rx(-0.3).box(0.36, 0.06, 0.2, '#332a62', 0, 0, -0.04);
    for (let i = 0; i < 6; i++) r.box(0.024, 0.1, 0.02, '#f0fff0', -0.14 + i * 0.056, 0.07, -0.12);
    r.pop();
    for (let i = 0; i < 5; i++) r.box(0.024, 0.08, 0.02, '#f0fff0', -0.112 + i * 0.056, 0.01, -0.3);
    for (const s of [-1, 1]) {
      r.box(0.03, 0.1, 0.1, '#d8fff4', s * 0.18, 0.1, -0.16).box(0.036, 0.045, 0.045, ink, s * 0.18, 0.1, -0.18);
      for (let i = 0; i < 4; i++)
        r.box(0.02, 0.035, 0.035, '#5cffd8', s * (0.182 - (i > 1 ? 0.05 : 0)), -0.08, 0.02 + i * 0.1);
      r.push()
        .move(s * 0.17, 0, 0.06)
        .ry(s * 0.6)
        .box(0.02, 0.12, 0.16, '#4a3f94', 0, 0, 0.08)
        .pop();
    }
    r.push().move(0, 0.03, 0.44).ry(w).box(0.03, 0.26, 0.16, '#4a3f94', 0, 0, 0.08).pop();
    r.limb(0, 0.23, -0.1, 0, 0.46, -0.22, 0.025, '#4a3f94')
      .limb(0, 0.46, -0.22, 0, 0.4, -0.42, 0.022, '#4a3f94')
      .box(0.11, 0.11, 0.11, '#9ffff0', 0, 0.36, -0.44)
      .box(0.07, 0.15, 0.07, '#e8fffa', 0, 0.36, -0.44)
      .box(0.15, 0.07, 0.07, '#e8fffa', 0, 0.36, -0.44);
  },
  lobster(r, w) {
    r.box(0.17, 0.14, 0.3, '#ff3d24', 0, 0, -0.12).box(0.12, 0.05, 0.26, '#ff6a48', 0, 0.08, -0.12);
    r.push().move(0, 0, 0.05);
    for (let i = 0; i < 5; i++)
      r.rx(-0.16 + Math.sin(w * 14) * 0.08)
        .box(0.15 - i * 0.012, 0.1, 0.085, i & 1 ? '#ff5638' : '#ff3d24', 0, 0, 0.04)
        .move(0, 0, 0.08);
    for (const a of [-0.6, 0, 0.6]) r.push().ry(a).box(0.09, 0.03, 0.14, '#ff5638', 0, 0, 0.08).pop();
    r.pop();
    for (const s of [-1, 1]) {
      r.box(0.03, 0.06, 0.03, '#d82a14', s * 0.05, 0.1, -0.27).box(0.045, 0.045, 0.045, ink, s * 0.05, 0.14, -0.27);
      r.push()
        .move(s * 0.04, 0.05, -0.28)
        .ry(-s * 0.3)
        .rx(0.5)
        .box(0.012, 0.012, 0.5, '#d82a14', 0, 0, -0.25)
        .pop();
      for (let i = 0; i < 3; i++)
        r.push()
          .move(s * 0.08, -0.05, -0.18 + i * 0.09)
          .rz(-s * 0.7)
          .box(0.16, 0.025, 0.025, '#d82a14', s * 0.08, 0, 0)
          .pop();
      r.push()
        .move(s * 0.09, 0, -0.26)
        .ry(-s * 0.55)
        .box(0.06, 0.06, 0.2, '#d82a14', 0, 0, -0.1)
        .move(0, 0, -0.28)
        .box(0.13, 0.08, 0.18, '#ff3d24')
        .box(0.05, 0.07, 0.14, '#ff5638', -s * 0.05, 0, -0.14)
        .box(0.05, 0.06, 0.1, '#ff5638', s * 0.045, 0, -0.12)
        .pop();
    }
  },
  // Pale, with a slice of lemon on it and a sprig of parsley.
  poached: plain(
    { h: 0.26, w: 0.15, back: '#e8a08a', side: '#ffc4ac', belly: '#fff0e2', fin: '#e08a72' },
    { x: 0.056, y: 0.05, z: -0.4 },
    r => {
      r.push()
        .move(0.079, 0.02, 0.02)
        .ry(0.1)
        .box(0.02, 0.15, 0.1, yellow)
        .box(0.02, 0.1, 0.15, yellow)
        .box(0.026, 0.09, 0.09, '#fff3a8')
        .pop();
      r.push()
        .move(0, 0.17, -0.12)
        .rz(0.4)
        .box(0.03, 0.12, 0.03, WEED)
        .box(0.1, 0.05, 0.08, '#4fb05a', 0, 0.07, 0)
        .pop();
    },
  ),
  golden(r, w) {
    fish(r, w, {
      h: 0.36,
      w: 0.19,
      back: '#f0a010',
      side: '#ffc21a',
      belly: '#ffe9a0',
      fin: '#ff9d1a',
      tail: 1.5,
      dorsal: 1.5,
      dots: '#fff2b0',
    });
    // A little crown, and a shine that turns about it.
    r.push().move(0, 0.17, -0.38).box(0.13, 0.04, 0.13, '#fff2b0');
    for (let i = 0; i < 4; i++)
      r.push()
        .ry((i * Math.PI) / 2)
        .box(0.035, 0.08, 0.02, '#fff2b0', 0.045, 0.05, -0.055)
        .box(0.025, 0.025, 0.025, '#ff5a7a', 0, 0.01, -0.07)
        .pop();
    r.pop();
    for (const s of [-1, 1])
      r.push()
        .move(s * 0.07, -0.07, -0.47)
        .rx(0.7)
        .box(0.016, 0.016, 0.14, '#ff9d1a', 0, 0, -0.03)
        .pop();
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + w * 5;
      const k = 0.05 * Math.abs(Math.sin(w * 13 + i * 2));
      r.push()
        .move(Math.cos(a) * 0.36, Math.sin(a) * 0.3, Math.sin(i * 3.1) * 0.4)
        .rz(a)
        .box(k * 3, k * 0.5, k * 0.5, '#fffbe0')
        .box(k * 0.5, k * 3, k * 0.5, '#fffbe0')
        .pop();
    }
    eye(r, 0.072, 0.06, -0.4, 1.1);
  },
  boot(r) {
    r.push()
      .ry(Math.PI)
      .box(0.24, 0.4, 0.26, '#7a5230', 0, 0.12, -0.1)
      .box(0.27, 0.09, 0.29, '#5f3d22', 0, 0.31, -0.1)
      .box(0.24, 0.18, 0.48, '#7a5230', 0, -0.13, 0.05)
      .box(0.2, 0.1, 0.12, '#8f6238', 0, -0.05, 0.22)
      .box(0.27, 0.06, 0.52, '#2d2520', 0, -0.24, 0.05)
      .box(0.27, 0.07, 0.14, '#2d2520', 0, -0.29, -0.13);
    for (let i = 0; i < 4; i++) r.box(0.16, 0.022, 0.022, cream, 0, 0.22 - i * 0.075, 0.035);
    r.box(0.18, 0.01, 0.2, '#1d1814', 0, 0.36, -0.1);
    r.pop();
    weeds(r, 0.32);
  },
  bottle(r) {
    // Green glass, a cork, and a rolled map inside.
    r.box(0.2, 0.2, 0.44, '#4fae8a', 0, 0, 0.12)
      .box(0.24, 0.15, 0.4, '#4fae8a', 0, 0, 0.12)
      .box(0.15, 0.24, 0.4, '#4fae8a', 0, 0, 0.12)
      .box(0.14, 0.14, 0.08, '#4fae8a', 0, 0, -0.13)
      .box(0.09, 0.09, 0.2, '#6fcaa4', 0, 0, -0.25)
      .box(0.11, 0.11, 0.04, '#6fcaa4', 0, 0, -0.33)
      .box(0.075, 0.075, 0.09, '#c8935a', 0, 0, -0.38);
    r.box(0.026, 0.17, 0.3, '#f2dfb0', 0.122, 0, 0.12)
      .box(0.03, 0.03, 0.12, '#e03a30', 0.125, 0.02, 0.08)
      .box(0.03, 0.12, 0.03, '#e03a30', 0.125, 0.02, 0.08)
      .box(0.02, 0.04, 0.32, '#c8f4e0', -0.1, 0.09, 0.12);
    weeds(r, 0.2);
  },
  box(r) {
    r.box(0.5, 0.3, 0.36, '#5f7a3a')
      .box(0.54, 0.07, 0.4, '#4a6230', 0, 0.12, 0)
      .box(0.54, 0.05, 0.4, '#4a6230', 0, -0.13, 0);
    for (const s of [-1, 1])
      r.box(0.06, 0.32, 0.38, '#3f5428', s * 0.17, 0, 0).box(0.03, 0.05, 0.16, '#c8a86a', s * 0.27, 0.03, 0);
    r.box(0.17, 0.17, 0.012, yellow, 0, -0.01, -0.186)
      .box(0.1, 0.1, 0.014, ink, 0, -0.02, -0.188)
      .box(0.04, 0.05, 0.014, ink, 0, 0.05, -0.188)
      .box(0.07, 0.07, 0.03, '#c0c6d2', 0, 0.12, -0.21);
    weeds(r, 0.24);
  },
  gun(r) {
    r.push().move(0, 0, 0.1);
    gunModel(r, RIFLE, '#2f7de0');
    r.pop();
    weeds(r, 0.14);
  },
  duck(r) {
    r.box(0.34, 0.22, 0.44, yellow, 0, -0.08, 0.05)
      .box(0.28, 0.3, 0.36, yellow, 0, -0.06, 0.05)
      .box(0.18, 0.14, 0.12, yellow, 0, 0.04, 0.3)
      .box(0.24, 0.24, 0.24, yellow, 0, 0.2, -0.12)
      .box(0.19, 0.29, 0.19, yellow, 0, 0.2, -0.12)
      .box(0.15, 0.05, 0.13, '#ff8a1f', 0, 0.17, -0.29)
      .box(0.13, 0.03, 0.11, '#e8740f', 0, 0.13, -0.28);
    for (const s of [-1, 1])
      r.box(0.05, 0.13, 0.24, '#ffdd6a', s * 0.18, -0.04, 0.08)
        .box(0.02, 0.06, 0.06, ink, s * 0.12, 0.24, -0.17)
        .box(0.024, 0.02, 0.02, WHITE, s * 0.121, 0.255, -0.185);
  },
};
/** Weed hung over something that has been down there a while, still dripping. */
function weeds(r: Rig, wide: number) {
  for (let i = 0; i < 4; i++) {
    const s = i & 1 ? 1 : -1;
    r.push()
      .move(s * wide * (0.3 + i * 0.12), 0.1, -0.14 + i * 0.09)
      .rz(s * 0.2)
      .box(0.045, 0.34 - i * 0.04, 0.03, i & 1 ? WEED : WEED2, 0, -0.1, 0)
      .box(0.07, 0.05, 0.03, WEED, 0.03, -0.12, 0)
      .pop();
  }
}
/** Which of these give off light of their own. */
export const GLOWS = new Set(['lantern', 'golden', 'eel']);
/** How long each is in the hand, in metres, from the smallest to the biggest. */
const LONG: Record<string, readonly [number, number]> = {
  trout: [0.6, 1.1],
  sunfish: [0.45, 0.75],
  perch: [0.5, 0.85],
  pike: [0.95, 1.5],
  salmon: [0.9, 1.4],
  catfish: [0.8, 1.5],
  eel: [0.8, 1.15],
  mackerel: [0.5, 0.8],
  snapper: [0.65, 1.15],
  puffer: [0.7, 1.15],
  flyer: [0.55, 0.8],
  crab: [0.6, 1.1],
  octopus: [0.6, 1],
  swordfish: [1.35, 1.9],
  lantern: [0.7, 1.15],
  lobster: [0.7, 1.15],
  poached: [0.6, 1],
  golden: [1, 1.2],
};
/** `i` of CATCHES, `size` from 0 to 1, and `w` for how it wriggles. */
export function catching(r: Rig, i: number, size: number, w: number) {
  const { id } = CATCHES[i];
  const [a, b] = LONG[id] ?? [0.8, 0.8];
  r.push().scale(a + (b - a) * size);
  DRAWN[id](r, w);
  r.pop();
}
