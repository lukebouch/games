// A map as plain data, and fast questions about it (world/) for both the server and the browser. x is east, y up, z
// south.
import type { Decor } from './decor.ts';
import type { Heavens } from './heavens.ts';
import type { Surroundings } from './surroundings.ts';

export { groundAt, indexWorld, isLarge, lieAt, veilsOf } from './world/grid.ts';
export { ladderAt, liftAt, stopNear } from './world/climb.ts';
export { cast, segment, sees, veiled, type Hit } from './world/rays.ts';
export { overlaps, slide } from './world/solid.ts';
export { AFLOAT, airy, HIDDEN, MURK, murky, sunk, wadeDepth, waterAt, waterOnFace, watersAt } from './world/water.ts';
export { baseAt, crosses, inZone } from './world/zones.ts';

/** Pivot and radius of a decorative water wheel. */
export type Axle = { x: number; y: number; z: number; yaw: number; r: number };
export type TrackPoint = [x: number, y: number, z: number];
/** Samples at equal distances, with the time the lead car reaches each one. */
export type Track = { points: TrackPoint[]; times: number[]; step: number; coaster?: true; miniature?: true };
export type Mechanism =
  | ({ kind: 'wheel' } & Axle)
  | ({
      x: number;
      y: number;
      z: number;
      yaw: number;
      /** Lit by its own bulbs at night, as a fairground ride is. */
      lit?: true;
    } & (
      | { kind: 'ferris' }
      | { kind: 'clock'; /** Seconds for one clockwise turn of this hand. */ period: number }
      | { kind: 'gondola'; r: number; angle: number }
      | { kind: 'carousel'; bob: number }
      | {
          kind: 'train';
          track: Track;
          offset: number;
          chimney?: [forward: number, height: number];
          /** Stays upright, as a cable car hangs plumb from its rope, turning only to face along the track. */
          upright?: true;
        }
      | { kind: 'rock'; axis: 'up' | 'along' | 'across' | 'lift'; swing: number; rate: number; phase?: number }
    ));
export type Bounds = { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number };
/** An axis-aligned box. Unless flagged it stops players, balls and sight. */
export type Box = Bounds & {
  c: string;
  /** What lies on it, such as snow, as the colour of its top. For looks only. */
  top?: string;
  /** Original surface before cutting openings, shared by the remaining pieces. */
  panel?: Bounds;
  /** Only drawn: nothing touches it. */
  deco?: boolean;
  /** Stops players, but balls and sight go through. */
  see?: boolean;
  /**
   * Leaves and stalks to walk into and hide in: nothing touches them, but robots can't see far through them either.
   * Always decoration.
   */
  veil?: boolean;
  /** Not meant to be stood on (roofs, treetops, wall tops), so nav doesn't mind if nobody can get there. */
  off?: boolean;
  /** Not drawn. */
  hide?: boolean;
  /** Drawn at full brightness. */
  glow?: boolean;
  /** Visual details only. A wheel's moving parts share one axle. */
  axle?: Mechanism;
  /** Wind response from 0 (fixed) to 1, uniform or varying from the bottom edge to the top. */
  breeze?: number | readonly [bottom: number, top: number];
  /**
   * `petals` sheds blossom from beneath the box by day and keeps a few fireflies by night. `snow` keeps a few flakes
   * drifting down through it, day and night. `bell` chimes and sparkles the first time a player walks up to it in a
   * match.
   */
  emit?:
    | 'smoke'
    | 'embers'
    | 'leaves'
    | 'petals'
    | 'show'
    | 'spray'
    | 'tumbleweed'
    | 'meteors'
    | 'bell'
    | 'snow'
    | 'pigeons'
    | 'macaws'
    | 'gulls'
    | 'auction'
    | 'citrus'
    | 'blossom'
    | 'windup'
    | 'sweep';
  /** A perch and just the solids which shake it when hit share this id. */
  roost?: number;
  /**
   * What it sounds like (ambience.ts). A `bell`, `cowbell` or `alphorn` sounds, and a `quack` quacks, when paint lands
   * on it, unlike `emit: 'bell'`, which chimes once when walked up to.
   */
  voice?:
    | 'bell'
    | 'quack'
    | 'piano'
    | 'lute'
    | 'creak'
    | 'baa'
    | 'wind'
    | 'coyote'
    | 'whistle'
    | 'cowbell'
    | 'alphorn'
    | 'marmot'
    | 'herd'
    | 'eagle'
    | 'owl'
    | 'falls';
  /** Which note of the map's scale a voice that has a pitch sounds, counted up from its root. */
  note?: number;
  /** Decoration turns about its centre in Z, Y, X order. A quarter turn of the piece swaps X and Z. */
  rx?: number;
  ry?: number;
  rz?: number;
  xFirst?: boolean;
  /**
   * The plant or rock it is a part of, shared by all its boxes, for a look that draws those another way. Nothing else
   * minds it.
   */
  part?: Part;
  /**
   * There to be walked on and to stop paint. A look that draws smooth shapes draws a `form` in its place, and any other
   * draws it.
   */
  rough?: boolean;
  /**
   * What such a look draws, in metres about the middle of the bottom of this box, which is how much room that takes and
   * is never drawn itself.
   */
  form?: Form;
};
/** A shape a look draws whole: its name, and how many quarters it has been turned, clockwise from above. */
export type Form = { readonly name: string; readonly turn: number };
/** A piece of nature as a level has it, and where it stands. */
export type Part = {
  readonly piece: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly turn: number;
  /** All its fields. */
  readonly set: Readonly<Record<string, unknown>>;
};
/**
 * Columns one metre square, row by row from the northwest corner: index (z + d/2) * w + (x + w/2). The cap is the top
 * CAP metres.
 */
export type Terrain = {
  w: number;
  d: number;
  h: Float64Array;
  cap: string[];
  soil: string[];
  /**
   * On a map that asks for it, the colour of the top TURF of each column's sides, or '' where it is soil all the way
   * up.
   */
  turf?: string[];
  /** How the land lay before anything was dug, on a map with hills. Without it that is flat at 0. */
  lie?: Float64Array;
};
/** Soil is drawn from the cap down to BEDROCK. */
export const CAP = 0.35;
export const BEDROCK = -8;
/** How far down a column's side its turf goes, so that half-metre terraces are green all the way down. */
export const TURF = 0.6;
/**
 * The space you climb in: just in front of the rungs, which face along (nx, nz). Walk at them to climb. `y1` is the top
 * floor.
 */
export type Ladder = { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; nx: number; nz: number };
/**
 * An elevator: a shaft with nothing in it between floors. Anyone whose middle is in it floats: up while jumping, down
 * while crouching, and otherwise to the nearest of its stops, where they stand as on a floor. Stops are the floors it
 * serves, lowest first.
 */
export type Lift = { x0: number; z0: number; x1: number; z1: number; stops: number[] };
/**
 * Mean surface height. A channel also has a downstream axis and the sideways offset of its centre from the rounded bed.
 */
export type Water = {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  y: number;
  flow?: [dx: number, dz: number, offset: number];
  /**
   * It goes all the way down to its bed, to swim and dive in, but for the world's `airs`. Other water is only as deep
   * as a wade, and anything well below it is dry.
   */
  deep?: true;
};
/**
 * Somewhere a game on this engine has something of its own: a boat, a chest, one end of a zip line. The engine only
 * carries it. `to` is where it leads, in the same metres.
 */
export type Mark = {
  kind: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  to?: [x: number, y: number, z: number];
  /** Which of its kind: a colour, a size, a look. */
  is?: string;
  n?: number;
};
/** `night` is a lantern, lit only then. */
export type Lamp = {
  x: number;
  y: number;
  z: number;
  i: number;
  night?: boolean;
  /** What its glow in the air is coloured, if not as a lamp's. */
  halo?: string;
};
/** The foot of a pole. The browser draws them. `hill` takes the holder's colour, the rest wear `c`. */
export type Flag = { x: number; y: number; z: number; c: string; hill?: boolean };
/** A rectangle on the floor at y: feet within it and from 0.5 below to `h` above count. */
export type Zone = { x: number; y: number; z: number; w: number; d: number; h: number };
/** Somewhere to come in, and the way to look. */
export type Place = { x: number; y: number; z: number; yaw: number };
/** Side 0 is red's, 1 is blue's. */
export type Spawn = Place & { side: 0 | 1 };
/** Where a side's flag stands. */
export type Stand = { x: number; y: number; z: number; side: 0 | 1 };
/**
 * A side's spawn building, as the middle of its walls. Only they may go in, and no paint gets in or out. Without teams
 * it is open to all, and nobody starts there.
 */
export type Base = { side: 0 | 1; x0: number; z0: number; x1: number; z1: number; y0: number; y1: number };
export type Palette = {
  sky: string;
  fog: string;
  ground: string;
  sun: string;
  hemiSky: string;
  hemiGround: string;
  azimuth: number;
  elevation: number;
  deep: string;
  shallow: string;
  /** How many times its usual size the sun, and the moon, is drawn. */
  disc?: number;
};
/**
 * Beyond the fence, for looks: the level's surroundings (land.ts), or if there is none, trees of scale k on a flat
 * meadow, and clouds.
 */
export type Backdrop = {
  trees: { x: number; z: number; k: number }[];
  clouds: { x: number; y: number; z: number; k: number }[];
  land?: Surroundings;
  ground: readonly [string, string];
};
export type WorldData = {
  name: string;
  w: number;
  d: number;
  terrain: Terrain;
  boxes: Box[];
  ladders: Ladder[];
  /** Left out where there are none. */
  lifts?: Lift[];
  water: Water[];
  lamps: Lamp[];
  flags: Flag[];
  zone: Zone;
  spawns: Spawn[];
  /** Where everyone comes in without teams: all over the map, outdoors. */
  scattered: Place[];
  bases: Base[];
  stands: Stand[];
  palette: Palette;
  backdrop: Backdrop;
  /** What grows on each colour of ground, for looks only (undergrowth.ts). Left out on maps with bare ground. */
  undergrowth?: Readonly<Record<string, string>>;
  /** How high the sky goes, as far as the ring's wall reaches. */
  ceiling: number;
  /** Rooms full of air under deep water. */
  airs?: Bounds[];
  marks?: Mark[];
  /** A sky, and an hour and a season, other than the ordinary (heavens.ts). For looks only. */
  heavens?: Heavens;
  /** What lives and moves about on this map alone. For looks only. */
  decor?: Decor;
  /** Where the level says Elimination's ring may finish, besides somewhere random. Left out on most maps. */
  ringEnds?: { x: number; z: number }[];
  /** Walls can't be climbed, only ladders. Left out on most maps. */
  sheer?: true;
};
/** Boxes by the one metre column they touch, by their numbers: ids[start[c]] to ids[start[c + 1] - 1]. */
export type ByColumn = { start: Int32Array; ids: Int32Array };
/** All but decoration. `b` holds x0 y0 z0 x1 y1 z1 for every box, decoration too. */
type Grid = ByColumn & { b: Float64Array; see: Uint8Array };
export type Car = Extract<Mechanism, { kind: 'train' }>;
/**
 * Something round that stands there for one match without being among the boxes, as whatever game put it there keeps
 * people out of it in its own way: its middle, how wide it is, and from how low to how high.
 */
export type Post = { x: number; z: number; r: number; y0: number; y1: number };
export type Floor = Bounds & { slick?: number };
export type World = WorldData & {
  /** Ground reserved for objects drawn during play, where grass and flowers must not grow through them. */
  mown?: readonly (readonly [x: number, y: number, z: number, radius: number])[];
  /**
   * For one match with more on the map than the map has: the map's own world, whose boxes and ladders come first in
   * this one's.
   */
  under?: World;
  /** For robots to go round, along with whatever else is only there for that match. */
  posts?: readonly Post[];
  coaster?: Car[];
  /** Only the deep water, where there is any. */
  deeps?: Water[];
  /**
   * How high the deep water stands at a spot while a game has it on the move: null where it is dry, and undefined where
   * it lies as ever. For balls, eyes and ears, and not for how people move, which must come out the same on the server
   * and in browsers.
   */
  surge?: (x: number, z: number) => number | null | undefined;
  /**
   * The height of each square metre of ground as it stands now, in place of the terrain's own, where a game lays
   * something on it that is ground while it lies there.
   */
  high?: Float64Array;
  /** Changes the speed of a ball where it is, for a game with wind to bend its way. */
  gale?: (b: { x: number; y: number; z: number; vx: number; vy: number; vz: number }) => void;
  /**
   * Laid for that match over ground there is a way across, so that robots go over them instead (nav/guide.ts
   * builtOver), and how much of the usual grip each gives, if not all of it.
   */
  floors?: readonly Floor[];
  grid: Grid;
  /** Only the boxes to hide in. */
  veils?: ByColumn;
  sun: readonly [number, number, number];
};
