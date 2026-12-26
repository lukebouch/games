import { TICK } from '../../shared/protocol.ts';

/** What part of the match it is and how long is left of it. */
export class Phases<P extends string> {
  name: P;
  left: number;
  /** How long it has been this phase. */
  t = 0;
  /** What `short` has taken off. */
  private cut = 0;
  constructor(phase: P, left = 0) {
    this.name = phase;
    this.left = left;
  }
  is(...phases: P[]) {
    return phases.includes(this.name);
  }
  enter(phase: P, left = 0) {
    this.name = phase;
    this.left = left;
    this.t = this.cut = 0;
  }
  /** True once time is up. A phase with no time limit is always out of time. */
  tick(dt = TICK) {
    this.t += dt;
    this.left = Math.max(0, this.left - dt);
    return this.left === 0;
  }
  /** Leaves no more than this. True if that changed anything, as when the first one home starts a short clock. */
  hurry(seconds: number) {
    if (this.left + this.cut <= seconds) return false;
    this.cut = Math.max(0, seconds - this.left);
    this.left = Math.min(this.left, seconds);
    return true;
  }
  /**
   * The same until `restore`, as when those being waited for may be back. A `hurry` limits what is given back. True if
   * that changed anything.
   */
  short(seconds: number) {
    if (this.left <= seconds) return false;
    this.cut += this.left - seconds;
    this.left = seconds;
    return true;
  }
  restore() {
    if (!this.cut) return false;
    this.left += this.cut;
    this.cut = 0;
    return true;
  }
}
