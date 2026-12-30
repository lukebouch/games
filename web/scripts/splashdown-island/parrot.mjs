// Parrot Keys, southeast of Splashdown Island: a broken ring of islands round a lagoon. `make()` works out all of it,
// the same every time, and gives the level and the places on its map. Nothing is written.
// The ground is drawn in parrot/land.mjs from the coasts in parrot/plan.mjs, what stands on it is in parrot/sites.mjs,
// and parrot/build.mjs puts the two together.
import { build } from './parrot/build.mjs';

let made = null;
/** @returns {{ level: import('../../engine/level.ts').Level, places: object[], secrets: object[] }} */
export function make() {
  made ??= build();
  return structuredClone(made);
}
