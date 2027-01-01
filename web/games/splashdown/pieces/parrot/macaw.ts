// The rock everyone sails for: a great macaw of red, gold and blue stone, asleep on its feet with its tail down behind
// it for a stair.
import { type Kit } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { piece } from '../piece.ts';
import { pendant } from '../supports.ts';
import { hash, lerp, sculpt, smooth, spiral, table, TAU } from './sculpt.ts';

const RED = ['#dd4632', '#cf3d2c'];
const GOLD = ['#ffc53a', '#f2b02c'];
const BLUE = ['#2b78d6', '#2467bd'];
const DEEP = ['#1f4f9e', '#1a4488'];
const FACE = '#f8efdf';
const INK = '#2b2b36';
const IVORY = '#efe0bb';
const STUMP = ['#c98d58', '#b87a49', '#d69d66'];
const MOSS = ['#6fa24c', '#7fb455', '#5f9043'];
const FLOOR = '#d9b27c!';

/** Its middle, and half how long and how wide it is, by height. It looks west. */
const FIGURE = table([
  [0, 0, 9.5, 9],
  [5, 0, 7.4, 7.2],
  [8, 0.6, 8.6, 8],
  [15, 0.2, 10.2, 9.4],
  [22, -0.8, 9.6, 9.4],
  [27, -2, 7.6, 7.4],
  [30, -2.6, 6.8, 6.4],
  [34, -3, 7.8, 7],
  [38, -2.6, 6.8, 6.2],
  [41, -1.8, 4.6, 4.4],
  [42, -1.6, 3.9, 3.9],
]);
export const FLOORS = { hall: 0, heart: 13, head: 29.5, crown: 42 };
const HEART = 6.2;

/** The rooms inside: under its feet, the whole of its body, its head, and the ways between them. */
function hollow(x: number, y: number, z: number) {
  const r = Math.hypot(x, z);
  if (y < 4.6 && r < 5.4) return true;
  // In between its feet, and out behind under the tail.
  if (y < 3.2 && Math.abs(z) < 1.6 && Math.abs(x) < 11) return true;
  if (y > 13 && y < 27.5 && r < HEART - Math.max(0, y - 24) * 0.45) return true;
  // The back door, at the top of the tail.
  if (y > 13 && y < 16.2 && Math.abs(z) < 1.6 && x > 0) return true;
  // Its throat, wide enough for the stair.
  if (y > 24 && y < 32 && x > -1 && x < 4 && z > -4 && z < 1) return true;
  if (y > 27 && y < 30 && Math.hypot(x + 1, z) < 4.4) return true;
  if (y > 29.5 && y < 35.6 && Math.hypot(x + 2.6, z) < 4.5) return true;
  // It sees out to both sides, and can be walked out of by the beak and by the nape.
  if (y > 31 && y < 33 && Math.abs(x + 4.5) < 1.3) return true;
  if (y > 29 && y < 32 && Math.abs(z) < 1.6 && x > -12.8) return true;
  // The ladders.
  if (y > 0 && y < 14 && Math.abs(x - 3) < 1 && Math.abs(z + 3) < 1) return true;
  return y > 34 && x > -2 && x < 0 && Math.abs(z - 2) < 1;
}
/** The blade of a wing: how far down it from the shoulder, 0 to 1, or nothing off it. */
function wing(x: number, y: number) {
  const down = (27 - y) / 21;
  if (down < 0 || down > 1) return null;
  const mid = lerp(0, 8, down ** 1.3);
  const half = lerp(5.5, 7, smooth(0, 0.35, down)) * (1 - 0.75 * smooth(0.6, 1, down));
  return Math.abs(x - mid) < half ? { down, edge: half - Math.abs(x - mid) } : null;
}
/** How far out its beak comes, by how far down it: hooked over in front of its mouth, which is open. */
const HOOK = table([
  [0, -9.4],
  [0.3, -14],
  [0.62, -16.4],
  [0.85, -16.2],
  [1, -15],
]);
function bill(x: number, y: number, side: number): string {
  if (y < 27 || y > 39 || x > -7) return '';
  const t = (39 - y) / 12;
  if (x > HOOK(t)[0] && side < 3.4 - 1.9 * t && (y > 32 || x < -12.8)) return t > 0.86 ? INK : IVORY;
  // Its lower half is a sill to stand on and look out both ways.
  if (y > 27 && y < 29 && x > -11.8 && side < 2.2) return y > 28 ? `${INK}!` : INK;
  return '';
}
function skin(x: number, y: number, z: number): string {
  const [mid, long, wide] = FIGURE(y);
  const side = Math.abs(z);
  const row = Math.floor(y / 2) % 2;
  const q = Math.hypot((x - mid) / long, z / wide);
  const beak = bill(x, y, side);
  if (beak) return beak;
  const blade = wing(x, y);
  if (blade && side < wide + 1.6 && side > wide * 0.55 && q < 1.42 && side > 4) {
    const { down } = blade;
    return (down < 0.3 ? RED : down < 0.5 ? GOLD : down < 0.8 ? BLUE : DEEP)[row];
  }
  if (q > 1) return '';
  if (y < 5.5 + 1.2 * Math.sin(x * 1.3) + 0.8 * Math.sin(z * 1.7)) {
    // Its feet, over the edge of the rock it stands on.
    if (x < -4 && y > 2.5 && Math.abs(side - 3.6) < 1.4) return IVORY;
    return STUMP[Math.floor(y / 1.5) % 3];
  }
  if (y > 30 && y < 37.4 && side > 3 && x < 0.6 && x > -9 && (y - 33.6) ** 2 / 14 + (x + 4.4) ** 2 / 20 < 1) {
    if ((y - 32) ** 2 + (x + 4.5) ** 2 < 8.5) return INK;
    return FACE;
  }
  if (y < 11) return row ? RED[1] : '#b83426';
  if (y > 40.6 && hash(Math.round(x), Math.round(z), 5) > 0.5) return MOSS[row];
  return RED[row];
}

/** Two metres up for every four along, in long feathers, each a little over the next. */
function tail(k: Kit) {
  const n = 26;
  for (let i = 0; i < n; i++) {
    const x = 34.6 - i;
    const y = (i + 1) * 0.5;
    const half = lerp(2.1, 3.6, i / n);
    const deep = Math.min(y, 1.6 + i * 0.05);
    k.box(1, deep, half * 2, i % 5 === 0 ? DEEP[0] : BLUE[i % 2], x - 0.5, y - deep, 0);
    k.deco(1.02, 0.05, 0.9, RED[i % 2], x - 0.5, y - 0.02, 0);
    for (const s of both) {
      k.deco(1.02, 0.06, 0.5, GOLD[i % 2], x - 0.5, y - 0.02, s * (half - 0.5));
      if (i > 4) k.off(1, 0.55, 0.3, i % 2 ? RED[0] : GOLD[0], x - 0.5, y, s * (half - 0.15));
    }
  }
}

piece('Landmarks', 'ground', 'Macaw rock', {}, k => {
  sculpt(k, [-18, 0, -13, 14, 42, 13], [1, 1, 1], (x, y, z) => {
    if (hollow(x, y, z)) return '';
    const c = skin(x, y, z);
    if (!c || c.endsWith('!')) return c;
    // Floors are for walking on, and so is the top of its head.
    const r = Math.hypot(x, z);
    if ((y > 12 && y < 13 && r < HEART + 1) || (y > 41 && Math.hypot(x + 1.6, z) < 3.4)) return FLOOR;
    return c;
  });
  tail(k);
  // The landing between the tail and the back door, and a stair round the inside from there up to its head.
  k.box(4, 1, 5, STUMP[0], 9.6, 12, 0);
  spiral(k, {
    r: 4.9,
    r1: 3.3,
    w: 2,
    from: 0.5,
    to: 0.5 + TAU * 0.86,
    y0: 13,
    y1: 27.5,
    c: [GOLD[1], STUMP[0]],
    deep: 0.7,
  });
  // The last of it goes up through the throat.
  for (let i = 0; i < 4; i++) k.box(1.6, 0.5, 2.2, GOLD[i % 2], 2 - i * 0.8, 27.5 + i * 0.5, -1.4);
  k.box(6.6, 0.5, 7.6, '#d9b27c', -4, 29, 0);
  k.box(4.6, 0.5, 3.2, '#d9b27c', -9.5, 29, 0);
  k.box(4.6, 0.5, 4.2, '#d9b27c', 1.6, 29, 1.9);
  // The balcony on its nape.
  k.box(4, 0.5, 4, STUMP[2], 5.4, 29, 0);
  for (const s of both) k.off(4, 0.8, 0.25, GOLD[0], 5.4, 29.5, s * 1.9);
  k.ladder(4, -3, 0, 13, 'w', IVORY);
  k.ladder(-1, 3, 29.5, 42, 'n', IVORY);

  // Feathers over its breast, the light in its eyes, and what has grown on it.
  for (let row = 0; row < 7; row++) {
    const y = 9.6 + row * 2.3;
    const [mid, long, wide] = FIGURE(y);
    for (let i = -3; i <= 3; i++) {
      const a = Math.PI + (i + (row % 2) * 0.5) * 0.24;
      const x = mid + Math.cos(a) * long;
      const z = Math.sin(a) * wide;
      k.deco(0.92, 1.7, 1.5, row % 2 ? '#e85a3f' : '#f06a45', x, y, z, { ry: -a, rz: 0.16 });
    }
  }
  for (const s of both) {
    k.deco(1.1, 0.9, 0.12, '#ffd95e', -6.4, 33.1, s * 6.6, { glow: true });
    // A few long feathers stand up off the back of its head.
    for (let i = 0; i < 3; i++)
      k.deco(4 - i * 0.7, 0.5, 0.9, [RED[0], GOLD[0], BLUE[0]][i], 3.6 - i * 0.6, 37.5 + i * 1.6, s * (1.6 - i * 0.4), {
        rz: 0.5 + i * 0.2,
      });
  }
  for (let i = 0; i < 26; i++) {
    const a = hash(i, 1, 9) * TAU;
    const y = 1 + 24 * hash(i, 2, 9);
    const [mid, long, wide] = FIGURE(y);
    if (Math.abs(Math.cos(a)) > 0.93) continue;
    const l = 1 + 2.4 * hash(i, 3, 9);
    k.deco(0.6, l, 0.6, MOSS[i % 3], mid + Math.cos(a) * long, y - l / 2, Math.sin(a) * (wide + 0.1), {
      breeze: 0.06,
    });
  }
  // Under its feet: an altar of eggs. In its body: crates left on the floor, and lamps up the stair.
  k.off(2, 0.8, 1.2, IVORY, -2.8, 0, 3);
  for (const i of [-1, 0, 1]) k.deco(0.5, 0.7, 0.5, ['#8fd8d0', FACE, '#f4b7a0'][i + 1], -2.8 + i * 0.6, 0.8, 3);
  k.crate(0.6, 0.8, 1.5, 13);
  k.crate(-0.8, -0.6, 1.1, 13);
  k.crate(-4.6, 2.4, 1.1, 29.5);
  pendant(k, 0, 4.2, 0, 6, 5);
  pendant(k, 0, 23.6, 0, 9, 29);
  pendant(k, -3, 35.1, 0, 7, 36);
});
