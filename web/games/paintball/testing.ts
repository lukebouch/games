// What the tests of maps and scenery share.
import { faults as faultsWith } from '../../engine/faults.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { catalogue } from './pieces/index.ts';

/** Runs work that is cut into slices, such as a bake, straight through to its result. */
export function finish<T>(work: Generator<unknown, T>): T {
  let slice = work.next();
  while (!slice.done) slice = work.next();
  return slice.value;
}

export const mapNamed = (name: string) => MAPS.find(m => m.name === name)!;
export const worldNamed = (name: string) => worldOf(MAPS.findIndex(m => m.name === name));

/** What is wrong with a level that uses Paintball's pieces. */
export const faults = (level: Parameters<typeof faultsWith>[0]) => faultsWith(level, catalogue);
