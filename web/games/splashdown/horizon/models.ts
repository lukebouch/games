// Everything that moves out past the edge of play, in blocks: big, plain ones, as it is all seen from half a kilometre
// and more. Each faces -z with the sea at 0.
// Nothing is laid flat over anything else, as from that far off the two would flicker.
import type { Boxes } from '../../../kit/three/boxes.ts';
import { hash } from '../../../engine/kit.ts';
import { DESIGNS } from '../balloons/designs.ts';
import { CLOTHS } from '../balloons/looks.ts';
import type { At } from './routes.ts';

/**
 * What a block is made of, for the far scenery's own finish (engine/far/sheet.ts), then how open it is and how much sun
 * it gets.
 */
const finish = (kind: number) => [kind, 1, 1, 1] as const;
export const SOLID = finish(0);
const GLASS = finish(1);
export const GLOW = finish(3);
export const LAVA = finish(4);
export const SOFT = finish(5);
const { abs, cos, max, min, sin, PI } = Math;
/** Port and starboard. */
const SIDES = [-1, 1];
const PAINTS = ['#e4573d', '#3f8fce', '#f1b83c', '#4aa86a', '#d9d5c8', '#9a5fb4', '#ef8a3c', '#2c5f8a'];

const FUNNELS = [-24, 4, 32];
export function liner(b: Boxes, t: number) {
  const r = b.rig;
  b.light = SOLID;
  r.up(25, 5, 176, '#b5443a', 0, -3, 4)
    .up(25, 9, 178, '#27456b', 0, 2, 4)
    .up(18, 14, 14, '#27456b', 0, -3, -92)
    .up(9, 14.6, 11, '#27456b', 0, -3, -104);
  r.up(24, 4, 168, '#ffffff', 0, 11, 6);
  b.light = GLASS;
  r.up(22, 8, 150, '#ffffff', 0, 15, 6).up(19, 7, 118, '#ffffff', 0, 23, 2).up(23, 5, 12, '#ffffff', 0, 30, -48);
  b.light = SOLID;
  r.up(20, 1.6, 122, '#eef3f6', 0, 30, 2).up(12, 5, 84, '#ffffff', 0, 31.6, 6);
  for (const z of FUNNELS) r.up(9, 14, 14, '#e4573d', 0, 36.6, z).up(9.6, 4, 14.6, '#262b36', 0, 50.6, z);
  for (let i = 0; i < 7; i++) {
    for (const s of SIDES) r.up(3, 3, 8, '#ef8a3c', s * 13.6, 16.4, -44 + i * 17);
  }
  r.up(1.6, 26, 1.6, '#dfe6ea', 0, 35, -52).up(1.6, 20, 1.6, '#dfe6ea', 0, 15, 82).up(7, 4, 0.8, '#e4573d', 4, 48, -52);
  wake(b, 13, 98, 150);
  smoke(b, t, { y: 56, z: 32, n: 5, size: 9, life: 11, back: 60, colour: '#c9ccd2' });
}
export function cargo(b: Boxes, t: number) {
  const r = b.rig;
  b.light = SOLID;
  r.up(26, 4, 152, '#8a3a33', 0, -2, 2)
    .up(26, 10, 154, '#2f7d6b', 0, 2, 2)
    .up(20, 15, 12, '#2f7d6b', 0, -2, -80)
    .up(11, 16, 8, '#2f7d6b', 0, -2, -89);
  // Stacked as high as they would go, less the few that were in a hurry.
  for (let i = 0; i < 8; i++) {
    for (let k = 0; k < 3; k++) {
      const h = 8 + 4 * Math.floor(hash(i, k, 301) * 4);
      r.up(8, h, 13, PAINTS[Math.floor(hash(i, k, 302) * 8)], (k - 1) * 8.2, 12, -64 + i * 14.4);
      if (h > 12) r.up(8, 4, 13, PAINTS[Math.floor(hash(i, k, 303) * 8)], (k - 1) * 8.2, 12 + h, -64 + i * 14.4);
    }
  }
  r.up(24, 26, 12, '#f4f1e8', 0, 12, 60);
  b.light = GLASS;
  r.up(26, 5, 13, '#f4f1e8', 0, 38, 60);
  b.light = SOLID;
  r.up(18, 3, 10, '#f4f1e8', 0, 43, 60).up(8, 16, 7, '#2c5f8a', 0, 34, 71).up(1.5, 16, 1.5, '#f4f1e8', 0, 12, -84);
  wake(b, 14, 82, 110);
  smoke(b, t, { y: 52, z: 71, n: 4, size: 8, life: 10, back: 46, colour: '#a9adb5' });
}
/** What a hull leaves behind it. */
function wake(b: Boxes, w: number, z: number, long: number) {
  const r = b.rig;
  b.light = SOFT;
  for (let i = 0; i < 4; i++) {
    for (const s of SIDES)
      r.up(w * 0.5, 1 - i * 0.18, long / 4, '#f3fbfd', s * w * (0.42 + i * 0.3), -0.2, z + ((i + 0.5) * long) / 4);
  }
  r.up(w * 1.6, 1.2, long * 0.3, '#f3fbfd', 0, -0.2, z + long * 0.13);
  b.light = SOLID;
}
/** Smoke out of a funnel: `n` puffs of it over `life` seconds, up and away for `back` metres behind. */
type Trail = { y: number; z: number; n: number; size: number; life: number; back: number; colour: string };
function smoke(b: Boxes, t: number, { y, z, n, size, life, back, colour }: Trail) {
  b.light = SOFT;
  for (let i = 0; i < n; i++) {
    const a = (t / life + i / n) % 1;
    const k = size * (0.5 + a) * min(1, (1 - a) * 4);
    b.rig.up(k, k * 0.8, k, colour, sin(i * 2.4) * a * 5, y + a * 18, z + a * back);
  }
  b.light = SOLID;
}

/** How far along each mast is, and how high. */
const MASTS = [
  [-12, 34],
  [1, 40],
  [14, 30],
] as const;
/** Three masts, square sails full of wind, and a skull on the flag for the scope to find. */
export function galleon(b: Boxes, t: number, i: number) {
  const r = b.rig;
  const sail = i % 2 ? '#fbf3dd' : '#e9dcc0';
  const hull = i % 2 ? '#7a4a2e' : '#4a3a36';
  const band = i % 2 ? '#e8b64c' : '#b8433c';
  b.light = SOLID;
  r.up(11, 5, 34, hull, 0, -2, 1)
    .up(12, 2, 36, band, 0, 3, 1)
    .up(8, 6, 7, hull, 0, -1.4, -19)
    .up(4, 6, 5, hull, 0, -0.6, -24)
    .up(12, 7, 9, hull, 0, 5, 15)
    .up(12.6, 1.4, 9.6, band, 0, 12, 15)
    .up(9, 4, 6, hull, 0, 5, -15);
  r.limb(0, 6, -20, 0, 13, -38, 1, '#5c4230');
  for (const [z, h] of MASTS) {
    r.up(1.3, h, 1.3, '#5c4230', 0, 4, z);
    for (let k = 0; k < 3; k++) {
      const w = 20 - k * 4;
      const y = 9 + (k * (h - 8)) / 3.1;
      const e = (h - 8) / 3.1 - 1.4;
      r.up(w, e * 0.32, 1.6, sail, 0, y, z - 1.6)
        .up(w * 0.96, e * 0.4, 1.6, sail, 0, y + e * 0.32, z - 2.6)
        .up(w * 0.9, e * 0.28, 1.6, sail, 0, y + e * 0.72, z - 1.6);
    }
  }
  for (let k = 0; k < 4; k++) r.up(0.9, 4, 4.6, sail, 0, 13 + k * 4, -30 + k * 3.4);
  const wave = sin(t * 3 + i) * 0.4;
  r.push()
    .move(0, 44, 1.6)
    .ry(wave * 0.4)
    .up(0.8, 5, 8, i % 2 ? '#e4573d' : '#22252c', 0, 0, 4.4);
  if (!(i % 2)) r.up(1.6, 2.6, 2.6, '#f4f1e8', 0, 1.6, 4).up(1.4, 0.8, 5, '#f4f1e8', 0, 0.8, 4);
  r.pop();
  wake(b, 6, 18, 26);
}
export function sail(b: Boxes, i: number) {
  const r = b.rig;
  const c = PAINTS[(i * 3) % 8];
  const d = i % 3 ? '#fffaf0' : PAINTS[(i * 3 + 1) % 8];
  b.light = SOLID;
  r.up(3.4, 1.8, 8, '#fffaf0', 0, -0.5)
    .up(2.2, 1.8, 2.4, '#fffaf0', 0, -0.4, -5)
    .up(3.6, 0.6, 8.4, c, 0, 1.3)
    .up(0.4, 14, 0.4, '#8a6a4a', 0, 1.6, -1);
  for (let k = 0; k < 5; k++) r.up(0.7, 2.4, 5.6 - k * 1.1, k % 2 ? c : d, 0.5, 3 + k * 2.4, 2 - k * 0.5);
  for (let k = 0; k < 4; k++) r.up(0.6, 2.4, 3.4 - k * 0.8, c, 0.2, 2.6 + k * 2.4, -3.1 + k * 0.4);
  b.light = SOFT;
  r.up(2.4, 0.6, 9, '#f3fbfd', 0, -0.2, 8.6);
  b.light = SOLID;
}

/**
 * Only its back shows, going over and under, behind a head that looks about. `spine` is where its way goes, so many
 * metres behind its head.
 */
export function serpent(b: Boxes, t: number, spine: (s: number) => At, sea: number) {
  const r = b.rig;
  const y = (s: number) => 5.4 * sin(s / 4.6 - t * 0.9) - 1.4;
  b.light = SOLID;
  for (let i = 0; i < 24; i++) {
    const s = 9 + i * 3;
    const at = spine(s);
    const w = 4.4 * (1 - (i / 27) ** 2);
    const up = y(s);
    if (up < -3) continue;
    r.reset()
      .move(at.x, sea + up, at.z)
      .ry(at.yaw)
      .rx(((y(s) - y(s + 3)) / 3) * 0.9)
      .box(w, w, 3.6, i % 3 ? '#2f9c83' : '#287f77')
      .box(1, 2, 2, '#e4a03c', 0, w * 0.6, 0);
  }
  const at = spine(4);
  const nod = sin(t * 0.7);
  r.reset()
    .move(at.x, sea, at.z)
    .ry(at.yaw + nod * 0.24);
  r.limb(0, -3, 5, 0, 8, 1.4, 4.2, '#2f9c83')
    .limb(0, 8, 1.4, 0, 16 + nod, -1.4, 3.6, '#2f9c83')
    .push()
    .move(0, 18 + nod, -3)
    .rx(nod * 0.12);
  r.box(5, 4, 6, '#38ad8f').box(4.2, 2.4, 5, '#38ad8f', 0, -0.7, -5).box(1, 4, 3, '#e4a03c', 0, 3.4, 1.6);
  for (const e of SIDES) r.box(1.4, 1.8, 1.8, '#fff6d8', e * 2.4, 1, -1.6).box(0.7, 3, 0.9, '#e4a03c', e * 1.7, 3.2, 1);
  r.pop();
}
/** Each length of an airship: where it is, how wide, how long and its colour. */
const HULL = [
  [-40, 11, 6, '#e4573d'],
  [-33, 19, 8, '#fff3da'],
  [-23, 25, 12, '#fff3da'],
  [-9, 27, 16, '#e4573d'],
  [7, 27, 16, '#fff3da'],
  [21, 23, 12, '#fff3da'],
  [32, 17, 10, '#e4573d'],
  [40, 10, 6, '#fff3da'],
] as const;
export function airship(b: Boxes, t: number) {
  const r = b.rig;
  b.light = SOLID;
  for (const [z, w, l, c] of HULL) r.box(w, w * 0.74, l, c, 0, 0, z).box(w * 0.74, w, l * 0.98, c, 0, 0, z);
  for (const s of SIDES) r.box(13, 1.6, 10, '#2c5f8a', s * 13, 0, 38).box(1.6, 13, 10, '#2c5f8a', 0, s * 13, 38);
  b.light = GLASS;
  r.box(6, 5, 22, '#fff3da', 0, -17, -6);
  b.light = SOLID;
  r.box(7, 1.6, 24, '#2c5f8a', 0, -20, -6);
  for (const s of SIDES) {
    r.box(3, 3, 7, '#8b96a3', s * 8, -16, 2)
      .push()
      .move(s * 8, -16, 6.4)
      .rz(t * 9)
      .box(9, 1, 0.8, '#3b4250')
      .pop();
  }
}
/** How wide each ring of a balloon is, how far up and how high. */
const RINGS = [
  [7, 0, 3.4],
  [12, 3.4, 3.6],
  [17, 7, 4],
  [20, 11, 5],
  [21, 16, 5],
  [18, 21, 3.6],
  [11, 24.6, 2.4],
] as const;
const ROPES = [-1.8, 1.8];
export function balloon(b: Boxes, t: number, i: number) {
  // In the colours of those over the island, which are of the same club.
  const r = b.rig;
  const [a, c] = CLOTHS[DESIGNS[(i * 3 + 1) % 8]];
  b.light = SOLID;
  r.rx(sin(t * 0.4 + i) * 0.03).rz(cos(t * 0.33 + i) * 0.03);
  for (let k = 0; k < RINGS.length; k++) {
    const [w, y, h] = RINGS[k];
    r.up(w, h, w * 0.72, k % 2 ? c : a, 0, y).up(w * 0.72, h, w, k % 2 ? a : c, 0, y);
  }
  r.up(4, 3, 4, '#8a5f3c', 0, -9).up(4.6, 0.8, 4.6, '#6b4a2f', 0, -6);
  for (const x of ROPES) {
    for (const z of ROPES) r.up(0.4, 6, 0.4, '#6b4a2f', x, -6, z);
  }
  if ((t * 0.21 + i * 0.37) % 1 < 0.3) {
    b.light = GLOW;
    r.up(1.6, 3.4 + sin(t * 23), 1.6, '#ffb648', 0, -4);
    b.light = SOLID;
  }
}
/** One bird, its wings at `flap`, from -1 to 1. */
export function bird(b: Boxes, k: number, flap: number, c: string) {
  const r = b.rig;
  r.box(0.5 * k, 0.45 * k, 1.5 * k, c);
  for (const s of SIDES)
    r.push()
      .move(s * 0.2 * k, 0.1 * k, 0)
      .rz(s * flap * 0.6)
      .box(1.5 * k, 0.16 * k, 0.62 * k, c, s * 0.78 * k)
      .pop();
}
/** Where a whale is, and which way: `nose` is how far up that is. */
type Swims = { x: number; y: number; z: number; yaw: number; nose: number; roll: number };
export function whale(b: Boxes, { x, y, z, yaw, nose, roll }: Swims) {
  const r = b.rig;
  const back = '#3f5570';
  const belly = '#e9eef0';
  b.light = SOLID;
  r.reset().move(x, y, z).ry(yaw).rx(nose).rz(roll);
  r.box(6.4, 5, 9, back, 0, 0.6, -3)
    .box(5.4, 4.4, 5, back, 0, 0.4, -9.6)
    .box(5, 1.6, 12, belly, 0, -2.6, -5)
    .box(5, 4, 6, back, 0, 0.4, 4)
    .box(3.2, 2.8, 5, back, 0, 0.3, 9)
    .box(1.7, 1.7, 4, back, 0, 0.4, 13)
    .box(1.2, 2, 2, back, 0, 3.6, 2);
  for (const s of SIDES)
    r.push()
      .move(s * 3.2, -1.6, -4)
      .ry(s * 0.5)
      .rz(s * -0.7)
      .box(7, 0.9, 2.6, belly, s * 3.4)
      .pop()
      .box(4, 0.8, 2.6, back, s * 2.1, 0.6, 16)
      .box(0.6, 0.6, 0.6, '#f7fafb', s * 3.3, 0, -8);
}
/** A thing of great and unexplained size, for the bath. */
export function duck(b: Boxes, t: number) {
  const r = b.rig;
  const yellow = '#ffd22e';
  const shade = '#f0b81e';
  b.light = SOLID;
  r.move(0, sin(t * 0.8) * 0.5, 0)
    .ry(sin(t * 0.05) * 1.4)
    .rz(sin(t * 0.9) * 0.05);
  r.up(12, 7, 17, yellow, 0, -2, 1)
    .up(9, 2.4, 13, yellow, 0, 5, 1.6)
    .up(8, 4, 5, yellow, 0, 5, 9)
    .up(5, 3, 3, shade, 0, 8.4, 11);
  for (const s of SIDES) r.up(2.2, 4, 9, shade, s * 6.6, 1.2, 2.4);
  r.up(8.4, 8, 8.4, yellow, 0, 7, -4.6)
    .up(6.4, 1.6, 6.4, yellow, 0, 15, -4.6)
    .up(5.4, 1.6, 4, '#ff7d2a', 0, 9.6, -10.6)
    .up(4.2, 1, 3, '#e4622a', 0, 8.6, -10);
  for (const s of SIDES) r.up(1, 2.4, 1.8, '#22252c', s * 4.4, 11, -7.2);
}
/** One of the smallest island's, waving at you. */
export function castaway(b: Boxes, t: number) {
  const r = b.rig;
  const skin = '#c98d63';
  b.light = SOLID;
  r.up(0.7, 1.4, 0.7, '#5a7fae', 0, 0)
    .up(1, 1.2, 0.7, '#f4efe2', 0, 1.4)
    .up(0.8, 0.8, 0.8, skin, 0, 2.7)
    .up(1, 0.4, 1, '#7a5233', 0, 3.4)
    .up(0.7, 0.7, 0.3, '#7a5233', 0, 2.3, 0.5);
  const wave = sin(t * 6) * 0.5;
  r.push()
    .move(0.6, 2.5, 0)
    .rz(-0.5 + wave)
    .up(0.3, 1.5, 0.3, skin)
    .up(2, 1.3, 0.3, '#e4573d', 0.9, 1.5)
    .pop()
    .push()
    .move(-0.6, 2.5, 0)
    .rz(0.6 - wave)
    .up(0.3, 1.5, 0.3, skin)
    .pop();
}
/** A wagon's length, and how far apart they are. */
export const WAGON = 17;
export function engine(b: Boxes) {
  const r = b.rig;
  b.light = SOLID;
  r.up(7, 2, 15, '#2b2f3a', 0, 0.6)
    .up(5.6, 6, 10, '#c03a34', 0, 2.6, -2.4)
    .up(7, 9, 5, '#c03a34', 0, 2.6, 5)
    .up(8, 1.2, 6.4, '#2b2f3a', 0, 11.6, 5)
    .up(2, 5, 2, '#2b2f3a', 0, 8.6, -5.4)
    .up(2, 2.4, 2, '#f1b83c', 0, 8.6, -0.6);
}
export function wagon(b: Boxes, i: number) {
  const r = b.rig;
  const c = i % 5 === 4 ? '#2c5f8a' : '#e9d9b0';
  b.light = SOLID;
  r.up(7, 2, 15.4, '#2b2f3a', 0, 0.6)
    .up(6.6, 3, 15.4, i % 5 === 4 ? '#2c5f8a' : '#c03a34', 0, 2.6)
    .up(6.6, 5, 15.4, c, 0, 5.6)
    .up(7.2, 1.2, 16, '#4a4f5c', 0, 10.6);
}
/** A letter Z, `k` high, on its way up from somebody asleep. */
export function snore(b: Boxes, k: number) {
  const r = b.rig;
  b.light = SOLID;
  r.box(k, k * 0.2, k * 0.2, '#4f77b5', 0, k * 0.42)
    .box(k, k * 0.2, k * 0.2, '#4f77b5', 0, -k * 0.42)
    .push()
    .rz(0.79)
    .box(k * 0.98, k * 0.2, k * 0.2, '#4f77b5')
    .pop();
  b.light = SOLID;
}
/** How much a whale's leap is through, from 0 to 1, to how high it is and how far its nose is up. */
export const leap = (u: number) => ({
  y: -9 + 25 * max(0, sin(u * PI)) ** 0.8 - 4 * abs(u - 0.5),
  nose: 1.05 - 1.9 * u,
  roll: 1.5 * max(0, u - 0.2),
});
