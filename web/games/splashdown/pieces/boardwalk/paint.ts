// The paint, bulbs and lettering of the holiday town and its boardwalk.
import type { Kit } from '../../../../engine/kit.ts';
import { word } from '../../../../engine/pieces/parts.ts';

export const PAINT = '#fff6e2';
export const RED = '#e2483d';
export const TEAL = '#1f9e9a';
export const GOLD = '#ffc53d';
export const NAVY = '#27406b';
export const PLANK = '#c08e58';
const PINK = '#f58fa6';
export const BULB = '#ffe08a';
export const MIX = [RED, GOLD, TEAL, '#4a8fe0', PINK, '#8bc34f'];
export const glow = { glow: true };
/** Warm bulbs along a line. */
export const bulbs = (k: Kit, x0: number, x1: number, y: number, z: number, gap = 0.8) => {
  const n = Math.max(1, Math.round((x1 - x0) / gap));
  for (let i = 0; i <= n; i++) k.deco(0.17, 0.17, 0.17, BULB, x0 + ((x1 - x0) * i) / n, y, z, glow);
};

/** Lit letters on a painted board that reads from the south, or with `s` -1 from the north. */
export function marquee(k: Kit, text: string, x: number, y: number, z: number, size: number, c: string, s = 1) {
  const w = (4 * text.length + 2) * size;
  const h = 7.4 * size;
  // Frame the sign. A solid sheet of gold behind it shines through the paint from across the bay.
  for (const side of [-1, 1]) {
    k.deco(0.15, h, 0.16, GOLD, x + side * (w / 2 + 0.075), y, z);
    k.deco(w + 0.3, 0.15, 0.16, GOLD, x, side < 0 ? y - 0.15 : y + h, z);
  }
  k.deco(w, h, 0.22, c, x, y, z);
  word(k, text, x, y + 3.7 * size, z + s * 0.13, size, '#fff4cf', s, glow);
  bulbs(k, x - w / 2, x + w / 2, y + h + 0.03, z + s * 0.12, 0.7);
  return w;
}
