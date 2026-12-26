import { blocks, type Spot } from './level.ts';
import { Nav } from './nav.ts';
import { apart } from './physics.ts';
import { TICK } from '../../shared/protocol.ts';
import { angle, clamp } from '../../kit/math.ts';

/** Seconds between looks for the way. */
const WAY_EVERY = 0.25;
/** Anyone who finds their way round walls: where they are heading, and when to look again. */
type Finder = Spot & { way: Spot | null; wayAt: number };
export type Walker = Finder & { face: number; moving: boolean };

export const toward = (from: Spot, to: Spot) => Math.atan2(to.x - from.x, to.y - from.y);
export const turn = (a: number, b: number, most: number) => a + clamp(angle(b - a), -most, most);

/** The way round the walls for robots, guards and police. */
export class Paths {
  private nav = new Nav(blocks(4));
  private now: () => number;
  /** `now` is the match's time, in seconds. */
  constructor(now: () => number) {
    this.now = now;
  }
  /** Where to head next. */
  next(w: Finder, to: Spot): Spot {
    if (!w.way || this.now() >= w.wayAt || apart(w, w.way) < 0.4) {
      w.way = this.nav.toward(w, to);
      w.wayAt = this.now() + WAY_EVERY;
    }
    return w.way;
  }
  /** One tick of walking there. */
  walk(w: Walker, to: Spot, speed: number) {
    const way = this.next(w, to);
    const d = apart(w, way);
    if (d < 0.05) return;
    w.x += ((way.x - w.x) / d) * speed * TICK;
    w.y += ((way.y - w.y) / d) * speed * TICK;
    w.moving = true;
    w.face = turn(w.face, toward(w, way), TICK * 10);
  }
}
