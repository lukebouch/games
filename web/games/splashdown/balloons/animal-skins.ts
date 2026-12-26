// The balloons in the shape of animals. Each part of one says what colour it is at a spot, or null where it isn't, and
// the first that says so has it.
import { hash } from '../../../engine/kit.ts';
import {
  BLUE,
  BROWN,
  CREAM,
  GOLD,
  INK,
  NAVY,
  ORANGE,
  PINK,
  RED,
  SAND,
  SKY,
  SOOT,
  TAN,
  WHITE,
  both,
  egg,
  girth,
  neck,
  nth,
  spot,
  turn,
  zig,
  type Skin,
} from './skin.ts';

const { abs, floor, hypot, max } = Math;

// ---- A bee
/** Folded back along its sides. */
const beeWing = (s: number, x: number, y: number, z: number) => {
  if (egg(x - s * 6.2, y - 2.9, z - 1.2, 2.5, 1.5, 1.1) > 1) return null;
  return egg(x - s * 6.4, y - 2.9, 0, 1.7, 0.8, 1) <= 1 ? '#d7f1fa' : WHITE;
};
const onFeeler = (s: number, x: number, y: number, z: number) =>
  (y > 4 && y < 7.2 && hypot(x - s * (1.1 + (y - 4) * 0.35), z + 2.2) < 0.36) ||
  egg(x - s * 2.3, y - 7.4, z + 2.2, 0.8) <= 1;
function beeFace(x: number, y: number) {
  for (const s of both) {
    if (spot(x, y, s * 1.7 - 0.25, 2.4, 0.4)) return WHITE;
    if (spot(x, y, s * 1.7, 2, 1)) return INK;
    if (spot(x, y, s * 3.1, 0.5, 0.75)) return PINK;
  }
  const smiles = abs(x) < 1.8 && y > -0.6 + x * x * 0.3 - 0.4 && y < 0.1 + x * x * 0.3 - 0.4;
  return smiles ? INK : null;
}
export const bee: Skin = (x, y, z) => {
  for (const s of both) {
    const wing = beeWing(s, x, y, z);
    if (wing) return wing;
    if (onFeeler(s, x, y, z)) return INK;
  }
  if (hypot(x, z) > girth(y) + 0.05) return null;
  if (y < SOOT) return INK;
  const face = z < -2 ? beeFace(x, y) : null;
  if (face) return face;
  return y > 0 && z < -1.2 ? GOLD : nth([GOLD, INK], (y + 7.4) / 1.6);
};

// ---- A whale
/** It comes up behind. */
function whaleTail(x: number, y: number, z: number) {
  const along = z - 5;
  if (along > 0 && along < 5) {
    const thin = 2 - along * 0.28;
    if (egg(x, y - 0.4 - along * along * 0.13, 0, thin, thin * 0.9, 1) <= 1) return BLUE;
  }
  const u = abs(x);
  const atFlukes = z > 7.6 && z < 9.6 && y > 2.6 && y < 3.9 && u < 4.4;
  return atFlukes && z > 7.9 + u * 0.1 - 0.4 && z < 9.7 - (u - 2.4) ** 2 * 0.22 ? NAVY : null;
}
/** What it blows: up, and over to both sides. */
function whaleSpout(x: number, y: number, z: number) {
  if (y > 3.6 && y < 7.4 && hypot(x, z + 2.4) < 0.4) return WHITE;
  if (y <= 6.6 || y >= 8.4) return null;
  const u = abs(x);
  const arch = 8 - (u - 1.4) ** 2 * 0.8;
  if (u >= 2.9 || abs(z + 2.4) >= 0.6 || abs(y - arch) >= 0.6) return null;
  return u > 2 ? SKY : WHITE;
}
const onFlipper = (x: number, y: number, z: number) => {
  const out = abs(x) - 3;
  return out > 0 && abs(x) < 6.6 && abs(z + 0.6 - out * 0.55) < 1.3 - out * 0.2 && abs(y + 2 + out * 0.4) < 0.45;
};
function whaleEye(x: number, y: number, z: number) {
  if (z >= 0 || x * x <= 6) return null;
  if (hypot(y - 0.7, z + 3.7) < 0.3) return WHITE;
  return hypot(y - 0.4, z + 3.4) < 0.75 ? INK : null;
}
function whaleHide(x: number, y: number, z: number) {
  const belly = -0.6 - max(0, -z - 1) * 0.16;
  if (abs(y - belly) < 0.3 && z < -1.2) return NAVY;
  if (y < belly) return floor((x + 20) / 1) % 2 ? '#dfeaec' : WHITE;
  if (hash(floor(x + 30), floor(y * 2 + 60), floor(z + 30)) > 0.93) return SKY;
  return y > 2.6 ? '#2f68ba' : BLUE;
}
export const whale: Skin = (x, y, z) => {
  const more = whaleTail(x, y, z) ?? whaleSpout(x, y, z);
  if (more) return more;
  if (onFlipper(x, y, z)) return NAVY;
  if (egg(x, y, z, 4.4, 4.1, 6.4) > 1) return neck(x, y, z, -2.6, 2.7, '#e3eef0');
  return whaleEye(x, y, z) ?? whaleHide(x, y, z);
};

// ---- An owl
/** Its tufts, and its wings held close. */
function owlSides(s: number, x: number, y: number, z: number) {
  const up = y - 3.4;
  const onTuft =
    up > 0 && y < 7.6 && abs(x - s * (2.7 + up * 0.3)) < 1.35 - up * 0.29 && abs(z + 0.4) < 1.3 - up * 0.24;
  if (onTuft) return y > 5 ? BROWN : '#a9713f';
  if (egg(x - s * 4.6, y + 0.6, z - 0.5, 1, 3.7, 2.7) > 1) return null;
  return nth(['#6f4527', BROWN], (y - abs(z) * 0.5) / 1 + 20);
}
function owlEye(s: number, x: number, y: number) {
  if (spot(x, y, s * 1.6 - 0.3, 2.3, 0.4)) return WHITE;
  const out = hypot(x - s * 1.85, y - 1.9);
  if (out < 0.8) return INK;
  if (out < 1.4) return GOLD;
  return out < 2.05 ? CREAM : null;
}
function owlFront(x: number, y: number, z: number) {
  if (abs(x) < 0.85 - (1.5 - y) * 0.2 && y < 1.7 && y > -0.6 && z < -2.6) return ORANGE;
  const eye = owlEye(-1, x, y) ?? owlEye(1, x, y);
  if (eye) return eye;
  if (hypot(x, y + 2.2) >= 3.1 || y >= 0.2) return null;
  // The feathers on its breast, in rows of points.
  const row = zig(x / 1.6 + 0.5) * 0.9 + y;
  return row - floor(row / 1.4) * 1.4 < 0.55 ? '#b98350' : SAND;
}
export const owl: Skin = (x, y, z) => {
  const sides = owlSides(-1, x, y, z) ?? owlSides(1, x, y, z);
  if (sides) return sides;
  if (egg(x, y, z, 4.7, 5.3, 4.3) > 1) return neck(x, y, z, -3.4, 2.7, GOLD);
  const front = z < 0 ? owlFront(x, y, z) : null;
  if (front) return front;
  return hash(floor(x + 30), floor(y + 30), floor(z + 30)) > 0.8 ? '#a9713f' : BROWN;
};

// ---- A trout, swimming upwind with its mouth open
function troutTail(x: number, y: number, z: number) {
  const along = z - 5;
  if (along <= 0 || along >= 4 || abs(x) >= 0.55) return null;
  const forked = along > 2.4 && abs(y - 0.3) < (along - 2.4) * 1.5;
  if (abs(y - 0.3) >= 1.1 + along * 0.85 || forked) return null;
  return floor(z * 2) % 2 ? '#d9824a' : ORANGE;
}
function troutFins(x: number, y: number, z: number) {
  const thin = abs(x) < 0.45;
  if (thin && z > -1.6 && z < 2.6 && y > 3 && y < 6.4 - abs(z + 0.4) * 0.8)
    return floor(z + 20) % 2 ? '#7f9a4a' : '#6a8540';
  if (thin && z > 4 && z < 5.2 && y > 1 && y < 3.8) return ORANGE;
  const out = abs(x) - 2.4;
  const onSide = out > 0 && abs(x) < 5.2 && abs(z + 1.8 - out * 0.7) < 1 && abs(y + 1.7 + out * 0.5) < 0.4;
  return onSide ? ORANGE : null;
}
function troutHead(x: number, y: number, z: number) {
  if (z < -5.3 && abs(y + 0.4) < (-z - 5.2) * 0.8) return RED;
  const fromEye = hypot(y - 1.4, z + 4.2);
  if (abs(x) > 1.2 && fromEye < 0.35) return INK;
  if (abs(x) > 1 && fromEye < 0.85) return GOLD;
  // Its gill.
  return abs(z + 2.6 - abs(y - 0.2) * -0.18) < 0.3 && y < 2.6 ? '#8c5a5a' : null;
}
/** Pink along the middle, pale below and speckled above. */
function troutScales(x: number, y: number, z: number) {
  if (abs(y - 0.2) < 0.8) {
    if (z < -2.8) return '#f59a8c';
    return hash(floor(z * 1.3 + 40), floor(y + 40)) > 0.84 ? INK : '#ef6f86';
  }
  if (y < -1.6) return CREAM;
  if (y < -0.6) return '#d5d9a2';
  if (hash(floor(x * 1.2 + 40), floor(y * 1.2 + 40), floor(z * 1.2 + 40)) > 0.8) return INK;
  return y > 2.4 ? '#5f7a3a' : '#93ab55';
}
export const trout: Skin = (x, y, z) => {
  const more = troutTail(x, y, z) ?? troutFins(x, y, z);
  if (more) return more;
  const ahead = z < -1;
  const fat = ahead ? 1 : max(0.3, 1 - ((z + 1) / 8.6) ** 2);
  if (z < -6.8 || z > 6.4 || egg(x, y - 0.2, ahead ? z + 1 : 0, 3.3 * fat, 4.1 * fat, 5.8) > 1)
    return neck(x, y, z, -2.5, 2.5, CREAM);
  return troutHead(x, y, z) ?? troutScales(x, y, z);
};

// ---- A bear with a scarf
function bearEar(s: number, x: number, y: number, z: number) {
  const out = egg(x - s * 3.7, y - 4.5, z, 1.7, 1.7, 1);
  if (out > 1) return null;
  return z < 0 && out < 0.4 ? TAN : BROWN;
}
/** A nose to look down. */
function bearMuzzle(x: number, y: number, z: number) {
  if (egg(x, y + 0.7, z + 4.2, 2.1, 1.65, 1.5) > 1) return null;
  if (z >= -4.6) return SAND;
  const onNose = abs(x) < 1.05 - (0.5 - y) * 0.45 && y > -0.7;
  const onMouth = (abs(x) < 0.3 && y > -1.6) || (abs(y + 1.65 - abs(x) * 0.3) < 0.3 && abs(x) < 1.1);
  return onNose || onMouth ? INK : SAND;
}
function bearScarf(x: number, y: number, z: number) {
  if (y <= -5.25 || y >= -2.8) return null;
  const c = y > -4.2 && floor(turn(x, z) * 16) % 2 === 0 ? WHITE : RED;
  return neck(x, y, z, -2.8, 3.6, c);
}
function bearFace(x: number, y: number) {
  for (const s of both) {
    if (spot(x, y, s * 1.95 - 0.25, 1.95, 0.35)) return WHITE;
    if (spot(x, y, s * 1.95, 1.6, 0.8)) return INK;
    if (abs(x - s * 2.1) < 0.7 && abs(y - 3.1 + (s * x - 2.1) * 0.35) < 0.28) return '#5e3a20';
    if (spot(x, y, s * 3.5, -0.6, 0.7)) return '#c07f5b';
  }
  return null;
}
export const bear: Skin = (x, y, z) => {
  const more = bearEar(-1, x, y, z) ?? bearEar(1, x, y, z) ?? bearMuzzle(x, y, z);
  if (more) return more;
  if (egg(x, y - 0.3, z, 4.75, 4.6, 4.4) > 1) return bearScarf(x, y, z);
  const face = z < 0 ? bearFace(x, y) : null;
  if (face) return face;
  if (y < -3.2) return RED;
  return hash(floor(x + 30), floor(y * 2 + 30), floor(z + 30)) > 0.85 ? '#7d4f2e' : BROWN;
};
