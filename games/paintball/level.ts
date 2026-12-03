// A level as a file: a list of pieces and where they stand. Anything that writes these must keep to `Level`.
import { Kit, SUNNY, type KitOptions } from './kit.ts';
import { pieceOf } from './pieces/index.ts';
import { PLACES, type Surroundings } from './surroundings.ts';
import type { World } from './world.ts';
import type { Crowds } from './rules.ts';

export type Placed = {
  piece: string; x: number; z: number;
  /** What it stands on, or where it hangs. On the ground there, or as far above it as the piece goes, if left out, so whatever stands underground needs one. */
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
/** Builds a level. */
export function buildLevel(l: Level): World {
  const k = new Kit(kitOptions(l));
  const all = l.pieces.map(p => ({ p, q: pieceOf(p.piece) })).sort((a, b) => a.q.phase - b.q.phase);
  for (const { p, q } of all) k.placed(p.x, p.y ?? (q.digs ? 0 : k.surface(p.x, p.z) + q.y), p.z, p.turn ?? 0, () => q.build(k, p.set));
  return k.done();
}
