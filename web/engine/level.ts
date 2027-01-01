// A level file describes the playing field and the scenery beyond its fence.
import { finish } from '../kit/steps.ts';
import { Kit, SUNNY, type KitOptions } from './kit.ts';
import type { Catalogue, Piece } from './pieces/piece.ts';
import type { Surroundings } from './surroundings.ts';
import type { Palette, Part, World } from './world.ts';

/** How many players, robots included, a map wants for each robots setting. */
export type Crowds = Record<'few' | 'normal' | 'lots', number>;
export type Placed = {
  piece: string;
  x: number;
  z: number;
  /**
   * How far above the ground under its middle it stands, or hangs: the piece's own height if left out, which for most
   * is on the ground. Below 0 is sunk into it, as whatever stands underground is. The land moving carries it along.
   */
  y?: number;
  /** Quarter turns clockwise, as seen from above. */
  turn?: number;
  /** Fields that aren't as the piece has them. */
  set?: Record<string, unknown>;
};
export type Level = {
  name: string;
  w: number;
  d: number;
  ground?: string[];
  soil?: string;
  lining?: string;
  /**
   * The colour of the top of the ground's sides in the open, the soil showing only below it. Soil all the way up if
   * left out.
   */
  turf?: string;
  palette?: Partial<Palette>;
  /** What lies beyond the fence, for looks only. A flat meadow if left out. */
  surroundings?: Surroundings;
  /**
   * How many players, robots included, the map wants for each robots setting. Robots fill up to it, and give their
   * places to people.
   */
  robots?: Crowds;
  /**
   * Where Elimination's ring may finish besides somewhere random: half the matches pick one of these, each as likely,
   * and the rest finish as on any map. Each needs room to stand.
   */
  ringEnds?: { x: number; z: number }[];
  /** Walls can't be climbed by jumping at them, only ladders. */
  sheer?: boolean;
  /**
   * What grows on the ground, by its colour, with '' for the map's own grass: one of the habitats in undergrowth.ts.
   * For looks only.
   */
  undergrowth?: Record<string, string>;
  /** Its sea goes down to its bed, to swim and dive in, where on every other map water is only ever waded. */
  deep?: boolean;
  pieces: Placed[];
};

/** A level's own settings, as its Kit takes them. */
export function kitOptions({
  name,
  w,
  d,
  ground,
  soil,
  turf,
  lining,
  palette,
  surroundings: land,
  undergrowth,
  deep,
}: Level): KitOptions {
  return {
    name,
    w,
    d,
    ground: ground as [string, string] | undefined,
    soil,
    ...(turf ? { turf } : {}),
    lining,
    land,
    ...(undergrowth ? { undergrowth } : {}),
    ...(deep ? { deep } : {}),
    palette: { ...SUNNY, ...palette },
  };
}
/**
 * How high a piece stands as it is put down: `y` above the ground under its middle, as the ground is by then. Landforms
 * make that ground, so they are at 0. Rounded, so 1.6 above 1.3 is 2.9.
 */
export const standing = (k: Kit, placed: Placed, piece: Piece) =>
  piece.phase === 0 ? 0 : Math.round((k.surface(placed.x, placed.z) + (placed.y ?? piece.y)) * 1e6) / 1e6;
/** Whether a look that draws nature another way is told which boxes a piece is made of. */
const isNature = (piece: Piece) => piece.group === 'Nature and rock' || piece.id === 'treehouse';
/** Builds a level out of a game's own pieces. */
export const buildLevel = (l: Level, pieces: Catalogue): World => finish(levelInSteps(l, pieces));
/** The same, a piece at a time. */
export function* levelInSteps(l: Level, pieces: Catalogue): Generator<void, World> {
  const k = new Kit(kitOptions(l));
  const inOrder = l.pieces
    .map(placed => ({ placed, piece: pieces.of(placed.piece) }))
    .sort((a, b) => a.piece.phase - b.piece.phase);
  for (const { placed, piece } of inOrder) {
    const { x, z, turn = 0, set } = placed;
    const y = standing(k, placed, piece);
    const from = k.boxes.length;
    yield* k.placedInSteps(x, y, z, turn, () => piece.steps(k, set));
    yield;
    if (!isNature(piece) || k.boxes.length === from) continue;
    const usual = Object.entries(piece.fields).map(([name, field]) => [name, field.is]);
    const part: Part = {
      piece: placed.piece,
      x,
      y,
      z,
      turn: ((turn % 4) + 4) % 4,
      set: { ...Object.fromEntries(usual), ...set },
    };
    for (let i = from; i < k.boxes.length; i++) k.boxes[i].part = part;
  }
  const w = yield* k.doneInSteps();
  if (l.ringEnds?.length) w.ringEnds = l.ringEnds.map(({ x, z }) => ({ x, z }));
  if (l.sheer) w.sheer = true;
  return w;
}
