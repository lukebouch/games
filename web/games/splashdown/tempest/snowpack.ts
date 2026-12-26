// The snow on one face of the mountains as a browser has it, from when it is loaded until the match is over: what has
// set is ground, as it is in the match, and where it will all go is looked at ahead.
import type { World } from '../../../engine/world.ts';
import { ploughed } from '../railway/weather.ts';
import { Ahead } from './ahead.ts';
import { Drift } from './drift.ts';
import { pathOf } from './path.ts';
import { LASTS, STEPS, lay, slideOf, type Slide } from './slide.ts';

/** Milliseconds a frame may spend on looking ahead. */
const SPARE = 2.5;
/** What has set is made ground of one row of cells in so many a step, as the match does it (avalanche.ts TURNS). */
const TURNS = 8;
/** Further behind than this, in steps, all of it is done at once. */
const BEHIND = 10;

export class Snowpack {
  readonly id: number;
  readonly face: number;
  readonly slide: Slide;
  readonly drift: Drift;
  readonly ahead: Ahead;
  /** The way it will come down, as a picture to lay over the map, once it is known. */
  map: HTMLCanvasElement | null = null;
  private readonly world: World;
  private readonly high: Float64Array;
  /** The last step whose snow has been laid. */
  private laid = 0;
  constructor(w: World, id: number, face: number) {
    this.id = id;
    this.face = face;
    this.world = w;
    this.slide = slideOf(w, { id, face });
    this.high = Float64Array.from(w.terrain.h);
    const first = this.slide.after(0);
    // For whoever comes in after it, that is all in its last step.
    if (first) lay(w, this.slide, first, this.high);
    w.high = this.high;
    this.drift = new Drift(w, this.slide);
    this.ahead = new Ahead(w, face);
  }

  /** Works out a little more of where it will get to. */
  lookAhead() {
    this.ahead.look(STEPS, SPARE);
    if (this.ahead.done) this.map ??= pathOf(this.world, this.ahead);
  }

  /** Lays what has set by a step as the match does, so that the ground is the same here as there. */
  follow(step: number) {
    const { world, slide, high } = this;
    if (step - this.laid > BEHIND || (step >= STEPS && this.laid < STEPS)) {
      const now = slide.after(step);
      if (!now) return;
      lay(world, slide, now, high);
      this.laid = step;
      return;
    }
    for (; this.laid < step; this.laid++) {
      const next = this.laid + 1;
      const now = slide.after(next);
      if (now) lay(world, slide, now, high, next % TURNS, TURNS);
    }
  }

  /** The train clears its line of what lies there, once it is all still, by `t` ticks after the tick it cracked. */
  plough(start: number, t: number) {
    if (ploughed(this.world, this.high, start + LASTS, Math.floor(start + t))) this.drift.stir();
  }

  /** Draws it `t` ticks after the crack, or below 0 while it holds, which is some of the way on from a step. */
  draw(dt: number, t: number, step: number, part: number, calm: boolean) {
    const now = this.slide.after(step);
    if (now) this.drift.draw(dt, t, { a: now, b: this.slide.after(step + 1), part }, this.high, calm);
  }

  dispose() {
    this.drift.dispose();
    this.world.high = undefined;
  }
}
