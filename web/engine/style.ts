// Another way to draw the whole field, for a game that isn't to look as the engine draws by itself. Without one,
// nothing here changes how anything looks.
import type {
  Fog,
  Material,
  MeshLambertMaterial,
  Object3D,
  PerspectiveCamera,
  Scene,
  WebGLProgramParametersWithUniforms,
  WebGLRenderer,
} from 'three';
import type { Boxes } from '../kit/three/boxes.ts';
import type { Level } from '../kit/three/quality.ts';
import type { Baked, Scene as Shot } from './bake.ts';
import type { Sky } from './heavens.ts';
import type { Flow } from './sea.ts';
import type { Ripples } from './water.ts';
import type { World } from './world.ts';

/** What the field gives whoever draws its world. */
export type Set = {
  gl: WebGLRenderer;
  scene: Scene;
  cam: PerspectiveCamera;
  w: World;
  b: Shot;
  /** The field's own batches: everyone and all they carry, their hands, and the dark spots under things. */
  things: Boxes;
  hands: Boxes;
  shades: Boxes;
  /** Seconds that stand still for anyone who asked for less motion, or saves power. */
  drift: { readonly value: number };
  /** Rings on the water where something has touched it (water.ts). */
  ripples: Ripples;
  /** Every mesh the look adds that nobody under water can see goes in here too. */
  ashore: Object3D[];
};
export type Frame = {
  dt: number;
  level: Level;
  /** Low, or saving power. */
  low: boolean;
  /** They asked for less motion. */
  calm: boolean;
  /** The canvas in real pixels. */
  width: number;
  height: number;
  /** Whether the eye is under water. */
  under: boolean;
  /** Draws their own hands and gun over whatever has been drawn, if there are any to see. */
  hands?(): void;
  /** Whether a round thing is wholly out of the picture. */
  hidden(x: number, y: number, z: number, r: number): boolean;
};
/**
 * A world as this look draws it: the land and all that stands on it, the water and the sky. The field still draws
 * whatever moves.
 */
export type Drawn = {
  /** Yields how far it has got, 0 to 1. Puts what it builds into the scene. */
  build(): Generator<number, void>;
  /**
   * The sky and the air as they are now, for a day that changes, and the haze that the rest of the field is to fade
   * into.
   */
  skies(s: Sky, wash: number, fog: Fog): void;
  /**
   * What one match alone has standing on the map, in place of whatever it had before. `w` is the map with them on it.
   */
  guests(w: World, shots: readonly Shot[]): void;
  /** A game draws the open water at that height itself for as long as there is a flow. */
  moveWater(y: number, flow: Flow | null): void;
  /**
   * Before each frame is drawn: what is out of sight goes, and whatever is drawn apart, such as reflections, is drawn.
   */
  frame(f: Frame): void;
  /** Draws the scene to the canvas, in place of the field's own last pass. */
  show(f: Frame): void;
  dispose(): void;
};
export type Style = {
  /** Tells programs made for it from others. */
  key: string;
  /** Turns a material of the field that light falls on into this look's own. */
  lit(m: MeshLambertMaterial, s: WebGLProgramParametersWithUniforms): void;
  /**
   * Which face of a ride's moving part is drawn over which where two lie level, a number to each corner. It is the
   * attribute `up`, for a material of `lit` with STEPPED defined.
   */
  steps(part: Baked): Uint8Array;
  /** Has one of its materials know of deep water, where there is any (sea.ts). */
  sea(s: { uniforms: object; fragmentShader: string }): void;
  /** The line round whatever is added to a batch with an `edge`. */
  line(near: boolean): Material;
  /**
   * The wall round the ring in Elimination: a tube a metre across, as tall as it is, with its strength in `opacity`.
   */
  ring(): Material;
  world(set: Set): Drawn;
};
/** Said by the game before its Field is made, and taken back by the next Field. */
export const style: { now: Style | null } = { now: null };
