import * as physics from '../physics.ts';
import { TICK } from '../../../shared/protocol.ts';
import { turn } from '../../../kit/math.ts';

/** What there is to draw of how a plane goes. */
export const AXES = ['x', 'y', 'z', 'yaw', 'pitch', 'w'] as const;
type Axis = (typeof AXES)[number];
/** How much further along `a` is than `b`, or for the way it faces, round, the shorter way. */
export const apart = (axis: Axis, a: Record<Axis, number>, b: Record<Axis, number>) =>
  axis === 'yaw' ? turn(a.yaw - b.yaw) : a[axis] - b[axis];
/** Further than this and something isn't put right but somewhere else. */
export const JUMP = 24;

/**
 * Hides corrections. Something is drawn off from where it belongs by an offset that closes like a door with a damper,
 * so that neither where it is nor how fast it goes ever jumps.
 */
export class Ease {
  private off: Float64Array;
  private speed: Float64Array;
  readonly rate: number;
  /** For so many numbers. Two thirds of a correction are gone after 2 / `rate` seconds. */
  constructor(n: number, rate: number) {
    this.off = new Float64Array(n);
    this.speed = new Float64Array(n);
    this.rate = rate;
  }
  get(i: number) {
    return this.off[i];
  }
  /** Number `i` was drawn `more` than it now is, and was growing `faster` a second than it now does. */
  shift(i: number, more: number, faster: number) {
    this.off[i] += more;
    this.speed[i] += faster;
  }
  clear() {
    this.off.fill(0);
    this.speed.fill(0);
  }
  fade(dt: number) {
    const { off, speed, rate } = this;
    const shrink = Math.exp(-rate * dt);
    for (let i = 0; i < off.length; i++) {
      const push = speed[i] + rate * off[i];
      speed[i] = (speed[i] - rate * push * dt) * shrink;
      off[i] = (off[i] + push * dt) * shrink;
    }
  }
}

/** How far below where it is a plane may be shown, in the ground's way, while it comes up. */
const LOW = 1;
const climb = (body: physics.Body) => Math.sin(body.pitch) * body.v * TICK;
const slip = (body: physics.Body) => (physics.rolling(body) ? body.side * physics.SLIP : 0);
/** How fast it goes east, up and south. */
export const pace = (body: physics.Body) => {
  const ahead = Math.cos(body.pitch) * body.v;
  const aside = slip(body);
  const x = Math.sin(body.yaw);
  const z = Math.cos(body.yaw);
  return [z * aside - x * ahead, Math.sin(body.pitch) * body.v, -z * ahead - x * aside];
};
/** How far the ground or the sea put `body` from where it was going, a tick after it was at `y`. */
export const bumped = (body: physics.Body, y: number) => body.y - y - climb(body);
/**
 * Some of what happens to a plane happens all at once. The ground and the sea put it somewhere else, nose and all, and
 * a roll slips to the side from one tick to the next. In `off`, which is x, y, z, yaw and pitch, that takes a moment.
 * `was` is how `body` was a tick before.
 */
export function soften(off: Ease, was: physics.Body, body: physics.Body) {
  const up = bumped(body, was.y);
  const aside = slip(was) - slip(body);
  if (Math.abs(up) > 1e-3) {
    off.shift(1, -Math.min(up, Math.max(0, LOW + off.get(1))), 0);
    off.shift(1, 0, Math.max((climb(was) - climb(body)) / TICK, -(LOW + off.get(1)) * off.rate * Math.E));
    off.shift(4, was.pitch - body.pitch, 0);
  }
  if (aside) {
    off.shift(0, 0, Math.cos(body.yaw) * aside);
    off.shift(2, 0, -Math.sin(body.yaw) * aside);
  }
}
