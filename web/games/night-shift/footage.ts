// Films the guard going past raccoons who are posing, for the near misses shown once the night is over.
import { GRAB_STATUE, type Clip, type Light } from './rules.ts';
import type { Vec } from './map.ts';
import { round } from '../../kit/math.ts';

/** Squares away at which filming starts and stops. */
const NEAR = 2.6;
/** The fewest frames worth showing and the most kept, at so many a second. */
const FEWEST = 4;
const MOST = 24;
const RATE = 10;
/** How many are shown. */
const SHOWN = 2;

type Subject = Vec & Pick<Clip, 'id' | 'color' | 'plinth' | 'pose'>;

/**
 * Keeps only the closest pass for each raccoon. A grab or a hop before the guard walks away spoils the shot. Nothing goes
 * on the wire until dawn.
 */
export class Footage {
  private filming = new Map<number, Clip>();
  private best = new Map<number, Clip>();

  cut(id: number) {
    this.filming.delete(id);
  }

  sample(t: Subject, g: Light, left: number, clear: boolean) {
    const distance = Math.hypot(g.x - t.x, g.y - t.y);
    if (distance > NEAR) this.keep(t.id);
    if (distance > NEAR || !clear) {
      this.cut(t.id);
      return;
    }
    let shot = this.filming.get(t.id);
    if (!shot) {
      const { id, color, plinth, pose } = t;
      shot = { id, color, plinth, pose, left, distance: Infinity, path: [] };
      this.filming.set(id, shot);
    }
    if (distance < shot.distance) {
      shot.distance = round(distance);
      shot.left = Math.ceil(left);
    }
    shot.path.push([round(g.x), round(g.y), round(g.aim)]);
    // Cut a long inspection down to the departure.
    if (shot.path.length > MOST) {
      shot.path.shift();
      const gaps = shot.path.map(([x, y]) => Math.hypot(x - t.x, y - t.y));
      const closest = Math.min(...gaps);
      shot.distance = round(closest);
      shot.left = Math.ceil(left + (gaps.length - 1 - gaps.indexOf(closest)) / RATE);
    }
  }

  /** The guard has gone past: this is their best yet if it was near enough, long enough and nearer than the last. */
  private keep(id: number) {
    const shot = this.filming.get(id);
    if (!shot || shot.distance > GRAB_STATUE || shot.path.length < FEWEST) return;
    if (shot.distance < (this.best.get(id)?.distance ?? Infinity)) this.best.set(id, shot);
  }

  highlights() {
    return [...this.best.values()].sort((a, b) => a.distance - b.distance).slice(0, SHOWN);
  }
}
