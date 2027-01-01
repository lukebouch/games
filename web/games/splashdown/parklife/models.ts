// What stands about the park to be used, out of boxes. Each is drawn at its feet, facing the way whoever uses it does,
// which is -z.
import { tint, C, STEEL } from '../../../engine/look.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { DOWNWIND } from '../skies/today.ts';

const { ink, cream, yellow } = C;
const WOOD = '#a8703c';
const DARK = '#7a4a26';
const PALE = '#d8a668';
const BARK = '#6b4326';
const RED = '#f0503c';
const TEAL = '#1f8f94';
const DEEP = '#156a72';
const WICKER = '#d2a35c';
const WICKER2 = '#b07f3c';
const STONE = '#9aa0ab';
const STONE2 = '#7f8693';
const MOSS = '#6f9a4a';
const WHITE = '#fffaf0';
const LEMON = '#ffe14a';
const Q = Math.PI / 4;
const chance = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};
/** Eight sides, from two boxes laid across each other. */
const round = (r: Rig, w: number, h: number, c: string, y: number, k = 0.414) => {
  r.up(w, h, w * k, c, 0, y, 0)
    .up(w * k, h, w, c, 0, y, 0)
    .push()
    .ry(Q)
    .up(w, h, w * k, c, 0, y, 0)
    .up(w * k, h, w, c, 0, y, 0)
    .pop();
};

// ---- Fishing
/** How long a rod is, and how far up over the way they face it is held. */
const LONG = 2.7;
/**
 * From where it is held, along -z, bending by `bend` toward its tip. Leaves the rig as it was, and puts where the tip
 * is into `tip`.
 */
export function rod(r: Rig, c: string, bend: number, tip: { x: number; y: number; z: number }, wound = 0) {
  r.push();
  // Cork, a reel with its handle, then the rod itself in lengths, each thinner, with a ring at each joint for the line.
  r.box(0.05, 0.05, 0.42, '#d9a96a', 0, 0, 0.06)
    .box(0.056, 0.056, 0.05, ink, 0, 0, 0.28)
    .box(0.054, 0.054, 0.04, STEEL, 0, 0, -0.16);
  r.box(0.03, 0.09, 0.04, ink, 0, -0.06, -0.05)
    .push()
    .move(0, -0.13, -0.05)
    .rx(wound)
    .box(0.1, 0.13, 0.05, STEEL)
    .box(0.1, 0.05, 0.13, STEEL)
    .box(0.06, 0.1, 0.1, WHITE)
    .box(0.05, 0.016, 0.1, ink, 0.07, 0, 0.03)
    .box(0.06, 0.035, 0.035, RED, 0.11, 0, 0.075)
    .pop();
  r.move(0, 0, -0.18);
  for (let i = 0; i < 6; i++) {
    const l = (LONG - 0.18) / 6;
    const k = 0.036 - i * 0.0045;
    r.rx(-bend * (0.25 + i * 0.32) * 0.35)
      .box(k, k, l + 0.02, i & 1 ? c : tint(c, 0.8), 0, 0, -l / 2)
      .move(0, 0, -l);
    r.box(k + 0.012, k + 0.012, 0.03, cream).box(0.012, 0.05, 0.02, STEEL, 0, -0.035, 0);
  }
  tip.x = r.m[9];
  tip.y = r.m[10];
  tip.z = r.m[11];
  r.pop();
}
/** A float on the water, its middle where the water comes to. */
export function bobber(r: Rig, k = 1) {
  r.push()
    .scale(k)
    .box(0.2, 0.09, 0.2, WHITE, 0, -0.03, 0)
    .box(0.15, 0.16, 0.15, WHITE, 0, -0.03, 0)
    .box(0.2, 0.09, 0.2, RED, 0, 0.05, 0)
    .box(0.15, 0.15, 0.15, RED, 0, 0.06, 0)
    .box(0.045, 0.2, 0.045, yellow, 0, 0.2, 0)
    .box(0.07, 0.05, 0.07, ink, 0, 0.3, 0)
    .pop();
}
/**
 * From the tip of a rod to a float, hanging slack by `slack` metres, and `far` metres thick at that end, so that a long
 * one can still be seen there. The rig is left at the origin of the field.
 */
export function line(
  r: Rig,
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
  slack: number,
  far = 0.014,
) {
  r.reset();
  const n = 7;
  let x = a.x;
  let y = a.y;
  let z = a.z;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const X = a.x + (b.x - a.x) * t;
    const Y = a.y + (b.y - a.y) * t - slack * 4 * t * (1 - t);
    const Z = a.z + (b.z - a.z) * t;
    r.limb(x, y, z, X, Y, Z, 0.014 + (far - 0.014) * t, WHITE);
    x = X;
    y = Y;
    z = Z;
  }
}
/** What is by a rod: a forked stick to rest it in, a creel, a bucket and a tin of bait. `free` has the rod in it. */
export function pitch(r: Rig, n: number, free: boolean, tip: { x: number; y: number; z: number }) {
  const c = RODS[n % RODS.length];
  // The stick, its fork, and a red flag on it that shows from far off.
  r.push()
    .move(0.35, 0, -0.35)
    .up(0.07, 0.62, 0.07, BARK)
    .limb(0, 0.6, 0, -0.1, 0.8, 0, 0.05, BARK)
    .limb(0, 0.6, 0, 0.1, 0.8, 0, 0.05, BARK);
  if (free) {
    r.push().move(0, 0.74, 0.02).rx(0.42).move(0, 0, 0.35);
    rod(r, c, 0.06, tip);
    r.pop();
  }
  r.pop();
  // The creel: a basket with a lid, a strap and a tail hanging out.
  r.push().move(-0.62, 0, 0.12).ry(0.35).up(0.46, 0.26, 0.32, WICKER);
  for (let i = 0; i < 3; i++) r.up(0.475, 0.035, 0.335, WICKER2, 0, 0.03 + i * 0.08, 0);
  r.up(0.5, 0.05, 0.36, WICKER2, 0, 0.26, 0)
    .up(0.2, 0.03, 0.2, WICKER, 0, 0.305, 0)
    .up(0.05, 0.31, 0.02, DARK, 0.12, 0, -0.17)
    .up(0.05, 0.31, 0.02, DARK, -0.12, 0, -0.17)
    .up(0.06, 0.06, 0.03, yellow, 0.12, 0.2, -0.18);
  r.push()
    .move(0.2, 0.27, -0.12)
    .rz(-0.5)
    .rx(0.2)
    .box(0.05, 0.16, 0.09, '#8fd0d8', 0, 0.04, 0)
    .box(0.03, 0.09, 0.19, '#2f6f8f', 0, 0.14, 0)
    .pop()
    .pop();
  // A bucket with its handle down, and a tin with a worm looking out.
  r.push().move(-0.3, 0, 0.62);
  round(r, 0.34, 0.32, '#4f8fd0', 0);
  round(r, 0.38, 0.05, WHITE, 0.3);
  round(r, 0.3, 0.02, '#2f6fa8', 0.34);
  r.limb(-0.19, 0.3, 0, -0.14, 0.2, -0.17, 0.02, STEEL)
    .limb(0.19, 0.3, 0, 0.14, 0.2, -0.17, 0.02, STEEL)
    .limb(-0.14, 0.2, -0.17, 0.14, 0.2, -0.17, 0.02, STEEL)
    .pop();
  r.push().move(0.52, 0, 0.42);
  round(r, 0.17, 0.13, STEEL, 0);
  round(r, 0.175, 0.05, RED, 0.04);
  r.up(0.03, 0.12, 0.03, '#ff9aa8', 0.02, 0.1, 0).box(0.05, 0.03, 0.03, '#ff9aa8', 0.035, 0.22, 0).pop();
}
const RODS = ['#e8543c', '#2f8fd0', '#3fae6a', '#8f5be8', '#ff9a2e'];
export const rodColour = (n: number) => RODS[n % RODS.length];

// ---- Viewfinders
/** The post and its plate, and then the head on top, turned by `yaw` and `pitch` from the way it stands. */
export function viewfinder(r: Rig, yaw: number, pitch: number, glint = 0) {
  round(r, 0.7, 0.06, STONE2, 0);
  round(r, 0.56, 0.07, DEEP, 0.06);
  for (let i = 0; i < 4; i++)
    r.push()
      .ry((i * Math.PI) / 2 + Q)
      .up(0.06, 0.03, 0.06, STEEL, 0.22, 0.13, 0)
      .pop();
  round(r, 0.3, 0.12, TEAL, 0.13);
  round(r, 0.19, 0.78, TEAL, 0.22);
  round(r, 0.24, 0.05, yellow, 0.6);
  round(r, 0.28, 0.08, TEAL, 0.98);
  // A step for whoever is too short, and a plate that says which way to look.
  r.up(0.5, 0.12, 0.26, WOOD, 0, 0, 0.4).up(0.5, 0.02, 0.05, DARK, 0, 0.12, 0.33);
  r.push().move(0, 1.12, 0).ry(yaw);
  // The yoke it tips in.
  r.up(0.5, 0.05, 0.16, DEEP, 0, -0.06, 0);
  for (const s of [-1, 1])
    r.up(0.05, 0.36, 0.14, DEEP, s * 0.25, -0.06, 0)
      .push()
      .move(s * 0.29, 0.22, 0)
      .box(0.05, 0.13, 0.05, yellow)
      .box(0.05, 0.05, 0.13, yellow)
      .pop();
  r.move(0, 0.24, 0).rx(pitch);
  // Its big round head, narrower to the back, with a brow over the lenses.
  r.box(0.4, 0.3, 0.42, TEAL)
    .box(0.44, 0.22, 0.36, TEAL)
    .box(0.32, 0.36, 0.34, TEAL)
    .box(0.3, 0.06, 0.3, '#3fb2b0', 0, 0.17, -0.02)
    .box(0.36, 0.24, 0.12, DEEP, 0, 0, 0.24)
    .box(0.46, 0.05, 0.14, yellow, 0, 0.13, -0.24);
  for (const s of [-1, 1]) {
    r.push()
      .move(s * 0.105, 0.01, -0.24)
      .box(0.18, 0.12, 0.12, ink)
      .box(0.12, 0.18, 0.12, ink)
      .box(0.155, 0.155, 0.11, ink)
      .box(0.13, 0.08, 0.126, '#8fe0ff', 0, 0, -0.002)
      .box(0.08, 0.13, 0.126, '#8fe0ff', 0, 0, -0.002)
      .box(0.035, 0.035, 0.13, WHITE, -0.025, 0.03, -0.003)
      .pop();
    r.push()
      .move(s * 0.08, 0.02, 0.33)
      .box(0.11, 0.08, 0.1, ink)
      .box(0.08, 0.11, 0.1, ink)
      .box(0.06, 0.06, 0.104, '#4a5570')
      .pop();
    // Grips to turn it by.
    r.box(0.14, 0.04, 0.04, STEEL, s * 0.27, -0.09, 0.2).box(0.05, 0.05, 0.16, ink, s * 0.34, -0.09, 0.25);
  }
  // The slot for a coin, and the coin somebody left in it.
  r.box(0.13, 0.16, 0.03, STEEL, 0, -0.1, 0.31)
    .box(0.02, 0.07, 0.034, ink, 0.025, -0.085, 0.312)
    .box(0.016, 0.055, 0.055, yellow, 0.025, -0.07, 0.33);
  // The sun on its glass, for whoever it looks toward.
  if (glint > 0.02) {
    for (const s of [-1, 1]) {
      r.push()
        .move(s * 0.105, 0.01, -0.34)
        .rz(glint * 2.2);
      const k = glint;
      r.box(0.9 * k, 0.05 * k, 0.02, '#ffffff')
        .box(0.05 * k, 0.9 * k, 0.02, '#ffffff')
        .box(0.3 * k, 0.3 * k, 0.02, '#fff6c8')
        .rz(Q)
        .box(0.5 * k, 0.05 * k, 0.02, '#fff6c8')
        .box(0.05 * k, 0.5 * k, 0.02, '#fff6c8')
        .pop();
    }
  }
  r.pop();
}

// ---- Campfires
/**
 * `burning` is how long it has been lit, in seconds, or -1, and `left` 0 to 1 how much of that there is still to go.
 */
export function campfire(r: Rig, n: number, burning: number, left: number, t: number) {
  for (let i = 0; i < 9; i++) {
    const a = (i * Math.PI * 2) / 9 + chance(n + i) * 0.2;
    const k = 0.2 + chance(n * 3 + i) * 0.09;
    r.push()
      .move(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62)
      .ry(a + i)
      .up(k * 1.25, k * 0.9, k, i % 3 ? STONE : STONE2)
      .up(k * 0.8, k * 1.05, k * 0.8, i % 3 ? '#aab0ba' : STONE)
      .pop();
  }
  round(r, 1.05, 0.04, '#4a4038', 0);
  const lit = burning >= 0;
  const char = lit ? '#3a2a22' : BARK;
  // A tepee of sticks over a crossed pair, with kindling and a page of a map under it.
  for (let i = 0; i < 6; i++) {
    r.push()
      .ry((i * Math.PI) / 3 + 0.3)
      .move(0, 0, 0.34)
      .rx(-0.5)
      .up(0.085, 0.72, 0.085, lit && burning > 8 ? char : i & 1 ? BARK : DARK)
      .up(0.09, 0.05, 0.09, PALE, 0, 0.7, 0)
      .pop();
  }
  r.push().ry(0.5).up(0.7, 0.1, 0.12, char, 0, 0.03, 0).up(0.12, 0.1, 0.7, char, 0, 0.05, 0).pop();
  if (!lit) {
    for (let i = 0; i < 5; i++)
      r.push()
        .ry(i * 1.3)
        .up(0.24, 0.035, 0.03, PALE, 0.1, 0.12, 0)
        .pop();
    r.push().ry(0.4).rx(0.2).up(0.2, 0.09, 0.16, WHITE, 0, 0.13, 0.02).pop();
  }
  // Somewhere to sit: a log either side, and a bag of marshmallows on one.
  for (const s of [-1, 1]) {
    r.push()
      .move(s * 1.38, 0, 0.1)
      .ry(s * 0.12)
      .up(0.32, 0.3, 1.25, BARK)
      .up(0.38, 0.2, 1.24, BARK, 0, 0.05, 0)
      .up(0.24, 0.34, 1.22, '#7a5030');
    for (const e of [-1, 1])
      r.up(0.28, 0.24, 0.02, PALE, 0, 0.04, e * 0.625).up(0.13, 0.12, 0.024, '#b8834a', 0, 0.1, e * 0.626);
    r.pop();
  }
  r.push()
    .move(1.36, 0.34, -0.22)
    .ry(0.4)
    .up(0.2, 0.22, 0.13, '#ff8fb0')
    .up(0.21, 0.07, 0.135, WHITE, 0, 0.08, 0)
    .up(0.16, 0.05, 0.05, '#ff8fb0', 0, 0.22, 0);
  for (const [x, z] of [
    [-0.18, 0.08],
    [-0.2, -0.06],
    [0.02, 0.17],
  ])
    r.up(0.07, 0.07, 0.07, WHITE, x, 0, z);
  r.pop();
  // Sticks stuck in the ground ready.
  for (let i = 0; i < 3; i++)
    r.push()
      .move(-1.02 + i * 0.09, 0, -0.78)
      .rx(-0.12)
      .rz(0.12 - i * 0.12)
      .up(0.03, 0.8, 0.03, WOOD)
      .up(0.07, 0.08, 0.07, WHITE, 0, 0.78, 0)
      .pop();
}
/** Its flames, drawn as bright as they are. */
export function flames(r: Rig, burning: number, left: number, t: number) {
  const up = Math.min(1, burning / 1.4) * Math.min(1, 0.35 + left * 3);
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4;
    const f = 0.72 + 0.28 * Math.sin(t * (7 + (i % 4)) + i * 1.9);
    const d = i < 3 ? 0 : 0.17 + (i % 3) * 0.05;
    const h = (i < 3 ? 1.05 - i * 0.18 : 0.66 - (i % 4) * 0.09) * f * up;
    const k = (i < 3 ? 0.26 : 0.17) * up;
    r.push()
      .move(Math.cos(a) * d, 0.1, Math.sin(a) * d)
      .ry(a + t * 0.6)
      .rz(Math.sin(t * 5 + i) * 0.12)
      .up(k, h, k, '#ff7a1c')
      .up(k * 0.72, h * 0.72, k * 1.05, '#ffb02e')
      .up(k * 1.06, h * 0.42, k * 0.7, '#ffe26a')
      .pop();
  }
  r.up(0.5, 0.07, 0.5, '#ff5a1c', 0, 0.05, 0).push().ry(Q).up(0.5, 0.075, 0.5, '#ff8a2e', 0, 0.05, 0).pop();
  for (let i = 0; i < 9; i++) {
    const u = (t * (0.5 + chance(i) * 0.4) + chance(i * 7)) % 1;
    const a = i * 2.1 + u * 2;
    const k = 0.045 * (1 - u);
    r.push()
      .move(Math.cos(a) * (0.12 + u * 0.35), 0.5 + u * 2.6, Math.sin(a) * (0.12 + u * 0.35))
      .ry(u * 9)
      .box(k, k, k, u < 0.5 ? '#ffd24a' : '#ff7a2e')
      .pop();
  }
}
/**
 * Its smoke, thick and going up a long way before the wind has it, to see from right across the island. Grey enough to
 * show against the sky as well as against trees.
 */
export function smoke(r: Rig, burning: number, left: number, t: number) {
  for (let i = 0; i < 24; i++) {
    const u = (i / 24 + t * 0.03) % 1;
    const high = u * 52;
    // It has only got so far yet, and at the end what is there goes on up.
    if (high > burning * 4 || (left < 0.06 && high < (0.06 - left) * 800)) continue;
    const k = (0.5 + 4.8 * u) * Math.min(1, (1 - u) * 4);
    const g = i % 3 ? '#c9ced8' : '#aeb5c2';
    const lean = high * u * 0.42;
    r.push()
      .move(
        DOWNWIND[0] * lean + Math.sin(i * 2.4 + t * 0.3) * u * 1.6,
        1.5 + high,
        DOWNWIND[1] * lean + Math.cos(i * 1.7) * u * 1.6,
      )
      .ry(i * 1.3 + t * 0.15)
      .rx(i)
      .box(k, k * 0.82, k, g)
      .box(k * 0.7, k * 1.1, k * 0.7, g)
      .pop();
  }
}
/** A marshmallow on a stick from where it is held, along -z: `done` from 0 to 1 goes from white to golden brown. */
export function marshmallow(r: Rig, done: number) {
  const mix = (a: number[], b: number[], u: number) =>
    `#${a
      .map((v, i) =>
        Math.round(v + (b[i] - v) * u)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')}`;
  const c = mix([255, 250, 240], [214, 138, 62], done);
  const top = mix([255, 250, 240], [156, 84, 34], done);
  r.box(0.028, 0.028, 0.95, WOOD, 0, 0, -0.36)
    .push()
    .move(0, 0, -0.84)
    .rz(done * 9)
    .box(0.13, 0.13, 0.15, c)
    .box(0.15, 0.1, 0.13, c)
    .box(0.1, 0.15, 0.13, c)
    .box(0.1, 0.03, 0.12, top, 0, 0.07, 0)
    .box(0.03, 0.09, 0.11, top, 0.07, 0, 0)
    .pop();
}

// ---- Hot springs
/** A pool inside a ring of stones, with steps, towels and a bucket. */
export const POOL = 0.4;
export function spring(r: Rig, n: number, t: number) {
  // The rim: big stones shoulder to shoulder, a few with moss on.
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 + chance(n + i) * 0.1;
    const k = 0.5 + chance(n * 5 + i) * 0.2;
    const h = 0.42 + chance(n * 2 + i) * 0.16;
    r.push()
      .move(Math.cos(a) * 1.86, 0, Math.sin(a) * 1.86)
      .ry(-a + chance(i) * 0.3)
      .up(k * 0.95, h, 0.74, i % 3 ? STONE : STONE2)
      .up(k * 0.7, h + 0.06, 0.56, i % 3 ? '#b0b6c0' : STONE);
    if (chance(n + i * 11) > 0.62) r.up(k * 0.6, 0.05, 0.4, MOSS, 0.02, h + 0.04, 0);
    r.pop();
  }
  // Rings of colour, as the big springs have: rust, gold, then green to blue in the middle.
  const rings: [number, string][] = [
    [3.5, '#d8752e'],
    [3.24, '#f2b53a'],
    [2.96, '#8fd07a'],
    [2.62, '#4fd0c4'],
    [1.7, '#37b4e0'],
  ];
  rings.forEach(([w, c], i) => round(r, w, 0.012, c, POOL - 0.05 + i * 0.012));
  // Bubbles, and light going over it.
  for (let i = 0; i < 9; i++) {
    const u = (t * 0.45 + chance(i + n)) % 1;
    const a = i * 2.4;
    const d = 0.3 + chance(i * 3 + n) * 0.9;
    const k = 0.05 + 0.1 * Math.sin(u * Math.PI);
    r.up(k, k * 0.6, k, '#d8fbff', Math.cos(a) * d, POOL + 0.005, Math.sin(a) * d);
  }
  // Two steps up to it, a rail with a towel on, a bucket, and a folded pair of towels.
  r.push()
    .move(0, 0, 2.3)
    .up(1, 0.16, 0.6, PALE)
    .up(1.02, 0.03, 0.62, WOOD, 0, 0.15, 0)
    .up(1, 0.32, 0.3, PALE, 0, 0, -0.2)
    .up(1.02, 0.03, 0.34, WOOD, 0, 0.31, -0.2)
    .pop();
  r.push()
    .move(1.75, 0, 1.75)
    .ry(Q)
    .up(0.09, 1.05, 0.09, DARK, -0.45, 0, 0)
    .up(0.09, 1.05, 0.09, DARK, 0.45, 0, 0)
    .up(1.2, 0.08, 0.08, WOOD, 0, 0.98, 0)
    .up(0.5, 0.6, 0.12, WHITE, -0.08, 0.48, 0)
    .up(0.505, 0.09, 0.125, RED, -0.08, 0.56, 0)
    .up(0.505, 0.05, 0.125, RED, -0.08, 0.7, 0)
    .pop();
  r.push()
    .move(-1.65, 0, 1.95)
    .ry(-0.7)
    .up(0.5, 0.26, 0.36, PALE)
    .up(0.54, 0.05, 0.4, WOOD, 0, 0.24, 0)
    .up(0.36, 0.09, 0.26, '#7fd0e8', 0, 0.29, 0)
    .up(0.34, 0.09, 0.25, '#ffd27a', 0, 0.38, 0)
    .pop();
}
/** What comes off it. */
export function steam(r: Rig, n: number, t: number) {
  // Curling ribbons, as steam is drawn over a cup of tea: loose puffs look like stones, or a flock of birds.
  for (let i = 0; i < 9; i++) {
    const u = (t * 0.16 + i * 0.382 + chance(n)) % 1;
    const a = i * 2.4 + n;
    const d = 0.25 + chance(i * 5 + n) * 1.15;
    const X = Math.cos(a) * d + u * 0.25;
    const Z = Math.sin(a) * d;
    const foot = 0.4 + u * 1.1;
    const tall = 0.7 + chance(i + n) * 0.5;
    let x = 0;
    let y = 0;
    for (let q = 0; q <= 7; q++) {
      const h = foot + (tall * q) / 7;
      const w = X + Math.sin(h * 5.2 - t * 1.5 + i) * 0.1 * (0.4 + h * 0.5);
      if (q) r.limb(x, y, Z, w, h, Z, 0.055 * Math.sin(u * Math.PI) * Math.sin(((q - 0.5) / 7) * Math.PI), '#f6fcff');
      x = w;
      y = h;
    }
  }
}

// ---- Lemonade
/** The counter, planked, with a painted front to whoever comes up to it. */
function counter(r: Rig) {
  r.up(1.9, 0.86, 0.6, WHITE)
    .up(1.94, 0.08, 0.64, WOOD, 0, 0, 0)
    .up(2.1, 0.07, 0.8, PALE, 0, 0.86, 0)
    .up(2.12, 0.03, 0.82, WOOD, 0, 0.85, 0);
  for (let i = 0; i < 5; i++) r.up(0.2, 0.74, 0.62, LEMON, -0.76 + i * 0.38, 0.08, 0);
  // A lemon on a round board, with a leaf.
  r.push()
    .move(0, 0.48, 0.33)
    .box(0.6, 0.38, 0.03, WHITE)
    .box(0.42, 0.54, 0.03, WHITE)
    .box(0.52, 0.47, 0.03, WHITE)
    .rz(0.45)
    .box(0.36, 0.2, 0.05, LEMON)
    .box(0.28, 0.26, 0.05, LEMON)
    .box(0.44, 0.09, 0.05, LEMON)
    .box(0.12, 0.06, 0.056, '#fff6b0', -0.06, 0.06, 0)
    .box(0.13, 0.08, 0.055, '#4fae4a', 0.17, 0.14, 0)
    .pop();
}
/** Posts, and a scalloped awning in stripes. */
function awning(r: Rig, t: number) {
  for (const [x, z] of [
    [-0.96, -0.3],
    [0.96, -0.3],
    [-0.96, 0.3],
    [0.96, 0.3],
  ])
    r.up(0.07, 2.27 - 0.2 * z, 0.07, WOOD, x, 0, z);
  r.push().move(0, 2.24, 0).rx(0.2);
  for (let i = 0; i < 9; i++) {
    const x = -0.96 + i * 0.24;
    const c = i & 1 ? WHITE : '#ffc42e';
    const sway = Math.sin(t * 2 + i) * 0.05;
    r.up(0.24, 0.06, 1.3, c, x, 0, 0.05)
      .push()
      .move(x, 0.03, 0.7)
      .rx(sway)
      .box(0.24, 0.2, 0.03, c, 0, -0.1, 0)
      .box(0.14, 0.07, 0.03, c, 0, -0.22, 0)
      .pop();
  }
  r.pop();
}
/** A big lemon on top, that shows from far off. */
function sign(r: Rig, t: number) {
  r.up(0.09, 0.18, 0.09, WOOD, 0, 2.28, -0.1);
  r.push()
    .move(0, 2.62, -0.1)
    .ry(Math.sin(t * 0.5) * 0.3)
    .box(0.5, 0.42, 0.42, LEMON)
    .box(0.62, 0.32, 0.32, LEMON)
    .box(0.4, 0.5, 0.34, LEMON)
    .box(0.8, 0.13, 0.13, '#ffd21f')
    .box(0.09, 0.14, 0.09, DARK, 0, 0.28, 0)
    .push()
    .move(0.13, 0.33, 0)
    .rz(-0.4)
    .box(0.26, 0.05, 0.14, '#4fae4a')
    .pop()
    .pop();
}
/** The jug, as full as it is, with ice and a slice in it. */
function jug(r: Rig, cups: number, most: number) {
  r.push().move(-0.42, 0.93, 0.05);
  round(r, 0.3, 0.03, '#cfeef6', 0);
  const full = (0.4 * cups) / most;
  if (cups) {
    round(r, 0.27, full, '#ffe768', 0.03);
    r.up(0.08, 0.06, 0.08, '#f2fdff', 0.05, full, 0.03)
      .up(0.07, 0.06, 0.07, '#f2fdff', -0.06, full - 0.01, -0.04)
      .up(0.13, 0.02, 0.13, LEMON, -0.02, full + 0.03, 0.06);
  }
  for (let i = 0; i < 4; i++)
    r.push()
      .ry((i * Math.PI) / 2 + Q)
      .up(0.035, 0.46, 0.03, '#dff6fb', 0.15, 0.03, 0)
      .pop();
  for (let i = 0; i < 4; i++)
    r.push()
      .ry((i * Math.PI) / 2)
      .up(0.24, 0.03, 0.03, '#dff6fb', 0, 0.45, 0.14)
      .pop();
  r.limb(0.15, 0.4, 0, 0.28, 0.36, 0, 0.04, '#dff6fb')
    .limb(0.28, 0.36, 0, 0.27, 0.14, 0, 0.04, '#dff6fb')
    .limb(0.27, 0.14, 0, 0.14, 0.1, 0, 0.04, '#dff6fb');
  r.pop();
}
/** Cups in a stack, a bowl of lemons, half of one, and a tin for coins. */
function wares(r: Rig) {
  for (let i = 0; i < 4; i++) r.up(0.13, 0.1, 0.13, i & 1 ? WHITE : '#ff8a7a', 0.02, 0.93 + i * 0.055, 0.08);
  r.up(0.13, 0.13, 0.13, WHITE, 0.2, 0.93, 0.16);
  r.push().move(0.6, 0.93, 0);
  round(r, 0.42, 0.1, '#4f9fd8', 0);
  round(r, 0.46, 0.03, WHITE, 0.09);
  for (const [x, y, z] of [
    [-0.08, 0.1, 0.05],
    [0.09, 0.1, 0.03],
    [0, 0.1, -0.1],
    [0.01, 0.2, 0],
  ])
    r.push()
      .move(x, y + 0.06, z)
      .ry(x * 9)
      .box(0.17, 0.11, 0.11, LEMON)
      .box(0.21, 0.05, 0.05, '#ffd21f')
      .pop();
  r.pop();
  r.up(0.12, 0.05, 0.12, LEMON, 0.33, 0.93, -0.16).up(0.1, 0.012, 0.1, '#fff6b0', 0.33, 0.98, -0.16);
  r.up(0.14, 0.15, 0.14, RED, -0.76, 0.93, 0.12).up(0.08, 0.012, 0.02, ink, -0.76, 1.08, 0.12);
}
/** Lemons by the sack round the back. */
function sacks(r: Rig) {
  r.push().move(1.25, 0, -0.95).ry(0.3).up(0.42, 0.34, 0.36, '#c89a5e').up(0.36, 0.42, 0.3, '#c89a5e');
  for (const [x, z] of [
    [-0.08, 0.05],
    [0.09, -0.04],
    [0.02, 0.1],
  ])
    r.up(0.13, 0.11, 0.11, LEMON, x, 0.38, z);
  r.pop();
}
/** A stall whoever minds it has just stepped away from: `cups` of `most` left in the jug. */
export function stall(r: Rig, cups: number, most: number, t: number) {
  r.push().move(0, 0, -0.75);
  counter(r);
  awning(r, t);
  sign(r, t);
  jug(r, cups, most);
  wares(r);
  r.pop();
  sacks(r);
}
export const cup = (r: Rig, full: number) => {
  r.up(0.11, 0.15, 0.11, WHITE)
    .up(0.115, 0.05, 0.115, '#ff8a7a', 0, 0.05, 0)
    .up(0.09, 0.02, 0.09, full > 0.1 ? '#ffe768' : '#e8e0d0', 0, 0.14, 0)
    .push()
    .move(0.02, 0.12, 0)
    .rz(-0.25)
    .up(0.018, 0.16, 0.018, RED)
    .pop();
};

// ---- Kites
const KITES: readonly (readonly [string, string, string])[] = [
  ['#ff4f5e', '#ffcf3f', '#2f7de0'],
  ['#2fb8d0', '#fff6e0', '#ff7a2e'],
  ['#8f5be8', '#ffcf3f', '#3fc98a'],
  ['#ff8a1f', '#fff6e0', '#2f9f5a'],
  ['#3f6fe0', '#ff8fb0', '#ffe14a'],
];
/** The kite itself, its nose up and its face to -z: four panels, a cross of sticks, a face, and a long tail of bows. */
export function kite(r: Rig, n: number, t: number, wind: number) {
  const [a, b, c] = KITES[n % KITES.length];
  const row = 0.16;
  const rows = 14;
  for (let i = 0; i < rows; i++) {
    // Wide at a third of the way down, to a point at each end.
    const u = (i + 0.5) / rows;
    const w = 1.75 * (u < 0.36 ? u / 0.36 : (1 - u) / 0.64);
    const y = 1 - i * row;
    const top = u < 0.36;
    const fold = Math.sin(t * 5 + i * 0.7) * 0.02 * wind;
    r.box(w / 2, row + 0.005, 0.035, top ? a : b, -w / 4, y, fold);
    r.box(w / 2, row + 0.005, 0.035, top ? b : c, w / 4, y, fold);
  }
  r.box(0.045, 2.3, 0.05, DARK, 0, -0.04, -0.035).box(1.75, 0.045, 0.05, DARK, 0, 0.27, -0.035);
  // It smiles, being up there.
  for (const s of [-1, 1])
    r.box(0.16, 0.2, 0.03, WHITE, s * 0.22, 0.47, -0.05)
      .box(0.08, 0.11, 0.035, ink, s * 0.2, 0.45, -0.052)
      .box(0.06, 0.1, 0.03, ink, s * 0.2, 0.06, -0.05);
  r.box(0.36, 0.06, 0.03, ink, 0, 0.0, -0.05);
  r.push().move(0, -1.2, 0);
  for (let i = 0; i < 8; i++) {
    r.rx(-0.12 * wind)
      .rz(Math.sin(t * 3.4 - i * 0.8) * 0.24)
      .box(0.022, 0.36, 0.022, WHITE, 0, -0.18, 0)
      .move(0, -0.34, 0);
    const k = i % 3 === 0 ? a : i % 3 === 1 ? b : c;
    r.push()
      .rz(0.35)
      .box(0.17, 0.12, 0.03, k, -0.1, 0, 0)
      .pop()
      .push()
      .rz(-0.35)
      .box(0.17, 0.12, 0.03, k, 0.1, 0, 0)
      .pop();
  }
  r.pop();
}
/** Two grips with the string wound on between them. */
export const reel = (r: Rig, turn: number) => {
  r.box(0.5, 0.045, 0.045, WOOD).push().rx(turn);
  r.box(0.2, 0.13, 0.13, WHITE).push().rx(Q).box(0.2, 0.13, 0.13, '#ffe0a0').pop();
  for (const s of [-1, 1]) r.box(0.03, 0.2, 0.2, RED, s * 0.12, 0, 0);
  r.pop();
};
/**
 * Where one is kept: a post in the ground with a wind sock, which hangs toward `wind`, and the kite leaning on it if
 * nobody is flying it.
 */
export function mast(r: Rig, n: number, t: number, free: boolean, wind = 0.7) {
  const [a, b] = KITES[n % KITES.length];
  r.push().move(0.75, 0, -0.45);
  round(r, 0.4, 0.09, STONE2, 0);
  r.up(0.09, 3, 0.09, WHITE);
  for (let i = 0; i < 4; i++) r.up(0.094, 0.34, 0.094, RED, 0, 0.3 + i * 0.72, 0);
  r.up(0.15, 0.12, 0.15, yellow, 0, 3, 0);
  r.push()
    .move(0, 2.86, 0)
    .ry(wind + Math.sin(t * 0.8) * 0.25);
  for (let i = 0; i < 6; i++) {
    const k = 0.34 - i * 0.035;
    r.rx(-0.05 + Math.sin(t * 4 - i * 0.7) * 0.07)
      .box(k, k, 0.24, i & 1 ? WHITE : '#ff7a2e', 0, 0, 0.18)
      .move(0, 0, 0.23);
  }
  r.pop();
  if (free) {
    r.push().move(-0.02, 1.12, 0.34).rx(0.2).rz(0.12).scale(0.78);
    kite(r, n, 0, 0);
    r.pop().push().move(-0.5, 0.08, 0.5).ry(0.6);
    reel(r, 0.4);
    r.pop();
  } else {
    r.up(0.3, 0.02, 0.3, a, 0, 0.09, 0).up(0.1, 0.03, 0.1, b, 0, 0.1, 0);
  }
  r.pop();
}
