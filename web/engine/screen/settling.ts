// Leaves the loading card up over the field until it draws smoothly.
import type { Field } from '../scene.ts';
import type { Say } from './open.ts';

/** Seconds that the card stays, once all is ready, even if frames are still slow, as they always are on some devices. */
const AT_MOST = 0.25;
/** A frame is quick in less than this, in seconds, and this many in a row will do: one can come between two slow ones. */
const QUICK = 1 / 40;
const ENOUGH = 3;

export class Settling {
  /**
   * The field is drawn behind the loading card still. Its first frames send all of it to the graphics card and make
   * ready what this match adds, which would freeze the game just as it appears.
   */
  on = false;
  private readonly field: Field;
  private readonly say: Say;
  /** When the card goes at the latest. 0 until a frame has been drawn, and never until all that is new is ready. */
  private by = 0;
  private quick = 0;
  private lost = false;
  constructor(field: Field, say: Say) {
    this.field = field;
    this.say = say;
  }
  begin() {
    this.on = true;
    this.by = this.quick = 0;
  }
  /** After each frame. */
  frame(now: number, dt: number) {
    const { lost } = this.field;
    if (lost) this.say('The graphics card stopped. If this stays, wait a minute or two, then reload the page.');
    else if (this.on) this.settle(now, dt);
    else if (this.lost) this.say(null);
    this.lost = lost;
  }
  private settle(now: number, dt: number) {
    if (!this.by) {
      this.by = Infinity;
      const go = () => {
        if (this.on) this.by = performance.now() / 1000 + AT_MOST;
      };
      void this.field
        .settle()
        .catch(e => console.warn(e))
        .then(go);
      return;
    }
    if (this.by === Infinity) return;
    this.quick = dt < QUICK ? this.quick + 1 : 0;
    if (this.quick < ENOUGH && now < this.by) return;
    this.on = false;
    this.say(null);
  }
}
