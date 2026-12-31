// Teammates move on every map refresh. Try just the spaces beside each dot, keeping every player visible.
import type { Box } from '../labels.ts';

type Point = { x: number; y: number; name?: string };
type Tag = Box & { text: string };

/** In the units the dots are drawn in. Leave room for the ink on both sides of each letter. */
export function dotNames(
  dots: readonly Point[],
  width: number,
  height: number,
  measure: (name: string) => number,
  places: readonly Box[] = [],
): Tag[] {
  // Each direction line is nine units long before the ink around it.
  const used: Box[] = dots.map(({ x, y }) => ({ x, y, w: 22, h: 22 }));
  used.push(...places);
  const out: Tag[] = [];
  for (const { x, y, name } of dots) {
    if (!name || x < 0 || y < 0 || x > width || y > height) continue;
    const w = Math.ceil(measure(name)) + 5;
    const h = 14;
    if (w > width || h > height) continue;
    const across = w / 2 + 12;
    // Below as usual, above, or to one side. Slide names back in at the edge of the map.
    for (const [dx, dy] of [
      [0, 18],
      [0, -18],
      [across, 0],
      [-across, 0],
      [across, 18],
      [-across, 18],
      [across, -18],
      [-across, -18],
    ]) {
      const cx = Math.max(w / 2, Math.min(width - w / 2, x + dx));
      const cy = Math.max(h / 2, Math.min(height - h / 2, y + dy));
      if (used.some(b => Math.abs(b.x - cx) * 2 < w + b.w && Math.abs(b.y - cy) * 2 < h + b.h)) continue;
      const tag = { x: cx, y: cy, w, h, text: name };
      used.push(tag);
      out.push(tag);
      break;
    }
  }
  return out;
}
