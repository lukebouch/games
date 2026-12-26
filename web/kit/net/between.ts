import { TICK } from '../../shared/protocol.ts';

/**
 * How far into the tick now being drawn it is. It goes by the page's own count, since one that starts at 0 partway into
 * a tick is out by that much for good.
 */
export class Between {
  private at = 0;
  private ticked = false;
  /** From 0 to 1. Stays at 1 while no ticks come. */
  get part() {
    return this.at;
  }
  tick() {
    this.ticked = true;
  }
  /** Every frame, after its ticks. `part` is the page's count. */
  frame(dt: number, part: number) {
    this.at = this.ticked ? Math.max(0, Math.min(1, part)) : Math.min(1, this.at + dt / TICK);
    this.ticked = false;
  }
}
