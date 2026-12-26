// Whoever your side has spotted from afar: they show on your map, and have a mark over them through a viewfinder.
import { still } from '../../../kit/canvas/motion.ts';
import type { Spot, Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import { spotted } from './sounds.ts';

type Placed = (id: number) => Spot | undefined;

const RED = '#ff4f5e';

export class Spotted {
  private ids = new Set<number>();
  /** Where everyone else was last drawn. */
  private readonly where = new Map<number, { x: number; z: number }>();
  private readonly stage: Stage;
  constructor(stage: Stage) {
    this.stage = stage;
  }
  read(ids: readonly number[]) {
    const more = ids.some(id => !this.ids.has(id));
    if (more && this.stage.me()) this.stage.tell(spotted, 0, 0.8);
    this.ids = new Set(ids);
  }
  follow({ players }: View, placed: Placed) {
    for (const { id } of players) {
      const p = id === this.stage.myId ? undefined : placed(id);
      if (!p) continue;
      const last = this.where.get(id);
      if (last) {
        last.x = p.x;
        last.z = p.z;
      } else {
        this.where.set(id, { x: p.x, z: p.z });
      }
    }
  }
  /** Whether that is where one of them was drawn. */
  isAt(x: number, z: number) {
    for (const id of this.ids) {
      const p = this.where.get(id);
      if (p && Math.abs(p.x - x) < 0.02 && Math.abs(p.z - z) < 0.02) return true;
    }
    return false;
  }
  /** An arrow over each, bigger the further off they are. */
  draw(t: number, placed: Placed) {
    const { field } = this.stage;
    const { rig } = field.things;
    const eye = field.cam.position;
    for (const id of this.ids) {
      const p = placed(id);
      if (!p) continue;
      const k = Math.hypot(p.x - eye.x, p.z - eye.z) / 60;
      const bob = still() ? 0 : Math.sin(t * 5) * 0.08 * k;
      rig
        .reset()
        .move(p.x, p.y + 2.3 + k * 0.4 + bob, p.z)
        .ry(Math.atan2(eye.x - p.x, eye.z - p.z));
      for (const side of [-1, 1])
        rig
          .push()
          .rz(side * 0.8)
          .box(0.09 * k, 0.42 * k, 0.05, RED, 0, 0.16 * k, 0)
          .pop();
    }
  }
}
