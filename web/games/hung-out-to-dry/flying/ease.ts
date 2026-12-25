import * as physics from '../physics.ts';
import { TICK } from '../../../shared/protocol.ts';
import { turn } from '../../../kit/math.ts';

/** What there is to draw of how a plane goes. */
export const AXES = ['x', 'y', 'z', 'yaw', 'pitch', 'w'] as const;
type Axis = (typeof AXES)[number];
/** How much further along `a` is than `b`, or for the way it faces, round, the shorter way. */
export const apart = (k: Axis, a: Record<Axis, number>, b: Record<Axis, number>) =>
  k === 'yaw' ? turn(a.yaw - b.yaw) : a[k] - b[k];
/** Further than this and something isn't put right but somewhere else. */
export const JUMP = 24;

/**
 * Hides corrections. Something is drawn off from where it belongs by an offset that closes like a door with a damper,
 * so that neither where it is nor how fast it goes ever jumps.
 */
export class Ease {
  private off: Float64Array;
  private v: Float64Array;
  readonly rate: number;
  /** For so many numbers. Two thirds of a correction are gone after 2 / `rate` seconds. */
  constructor(n: number, rate: number) {
    this.off = new Float64Array(n);
    this.v = new Float64Array(n);
    this.rate = rate;
  }
  get(i: number) {
    return this.off[i];
  }
  /** Number `i` was drawn `d` more than it now is, and was growing `v` a second faster than it now does. */
  shift(i: number, d: number, v: number) {
    this.off[i] += d;
    this.v[i] += v;
  }
  clear() {
    this.off.fill(0);
    this.v.fill(0);
  }
  fade(dt: number) {
    const { off, v, rate: k } = this;
    const e = Math.exp(-k * dt);
    for (let i = 0; i < off.length; i++) {
      const c = v[i] + k * off[i];
      v[i] = (v[i] - k * c * dt) * e;
      off[i] = (off[i] + c * dt) * e;
    }
  }
}

/** How far below where it is a plane may be shown, in the ground's way, while it comes up. */
const LOW = 1;
const climb = (b: physics.Body) => Math.sin(b.pitch) * b.v * TICK;
const slip = (b: physics.Body) => (physics.rolling(b) ? b.side * physics.SLIP : 0);
/** How fast it goes east, up and south. */
export const pace = (b: physics.Body) => {
  const c = Math.cos(b.pitch) * b.v;
  const s = slip(b);
  const x = Math.sin(b.yaw);
  const z = Math.cos(b.yaw);
  return [z * s - x * c, Math.sin(b.pitch) * b.v, -z * c - x * s];
};
/** How far the ground or the sea put `b` from where it was going, a tick after it was at `y`. */
export const bumped = (b: physics.Body, y: number) => b.y - y - climb(b);
/**
 * Some of what happens to a plane happens all at once. The ground and the sea put it somewhere else, nose and all, and
 * a roll slips to the side from one tick to the next. In `off`, which is x, y, z, yaw and pitch, that takes a moment.
 * `was` is how `b` was a tick before.
 */
export function soften(off: Ease, was: physics.Body, b: physics.Body) {
  const up = bumped(b, was.y);
  const aside = slip(was) - slip(b);
  if (Math.abs(up) > 1e-3) {
    off.shift(1, -Math.min(up, Math.max(0, LOW + off.get(1))), 0);
    off.shift(1, 0, Math.max((climb(was) - climb(b)) / TICK, -(LOW + off.get(1)) * off.rate * Math.E));
    off.shift(4, was.pitch - b.pitch, 0);
  }
  if (aside) {
    off.shift(0, 0, Math.cos(b.yaw) * aside);
    off.shift(2, 0, -Math.sin(b.yaw) * aside);
  }
}
