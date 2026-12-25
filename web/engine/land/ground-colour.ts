import { rgb } from '../../kit/three/color.ts';
import { C, GRASS } from '../kit.ts';

/**
 * One flat green for all the field's grass, hills too: a map's checks and its hills' paler greens are all one colour.
 * Keep its original colours for merging solid boxes.
 */
const grasses = new Map<string, string>();
for (const pair of GRASS) {
  for (const c of pair) grasses.set(c, C.grass);
}
export function groundColour(c: string, ground: readonly [string, string]) {
  return rgb(grasses.get(c) ?? (c === ground[1] ? ground[0] : c));
}
