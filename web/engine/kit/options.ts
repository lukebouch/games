// What can be said about the bigger things a kit builds.
import type { Surroundings } from '../surroundings.ts';
import type { Palette } from '../world.ts';
import type { Opening, RailGap, Side } from './shapes.ts';

export type DigOptions = { depth?: number; c?: string };
export type TunnelOptions = DigOptions & {
  /** Width, an even number. */
  w?: number;
  /**
   * Whether each end has steps up to the surface. An end without simply stops, or opens into whatever else is dug
   * there.
   */
  ends?: [boolean | 0 | 1, boolean | 0 | 1];
  /** Stretches along it open to the sky. */
  gaps?: [from: number, to: number][];
  beams?: boolean;
  lamps?: boolean;
  /** The height of the ground over it if it isn't to be what was there, and the lining's colour. */
  top?: number;
  lining?: string;
};
export type RoomOptions = DigOptions & { top?: number; lining?: string; lamp?: boolean };
export type HouseOptions = {
  y?: number;
  /** Storeys, each 3 high. */
  fl?: number;
  c?: string;
  rc?: string;
  /** flat is a deck with a parapet, reached by stairs inside unless noHatch. none leaves the top open. */
  r?: 'gable' | 'flat' | 'none';
  n?: Opening[];
  s?: Opening[];
  e?: Opening[];
  w?: Opening[];
  /** Openings of the storeys above. By default, windows above whatever is below. */
  up?: Partial<Record<Side, Opening[]>>;
  /** Which wall the first stairs run along. Chosen for you if left out; those after alternate. */
  stair?: Side;
  noHatch?: boolean;
  /** Gaps in a flat roof's parapet, for outside stairs, bridges and ladders: middle along that side, and width. */
  gaps?: RailGap[];
  /** A crate in a corner. */
  inner?: boolean;
  floor?: string;
  /** A flat roof's colour, if not the floors', and how high its parapet is. Over 1.15 it can't be jumped onto. */
  deck?: string;
  parapet?: number;
};
export type KitOptions = {
  name: string;
  w: number;
  d: number;
  palette?: Palette;
  /** The two colours of the checkered ground. */
  ground?: [string, string];
  soil?: string;
  lining?: string;
  seed?: number;
  /**
   * The colour of the top of the ground's sides, in the open and not dug below the lie of the land: soil shows only
   * below it.
   */
  turf?: string;
  /** What lies beyond the fence. A flat meadow if left out. */
  land?: Surroundings;
  undergrowth?: Record<string, string>;
  /** Still water at the level of the sea beyond, `land.water`, is as deep as its bed, to swim and dive in. */
  deep?: boolean;
};
