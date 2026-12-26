// What can be seen in the dark. Robots go by it on the server, and browsers for whose names may show.
import * as G from './rules.ts';
import * as K from './protocol.ts';
import { isGun } from './physics.ts';
import type { Lamp } from '../../engine/lamps.ts';

/**
 * What a control's lights show of it in PlayerView.f: the flashlight, and the light on their gun while they look down
 * it. Both may be on. The Sniper has no light: its scope sees in the dark.
 */
export const shineOf = (b: number) =>
  (b & K.LIGHT ? K.SHINING | K.glare(K.brightOf({ b })) : 0) |
  (b & K.GUN_LIGHT && b & K.ZOOM && hasLight(K.itemOf({ b })) ? K.GUNLIT | K.gunGlare(K.gunBrightOf({ b })) : 0);
/** Whether a gun has a light on it. */
export const hasLight = (item: G.Item) => isGun(item) && item !== G.SNIPER;
/**
 * Dim lights are broad and soft, and bright ones narrow to a hot spot that reaches further. A gun's light is narrower
 * than a flashlight.
 */
export function lampOf(level: number, gun: G.Gun | null): Lamp {
  const t = level / (G.LEVELS - 1);
  const wide = gun === null ? 1 : 0.5;
  return {
    angle: G.BEAM * wide * (1.25 - 0.6 * t),
    far: G.BEAM_FAR * (0.6 + 0.7 * t) * (gun === null ? 1 : 1.2),
    power: 7 * (0.35 + 1.3 * t) * (gun === null ? 1 : 1.25),
    soft: 0.95 - 0.6 * t,
  };
}
/** The lights shown in PlayerView.f that are on: the flashlight first. */
export const lampsIn = (f: number): Lamp[] => [
  ...(f & K.SHINING ? [lampOf(K.glareOf(f), null)] : []),
  ...(f & K.GUNLIT ? [lampOf(K.gunGlareOf(f), K.gunOf(f))] : []),
];
/** Whether a control is looking through the thermal binoculars. */
export const peering = (b: number) => !!(b & K.ZOOM) && K.itemOf({ b }) === G.THERMAL;
