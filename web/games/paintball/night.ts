// What can be seen in the dark. Robots go by it on the server, and browsers for whose names may show.
import type { Lamp } from '../../engine/lamps.ts';
import { isGun } from './physics.ts';
import {
  brightOf,
  glare,
  glareOf,
  GUN_LIGHT,
  gunBrightOf,
  gunGlare,
  gunGlareOf,
  GUNLIT,
  gunOf,
  itemOf,
  LIGHT,
  SHINING,
  ZOOM,
} from './protocol.ts';
import { BEAM, BEAM_FAR, type Gun, type Item, LEVELS, SNIPER, THERMAL } from './rules.ts';

/**
 * What a control's lights show of it in PlayerView.f: the flashlight, and the light on their gun while they look down
 * it. Both may be on. The Sniper has no light: its scope sees in the dark.
 */
export function shineOf(b: number) {
  const k = { b };
  const torch = b & LIGHT ? SHINING | glare(brightOf(k)) : 0;
  const down = b & GUN_LIGHT && b & ZOOM && hasLight(itemOf(k));
  return torch | (down ? GUNLIT | gunGlare(gunBrightOf(k)) : 0);
}
/** Whether a gun has a light on it. */
export const hasLight = (item: Item) => isGun(item) && item !== SNIPER;
/**
 * Dim lights are broad and soft, and bright ones narrow to a hot spot that reaches further. A gun's light is narrower
 * than a flashlight.
 */
export function lampOf(level: number, gun: Gun | null): Lamp {
  const t = level / (LEVELS - 1);
  const wide = gun === null ? 1 : 0.5;
  return {
    angle: BEAM * wide * (1.25 - 0.6 * t),
    far: BEAM_FAR * (0.6 + 0.7 * t) * (gun === null ? 1 : 1.2),
    power: 7 * (0.35 + 1.3 * t) * (gun === null ? 1 : 1.25),
    soft: 0.95 - 0.6 * t,
  };
}
/** The lights shown in PlayerView.f that are on: the flashlight first. */
export const lampsIn = (f: number): Lamp[] => [
  ...(f & SHINING ? [lampOf(glareOf(f), null)] : []),
  ...(f & GUNLIT ? [lampOf(gunGlareOf(f), gunOf(f))] : []),
];
/** Whether a control is looking through the thermal binoculars. */
export const peering = (b: number) => !!(b & ZOOM) && itemOf({ b }) === THERMAL;
