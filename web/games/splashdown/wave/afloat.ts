// What a great wave is carrying off, as it is drawn: it bobs along on the water, or lies where that has gone.
import { still } from '../../../kit/canvas/motion.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import { KINDS } from '../gear.ts';
import { find } from '../models.ts';
import type { Stage } from '../parts.ts';
import { seaAt, type Tide } from '../sea/surface.ts';

/** How far off it is drawn, in metres, and how much of the way to where it should be it goes in a frame. */
const SEEN = 90;
const EASES = 0.12;

/** Where it is drawn, and where it has been told to be. */
type Float = { kind: number; x: number; z: number; toX: number; toZ: number; seen: boolean };

export class Afloat {
  private readonly stage: Stage;
  private readonly all = new Map<number, Float>();
  constructor(stage: Stage) {
    this.stage = stage;
  }

  clear() {
    this.all.clear();
  }

  draw(w: World, tide: Tide, now: number) {
    this.follow(this.stage.view()?.adrift ?? []);
    const { field } = this.stage;
    const eye = field.cam.position;
    for (const [n, f] of this.all) {
      f.x += (f.toX - f.x) * EASES;
      f.z += (f.toZ - f.z) * EASES;
      const water = seaAt(w, f.x, f.z, tide);
      const y = water ? water.y - 0.25 : groundAt(w, f.x, f.z);
      if (Math.hypot(f.x - eye.x, f.z - eye.z) >= SEEN || !field.inView(f.x, y + 0.5, f.z, 1.5)) continue;
      const rig = field.things.rig
        .reset()
        .move(f.x, y + 0.08 * Math.sin(now * 2.2 + n), f.z)
        .rz(0.35 * Math.sin(now * 1.7 + n))
        .rx(0.3 * Math.sin(now * 1.3 + n * 2));
      find(rig, KINDS[f.kind], still() ? 0 : now);
    }
  }

  /** Takes in what the match says of it (Told in coming.ts), and lets go of what is no longer there. */
  private follow(told: readonly number[]) {
    for (const f of this.all.values()) f.seen = false;
    for (let i = 0; i < told.length; i += 4) {
      const id = told[i];
      const x = told[i + 2] / 10;
      const z = told[i + 3] / 10;
      const f = this.all.get(id);
      if (f) {
        f.toX = x;
        f.toZ = z;
        f.seen = true;
      } else {
        this.all.set(id, { kind: told[i + 1], x, z, toX: x, toZ: z, seen: true });
      }
    }
    for (const [id, f] of this.all) {
      if (!f.seen) this.all.delete(id);
    }
  }
}
