// How the field is looked at, and the uniforms that every one of its materials shares.
import { Color, type DataTexture, Vector3, Vector4 } from 'three';

/** How the field is looked at: with bare eyes, through the sniper's scope at night, or through binoculars. */
export const EYES = 0;
export const SCOPE = 1;
export const THERMAL = 2;
export type Vision = typeof EYES | typeof SCOPE | typeof THERMAL;
/** In place of light, for what is warm. Only the binoculars know what to do with it. */
export const HOT = [9, 9, 9, 1] as const;
/** Shared by every material. `lamps` is how bright lamplight is. `shadowMode` selects off, Medium or High. */
export const seen = {
  // Custom field shaders mix fog before converting to the display space.
  // Three's fogColor is already encoded when drawing straight to the canvas.
  air: { value: new Color() },
  aurora: { value: new Vector3() },
  finish: { value: 1 },
  eye: { value: new Vector3() },
  weatherMap: { value: null as DataTexture | null },
  castSpots: { value: 0 },
  ownSpot: { value: 0 },
  drift: { value: 0 },
  breeze: { value: 1 },
  glow: { value: 0 },
  detail: { value: 0 },
  shadowMode: { value: 1 },
  sunColour: { value: new Color() },
  // Two metres towards the sun, in the orthographic shadow map's depth units.
  lift: { value: 0 },
  sun: { value: new Vector3() },
  deep: { value: new Color() },
  shallow: { value: new Color() },
  // The sky's own colours and the weather (heavens.ts).
  /**
   * Whether the sky fades into plain air under the horizon, as the sea does: 1 where the world has a sky of its own and
   * may be looked down on from high up.
   */
  sunk: { value: 0 },
  /** The colour of sunlight in the air, between the trees. */
  shaft: { value: new Color() },
  warm: { value: new Vector4() },
  dusk: { value: new Vector4() },
  ridge: { value: new Color() },
  shade: { value: new Color() },
  cream: { value: new Color() },
  weather: { value: new Vector4(0, 1, 1, 1) },
  bank: { value: new Vector4(0, 0, 1, 0) },
  vision: { value: EYES as number },
  lamps: { value: 1 },
  grain: { value: 0 },
  grainy: { value: 0 },
  mist: { value: 0 },
  day: { value: true },
  /** How far off the open sea is lost in the haze, where there is anything beyond it (far/). */
  clear: { value: 1000 },
  /** Whether the light in the sky is a moon's. */
  moon: { value: false },
};
