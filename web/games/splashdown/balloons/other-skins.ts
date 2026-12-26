// The balloons in the shape of something to eat, or to pour. As with the animals, the first part that says what colour
// it is at a spot has it.
import {
  BLUE,
  BROWN,
  CREAM,
  GOLD,
  GREEN,
  INK,
  LIME,
  MOUTH,
  PINE,
  PINK,
  RED,
  SOOT,
  TAN,
  TAU,
  WHITE,
  both,
  egg,
  neck,
  turn,
  zig,
  type Skin,
} from './skin.ts';

const { abs, cos, floor, hypot, min, round, sin, sqrt } = Math;

// ---- A pineapple
/** Three rings of leaves, each standing up straighter: how many, how high they grow, how long, and how far out. */
const LEAVES = [
  { n: 5, foot: 0, long: 5.4, out: 0.5, c: '#6cbf4b' },
  { n: 8, foot: 0, long: 3.9, out: 1.9, c: GREEN },
  { n: 10, foot: -0.4, long: 2.7, out: 3.2, c: PINE },
];
function pineappleLeaf(x: number, y: number, z: number) {
  const up = y - 4.4;
  if (up <= 0) return null;
  const r = hypot(x, z);
  const around = turn(x, z);
  const leaf = LEAVES.find(({ n, foot, long, out }) => {
    const along = (up - foot) / long;
    const at = 0.7 + out * along;
    const inRing = along < 1 && along > -0.2 && r > at - 0.6 && r < at + 0.45;
    return inRing && (abs(((around * n) % 1) - 0.5) * r * TAU) / n < 0.95 * (1 - along * 0.85);
  });
  return leaf ? leaf.c : null;
}
/** Dark glasses, as it has come out without a hat, and a smile. */
function pineappleFace(x: number, y: number) {
  for (const s of both) {
    const u = x - s * 1.55;
    const onLens = abs(u) < 1.15 && y > 0.6 && y < 2.1 && !(y < 1 && abs(u) > 0.8);
    if (onLens) return y > 1.6 && u < -0.3 && u > -0.9 ? '#6f7f9f' : INK;
  }
  if (abs(x) < 3 && y > 1.6 && y < 2.1) return INK;
  return abs(x) < 1.6 && abs(y + 1.4 - x * x * 0.32) < 0.3 ? BROWN : null;
}
function pineappleRind(x: number, y: number, z: number) {
  const around = turn(x, z);
  const u = around * 12 + y / 2.1;
  const v = around * 12 - y / 2.1 + 40;
  if (min(abs(u - round(u)), abs(v - round(v))) < 0.13) return '#c9812b';
  return abs((u % 1) - 0.5) < 0.17 && abs((v % 1) - 0.5) < 0.17 ? BROWN : '#ffc23a';
}
export const pineapple: Skin = (x, y, z) => {
  const leaf = pineappleLeaf(x, y, z);
  if (leaf) return leaf;
  if (egg(x, y, z, 4.3, 5.1) > 1) return neck(x, y, z, -3.2, 2.9, TAN);
  const face = z < -2 ? pineappleFace(x, y) : null;
  if (face) return face;
  const onArms = abs(y - 1.85) < 0.3 && x * x > 9;
  return onArms ? INK : pineappleRind(x, y, z);
};

// ---- A teapot, which got away from the meet
function teapotLid(x: number, y: number, z: number) {
  if (egg(x, y - 5.6, z, 0.95) <= 1) return GOLD;
  if (y <= 3.2 || y >= 4.8 || hypot(x, z) >= 3.3 - (y - 3.2) * 1.2) return null;
  return y < 3.7 ? GOLD : PINK;
}
/** Its spout, to the right, and its handle, to the left. */
function teapotSides(x: number, y: number, z: number) {
  if (x > 3.4 && x < 8.6 && abs(z) < 1.15 - (x - 3.4) * 0.1) {
    const middle = -1.4 + (x - 3.4) ** 1.7 * 0.27;
    if (abs(y - middle) < 1.4 - (x - 3.4) * 0.12) return x > 7.9 ? GOLD : PINK;
  }
  if (x >= -3.4 || abs(z) >= 0.6) return null;
  const out = hypot(x + 4.7, (y + 0.2) * 0.95);
  return out > 1.7 && out < 2.75 ? GOLD : null;
}
/** A row of flowers round its middle, between two bands. */
function teapotBand(x: number, y: number, z: number) {
  if (abs(y) >= 1.6) return abs(y) < 2.1 ? GOLD : PINK;
  const around = turn(x, z) * 10;
  const u = ((around % 1) - 0.5) * 3;
  const out = hypot(u, y);
  if (out < 0.4) return GOLD;
  if (out < 1.05) return floor(around) % 2 ? RED : BLUE;
  return abs(u) > 0.9 && y < -0.4 && y > -1 ? GREEN : CREAM;
}
export const teapot: Skin = (x, y, z) => {
  const more = teapotLid(x, y, z) ?? teapotSides(x, y, z);
  if (more) return more;
  return egg(x, y, z, 4.9, 4.3, 4.9) > 1 ? neck(x, y, z, -2.8, 3.1, PINK) : teapotBand(x, y, z);
};

// ---- A strawberry
/** Its stalk, and its leaves, which lie over the top of it in points. */
function strawberryTop(x: number, y: number, z: number) {
  if (y > 4 && y < 7.4 && hypot(x - (y - 4) * 0.22, z) < 0.55) return LIME;
  const r = hypot(x, z);
  const top = 4.7 - (r / 5) ** 2 * 1.5;
  const edge = zig(turn(x, z) * 7);
  if (r >= 2 + edge * 3.3 || y >= top + 0.75 || y <= top - 0.4) return null;
  return edge > 0.8 || r < 1 ? LIME : GREEN;
}
const strawberryGirth = (y: number) =>
  y > 1.4 ? 4.95 * sqrt(Math.max(0, 1 - ((y - 1.4) / 3.4) ** 2)) : 4.95 * (1 - ((1.4 - y) / 7.6) ** 1.7);
/** How many pips there are round it, fewer where it narrows. */
const pipsAt = (y: number) => {
  if (y < -2.4) return 8;
  return y < -0.9 ? 11 : 13;
};
export const strawberry: Skin = (x, y, z) => {
  const leaf = strawberryTop(x, y, z);
  if (leaf) return leaf;
  const girth = strawberryGirth(y);
  if (y > 4.8 || y < MOUTH || hypot(x, z) > girth + 0.05) return null;
  if (y < SOOT) return INK;
  const row = (y + 6) / 1.5;
  const n = pipsAt(y);
  const u = (turn(x, z) * n + (floor(row) % 2) / 2) % 1;
  if ((abs(u - 0.5) * TAU * girth) / n < 0.26 && abs((row % 1) - 0.5) < 0.22) return '#ffe17a';
  return y < -2.6 ? '#f0605a' : RED;
};

// ---- A toadstool
/** The spots on its cap: how many round it, how high, how big, and how far round the first is. */
const SPOTS = [
  { n: 6, up: 1, big: 1.05, by: 0 },
  { n: 5, up: 3.2, big: 0.95, by: 0.5 },
  { n: 1, up: 5.4, big: 1.2, by: 0 },
];
function toadstoolCap(x: number, y: number, z: number) {
  const around = turn(x, z);
  if (y < -0.5) {
    if (hypot(x, z) > 4.8) return RED;
    return floor(around * 40) % 2 ? '#e9d3b0' : CREAM;
  }
  // The spots are all of a size, wherever on the cap they are.
  const spotted = SPOTS.some(({ n, up, big, by }) => {
    const out = n > 1 ? 5.3 * sqrt(Math.max(0, 1 - ((up + 1) / 6.4) ** 2)) : 0;
    const angle = ((round(around * n - by) + by) / n) * TAU;
    return hypot(x - sin(angle) * out, y - up, z - cos(angle) * out) < big;
  });
  if (spotted) return WHITE;
  return y < 0.2 ? '#c4342f' : RED;
}
/** It has a face, and has seen a good deal. */
function toadstoolFace(x: number, y: number) {
  if (abs(abs(x) - 0.95) < 0.3 && y > -2.4 && y < -1.4) return INK;
  if (abs(x) < 0.8 && abs(y + 3.1) < 0.3) return INK;
  return abs(abs(x) - 1.7) < 0.4 && abs(y + 2.7) < 0.35 ? PINK : null;
}
export const toadstool: Skin = (x, y, z) => {
  if (y > -1.1 && egg(x, y + 1, z, 5.3, 6.4) <= 1) return toadstoolCap(x, y, z);
  const r = hypot(x, z);
  if (y >= -0.4 || y <= MOUTH || r > 2.5 - (y > -2 ? 0 : (-2 - y) * 0.36) + 0.05) return null;
  if (y < SOOT) return INK;
  const face = z < -1 ? toadstoolFace(x, y) : null;
  if (face) return face;
  return y > -1.4 && r > 2.2 ? '#e9d3b0' : CREAM;
};
