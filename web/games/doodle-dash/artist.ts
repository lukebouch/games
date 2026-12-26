// A robot drawing: it goes through one of the sketches, a little at a time.
import type { Drawing } from './drawing.ts';
import type { SketchStep } from './sketches.ts';

/** Seconds before it starts, between bits of a stroke, and after a stroke or a fill. */
const THINKS = 0.7;
const BIT = 0.12;
const AFTER_STROKE = 0.45;
const AFTER_FILL = 0.55;
/** Numbers of a stroke drawn at a time, two for each corner, so that it grows smoothly. */
const CHUNK = 6;

export class Artist {
  private readonly steps: SketchStep[];
  /** Which step it is at, how much of that is drawn, and the stroke it is. */
  private at = 0;
  private drawn = 0;
  private stroke = 0;
  private nextAt: number;
  constructor(steps: SketchStep[], now: number) {
    this.steps = steps;
    this.nextAt = now + THINKS;
  }
  tick(now: number, on: Drawing) {
    const step = this.steps[this.at];
    if (now < this.nextAt || !step || on.full) return;
    if (step.t === 'f') {
      on.fill(step.c, step.x, step.y);
      this.next(now + AFTER_FILL);
      return;
    }
    const { c, w, p } = step;
    const chunk = p.slice(this.drawn, this.drawn + CHUNK);
    if (this.drawn) on.extend(this.stroke, chunk);
    else this.stroke = on.stroke({ c, w, p: chunk });
    this.drawn += CHUNK;
    if (this.drawn >= p.length) this.next(now + AFTER_STROKE);
    else this.nextAt = now + BIT;
  }
  private next(at: number) {
    this.at++;
    this.drawn = 0;
    this.nextAt = at;
  }
}
