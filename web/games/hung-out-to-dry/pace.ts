// What to give up when a machine can't keep up: fewer pixels, then the brush, then fewer pixels still. The ink stays.

import { capped, saving } from '../../kit/canvas/battery.ts';

/**
 * Frames longer than SLOW count against it, until there have been LONG seconds of them. Quicker ones make up for them.
 */
export const SLOW = 1 / 45;
export const LONG = 1.2;
export const FORGIVE = 0.7;
/** How far the pixels go down before the brush goes, and after. */
export const SOFT = 0.85;
export const LEAST = 0.5;
export const STEP = 0.85;
/** The first frames are slow on anything, but not for longer than this many seconds. */
const WARM = 60;
const WARMED = 2;
/** With frames this long most of the time, the brush goes in one step with the pixels before it. */
const AWFUL = 1 / 14;
export class Pace {
  ratio: number;
  brushed: boolean;
  private slow = 0;
  private frames = 0;
  private warm = 0;
  private awful = 0;
  private slept = false;
  constructor(ratio: number, brushed = true) {
    this.ratio = ratio;
    this.brushed = brushed;
  }
  /** True if something was given up. A frame after a long sleep says nothing about how fast the machine is. */
  frame(dt: number): boolean {
    // Two such in a row are no sleep.
    const slept = dt > 0.5 && !this.slept;
    this.slept = dt > 0.5;
    if (slept) return false;
    if (this.warm < WARMED && this.frames < WARM) {
      this.warm += dt;
      this.frames++;
      return false;
    }
    // The battery saver means to draw half as often, and an FPS cap may mean fewer still, so neither is a sign of a
    // slow machine.
    const cap = capped();
    if (dt > Math.max(saving() ? SLOW * 2 : SLOW, cap ? 1.5 / cap : 0)) {
      this.slow += Math.min(dt, 0.2);
      if (dt > AWFUL) this.awful += Math.min(dt, 0.2);
    } else {
      this.slow = Math.max(0, this.slow - dt * FORGIVE);
    }
    if (!this.slow) this.awful = 0;
    if (this.slow < LONG) return false;
    const awful = this.awful > LONG / 2;
    this.slow = this.awful = 0;
    if (awful && this.brushed) {
      this.ratio = Math.min(this.ratio, SOFT);
      this.brushed = false;
    } else if (this.ratio > SOFT) this.ratio = Math.max(SOFT, this.ratio * STEP);
    else if (this.brushed) this.brushed = false;
    else if (this.ratio > LEAST) this.ratio = Math.max(LEAST, this.ratio * STEP);
    else return false;
    return true;
  }
}
