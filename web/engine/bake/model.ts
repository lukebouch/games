// What a bake makes of a map: meshes ready for the graphics card.
import type { Vista } from '../land/vista.ts';
import type { Mechanism } from '../world.ts';

/** World-space pivot and local axis of a moving decoration. */
export type Motion =
  | Mechanism
  | ({ x: number; y: number; z: number; yaw: number } & (
      | { kind: 'sails' | 'boat' | 'balloon' }
      | { kind: 'car'; lane: number }
      | { kind: 'freight'; l: number }
    ));
/**
 * Ready for the graphics card. Light is red, green, blue from lamps (halved) and then daylight, 0 to 255. `bounce`, on
 * the map itself, is red, green, blue of sunlight off what is near (halved).
 */
export type Baked = {
  pos: Float32Array;
  nor: Int8Array;
  col: Uint16Array;
  light: Uint8Array;
  bounce?: Uint8Array;
  idx: Uint32Array;
};
export type Moving = Baked & { motion: Motion };
/**
 * Flat ground tops merged across equal-height plateaus, coloured per metre from `data` (sRGB RGBA, `w` by `d`) and lit
 * smoothly from `(w+1)` by `(d+1)` bilinear textures.
 */
export type GroundTex = {
  w: number;
  d: number;
  data: Uint8Array;
  lightData: Uint8Array;
  bounceData: Uint8Array;
  mesh: Baked;
};
/**
 * A map and the country round it. `detailNear` and `detailMid` hold small decorative boxes for distance culling during
 * play.
 */
export type Scene = Baked & {
  wheels: Moving[];
  vista: Vista;
  ground?: GroundTex;
  detailNear?: Baked;
  detailMid?: Baked;
};
