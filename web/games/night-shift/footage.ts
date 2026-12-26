import { GRAB_STATUE, type Clip, type Light } from './rules.ts';
import type { Vec } from './map.ts';
import { round } from '../../kit/math.ts';

type Subject = Vec & Pick<Clip, 'id' | 'color' | 'plinth' | 'pose'>;

/** Keep only the closest pass per raccoon. A grab or a hop before the
 * guard walks away spoils the shot. Nothing goes on the wire until dawn. */
export class Footage {
  private filming = new Map<number, Clip>();
  private best = new Map<number, Clip>();

  cut(id: number) {
    this.filming.delete(id);
  }

  sample(t: Subject, g: Light, left: number, clear: boolean) {
    const distance = Math.hypot(g.x - t.x, g.y - t.y);
    let shot = this.filming.get(t.id);
    if (distance > 2.6 || !clear) {
      if (
        shot &&
        distance > 2.6 &&
        shot.distance <= GRAB_STATUE &&
        shot.path.length >= 4 &&
        shot.distance < (this.best.get(t.id)?.distance ?? Infinity)
      )
        this.best.set(t.id, shot);
      this.cut(t.id);
      return;
    }
    if (!shot) {
      shot = { id: t.id, color: t.color, plinth: t.plinth, pose: t.pose, left, distance: Infinity, path: [] };
      this.filming.set(t.id, shot);
    }
    if (distance < shot.distance) {
      shot.distance = round(distance);
      shot.left = Math.ceil(left);
    }
    shot.path.push([round(g.x), round(g.y), round(g.aim)]);
    // Cut a long inspection down to the departure.
    if (shot.path.length > 24) {
      shot.path.shift();
      const gaps = shot.path.map(([x, y]) => Math.hypot(x - t.x, y - t.y));
      const closest = Math.min(...gaps);
      shot.distance = round(closest);
      shot.left = Math.ceil(left + (gaps.length - 1 - gaps.indexOf(closest)) / 10);
    }
  }

  highlights() {
    return [...this.best.values()].sort((a, b) => a.distance - b.distance).slice(0, 2);
  }
}
