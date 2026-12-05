// The editor's colours, and what it draws from above besides what the minimap does (see ../from-above.ts).
import { INK } from '../from-above.ts';

export { INK, drawWorld, flagGlyph } from '../from-above.ts';
export const GOLD = '#f7c531', CREAM = '#fff6e0', RED = '#f0503c', BLUE = '#2f7de0';

/** A place to come in: a ring in its side's colour and a line the way it looks. A forward spawn has a `rim` round it. Drawn in pixels. */
export function spawnGlyph(g: CanvasRenderingContext2D, px: number, py: number, yaw: number, c: string, r = 5, rim = '') {
  if (rim) { g.beginPath(); g.arc(px, py, r + 3, 0, Math.PI * 2); g.lineWidth = 2; g.strokeStyle = rim; g.stroke(); }
  g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fillStyle = c; g.fill(); g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke();
  g.beginPath(); g.moveTo(px, py); g.lineTo(px - Math.sin(yaw) * r * 2.2, py - Math.cos(yaw) * r * 2.2); g.lineWidth = 2; g.stroke();
}

/** Contour lines between columns of ground, as [x0, z0, x1, z1] in metres from the middle: where the height crosses a whole metre, and apart from those, where it crosses every fifth. */
export function contours(heights: ArrayLike<number>, w: number, d: number): { minor: number[][]; major: number[][] } {
  const minor: number[][] = [], major: number[][] = [], hw = w / 2, hd = d / 2;
  const edge = (a: number, b: number, s: number[]) => { if (Math.floor(a / 5) !== Math.floor(b / 5)) major.push(s); else if (Math.floor(a) !== Math.floor(b)) minor.push(s); };
  for (let k = 0; k < d; k++) for (let i = 0; i < w; i++) {
    const h = heights[k * w + i], x = i - hw, z = k - hd;
    if (i + 1 < w) edge(h, heights[k * w + i + 1], [x + 1, z, x + 1, z + 1]);
    if (k + 1 < d) edge(h, heights[(k + 1) * w + i], [x, z + 1, x + 1, z + 1]);
  }
  return { minor, major };
}
