// What every Ultra material reads, as shader nodes over the values the rest of the game already keeps in `seen`.
// The WebGL materials and these share the same numbers, so nothing has to be copied across by hand.
import { Color, DataTexture, Vector3, type Node } from 'three/webgpu';
import { reference, texture, uniform } from 'three/tsl';
import { seen } from '../shading.ts';

/** Set once per frame by the view, from the field's own fog and state. */
export const state = {
  fogNear: 110,
  fogFar: 1050,
  fogColour: new Color(),
  /** 1 by day, 0 by night. */
  day: 1,
  mirroring: 0,
  /** The field's eye, for materials drawn with the hands' own camera. */
  eye: new Vector3(),
};

/** Colours are three's own, kept linear. Shaders take them as vec3. */
const colour = (o: { value: Color }) => reference('value', 'color', o) as unknown as Node<'vec3'>;

const blank = new DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
blank.needsUpdate = true;

export const u = {
  sun: reference('value', 'vec3', seen.sun),
  sunColour: colour(seen.sunColour),
  air: colour(seen.air),
  deep: colour(seen.deep),
  shallow: colour(seen.shallow),
  drift: reference('value', 'float', seen.drift),
  breeze: reference('value', 'float', seen.breeze),
  glow: reference('value', 'float', seen.glow),
  detail: reference('value', 'float', seen.detail),
  lamps: reference('value', 'float', seen.lamps),
  mist: reference('value', 'float', seen.mist),
  aurora: reference('value', 'vec3', seen.aurora),
  /** The sky's own colours, and the weather (heavens.ts Sky). */
  warm: reference('value', 'vec4', seen.warm),
  dusk: reference('value', 'vec4', seen.dusk),
  sunk: reference('value', 'float', seen.sunk),
  shaft: colour(seen.shaft),
  ridge: colour(seen.ridge),
  shade: colour(seen.shade),
  cream: colour(seen.cream),
  weather: reference('value', 'vec4', seen.weather),
  bank: reference('value', 'vec4', seen.bank),
  clear: reference('value', 'float', seen.clear),
  fogNear: reference('fogNear', 'float', state),
  fogFar: reference('fogFar', 'float', state),
  mainView: reference('mirroring', 'float', state).lessThan(0.5),
  day: reference('day', 'float', state),
  eye: reference('eye', 'vec3', state),
  /** Seamless cloud noise (weather.ts), red for the bank and green for its detail. */
  weatherMap: texture(blank),
  time: uniform(0),
};

/** Copies what isn't a plain value across: textures can come and go with the map. */
export function syncUniforms(fog: { near: number; far: number; color: Color } | null, night: boolean) {
  if (fog) {
    state.fogNear = fog.near;
    state.fogFar = fog.far;
    state.fogColour.copy(fog.color);
  }
  state.day = night ? 0 : 1;
  const w = seen.weatherMap.value;
  u.weatherMap.value = w ?? blank;
}
