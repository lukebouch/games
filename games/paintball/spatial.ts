// Sounds on the field, which walls dull and leaves don't: see kit/three/sound.ts.
import type { Spot } from '../../kit/proximity.ts';
import { acoustics as heard, nearPass, spatialAudio, type Clear, type Motion } from '../../kit/three/sound.ts';
import { throughLeaves } from './night.ts';
import type { World } from './world.ts';

export { nearPass, type Motion };
const clearIn = (w: World): Clear => (ear, at) => throughLeaves(w, ear.x, ear.y, ear.z, at.x, at.y, at.z);
export const acoustics = (w: World, ear: Spot, at: Spot, loud: number) => heard(clearIn(w), ear, at, loud);
export function arenaAudio(cam: Parameters<typeof spatialAudio>[0]) {
  const audio = spatialAudio(cam);
  return { ...audio, source: (w: World, at: Spot, loud: number, motion?: Motion) => audio.source(clearIn(w), at, loud, motion) };
}
