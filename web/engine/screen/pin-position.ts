// Where a call fits on the field. The tag may slide inward a little so
// the arrow can still point out past the edge without covering a thumb.
import { clamp } from '../../kit/math.ts';

/** Half of the tag's maximum width (ping.css). */
const TAG = 65;

export function pinOnScreen(x: number, y: number, w: number, h: number, touch: boolean) {
  const sideways = touch && h <= 440 && w > h;
  const upright = touch && !sideways && w <= 646;
  // On a phone held on its side the buttons rise either side of the sight.
  // Upright, the inventory sits above them across the whole width.
  const bank = sideways ? Math.min(w / 3, w <= 540 ? 164 : 228) : 0;
  const pad = Math.min(w / 3, Math.max(70, bank));
  const top = upright ? 162 : sideways ? 126 : 116;
  const bottom = upright ? Math.min(250, h * 0.46) : Math.min(86, h * 0.27);
  const sx = clamp(x, pad, w - pad);
  const sy = clamp(y, Math.min(top, h * (sideways ? 0.55 : 0.38)), h - bottom);
  const inside = Math.min(w / 2, bank + TAG);
  const shift = clamp(sx, inside, w - inside) - sx;
  return { sx, sy, shift };
}
