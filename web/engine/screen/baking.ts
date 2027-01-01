import { bake, type Scene } from '../bake.ts';
import type { World } from '../world.ts';

/** Steps this many milliseconds long are felt by whoever looks at something that moves, and so many make a slow device. */
const FELT = 50;
const MANY = 4;
let slow = false;
/** Whether the page was held up again and again by the last bake there was, or by the one going on. */
export const isSlow = () => slow;

/** A field being baked, which can be left partway and gone back to. */
export class Baking {
  /** How far it has got, from 0 to 1, and what came of it, once it is done. */
  at = 0;
  shot: Scene | null = null;
  private felt = 0;
  private readonly work: Generator<number, Scene>;
  constructor(w: World) {
    this.work = bake(w, true);
  }
  /** Goes on for a good `ms` milliseconds. True once it is done. */
  run(ms: number) {
    if (this.shot) return true;
    const from = performance.now();
    for (let last = from; ;) {
      const step = this.work.next();
      const now = performance.now();
      if (now - last > FELT && ++this.felt === MANY) slow = true;
      last = now;
      if (step.done) {
        this.shot = step.value;
        slow = this.felt >= MANY;
        return true;
      }
      this.at = step.value;
      if (now - from > ms) return false;
    }
  }
}
