// What everything that moves out past the edge of play is drawn and heard with: one crowd of blocks, the level of the
// sea, and a clock that is the same for everyone.
import type { Boxes } from '../../../kit/three/boxes.ts';
import { facing } from '../../../engine/far/far.ts';
import type { Sound } from '../../../engine/sounds.ts';
import type { Sight } from '../../../engine/surroundings.ts';
import type { Stage } from '../parts.ts';
import { sideOf } from '../tempest/ears.ts';

/** How far sound goes in a second, in metres. */
const SOUND = 343;

/** An island out there of one kind. */
export type Of<K extends Sight['kind']> = Sight & { kind: K };

export class Vista {
  readonly boxes: Boxes;
  readonly sea: number;
  /** Seconds since the plane set off, now and a frame ago, and a number of this match's own. */
  t = 0;
  was = 0;
  seed = 0;
  private readonly stage: Pick<Stage, 'field' | 'tell'>;
  private readonly origin: { x: number; z: number };
  constructor(stage: Pick<Stage, 'field' | 'tell'>, boxes: Boxes, sea: number, origin = { x: 0, z: 0 }) {
    this.stage = stage;
    this.boxes = boxes;
    this.sea = sea;
    this.origin = origin;
    // The things that move, like the land, are all placed on one chart of the ocean.
    boxes.mesh.position.set(-origin.x, 0, -origin.z);
  }

  sees(x: number, y: number, z: number, r: number) {
    return this.stage.field.inView(x - this.origin.x, y, z - this.origin.z, r);
  }
  /** The rig at a spot `y` metres over the sea. */
  at(x: number, y: number, z: number) {
    return this.boxes.rig.reset().move(x, this.sea + y, z);
  }
  /** The rig at an island, turned as it is. */
  on(f: Sight, y = 0) {
    return this.at(f.x, y, f.z).ry(facing(f));
  }

  /**
   * Heard in your own ears, from the way it lies and as long after as it takes to get here. `then` is when it happened.
   * Only told of the once.
   */
  hear(s: Sound, x: number, z: number, then: number, loud: number) {
    const { cam } = this.stage.field;
    const dx = x - this.origin.x - cam.position.x;
    const dz = z - this.origin.z - cam.position.z;
    const due = then + (Math.hypot(dx, dz) || 1) / SOUND;
    if (this.was < due && this.t >= due && this.t - this.was < 1) this.stage.tell(s, sideOf(cam, dx, dz) * 0.75, loud);
  }
}

/** What is left of a number after whole lots of `n`, which is never below 0. */
export const mod = (a: number, n: number) => a - Math.floor(a / n) * n;
/** One of some shades, from the first at 0 to the last at 1. */
export const shade = (of: readonly string[], u: number) =>
  of[Math.max(0, Math.min(of.length - 1, Math.floor(u * of.length)))];
