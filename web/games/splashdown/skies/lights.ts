// What is lit on the island when it is dark or dull: windows, and the lanterns that hang about it.
import { hash } from '../../../engine/kit.ts';
import type { Box, World } from '../../../engine/world.ts';
import { hue } from './colours.ts';
import { topAt } from './roofs.ts';

/** Glass: a thin upright sheet of pale or dark blue. */
function isGlass(b: Box): boolean {
  if (b.glow || b.axle) return false;
  const thin = Math.min(b.x1 - b.x0, b.z1 - b.z0);
  const wide = Math.max(b.x1 - b.x0, b.z1 - b.z0);
  const high = b.y1 - b.y0;
  if (thin > 0.16 || wide < 0.25 || wide > 2.4 || high < 0.45 || high > 2.8) return false;
  const { h, s } = hue(b.c);
  return h > 184 && h < 222 && s > 0.1 && s < 0.62;
}
/** Whether it is in a cave, whose walls are sheets as thin and as blue as any window. */
function inCave({ terrain: { w, d, h, lie } }: World, b: Box): boolean {
  const c = Math.floor((b.z0 + b.z1) / 2 + d / 2) * w + Math.floor((b.x0 + b.x1) / 2 + w / 2);
  return !!lie && lie[c] - h[c] > 1 && b.y1 < lie[c] + 0.6;
}
/**
 * The colour a box is lit in if it is a window with a light on, or null. The same windows are lit in every match on one
 * day, a house at a time more than one by one. `i` is the box's number, and `share` how many windows are lit, 0 to 1.
 */
export function litAs(w: World, b: Box, i: number, share: number): string | null {
  if (!share || !isGlass(b) || inCave(w, b)) return null;
  const x = (b.x0 + b.x1) / 2;
  const z = (b.z0 + b.z1) / 2;
  const house = hash(Math.floor(x / 7), Math.floor(z / 7), 421);
  if (0.45 * house + 0.55 * hash(i, 7, 422) >= share) return null;
  return hash(i, 3, 423) < 0.75 ? '#ffcf73' : '#ffb95a';
}

/**
 * Lanterns hang unlit in broad daylight. After dark rooms are bright enough, ceilings too, for their windows to show
 * from the street. `roof` is the highest thing over each metre (roofs), or null while it is light.
 */
export function lampsOf(w: World, roof: Float32Array | null): World['lamps'] {
  if (!roof) return w.lamps.filter(l => !l.night);
  return w.lamps.map(l =>
    topAt(w, roof, l.x, l.z) > l.y + 0.2 ? { ...l, y: l.y - 0.5, i: l.i * 5.5 } : { ...l, i: l.i * 1.45 },
  );
}
