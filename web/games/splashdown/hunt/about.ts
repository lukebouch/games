// How things about a hunt are seen and heard from where the camera is.
import type { Sound } from '../../../engine/sounds.ts';
import type { Stage } from '../parts.ts';
import { EARTH, sandy, snowy, type Soil } from './models.ts';

/** From where the places that sounds come from no longer carry (arena.ts), in metres. */
const EARS = 44;
/** Closer than these, in metres, a thing is drawn with all that is small on it, and with most of it. */
const NEAR = 14;
const SOME = 34;
/** How much of what is small on it is left out of something that far off: none, some or all. */
export const roughness = (d: number) => {
  if (d < NEAR) return 0;
  return d < SOME ? 1 : 2;
};

export class About {
  private readonly stage: Stage;
  constructor(stage: Stage) {
    this.stage = stage;
  }
  /** How far off a place is, in metres. */
  far(x: number, y: number, z: number) {
    const eye = this.stage.field.cam.position;
    return Math.hypot(x - eye.x, y - eye.y, z - eye.z);
  }
  /** What light falls just over a place. */
  lightAt(x: number, y: number, z: number) {
    const light = new Float32Array(4);
    this.stage.field.light(x, y + 0.8, z, light);
    return light;
  }
  /**
   * Sounds at a place, and from further off than those are heard, in the ear nearer to it and fainter the further it
   * is.
   */
  sound(sound: Sound, x: number, y: number, z: number, loud: number, carry = EARS) {
    const d = this.far(x, y, z);
    if (d < EARS) {
      this.stage.sound(sound, x, y, z, loud);
      return;
    }
    if (d >= carry) return;
    const { position: eye, matrixWorld } = this.stage.field.cam;
    const right = matrixWorld.elements;
    const side = ((x - eye.x) * right[0] + (z - eye.z) * right[2]) / d;
    this.stage.tell(sound, side * 0.7, (0.5 * loud * (carry - d)) / (carry - EARS));
  }
  /**
   * Loose ground is its own colour all the way down. What it is goes by what grows there, as every season has colours
   * of its own.
   */
  soilAt(x: number, z: number): Soil {
    const w = this.stage.world();
    if (!w) return EARTH;
    const cap = w.terrain.cap[Math.floor(z + w.d / 2) * w.w + Math.floor(x + w.w / 2)];
    const grown = w.undergrowth?.[cap];
    if (grown === 'snow') return snowy(cap);
    return grown === 'sand' || grown === 'desert' ? sandy(cap) : EARTH;
  }
}
