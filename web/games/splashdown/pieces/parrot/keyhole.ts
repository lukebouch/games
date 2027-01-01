// A bridge nobody built: rock left standing over the channel, with a hole through it that ships go by.
import { both } from '../../../../engine/pieces/parts.ts';
import { num } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { hash, lerp, sculpt, smooth, TAU } from './sculpt.ts';

const ROCK = ['#d5c9ab', '#c3b592', '#e2d8bd', '#b8aa88', '#ddd1b2'];
const GREEN = ['#6fa24c', '#74b54c', '#628f48'];

/** Lumps from -1 to 1, about 5 metres across. */
const lump = (x: number, y: number, z: number, s: number) =>
  (Math.sin(x * 0.9 + s) + Math.sin(y * 1.1 + z * 0.8 + s * 2) + Math.sin(z * 1.3 - x * 0.4 + s * 3)) / 3;

/**
 * A rock arch `l` long from west to east, its path at 0 at both ends and three metres higher in the middle. The hole is
 * `gap` wide at the water, which is `sea` below the path, and it stands on the bottom.
 */
piece(
  'Landmarks',
  'ground',
  'Keyhole arch',
  {
    l: num(46, 24, 60, 2),
    gap: num(22, 10, 32, 2),
    sea: num(12, 6, 16, 1),
    deep: num(9, 2, 14, 1),
    hut: num(1, 0, 1, 1),
  },
  (k, { l, gap, sea, deep, hut }) => {
    const half = l / 2;
    /** Where the path is: half a metre at a time. */
    const path = (x: number) => Math.round(2 * 3 * (1 - smooth(0.15, 1, Math.abs(x) / half))) / 2;
    const roof = 1.5;
    const start = k.boxes.length;
    sculpt(k, [-half, -sea - deep, -8, half, 9, 8], [1, 1, 1], (x, y, z) => {
      const u = Math.abs(x) / half;
      const down = -y / sea;
      const side = Math.abs(z);
      const rough = lump(x, y, z, 2);
      // Straight up from the water, and round over the top.
      const high = lerp(-sea, path(x) - roof, Math.sqrt(Math.max(0, 1 - (x / (gap / 2)) ** 2)));
      const open = Math.abs(x) < gap / 2 + rough * 0.8 && y < high + rough;
      // A second hole up beside the first, like the wards of a key.
      const small = Math.hypot((Math.abs(x) - gap / 2 - 3.4) / 1.7, (y + sea * 0.62) / 2.4) < 1 && x > 0;
      if (open || small) return '';
      const wide = lerp(3.6, 6.4, smooth(0.25, 1, u)) + 1.6 * Math.max(0, down) + rough;
      if (side > wide) return '';
      if (y > path(x)) {
        // Crags to shelter behind, now on one side and now on the other.
        const crest = 1.6 + 2.6 * Math.max(0, Math.sin(x * 0.42 + (z > 0 ? 0 : 2.4)));
        if (side < 2.1 || y > path(x) + crest || side > wide - 0.4) return '';
        return y > path(x) + crest - 1 ? GREEN[Math.floor(hash(Math.round(x / 2), z > 0 ? 1 : 2, 7) * 3)] : ROCK[2];
      }
      if (y > path(x) - 1) return side < 2.1 ? '#e0bb7c!' : GREEN[Math.floor(Math.abs(x) / 3) % 3];
      return ROCK[((Math.floor(y / 2) % 5) + 5) % 5];
    });
    const rock = k.boxes.slice(start);
    // The path in half metres over the blocks.
    for (let x = -half + 0.5; x < half; x++)
      k.box(1, 0.5, 4, Math.floor(x) & 1 ? '#e0bb7c' : '#d5ac69', x, path(x) - 0.5, 0);
    for (let i = 0; i < 22; i++) {
      const x = (hash(i, 1, 31) - 0.5) * l * 0.9;
      const s = i % 2 ? 1 : -1;
      const h = 1.5 + 4 * hash(i, 2, 31);
      const y = path(x) - 0.4;
      const edge = Math.max(
        ...rock.filter(b => b.x0 <= x && x < b.x1 && b.y0 < y && b.y1 >= y).map(b => (s > 0 ? b.z1 : -b.z0)),
      );
      if (!Number.isFinite(edge)) continue;
      k.deco(0.6, h, 0.4, GREEN[i % 3], x, y - h, s * (edge + 0.1), { breeze: [0.25, 0.03] });
    }
    if (!hut) return;
    // A roof over the middle, where a lamp is lit for ships.
    const y = path(0);
    for (const i of both) for (const j of both) k.off(0.35, 2.7, 0.35, '#8c5a35', i * 2.4, y, j * 1.9);
    for (const [i, w] of [6.4, 4.8, 3.2, 1.6].entries())
      k.off(w, 0.5, w * 0.86, i % 2 ? '#c9a24e' : '#d9b863', 0, y + 2.6 + i * 0.45, 0);
    k.deco(0.12, 0.3, 0.12, '#8c5a35', 0, y + 2.4, 0);
    for (const t of [0, TAU / 8]) k.deco(0.7, 0.7, 0.7, '#ffe2a0', 0, y + 1.75, 0, { ry: t, glow: true });
    k.lamps.push({ x: 0, y: y + 1.9, z: 0, i: 7 });
  },
);
