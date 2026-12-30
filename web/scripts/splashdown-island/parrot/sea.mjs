// The bed of the sea round Parrot Keys, and what is dug and built up in it.
import { clamp, fbm, hash, lerp, near, noise, smooth } from '../sums.mjs';
import { cellOf, cells, HD, HW, limb, OTHER } from './grid.mjs';
import { SEA } from './plan.mjs';

/** How far into the lagoon: 0 is the open sea and 1 is inside the ring of islands. */
export const lagoon = (x, z) => 1 - smooth(0.86, 1.12, Math.hypot(x / 178, (z - 4) / 140));

const bed = ({ inland, rocky }, c, x, z) => {
  const rock = smooth(0.42, 0.58, rocky[c]);
  if (rock > 0.5) c = cellOf(Math.floor(x / 2) * 2 + 1, Math.floor(z / 2) * 2 + 1);
  const d = Math.max(0, -inland[c]);
  const calm = lagoon(x, z);
  const wade = clamp(0.7 + d * lerp(0.05, 0.14, rock) + 0.2 * fbm(x, z, 18, 101), 0.7, 1.4);
  const wide = noise(x / 34, z / 34, 301);
  // The lagoon shelves away gently over white sand, and the open side drops off past its reef.
  const sand = Math.max(0, d - 8) * 0.3 + Math.max(0, d - 20 - 10 * wide) * 0.4;
  const cliff = Math.min(Math.max(0, d - 1.5) * 0.9, 3 + 2.5 * wide) + Math.max(0, d - 8 - 8 * wide) * 0.8;
  const edge = Math.min(HW - Math.abs(x), HD - Math.abs(z));
  const floor = lerp(12 + 5 * (1 - smooth(0, 34, edge)) + 2 * fbm(x, z, 48, 102), 5.2 + 2.2 * fbm(x, z, 40, 103), calm);
  let deep = Math.min(lerp(sand, cliff, rock), floor + 0.6 * fbm(x, z, 14, 104));
  // Heads of rock with coral on them, more of them in the lagoon.
  const bx = Math.floor(x / 2);
  const bz = Math.floor(z / 2);
  const head = fbm(bx * 2, bz * 2, 13, 309, 2) - lerp(0.52, 0.42, calm);
  if (head > 0 && deep > 3.2) deep = Math.max(2.4, deep - Math.min(5, 1 + head * 14 + 1.2 * hash(bx, bz, 311)));
  return SEA - wade - Math.max(0, deep);
};

/** @returns ways to lay ground under something, to dig a way for boats, and to let the sea in. */
export function drain(g) {
  const { inland, rocky, which, bars, Y, wet } = g;
  /** Dug or built up for what is put there: x, z, half its size, how high, and how far round it that eases off. */
  const sea = [];
  const lay = (x, z, a, b, y, skirt = 5, hard = false) => sea.push({ x, z, a, b, y, skirt, hard });
  /** Dug out along these lines, `w` to each side, for boats to go by. */
  const ways = [];
  const dredge = (lines, w, y) => ways.push(...lines.map(line => ({ line, w, y })));
  const seaAt = (c, x, z) => {
    let y = bed(g, c, x, z);
    for (const { line, w, y: to } of ways) {
      const { off } = near(line, x, z);
      if (off < w + 5) y = Math.min(y, lerp(to, y, smooth(w, w + 5, off)));
    }
    for (const b of bars) {
      if (b.y < 0) {
        const q = limb(b.line, x, z);
        if (q > -6) y = Math.max(y, lerp(b.y, y, smooth(0, 6, -q)));
      }
    }
    for (const s of sea) {
      const q = Math.hypot(Math.max(0, Math.abs(x - s.x) - s.a), Math.max(0, Math.abs(z - s.z) - s.b));
      if (q < s.skirt || !q) y = s.skirt ? lerp(s.y, y, smooth(0, s.skirt, q)) : s.y;
    }
    y = Math.min(y, SEA - 0.4);
    const d = -inland[c];
    return rocky[c] < 0.6 && d < 5.4 ? Math.max(y, d < 1.5 ? -0.5 : d < 3.4 ? -1 : -3) : y;
  };
  const drown = () => {
    for (const [c, x, z] of cells()) {
      if (inland[c] <= 0) {
        Y[c] = Math.round(2 * seaAt(c, x, z));
        wet[c] = SEA;
      } else if (which[c] === OTHER.tangle && Y[c] < 0) wet[c] = SEA;
    }
  };
  return { lay, dredge, drown };
}
