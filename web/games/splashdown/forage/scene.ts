// What everything drawn of a meal shares: where it is seen from, what flies about, and the wind that takes it.
import type { Sound } from '../../../engine/sounds.ts';
import type { Stage } from '../parts.ts';
import { Bits } from './bits.ts';
import type { Eater } from './eater.ts';

/** How far off what comes off people is bothered with, in metres. */
export const SEEN = 70;
/** Seconds each piece of the bees is. */
export const HUM = 1;
/** Somewhere up to that far to either side. */
export const off = (wide: number) => (Math.random() - 0.5) * 2 * wide;

export class Scene {
  readonly stage: Stage;
  readonly bits = new Bits();
  /** How fast it goes along x and z, in metres a second. */
  readonly wind: [number, number] = [2, 0.7];
  constructor(stage: Stage) {
    this.stage = stage;
  }
  far(x: number, y: number, z: number) {
    const eye = this.stage.field.cam.position;
    return Math.hypot(x - eye.x, y - eye.y, z - eye.z);
  }
  /** Whether you look out of your own eyes, rather than at yourself from behind. */
  inside() {
    const m = this.stage.me();
    const eye = this.stage.field.cam.position;
    return !!m && Math.hypot(eye.x - m.x, eye.z - m.z) < 0.5 && eye.y - m.y < 2.1;
  }
  /** A sound that somebody makes, which goes with them. */
  heard(q: Eater, sound: Sound, loud: number) {
    const { stage } = this;
    if (q.id === stage.myId) stage.tell(sound, 0, loud * 0.8);
    else if (q.placed)
      stage.sound(sound, q.x, q.y + 1.2, q.z, loud, { follow: () => ({ x: q.x, y: q.y + 1.2, z: q.z }) });
  }
}
