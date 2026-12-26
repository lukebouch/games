// The old wood that things to come across on the island are built of.
import type { Kit } from '../../../../engine/kit.ts';

export const TAU = Math.PI * 2;
export const IRON = '#3f4654';
export const WEATHER = ['#a08a6c', '#8f7a5e', '#b39c7b', '#a59074'];
/** Down to the ground, or the bed of the water, under somewhere. */
export const leg = (k: Kit, x: number, z: number, top: number, t = 0.28, c = WEATHER[1]) => {
  const g = Math.min(top - 0.3, k.surface(x, z)) - 0.4;
  k.off(t, top - g, t, c, x, g, z);
};
