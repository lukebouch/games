// Everything with wings: farmyard, pond, shore, treetop and cave.
import type { Rig } from '../../../kit/three/rig.ts';
import { GLINT, INK, SIDES, blocks, clamp01, mix, nowAndThen, type Block, type Pose } from './bones.ts';
import { coat } from './splats.ts';
import { shanks, wings, type Shanks, type Wing } from './wings.ts';
import { LEADER, YOUNG } from './kinds.ts';

/** What tells one bird from another. */
export type Bird = Shanks & {
  /** Its body from over the hips, and the size a ball knows it by. */
  skin: readonly Block[];
  trim?: readonly Block[];
  size: readonly [number, number, number];
  wing: Wing;
  /**
   * Where its neck starts, how long and thick it is, how steep it is held standing, and stretched out in the air, and
   * its colour.
   */
  neck: {
    y: number;
    z: number;
    long: number;
    w: number;
    up: number;
    fly: number;
    c: string;
  };
  head(r: Rig, p: Pose): void;
  tail(r: Rig, p: Pose): void;
  /** How far its body tips up from level, standing. */
  tilt?: number;
  /** Swims with its feet out of sight. */
  swims?: true;
};
export function bird(r: Rig, p: Pose, b: Bird) {
  const swims = !!b.swims && p.wet > 0.12 && p.spread < 0.5;
  const waddle = p.go * Math.sin((p.s / b.hip) * 1.6);
  const air = p.spread;
  const peck = p.down * (0.75 + 0.25 * Math.sin(p.t * 7 + p.n));
  const y = swims ? 0.02 : b.hip * (1 - p.lie * 0.75) - air * b.hip * 0.3;
  if (!swims) shanks(r, p, b, y);
  // Now and then a duck has its tail in the air and its head under water.
  const dabble = swims && p.go < 0.1 ? clamp01(nowAndThen(p, 9, 2.2) * 2.4) : 0;
  r.push()
    .move(0, y + (p.go < 0.05 ? Math.sin(p.t * 2 + p.n) * 0.004 : 0) - dabble * 0.05, 0)
    .rx((b.tilt ?? 0) * (1 - air) - p.down * 0.35 * (swims ? 0 : 1) - dabble * 1.35 + p.climb * air)
    .rz(p.lean * air + waddle * 0.13 * (1 - air));
  blocks(r, b.skin, p.far);
  if (b.trim) blocks(r, b.trim, p.far);
  if (p.coat.length) coat(r, p, b.skin, b.hip, b.size);
  r.push();
  b.tail(r, p);
  r.pop();
  wings(r, p, b.wing);
  const n = b.neck;
  const a = mix(mix(n.up + p.alert * 0.2, -1.05, peck * (swims ? 0.4 : 1)), n.fly, air);
  const bob = p.go * (1 - air) * Math.sin((p.s / b.hip) * 3.2) * 0.12;
  r.push()
    .move(0, n.y, n.z)
    .ry(p.turn * 0.5 * (1 - air))
    .rx(a + bob);
  if (n.long > 0.05) r.box(n.w, n.w, n.long + n.w * 0.5, n.c, 0, 0, -n.long / 2);
  r.move(0, 0, -n.long)
    .rx(-a - bob - peck * 0.7 * (1 - air) + (b.tilt ?? 0) * -(1 - air))
    .ry(p.turn * 0.6 * (1 - air));
  b.head(r, p);
  r.pop().pop();
}
/** Eyes on the sides of its head. */
export const eye = (r: Rig, p: Pose, w: number, y: number, z: number, k: number, rim?: string) => {
  if (p.far > 1) return;
  const shut = nowAndThen(p, 3.7, 0.12) > 0;
  for (const s of SIDES) {
    if (rim && !p.far) r.box(0.014, k * 1.9, k * 1.9, rim, (s * w) / 2, y, z);
    r.box(0.028, shut ? k * 0.2 : k, k, INK, (s * w) / 2, y, z);
    if (!p.far && !shut) r.box(0.032, k * 0.35, k * 0.35, GLINT, (s * w) / 2, y + k * 0.22, z - k * 0.2);
  }
};

// ---- Hens, a cock and chicks
const henOf = (c: string, dark: string, tail: string, cock = false): Bird => ({
  hip: cock ? 0.24 : 0.18,
  out: 0.07,
  shank: 0.035,
  foot: 0.1,
  leg: '#f2a63a',
  size: [0.5, 0.35, 0.6],
  tilt: 0.12,
  skin: [
    [0.27, 0.25, 0.32, c, 0, 0.12, 0],
    [0.2, 0.2, 0.12, cock ? '#e8792e' : c, 0, 0.17, -0.18],
  ],
  trim: [[0.2, 0.08, 0.24, dark, 0, 0.02, 0.02, 1]],
  wing: {
    at: [0.13, 0.19, -0.08],
    inner: 0.17,
    outer: 0.15,
    broad: 0.2,
    tip: 0.15,
    c: [dark, tail],
    beat: 6,
    glide: 0,
  },
  neck: { y: 0.24, z: -0.17, long: 0.13, w: 0.14, up: 1.15, fly: 0.4, c: cock ? '#ffb13b' : c },
  head(r, p) {
    r.box(0.15, 0.15, 0.15, cock ? '#ffb13b' : c, 0, 0.03, -0.02).box(0.06, 0.05, 0.09, '#ffc23f', 0, 0.02, -0.13);
    if (p.far > 1) return;
    const k = cock ? 1.5 : 1;
    r.box(0.035, 0.07 * k, 0.05 * k, '#e2352f', 0, 0.11 + 0.02 * k, -0.06)
      .box(0.035, 0.09 * k, 0.05 * k, '#e2352f', 0, 0.12 + 0.02 * k, 0)
      .box(0.035, 0.06 * k, 0.05 * k, '#e2352f', 0, 0.1 + 0.02 * k, 0.06)
      .box(0.05, 0.08 * k, 0.03, '#e2352f', 0, -0.05 * k, -0.09);
    eye(r, p, 0.15, 0.05, -0.05, 0.035);
  },
  tail(r) {
    r.move(0, 0.22, 0.14);
    if (cock) {
      for (let i = 0; i < 4; i++)
        r.push()
          .move(((i % 2) - 0.5) * 0.05, 0, i * 0.02)
          .rx(0.95 - i * 0.32)
          .box(0.045, 0.05, 0.34 - i * 0.03, ['#1f7a5c', '#174a5e', '#1f7a5c', '#2a2f4a'][i], 0, 0, 0.16)
          .pop();
    } else {
      r.rx(0.75).box(0.17, 0.16, 0.14, tail, 0, 0, 0.06).box(0.09, 0.2, 0.1, dark, 0, 0.03, 0.12);
    }
  },
});
const HENS = [
  henOf('#fff8ea', '#e6d6b8', '#f3e6cc'),
  henOf('#c8733c', '#9c5228', '#7e4122'),
  henOf('#5c4a52', '#43353d', '#f3e6cc'),
];
const COCK = henOf('#b8482a', '#8b2f22', '#1f7a5c', true);
/** Yellow, and all fluff: what chicks, ducklings and the like are. */
export const chickOf = (c: string, bill: string, swims?: true): Bird => ({
  hip: 0.12,
  out: 0.06,
  shank: 0.03,
  foot: 0.09,
  leg: bill,
  size: [0.5, 0.35, 0.6],
  ...(swims ? { swims } : {}),
  skin: [[0.24, 0.21, 0.25, c, 0, 0.1, 0]],
  wing: {
    at: [0.12, 0.13, -0.02],
    inner: 0.08,
    outer: 0.05,
    broad: 0.12,
    tip: 0.1,
    c: ['#f2bd2e', '#f2bd2e'],
    beat: 9,
    glide: 0,
  },
  neck: { y: 0.2, z: -0.07, long: 0.05, w: 0.14, up: 1.2, fly: 0.9, c },
  head(r, p) {
    r.box(0.21, 0.2, 0.2, c, 0, 0.07, -0.01).box(0.09, 0.05, 0.08, bill, 0, 0.05, -0.14);
    eye(r, p, 0.21, 0.1, -0.05, 0.045);
  },
  tail(r) {
    r.box(0.1, 0.08, 0.07, c, 0, 0.15, 0.14);
  },
});
const CHICK = chickOf('#ffd84a', '#f58f2c');
const DUCKLING = chickOf('#ffdf5c', '#f28a2c', true);
export const hen = (r: Rig, p: Pose) => {
  if (p.look === YOUNG) bird(r.scale(0.9), p, CHICK);
  else bird(r, p, p.look === LEADER ? COCK : HENS[p.n % 3]);
};

// ---- Ducks and geese
export const duckOf = (
  back: string,
  side: string,
  breast: string,
  head: string,
  collar: string | null,
  bill: string,
): Bird => ({
  hip: 0.13,
  out: 0.07,
  shank: 0.035,
  foot: 0.11,
  leg: '#f28a2c',
  size: [0.6, 0.35, 0.45],
  swims: true,
  skin: [
    [0.27, 0.18, 0.4, side, 0, 0.1, 0.03],
    [0.24, 0.17, 0.12, breast, 0, 0.12, -0.2],
  ],
  trim: [[0.22, 0.06, 0.36, back, 0, 0.2, 0.05, 1]],
  wing: {
    at: [0.13, 0.17, -0.1],
    inner: 0.24,
    outer: 0.24,
    broad: 0.18,
    tip: 0.13,
    c: [back, back],
    beat: 5,
    glide: 0,
    edge: '#3f6fd6',
  },
  neck: { y: 0.17, z: -0.2, long: 0.12, w: 0.11, up: 1.1, fly: 0.05, c: head },
  head(r, p) {
    if (collar) r.box(0.125, 0.04, 0.125, collar, 0, -0.06, 0.02);
    r.box(0.17, 0.16, 0.19, head, 0, 0.03, -0.03).box(0.12, 0.045, 0.14, bill, 0, 0, -0.18);
    eye(r, p, 0.17, 0.05, -0.06, 0.035);
  },
  tail(r, p) {
    r.move(0, 0.16, 0.23)
      .rx(0.4)
      .ry(nowAndThen(p, 4, 0.7) * Math.sin(p.t * 20) * 0.4)
      .box(0.16, 0.06, 0.13, back, 0, 0, 0.04)
      .box(0.06, 0.09, 0.07, INK, 0, 0.05, 0.04);
  },
});
const DRAKE = duckOf('#8b8f9c', '#d9d6d0', '#7a3f2a', '#17805a', '#fff6e6', '#ffc93f');
const DUCK = duckOf('#8a6544', '#b48d62', '#a37b52', '#8a6544', null, '#e59038');
export const duck = (r: Rig, p: Pose) => {
  if (p.look === YOUNG) bird(r.scale(1.1), p, DUCKLING);
  else bird(r, p, p.look === LEADER || p.n % 3 === 1 ? DRAKE : DUCK);
};
const GOOSE: Bird = {
  hip: 0.26,
  out: 0.1,
  shank: 0.05,
  foot: 0.17,
  leg: '#2f2c36',
  size: [0.9, 0.45, 1],
  swims: true,
  tilt: 0.08,
  skin: [
    [0.4, 0.32, 0.56, '#a58a6c', 0, 0.14, 0.05],
    [0.34, 0.27, 0.16, '#d8c6a8', 0, 0.16, -0.27],
  ],
  trim: [
    [0.32, 0.08, 0.5, '#7a6350', 0, 0.31, 0.07, 1],
    [0.34, 0.1, 0.22, '#fbf5e8', 0, 0.05, 0.28, 1],
  ],
  wing: {
    at: [0.19, 0.25, -0.14],
    inner: 0.44,
    outer: 0.46,
    broad: 0.3,
    tip: 0.2,
    c: ['#7a6350', '#4d4038'],
    beat: 2.6,
    glide: 0.2,
    edge: '#cdb795',
    fingers: '#3a3230',
  },
  neck: { y: 0.24, z: -0.3, long: 0.42, w: 0.13, up: 1.25, fly: 0.1, c: '#26242e' },
  head(r, p) {
    r.box(0.17, 0.17, 0.24, '#26242e', 0, 0.02, -0.05).box(0.1, 0.07, 0.13, '#26242e', 0, -0.01, -0.22);
    if (p.far < 2) r.box(0.18, 0.12, 0.09, '#fffaf0', 0, -0.02, 0);
    eye(r, p, 0.17, 0.05, -0.09, 0.04);
    if (!p.far && p.alert > 0.5 && Math.sin(p.t * 5 + p.n) > 0.3) r.box(0.08, 0.03, 0.12, '#e0676a', 0, -0.055, -0.22);
  },
  tail(r) {
    r.box(0.26, 0.07, 0.16, '#26242e', 0, 0.2, 0.38);
  },
};
export const goose = (r: Rig, p: Pose) => bird(r, p, GOOSE);

// ---- Crows and pelicans
const COAL = '#2a2b3a';
const SHEEN = '#3f4a78';
const CROW: Bird = {
  hip: 0.15,
  out: 0.05,
  shank: 0.03,
  foot: 0.09,
  leg: '#1c1c26',
  size: [0.5, 0.3, 0.45],
  tilt: 0.3,
  skin: [[0.2, 0.18, 0.32, COAL, 0, 0.08, 0]],
  trim: [[0.16, 0.05, 0.26, SHEEN, 0, 0.18, 0.02, 1]],
  wing: {
    at: [0.1, 0.14, -0.08],
    inner: 0.24,
    outer: 0.26,
    broad: 0.2,
    tip: 0.15,
    c: [COAL, '#1f202c'],
    beat: 3.4,
    glide: 0.2,
    edge: SHEEN,
    fingers: '#1f202c',
  },
  neck: { y: 0.15, z: -0.14, long: 0.06, w: 0.13, up: 0.9, fly: 0.1, c: COAL },
  head(r, p) {
    r.box(0.16, 0.15, 0.17, COAL, 0, 0.04, -0.03).box(0.06, 0.06, 0.14, '#15151d', 0, 0.02, -0.18);
    if (!p.far) r.box(0.12, 0.03, 0.12, SHEEN, 0, 0.12, -0.02);
    eye(r, p, 0.16, 0.06, -0.06, 0.035, '#5b6494');
  },
  tail(r) {
    r.box(0.14, 0.045, 0.22, '#1f202c', 0, 0.09, 0.26);
  },
};
export const crow = (r: Rig, p: Pose) => bird(r, p, CROW);
const PELICAN: Bird = {
  hip: 0.22,
  out: 0.12,
  shank: 0.055,
  foot: 0.2,
  leg: '#f0913a',
  size: [1.1, 0.5, 1.1],
  swims: true,
  tilt: 0.22,
  skin: [
    [0.42, 0.36, 0.56, '#fffaf0', 0, 0.18, 0.05],
    [0.34, 0.28, 0.16, '#fff0d8', 0, 0.2, -0.28],
  ],
  trim: [[0.34, 0.08, 0.5, '#e9e2d6', 0, 0.38, 0.08, 1]],
  wing: {
    at: [0.2, 0.3, -0.12],
    inner: 0.58,
    outer: 0.6,
    broad: 0.32,
    tip: 0.24,
    c: ['#fffaf0', '#3a3744'],
    beat: 1.7,
    glide: 0.55,
    edge: '#3a3744',
    fingers: '#3a3744',
  },
  neck: { y: 0.3, z: -0.3, long: 0.36, w: 0.15, up: 1.2, fly: 0.75, c: '#fffaf0' },
  head(r, p) {
    r.box(0.2, 0.2, 0.24, '#fffaf0', 0, 0.04, -0.02);
    const gulp = nowAndThen(p, 7, 0.9);
    r.push()
      .move(0, 0.03, -0.12)
      .rx(-0.42 * (1 - p.spread) + gulp * 1.1)
      .box(0.13, 0.05, 0.56, '#ffb43c', 0, 0.02, -0.28)
      .box(0.05, 0.06, 0.06, '#f0713a', 0, 0.01, -0.57)
      .box(0.12, 0.12 + gulp * 0.05, 0.42, '#ffcf70', 0, -0.06, -0.23);
    if (p.far < 2) r.box(0.1, 0.09, 0.24, '#ffc058', 0, -0.13, -0.18);
    r.pop();
    if (p.far < 2) r.box(0.1, 0.06, 0.1, '#ffe08a', 0, 0.15, 0.06);
    eye(r, p, 0.2, 0.07, -0.06, 0.04, '#ffcf70');
  },
  tail(r) {
    r.box(0.26, 0.06, 0.16, '#e9e2d6', 0, 0.24, 0.38);
  },
};
export const pelican = (r: Rig, p: Pose) => bird(r, p, PELICAN);

// ---- Macaws
export const macawOf = (back: string, head: string, belly: string, wing: string, tip: string, patch: string): Bird => ({
  hip: 0.1,
  out: 0.05,
  shank: 0.045,
  foot: 0.09,
  leg: '#594349',
  size: [0.6, 0.4, 0.7],
  tilt: 0.85,
  skin: [[0.24, 0.24, 0.36, back, 0, 0.08, 0.02]],
  trim: [[0.2, 0.06, 0.3, belly, 0, -0.05, -0.02, 1]],
  wing: {
    at: [0.12, 0.15, -0.08],
    inner: 0.28,
    outer: 0.3,
    broad: 0.22,
    tip: 0.17,
    c: [wing, tip],
    beat: 3.6,
    glide: 0.15,
    edge: tip,
  },
  neck: { y: 0.1, z: -0.16, long: 0.05, w: 0.19, up: 0.5, fly: 0, c: head },
  head(r, p) {
    r.box(0.21, 0.2, 0.21, head, 0, 0.04, -0.03).box(0.1, 0.1, 0.12, '#ffe9c0', 0, 0.03, -0.17);
    if (p.far > 1) return;
    r.box(0.08, 0.07, 0.07, INK, 0, -0.03, -0.19).box(0.22, 0.11, 0.12, patch, 0, 0.03, -0.07);
    eye(r, p, 0.22, 0.05, -0.08, 0.04);
    if (!p.far) r.box(0.1, 0.06, 0.1, head, 0, 0.16, 0.02 + nowAndThen(p, 5, 0.8) * 0.02);
  },
  tail(r, p) {
    r.move(0, 0.06, 0.2)
      .rx(-0.2 * (1 - p.spread))
      .box(0.13, 0.05, 0.3, back, 0, 0, 0.13)
      .box(0.09, 0.045, 0.34, tip, 0, -0.012, 0.4);
    if (!p.far) r.box(0.045, 0.05, 0.3, wing, 0, 0.01, 0.3);
  },
});
const MACAWS = [
  macawOf('#ef4137', '#ff4d34', '#ff733d', '#ffbd18', '#1674cc', '#fff1c9'),
  macawOf('#0a86c8', '#12a7b7', '#ffb52e', '#0f9ad8', '#284982', '#fff1c9'),
  macawOf('#45b04a', '#6cc24a', '#ffd23f', '#2f9e58', '#e2452f', '#fff1c9'),
];
export const macaw = (r: Rig, p: Pose) => bird(r, p, MACAWS[p.n % 3]);

// ---- Roadrunner
const STREAK = '#8a7258';
const SAND = '#efe0c0';
const ROADRUNNER: Bird = {
  hip: 0.32,
  out: 0.07,
  shank: 0.045,
  foot: 0.13,
  leg: '#7f93a8',
  size: [0.8, 0.35, 0.8],
  tilt: 0.1,
  skin: [[0.23, 0.22, 0.38, STREAK, 0, 0.08, 0.02]],
  trim: [
    [0.19, 0.06, 0.32, SAND, 0, -0.04, -0.02, 1],
    [0.235, 0.05, 0.08, SAND, 0, 0.1, -0.06, 0],
    [0.235, 0.05, 0.08, SAND, 0, 0.05, 0.08, 0],
  ],
  wing: {
    at: [0.12, 0.14, -0.08],
    inner: 0.18,
    outer: 0.16,
    broad: 0.17,
    tip: 0.12,
    c: ['#6f5a46', '#54443a'],
    beat: 6,
    glide: 0,
    edge: SAND,
  },
  neck: { y: 0.14, z: -0.17, long: 0.2, w: 0.12, up: 1, fly: 0.3, c: STREAK },
  head(r, p) {
    r.box(0.16, 0.15, 0.2, STREAK, 0, 0.03, -0.03).box(0.055, 0.05, 0.22, '#4e4a52', 0, 0.02, -0.23);
    if (p.far > 1) return;
    r.push()
      .move(0, 0.1, 0.02)
      .rx(0.9 - 0.8 * p.go + p.alert * 0.4)
      .box(0.07, 0.05, 0.2, '#4b3b38', 0, 0.02, 0.1)
      .box(0.05, 0.05, 0.16, '#4b3b38', 0, 0.07, 0.09)
      .pop();
    r.box(0.165, 0.035, 0.09, '#4fa3e0', 0, 0.05, 0.03).box(0.166, 0.035, 0.05, '#ff7a3a', 0, 0.05, 0.09);
    eye(r, p, 0.16, 0.05, -0.06, 0.04, '#ffcf3f');
  },
  tail(r, p) {
    r.move(0, 0.12, 0.2)
      .rx(mix(0.75, 0.05, p.go) + nowAndThen(p, 5, 0.7) * 0.6)
      .box(0.11, 0.05, 0.36, '#5d4c40', 0, 0, 0.17)
      .box(0.07, 0.045, 0.22, '#40342f', 0, 0, 0.42)
      .box(0.12, 0.03, 0.06, SAND, 0, 0.005, 0.32);
  },
};
export const roadrunner = (r: Rig, p: Pose) => {
  // At full tilt it leans into it, and its legs are only a blur.
  const fast = p.gait > 1 ? p.go : 0;
  if (fast) r.move(0, -0.04 * fast, 0).rx(-0.2 * fast);
  if (fast > 0.5 && p.far < 2) {
    bird(r, { ...p, spread: 0, far: 2 }, ROADRUNNER);
    for (let i = 0; i < 6; i++) {
      const a = p.s * 3.1 + (i * Math.PI) / 3;
      r.limb(
        (i & 1 ? 1 : -1) * 0.07,
        0.36,
        0,
        (i & 1 ? 1 : -1) * 0.07,
        0.2 + Math.sin(a) * 0.18,
        Math.cos(a) * 0.22,
        0.035,
        i & 1 ? '#7f93a8' : '#a9bacb',
      );
    }
    return;
  }
  bird(r, p, ROADRUNNER);
};

// ---- Eagle and condor
/** One that is only ever seen from below or far off, wings out. */
type Glider = {
  wing: Wing;
  /** What of it is painted by a ball. */
  skin: readonly Block[];
  under: string;
  tail: string;
  /** How far each feather of its tail is turned from the next, in radians. */
  wedge: number;
  head(r: Rig, p: Pose): void;
};
const gliderSkin = (body: string, breast: string): Block[] => [
  [0.3, 0.26, 0.6, body, 0, 0, 0],
  [0.24, 0.2, 0.16, breast, 0, 0.01, -0.34],
];
const SPLAYED = [-1, 0, 1];
const WHOLE = [0];
function glider(r: Rig, p: Pose, { wing, skin, under, tail, wedge, head }: Glider) {
  r.push().rz(p.lean).rx(p.climb);
  blocks(r, skin, p.far);
  if (p.far < 2) r.box(0.24, 0.05, 0.5, under, 0, -0.13, 0.02);
  if (p.coat.length) coat(r, p, skin, 0.3, [1, 0.6, 0.6]);
  wings(r, p, wing);
  r.push().move(0, 0, 0.32).rx(0.05);
  for (const i of p.far ? WHOLE : SPLAYED)
    r.push()
      .ry(i * wedge)
      .box(p.far ? 0.34 : 0.17, 0.045, 0.34, tail, 0, i ? -0.004 : 0, 0.17)
      .pop();
  r.pop();
  r.push()
    .move(0, 0.04, -0.44)
    .ry(Math.sin(p.t * 0.6 + p.n) * 0.5)
    .rx(-0.25);
  head(r, p);
  r.pop().pop();
}
const EAGLE: Glider = {
  wing: {
    at: [0.14, 0.05, -0.06],
    inner: 0.72,
    outer: 0.7,
    broad: 0.46,
    tip: 0.36,
    c: ['#5e4030', '#4a3226'],
    beat: 1.1,
    glide: 0.82,
    edge: '#3a2820',
    fingers: '#3a2820',
  },
  skin: gliderSkin('#5e4030', '#6d4b38'),
  under: '#4a3226',
  tail: '#fffdf6',
  wedge: 0.32,
  head(r, p) {
    r.box(0.22, 0.2, 0.26, '#fffdf6', 0, 0, -0.04).box(0.1, 0.09, 0.13, '#ffc02e', 0, -0.01, -0.22);
    if (p.far < 2) r.box(0.08, 0.07, 0.05, '#f0a020', 0, -0.06, -0.26);
    eye(r, p, 0.22, 0.03, -0.1, 0.045);
  },
};
const CONDOR: Glider = {
  wing: {
    at: [0.15, 0.06, -0.06],
    inner: 0.95,
    outer: 0.9,
    broad: 0.54,
    tip: 0.44,
    c: ['#2e2b36', '#25222c'],
    beat: 0.7,
    glide: 0.94,
    edge: '#f1ece2',
    fingers: '#1c1a22',
  },
  skin: gliderSkin('#2e2b36', '#3a3642'),
  under: '#25222c',
  tail: '#25222c',
  wedge: 0.24,
  head(r, p) {
    r.box(0.26, 0.18, 0.12, '#fbf5e8', 0, -0.02, 0.06)
      .box(0.16, 0.16, 0.24, '#f08a72', 0, 0, -0.1)
      .box(0.07, 0.08, 0.13, '#f6e3c4', 0, -0.02, -0.27);
    eye(r, p, 0.16, 0.03, -0.14, 0.04);
  },
};
export const eagle = (r: Rig, p: Pose) => glider(r.scale(1.25), p, EAGLE);
export const condor = (r: Rig, p: Pose) => glider(r.scale(1.3), p, CONDOR);

// ---- Bat
const FUR = '#5b4666';
const SKINNY = '#3d3048';
export const bat = (r: Rig, p: Pose) => {
  const open = p.spread;
  const turn = p.t * 44 + p.n * 1.7;
  const flap = Math.sin(turn) * 0.85;
  const y = open < 0.5 ? -0.2 : 0;
  // Head down from the roof with its wings about it, or out and flapping.
  r.push().move(0, y, 0);
  if (open < 0.5) r.rx(Math.PI).rz(Math.sin(p.t * 0.8 + p.n) * 0.12);
  else r.rz(p.lean).rx(0.35);
  r.box(0.16, 0.24, 0.15, FUR, 0, 0, 0).box(0.17, 0.15, 0.15, '#6d5578', 0, 0.18, -0.03);
  if (p.far < 2) {
    for (const s of SIDES) {
      r.push()
        .move(s * 0.055, 0.24, -0.02)
        .rz(-s * 0.25)
        .up(0.07, 0.14, 0.03, FUR);
      if (!p.far) r.up(0.035, 0.1, 0.02, '#e59aa0', 0, 0.01, -0.012);
      r.pop();
      r.box(0.035, 0.035, 0.02, '#ffd94a', s * 0.045, 0.19, -0.11);
    }
  }
  if (!p.far) r.box(0.015, 0.03, 0.01, GLINT, -0.02, 0.135, -0.11).box(0.015, 0.03, 0.01, GLINT, 0.02, 0.135, -0.11);
  if (p.coat.length) coat(r, p, [[0.18, 0.26, 0.17, FUR, 0, 0, 0]], 0.2, [0.5, 0.6, 0.4]);
  for (const s of SIDES) {
    r.push().move(s * 0.07, 0.04, 0.02);
    if (open < 0.5) r.ry(s * 0.35).box(0.09, 0.3, 0.18, SKINNY, s * 0.03, -0.02, -0.02);
    else
      r.rz(s * flap)
        .box(0.26, 0.2, 0.03, SKINNY, s * 0.13, 0, 0)
        .box(0.27, 0.035, 0.05, FUR, s * 0.13, 0.1, 0)
        .move(s * 0.26, 0, 0)
        .rz(s * flap * 0.5)
        .box(0.22, 0.15, 0.03, '#4b3a58', s * 0.1, 0.02, 0)
        .box(0.05, 0.1, 0.03, '#4b3a58', s * 0.14, -0.09, 0);
    r.pop();
  }
  r.pop();
};
