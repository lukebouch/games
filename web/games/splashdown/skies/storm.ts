// Lightning as it is seen, and the thunder that comes after it, later the further off it struck.
import { still } from '../../../kit/canvas/motion.ts';
import { clamp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { World } from '../../../engine/world.ts';
import type { Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import { boltAt, flash, type Bolt } from './bolt.ts';
import { Rod } from './lightning.ts';
import type { Shelter } from './roofs.ts';
import { thunder } from './sounds.ts';

/** Metres a second that thunder goes, and the longest it is waited for. */
const SOUND = 340;
const LATEST = 3;
/** How far off it is as faint as it gets, in metres. */
const FAINT = 420;
/** Seconds after a bolt when it is too late to hear it. */
const GONE = 1.2;

export class Storm {
  private readonly stage: Stage;
  private readonly rod: Rod;
  /** The last bolt there was, and the last that thunder is due or has been heard from. */
  private last: Bolt | null = null;
  private heard: Bolt | null = null;
  /** Thunder on its way: when it gets here, by `time`, how near it struck, 0 to 1, and to which side. */
  private due: { at: number; near: number; side: number }[] = [];

  constructor(stage: Stage) {
    this.stage = stage;
    this.rod = new Rod(stage.field.stage);
  }

  /** Another match. */
  reset() {
    this.last = this.heard = null;
    this.due = [];
  }

  /**
   * How bright the sky is lit now, 0 to 1. `close` is how close the storm is, 0 to 1, and `time` the seconds that have
   * gone by here.
   */
  step(v: View, w: World, roof: Shelter, tick: number, close: number, time: number): number {
    const b = close > 0 ? boltAt(tick, close, w.w, w.d, this.last) : null;
    const since = b ? (tick - b.at) * TICK : Infinity;
    this.last = b ?? this.last;
    if (b && b !== this.heard && since < GONE) {
      this.heard = b;
      this.sendThunder(b, time);
    }
    if (this.due.length && this.due[0].at <= time) {
      const { near, side } = this.due.shift()!;
      this.stage.tell(thunder(near), side, 0.45 + 0.55 * near);
    }
    const f = v.phase === 'over' ? 0 : flash(since, still());
    this.rod.show(b, still() ? 0.8 * Number(f > 0.05) : f, roof);
    return f;
  }
  private sendThunder(b: Bolt, time: number) {
    const { cam } = this.stage.field;
    const dx = b.x - cam.position.x;
    const dz = b.z - cam.position.z;
    const far = Math.hypot(dx, dz);
    const yaw = cam.rotation.y;
    this.due.push({
      at: time + Math.min(LATEST, far / SOUND),
      near: clamp(1 - far / FAINT, 0.12, 1),
      side: clamp((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(1, far), -0.8, 0.8),
    });
  }
}
