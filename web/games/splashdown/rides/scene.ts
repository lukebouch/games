// What every ride is drawn with: the camera, the match's clock, and ways to be heard and to be seen from far off.
import type { Boxes, Light } from '../../../kit/three/boxes.ts';
import { forDevice } from '../../../kit/input/device.ts';
import type { Sound } from '../../../engine/sounds.ts';
import type { Spot, Stage } from '../parts.ts';

/** Out in the sun. */
export const DAY: Light = [0, 0, 0, 1];
/** The colour of what zip lines and cable cars hang from. */
export const ROPE = '#39414f';
/** Whatever is within this many metres sounds from where it is, however far it carries. */
const CLOSE = 26;
/** Whatever carries no further than this always does. */
const NEARBY = 46;

export type Heard = {
  loud?: number;
  /** How far off it is heard, in metres. */ reach?: number;
  /** Where it has got to, if it moves. */ follow?: () => Spot;
};

export class Scene {
  /** Seconds, which only go on. */
  time = 0;
  /** The match's tick as this browser draws it, and below 0 until there is one. */
  clock = -1;
  readonly stage: Stage;
  /** How large a pixel is a metre from the camera, in metres. */
  private pixel = 0.001;
  constructor(stage: Stage) {
    this.stage = stage;
  }
  get cam() {
    return this.stage.field.cam;
  }
  /** Before anything is drawn. */
  begin(dt: number) {
    this.time += dt;
    this.pixel = (2 * Math.tan((this.cam.fov * Math.PI) / 360)) / innerHeight;
  }
  /** How far off a place is, in metres. */
  far(x: number, y: number, z: number) {
    const eye = this.cam.position;
    return Math.hypot(x - eye.x, y - eye.y, z - eye.z);
  }
  /** How large something `far` metres off has to be to be `pixels` wide in the picture. */
  sized(far: number, pixels: number) {
    return far * this.pixel * pixels;
  }
  lightAt(x: number, y: number, z: number) {
    const light = new Float32Array(4);
    this.stage.field.light(x, y, z, light);
    return light;
  }
  /** Plays a sound at a place, or if it is too far off for that, faint and from its side. */
  hear(sound: Sound, { x, y, z }: Spot, { loud = 1, reach = 40, follow }: Heard = {}) {
    const d = this.far(x, y, z);
    if (d > reach) return;
    if (d < CLOSE || reach <= NEARBY) {
      this.stage.sound(sound, x, y, z, loud, follow && { follow });
      return;
    }
    const { position, rotation } = this.cam;
    const side = ((x - position.x) * Math.cos(rotation.y) - (z - position.z) * Math.sin(rotation.y)) / d;
    this.stage.tell(sound, side * 0.8, loud * (1 - d / reach) ** 1.4 * 0.8);
  }
  /**
   * Something thin and long, never thinner than the `least` pixels it takes to be seen from here without coming and
   * going.
   */
  strand(boxes: Boxes, from: Spot, to: Spot, thick: number, colour: string, least = 1.3) {
    const d = this.far((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
    boxes.rig.reset().limb(from.x, from.y, from.z, to.x, to.y, to.z, Math.max(thick, this.sized(d, least)), colour);
  }
}

/** What to press to jump, in words. */
export const jumpKey = () => forDevice({ keys: 'Press Space', pad: 'Press A', touch: 'Tap Jump' });
