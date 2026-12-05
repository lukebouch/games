// A level as a file: a list of pieces and where they stand. Anything that writes these must keep to `Level`.
import { Kit, SUNNY, type KitOptions } from './kit.ts';
import { pieceOf, type Piece } from './pieces/index.ts';
import { PLACES, type Surroundings } from './surroundings.ts';
import type { World } from './world.ts';
import type { Crowds } from './rules.ts';

export type Placed = {
  piece: string; x: number; z: number;
  /** How far above the ground under its middle it stands, or hangs: the piece's own height if left out, which for most is on the ground. Below 0 is sunk into it, as whatever stands underground is. The land moving carries it along. */
  y?: number;
  /** Quarter turns clockwise, as seen from above. */
  turn?: number;
  /** Fields that aren't as the piece has them. */
  set?: Record<string, unknown>;
};
export type Level = {
  name: string; w: number; d: number;
  ground?: string[]; soil?: string; lining?: string;
  palette?: Record<string, string>;
  /** What lies beyond the fence, for looks, and the light over it. A flat meadow if left out. */
  surroundings?: Surroundings;
  /** How many players, robots included, the map wants for each robots setting. Robots fill up to it, and give their places to people. */
  robots?: Crowds;
  pieces: Placed[];
};

/** A level's own settings, as its Kit takes them. */
export function kitOptions({ name, w, d, ground, soil, lining, palette, surroundings }: Level): KitOptions {
  const land = surroundings && Object.hasOwn(PLACES, surroundings) ? surroundings : undefined;
  return { name, w, d, ground: ground as [string, string] | undefined, soil, lining, land, palette: { ...SUNNY, ...(land && PLACES[land].palette), ...palette } };
}
/** How high a piece stands as it is put down: `y` above the ground under its middle, as the ground is by then. Landforms make that ground, so they are at 0. Rounded, so 1.6 above 1.3 is 2.9. */
export const standing = (k: Kit, p: Placed, q: Piece) => (q.phase === 0 ? 0 : Math.round((k.surface(p.x, p.z) + (p.y ?? q.y)) * 1e6) / 1e6);
/** Builds a level. */
export function buildLevel(l: Level): World {
  const k = new Kit(kitOptions(l));
  const all = l.pieces.map(p => ({ p, q: pieceOf(p.piece) })).sort((a, b) => a.q.phase - b.q.phase);
  for (const { p, q } of all) k.placed(p.x, standing(k, p, q), p.z, p.turn ?? 0, () => q.build(k, p.set));
  return k.done();
}
