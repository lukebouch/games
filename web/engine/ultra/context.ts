// What Ultra's materials and passes can reach while they are made and drawn: the lights, and the map being played.
import type { Material, NodeMaterial, Object3D, PerspectiveCamera, Scene, TextureNode } from 'three/webgpu';
import type { Veil } from '../veil.ts';
import type { World } from '../world.ts';
import type { Lights } from './light.ts';

/** The field as Ultra draws it this frame. */
export type Frame = {
  scene: Scene;
  cam: PerspectiveCamera;
  night: boolean;
  dt: number;
  calm: boolean;
  /** Metres from the eye that the arrival shot keeps sharp, or 0. */
  focus: number;
};

/** The map, and what Ultra keeps for it. Made again for each map. */
export type Place = {
  w: World;
  night: boolean;
  /** Arena movers that cast moving shadows by day (scene.ts `cast`). */
  casters: Object3D[];
  /** Drawn only by Ultra: attached until WebGL takes over or the map closes. */
  objects: Object3D[];
  /**
   * Drawn by Ultra over the finished, anti-aliased field and added to it, so thin moving lines (rain) keep their
   * strength.
   * Nothing hides them but what they test themselves against `Ctx.depth`.
   */
  overlays: Object3D[];
  /** Called before each frame Ultra draws, and after it. */
  frame: ((f: Frame) => void)[];
  after: (() => void)[];
  /** Called when the map closes. */
  dispose: (() => void)[];
  /** Something in the air with no surface to it (../veil.ts), if the game has one. */
  veil?: Veil;
  /** Anything a module keeps for the map, by its own key. */
  keep: Map<string, unknown>;
  /** Lamplight on the field's finish by night (night.ts). */
  lamps?: import('./common.ts').LampGrid;
  /** Shade from the arena's moving parts by day, 1 in sunlight (movers.ts). Fragment stage, world space. */
  movingShade?: (p: import('three/webgpu').Node<'vec3'>) => import('three/webgpu').Node<'float'>;
  /** Northern lights over Alpine Pass by night (night.ts), added to the sky for a view direction. */
  aurora?: (dir: import('three/webgpu').Node<'vec3'>) => import('three/webgpu').Node<'vec3'>;
  /** Wet streets on a rainy night (night.ts): the field's finish calls it with the colour so far. */
  rain?: (
    col: import('three/webgpu').Node<'vec3'>,
    p: import('three/webgpu').Node<'vec3'>,
    uv: import('three/webgpu').Node<'vec2'>,
    n: import('three/webgpu').Node<'vec3'>,
    rim: import('three/webgpu').Node<'float'>,
    nearField: import('three/webgpu').Node<'float'>,
  ) => import('three/webgpu').Node<'vec3'>;
};

export type Ctx = {
  lights: Lights;
  place?: Place;
  /** The field's depth as drawn this frame, for overlays to hide behind. */
  depth: TextureNode;
};

/** Keeps `make()` for the rest of the map. */
export function kept<T>(place: Place, key: string, make: () => T): T {
  if (!place.keep.has(key)) place.keep.set(key, make());
  return place.keep.get(key) as T;
}

/** What a WebGL material is, for Ultra. Set on `material.userData.ultra`. */
export type Recipe = { kind: string; [key: string]: unknown };
/** Makes Ultra's twin of a WebGL material from its recipe. */
export type Maker = (m: Material, r: Recipe, ctx: Ctx) => NodeMaterial;
