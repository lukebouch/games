// What the wagon carries, in boxes, where cars.ts LOADS says it is solid.
import type { Rig } from '../../../kit/three/rig.ts';
import { word } from '../toys/craft.ts';
import { FLOOR } from './cars.ts';
import { BRASS, CREAM, DARK_STEEL, DARK_WOOD, PLANK, RED, ROPE, STEEL, WOOD } from './paint.ts';
import { both, sign, tube, type At } from './parts.ts';

const { cos, sin, PI } = Math;
const STRAW = '#e2bd55';
const PALE_STRAW = '#f0d684';
const SCARLET = '#e2483d';
type Size = readonly [w: number, h: number, d: number];
/** A bale of it, its bottom at a place. */
const straw = (r: Rig, [x, y, z]: At, [w, h, d]: Size) => {
  r.box(w, h, d, STRAW, x, y + h / 2, z).box(w * 0.86, h + 0.03, d * 0.9, '#d2a741', x, y + h / 2, z);
  for (const s of both) r.box(w + 0.03, h + 0.04, 0.05, '#a8703a', x, y + h / 2, z + s * d * 0.25);
  for (let i = 0; i < 8; i++)
    r.push()
      .move(x + sin(i * 2.4) * w * 0.45, y + h, z + cos(i * 2.4) * d * 0.45)
      .ry(i)
      .rz(0.5)
      .box(0.18, 0.02, 0.03, PALE_STRAW)
      .pop();
};
const log = (r: Rig, [x, y, z]: At, l: number, R: number) => {
  tube(r, R, l, '#7a4d2f', [x, y, z]);
  for (const e of both) {
    tube(r, R * 0.86, 0.02, '#e0b47c', [x, y, z + e * (l / 2 + 0.005)]);
    tube(r, R * 0.4, 0.02, '#c08a55', [x, y, z + e * (l / 2 + 0.012)]);
  }
};
/** One with its bottom at a place, and a word on its sides if there is one. */
const crate = (r: Rig, [x, y, z]: At, [w, h, d]: Size, c = '#c99a5b', text = '') => {
  r.box(w, h, d, c, x, y + h / 2, z);
  for (const e of both) {
    for (const v of both) {
      r.box(w + 0.05, 0.1, 0.1, DARK_WOOD, x, y + h / 2 + v * (h / 2 - 0.05), z + e * (d / 2 - 0.02));
      r.box(0.1, h + 0.02, 0.1, DARK_WOOD, x + v * (w / 2 - 0.02), y + h / 2, z + e * (d / 2 - 0.02));
    }
    if (text) {
      r.push().move(x, y + h * 0.72, z);
      sign(r, text, e, [w / 2 + 0.03, 0, 0], 0.042, '#7a3b24');
      r.pop();
    }
    r.push()
      .move(x + e * (w / 2 + 0.01), y + h / 2, z)
      .rx(e * 0.75)
      .box(0.03, 0.09, Math.hypot(h, d) * 0.72, DARK_WOOD)
      .pop();
  }
};
/** What lies on the wagon, where cars.ts LOADS says it is solid. */
export const LOAD: Record<string, (r: Rig) => void> = {
  hay(r) {
    straw(r, [-0.375, FLOOR, -1.15], [1.45, 0.75, 1.5]);
    straw(r, [0.375, FLOOR, 1.25], [1.45, 0.75, 1.5]);
    straw(r, [-0.7, FLOOR + 0.75, -1.1], [0.8, 0.7, 0.8]);
    r.limb(0.1, FLOOR + 0.75, 1.1, 0.5, FLOOR + 1.7, 0.9, 0.045, WOOD);
    for (let i = -1; i <= 1; i++)
      r.limb(0.46 + i * 0.09, FLOOR + 1.6, 0.92, 0.56 + i * 0.12, FLOOR + 1.95, 0.86, 0.03, STEEL);
    for (let i = 0; i < 26; i++)
      r.push()
        .move(sin(i * 2.4) * 1.1, FLOOR + 0.012, cos(i * 1.7) * 2.7)
        .ry(i)
        .box(0.3, 0.02, 0.05, i % 2 ? STRAW : PALE_STRAW)
        .pop();
  },
  logs(r) {
    for (const [x, y] of [
      [-0.83, 0.27],
      [-0.36, 0.27],
      [-0.86, 0.79],
    ])
      log(r, [x, FLOOR + y, 0.15 + x * 0.05], 3.62, 0.26);
    for (const z of [-1, 1.3]) {
      r.box(0.09, 0.8, 0.12, DARK_WOOD, -0.05, FLOOR + 0.4, z + 0.12);
      r.box(0.09, 1.2, 0.12, DARK_WOOD, -1.15, FLOOR + 0.6, z + 0.12);
      r.limb(-1.13, FLOOR + 0.8, z, -1, FLOOR + 1.07, z, 0.05, DARK_STEEL)
        .limb(-1, FLOOR + 1.07, z, -0.7, FLOOR + 1.07, z, 0.05, DARK_STEEL)
        .limb(-0.7, FLOOR + 1.07, z, -0.22, FLOOR + 0.56, z, 0.05, DARK_STEEL)
        .limb(-0.22, FLOOR + 0.56, z, -0.06, FLOOR + 0.32, z, 0.05, DARK_STEEL);
    }
    r.box(0.34, 0.05, 0.12, STEEL, -0.35, FLOOR + 0.58, 0.2);
    r.limb(-0.35, FLOOR + 0.58, 0.2, 0.3, FLOOR + 0.86, 0.35, 0.05, '#c8553d');
  },
  crates(r) {
    crate(r, [-0.525, FLOOR, -1.375], [1.05, 1, 1.05], '#c99a5b', 'WATER');
    crate(r, [0.6, FLOOR, 1.1], [1, 1, 1], '#b98550', 'WATER');
    crate(r, [-0.7, FLOOR, 1.25], [0.7, 0.7, 0.7], '#d8ab6b');
    r.box(0.5, 0.05, 0.5, SCARLET, 0.6, FLOOR + 1.02, 1.1)
      .box(0.2, 0.2, 0.2, SCARLET, -0.8, FLOOR + 1.1, -1.5)
      .box(0.2, 0.2, 0.2, '#2f7de0', -0.5, FLOOR + 1.1, -1.2)
      .box(0.2, 0.2, 0.2, '#ffcf3f', -0.75, FLOOR + 1.1, -1.12);
  },
  circus(r) {
    const GOLD = '#ffcf4a';
    r.box(2.05, 0.28, 3.24, RED, 0, FLOOR + 0.42, 0)
      .box(2.1, 0.06, 3.3, GOLD, 0, FLOOR + 0.57, 0)
      .box(2.12, 0.18, 3.32, RED, 0, FLOOR + 2, 0)
      .box(2.18, 0.06, 3.38, GOLD, 0, FLOOR + 1.92, 0)
      .box(1.6, 0.16, 2.8, '#fbf0d8', 0, FLOOR + 2.17, 0)
      .box(1, 0.14, 2.2, RED, 0, FLOOR + 2.32, 0);
    for (const s of both) {
      for (let i = 0; i < 13; i++)
        r.box(0.045, 1.34, 0.045, i % 6 ? STEEL : GOLD, s * 0.97, FLOOR + 1.24, -1.5 + i * 0.25);
      for (let i = 0; i < 8; i++) r.box(0.045, 1.34, 0.045, STEEL, -0.85 + i * 0.243, FLOOR + 1.24, s * 1.56);
      for (const e of both) {
        r.box(0.14, 1.4, 0.14, GOLD, s * 0.97, FLOOR + 1.24, e * 1.54);
        r.push().move(s * 1.02, FLOOR + 0.34, e * 1.05);
        for (let i = 0; i < 4; i++)
          r.push()
            .rx((i * PI) / 4)
            .box(0.08, 0.66, 0.09, i % 2 ? GOLD : RED)
            .pop();
        ring(r, 0.34, GOLD);
        r.pop();
      }
      for (let i = 0; i < 11; i++) r.box(0.03, 0.16, 0.28, i % 2 ? CREAM : RED, s * 1.09, FLOOR + 1.86, -1.5 + i * 0.3);
      sign(r, 'BRUTUS', s, [1.035, FLOOR + 0.42, 0], 0.038, GOLD);
    }
    r.box(1.7, 0.05, 2.9, STRAW, 0, FLOOR + 0.6, 0);
  },
  boat(r) {
    const HULL = '#c0703a';
    for (const z of [-1.1, 1.2])
      r.box(1.9, 0.28, 0.16, DARK_WOOD, 0, FLOOR + 0.14, z)
        .box(0.2, 0.34, 0.18, DARK_WOOD, -0.75, FLOOR + 0.36, z)
        .box(0.2, 0.34, 0.18, DARK_WOOD, 0.75, FLOOR + 0.36, z);
    // Planks from each rib to the next, three deep, round in the belly and drawn in at the bow.
    const ribs: readonly (readonly [z: number, w: number])[] = [
      [-1.98, 0.04],
      [-1.62, 0.36],
      [-1.1, 0.6],
      [-0.4, 0.76],
      [0.5, 0.82],
      [1.4, 0.78],
      [2, 0.7],
    ];
    for (let i = 1; i < ribs.length; i++) {
      for (const s of both) {
        for (const [k, y, h, lean, c] of [
          [1, 0.8, 0.34, 0.12, HULL],
          [0.86, 0.52, 0.3, 0.45, CREAM],
          [0.52, 0.36, 0.42, 1.2, '#e8dcbc'],
        ] as const) {
          const [z0, w0] = ribs[i - 1];
          const [z1, w1] = ribs[i];
          const dx = (w1 - w0) * k;
          const dz = z1 - z0;
          r.push()
            .move(((s * (w0 + w1)) / 2) * k, FLOOR + y, (z0 + z1) / 2)
            .ry(s * Math.atan2(dx, dz))
            .rz(-s * lean)
            .box(0.08, h, Math.hypot(dx, dz) + 0.05, c);
          if (c === HULL) r.box(0.14, 0.07, Math.hypot(dx, dz) + 0.06, '#2f7a55', 0, 0.18, 0);
          r.pop();
        }
      }
    }
    r.box(0.3, 0.1, 3.4, DARK_WOOD, 0, FLOOR + 0.3, 0.2);
    r.box(0.12, 0.78, 0.14, DARK_WOOD, 0, FLOOR + 0.72, -2.02)
      .box(1.36, 0.44, 0.1, HULL, 0, FLOOR + 0.8, 2)
      .box(0.9, 0.24, 0.1, CREAM, 0, FLOOR + 0.48, 2);
    for (const z of [-0.6, 0.5, 1.4]) r.box(1.5, 0.06, 0.3, PLANK, 0, FLOOR + 0.86, z);
    word(r.push().move(0, FLOOR + 0.78, 2.06), 'DUCKY', 0, 0, 0, 0.055, CREAM);
    r.pop();
    for (const s of both) {
      r.limb(s * 0.35, FLOOR + 1, -1.2, s * 0.5, FLOOR + 1.02, 1.6, 0.05, '#e0b47c');
      r.box(0.16, 0.03, 0.5, SCARLET, s * 0.5, FLOOR + 1.03, 1.7);
    }
    r.limb(0.9, FLOOR + 0.1, -0.2, -0.9, FLOOR + 1.06, -0.2, 0.04, ROPE);
    r.limb(-0.9, FLOOR + 0.1, 0.4, 0.9, FLOOR + 1.06, 0.4, 0.04, ROPE);
  },
  piano(r) {
    const BLACK = '#33272b';
    r.box(1.25, 0.14, 1.7, DARK_WOOD, -0.425, FLOOR + 0.07, -0.35)
      .box(0.62, 0.92, 1.6, BLACK, -0.72, FLOOR + 0.58, -0.35)
      .box(0.68, 0.06, 1.7, '#4b3a3f', -0.72, FLOOR + 1.04, -0.35)
      .box(0.5, 0.12, 1.6, BLACK, -0.18, FLOOR + 0.62, -0.35)
      .box(0.34, 0.04, 1.44, '#fffaf0', -0.13, FLOOR + 0.7, -0.35);
    for (let i = 0; i < 14; i++) {
      if (i % 7 !== 2 && i % 7 !== 6) r.box(0.2, 0.05, 0.055, '#1c1c22', -0.2, FLOOR + 0.72, -1.02 + i * 0.103);
    }
    for (const s of both) {
      r.box(0.08, 0.52, 0.08, BLACK, 0.02, FLOOR + 0.33, -0.35 + s * 0.72);
      r.box(0.5, 0.26, 0.05, BLACK, -0.18, FLOOR + 0.72, -0.35 + s * 0.79);
    }
    r.box(0.02, 0.3, 0.6, '#fbf3df', -0.4, FLOOR + 0.88, -0.35)
      .box(0.03, 0.02, 0.5, BRASS, -0.38, FLOOR + 0.75, -0.35)
      .box(0.05, 0.1, 0.05, BRASS, -0.36, FLOOR + 0.9, -1)
      .box(0.05, 0.1, 0.05, BRASS, -0.36, FLOOR + 0.9, 0.3);
    r.box(0.44, 0.1, 0.44, '#a8332c', 0.7, FLOOR + 0.46, -0.35)
      .up(0.1, 0.42, 0.1, BLACK, 0.7, FLOOR, -0.35)
      .box(0.4, 0.06, 0.4, BLACK, 0.7, FLOOR + 0.03, -0.35);
    r.limb(-1.1, FLOOR + 0.02, 0.5, 0.25, FLOOR + 1.1, 0.42, 0.04, ROPE);
    crate(r, [0.75, FLOOR, 1.6], [0.5, 0.42, 0.6]);
  },
  cow(r) {
    for (let i = 0; i < 30; i++)
      r.push()
        .move(sin(i * 2.4) * 1.05, FLOOR + 0.015, cos(i * 1.7) * 2)
        .ry(i)
        .box(0.4, 0.02, 0.07, i % 2 ? STRAW : PALE_STRAW)
        .pop();
    for (const e of both) {
      for (let i = 0; i < 2; i++) r.box(2.3, 0.09, 0.07, WOOD, 0, FLOOR + 0.55 + i * 0.35, e * 2.22);
    }
    r.box(0.5, 0.34, 0.36, DARK_STEEL, 0.85, FLOOR + 0.17, -1.85);
    r.box(0.42, 0.04, 0.28, '#6ec4e8', 0.85, FLOOR + 0.33, -1.85);
  },
};
/** A flat ring for a wheel, its middle at the rig. */
function ring(r: Rig, R: number, c: string) {
  for (let i = 0; i < 8; i++)
    r.push()
      .rx((i * PI) / 4)
      .box(0.1, 0.07, R * 0.8, c, 0, R - 0.04, 0)
      .pop();
}
