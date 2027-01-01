// The head of a turtle as big as an island, which it is: a mouth to walk into and a brow to look out from.
import { type Kit } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { num } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { hash, sculpt, smooth, table } from './sculpt.ts';

const SKIN = ['#a9c26a', '#98b356', '#b8cf7c'];
const SPOT = '#74923f';
const BEAK = ['#e6cf94', '#d6ba78'];
const GUM = ['#d98a7c', '#c97568'];
const TOP = 9;
/** Along it from the back of its neck to its beak: how wide, how high its top is, and how high that starts. */
const head = table([
  [-9, 3.4, 5.5],
  [-4, 5.8, 8.4],
  [1, 6.6, TOP + 0.2],
  [6, 5.6, 8.2],
  [10, 3.4, 6.2],
  [12, 1.2, 4.6],
]);

function skull(k: Kit, a: number) {
  const [fx, fz] = [Math.sin(a), -Math.cos(a)];
  /** From blocks to the head's own way round: towards its beak, and to its right. */
  const own = (x: number, z: number) => [x * fx + z * fz, -x * fz + z * fx];
  sculpt(k, [-13, 0, -13, 13, 10, 13], [1, 0.5, 0.5], (x, y, z) => {
    const [at, off] = own(x, z);
    if (at < -9 || at > 12) return '';
    const [wide, high] = head(at);
    const side = Math.abs(off);
    const u = y / high;
    if (u > 1) return '';
    const out = wide * Math.pow(1 - Math.pow(Math.abs(u * 1.7 - 0.7), 3), 0.42);
    if (!(side < out)) return '';
    // Its mouth is open just enough, with a room behind its tongue and a way out by the back of its jaw.
    if (at > -4.5 && side < Math.min(3.6, wide - 1.2) && y > 0.5 && y < 4) return '';
    if (at > 5 && y > 0.5 && y < 3.4 + (at - 5) * 0.16) return '';
    if (at > -4.4 && at < -1.8 && off > 0 && y > 0.5 && y < 3.4) return '';
    if (y > 0.5 && x > 0 && x < 2 && z > 0 && z < 1.5) return '';
    if (y < 0.5) return at > 6 ? BEAK[1] : GUM[0];
    // It is flat across the brow.
    if (y > TOP - 0.5) return `${SKIN[2]}!`;
    if (at > 5.4 && y < 6.6) return BEAK[y > 5 ? 0 : 1];
    if (y > 3.6 && y < 4.6 && side < wide - 1) return GUM[1];
    const spot = hash(Math.round(at / 2.4), Math.round((y * 1.3 + off) / 2.4), 91);
    return spot < 0.2 ? SPOT : SKIN[Math.floor(spot * 9) % 2];
  });
  const world = (at: number, off: number) => [at * fx - off * fz, at * fz + off * fx];
  for (const s of both) {
    const [x, z] = world(5.4, s * 4.9);
    k.deco(2.6, 2.4, 2.4, '#f7f1e3', x, 5, z, { ry: -a });
    const [p, q] = world(6.2, s * 5.5);
    k.deco(1.5, 1.7, 1.8, '#2b2a33', p, 5.3, q, { ry: -a });
    const [l, m] = world(7, s * 6.1);
    k.deco(0.45, 0.45, 0.4, '#ffffff', l, 6.3, m, { ry: -a });
    const [b, c] = world(5.2, s * 5);
    k.deco(3.3, 0.7, 3.2, SKIN[1], b, 7.1, c, { ry: -a });
    const [n, o] = world(10.4, s * 1.2);
    k.deco(0.5, 0.5, 0.5, '#6d6244', n, 5.2, o, { ry: -a });
  }
  return world;
}

/** Its nose points `heading` degrees round from north. */
piece('Landmarks', 'ground', 'Shellback head', { heading: num(-38, -180, 180, 1) }, (k, { heading }) => {
  const world = skull(k, (heading * Math.PI) / 180);
  // A ladder of rope up inside its cheek, out onto its brow.
  k.ladder(1, 0, 0.5, TOP, 's', '#e0c78c');
  k.lamps.push({ x: 0, y: 3.4, z: -2, i: 6 });
  // End the tongue before it covers the bottom rungs.
  for (let i = 0; i < 7; i++) {
    const [p, q] = world(4.5 - i * 0.7, 0);
    k.deco(1.4 - i * 0.04, 0.1 + 0.2 * smooth(0, 6, i), 1.4, GUM[0], p, 0.5, q, { ry: 0.6 });
  }
});

/** A nest as wide as a house, with eggs in it that somebody is coming back for. */
piece('Landmarks', 'ground', 'Giant nest', { r: num(4, 3, 7, 0.5), eggs: num(3, 0, 5, 1) }, (k, { r, eggs }) => {
  const TWIG = ['#8a6a48', '#9c7a52', '#755a3c', '#b08c5e'];
  k.box(r * 1.3, 0.3, r * 1.3, TWIG[3], 0, 0, 0);
  const n = Math.round(r * 3.6);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (Math.abs(a - Math.PI / 2) < 0.9 / r + 0.12) continue;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    k.off(1.6, 0.9 + 0.3 * hash(i, 1, 93), 1.6, TWIG[i % 4], x, 0, z);
    for (let j = 0; j < 2; j++)
      k.deco(2.7, 0.2, 0.2, TWIG[(i + j) % 4], x, 0.5 + j * 0.5, z, {
        ry: -a + 1.57 + (hash(i, j, 95) - 0.5),
        rz: (hash(j, i, 97) - 0.5) * 0.6,
      });
  }
  for (let i = 0; i < eggs; i++) {
    const a = (i / Math.max(1, eggs)) * Math.PI * 2 + 0.5;
    const [x, z] = [Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42 - 0.3];
    const c = ['#cfe8ee', '#f3e3c3', '#d8ecd2'][i % 3];
    k.off(1.1, 1.2, 1.1, c, x, 0.3, z);
    k.deco(0.8, 0.5, 0.8, c, x, 1.5, z);
    k.deco(1.3, 0.7, 0.8, c, x, 0.55, z);
    k.deco(0.8, 0.7, 1.3, c, x, 0.55, z);
    for (let j = 0; j < 4; j++)
      k.deco(0.22, 0.22, 0.06, '#8fb3bd', x + (hash(i, j, 99) - 0.5) * 0.8, 0.6 + 0.42 * hash(j, i, 99), z + 0.66);
  }
});
