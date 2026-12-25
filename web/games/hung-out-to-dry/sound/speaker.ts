// Plays what happens, from where it happens.
import { effect, type Kit } from '../../../shared/client/audio.ts';

export type Sound = (k: Kit) => void;
/** Where it is heard from. */
type Listener = { x: number; y: number; z: number; yaw: number };
/** How far behind the server's clock sounds are, so that none is late for its place in the song. */
const BEHIND = 0.2;

export class Speaker {
  private listener: Listener;
  private clock: () => number;
  constructor(listener: Listener, clock: () => number) {
    this.listener = listener;
    this.clock = clock;
  }
  /** Heard as it is: what you do, and word to everybody. */
  tell(sound: Sound) {
    effect(sound, this.clock() - BEHIND);
  }
  /** Heard at once, quieter the further off, and not at all from `reach` metres. */
  from([x, y, z]: readonly number[], make: (vol: number) => Sound, reach = 260) {
    const { listener } = this;
    const dx = x - listener.x;
    const dy = y - listener.y;
    const dz = z - listener.z;
    const far = Math.hypot(dx, dy, dz);
    const vol = (1 - far / reach) ** 1.5;
    if (far >= reach || !(vol > 0.04)) return;
    const right = dx * Math.cos(listener.yaw) - dz * Math.sin(listener.yaw);
    effect(make(vol), this.clock() - BEHIND, right / Math.max(1, far));
  }
}
