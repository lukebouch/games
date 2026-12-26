// Where gulls are heard from: your own in your own ears, and everybody else's from where they are.
import type { Sound } from '../../../engine/sounds.ts';
import type { Spot, Stage } from '../parts.ts';

/** How far off gulls, and what they do, are heard, in metres. */
const HEARD = 60;

export class Heard {
  private readonly stage: Stage;

  constructor(stage: Stage) {
    this.stage = stage;
  }
  /** Metres from your eyes. */
  far(x: number, y: number, z: number): number {
    const eye = this.stage.field.cam.position;
    return Math.hypot(x - eye.x, y - eye.y, z - eye.z);
  }
  isNear(x: number, y: number, z: number): boolean {
    return this.far(x, y, z) <= HEARD;
  }
  from({ x, y, z }: Spot, sound: Sound, isOwn: boolean, loud: number) {
    if (isOwn) this.stage.tell(sound, 0, loud);
    else this.stage.sound(sound, x, y, z, loud);
  }
}
