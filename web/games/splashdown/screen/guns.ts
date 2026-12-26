// Any gun as it is drawn in someone's hands, lying about and in the slots.
import type { Rig } from '../../../kit/three/rig.ts';
import type { Model } from '../arms/held.ts';
import { ODD_MODELS } from '../arms/models.ts';
import { SOAKERS } from '../arms/soakers.ts';
import { specOf, type Gun } from '../fight/numbers.ts';

/** The most boxes there may be in both hands at once. */
export const HAND_BOXES = 160;
const MODELS: Partial<Record<Gun, Model>> = { ...SOAKERS, ...ODD_MODELS };

/** `ammo` is what is left in it, or full without. `kick` is 0 to 1, just fired. */
export function gunModel(r: Rig, gun: Gun, c: string, ammo: number = specOf(gun).hopper, kick = 0) {
  MODELS[gun]?.(r, c, ammo / specOf(gun).hopper, ammo, kick);
}
