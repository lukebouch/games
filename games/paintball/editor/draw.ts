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
