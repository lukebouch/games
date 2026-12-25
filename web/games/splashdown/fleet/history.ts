// What the server last told of things that glide between what it tells: the fleet, and the animals people ride. They are
// told as flat lists of numbers, as many for each, of which the first six are its kind, x, y, z, yaw and pitch.
import { angle, clamp, lerp } from '../../../kit/math.ts';

type Told = readonly number[];
type Pose = { x: number; y: number; z: number; yaw: number; pitch: number };
/** The most that is kept. */
const KEPT = 40;
/** Whatever went this far between two tellings, in metres, was put there, and doesn't glide. */
const PUT = 5;

export class History {
  private readonly list: { tick: number; told: Told }[] = [];
  /** The two tellings either side of the moment drawn, and how far that is from one to the other, 0 to 1. */
  from: Told = [];
  to: Told = [];
  share = 0;

  get last() {
    return this.list.at(-1);
  }
  /** The one before the last. */
  get before() {
    return this.list.at(-2);
  }
  add(tick: number, told: Told) {
    if (!this.last || tick > this.last.tick) this.list.push({ tick, told });
    if (this.list.length > KEPT) this.list.shift();
  }
  /** Goes on to a moment, in ticks. Nothing is told of any before it. */
  goTo(tick: number): this {
    const { list } = this;
    while (list.length > 2 && list[1].tick <= tick) list.shift();
    const a = list[0];
    const b = list[1] ?? a;
    this.from = a.told;
    this.to = b.told.length === a.told.length ? b.told : a.told;
    this.share = b === a ? 0 : clamp((tick - a.tick) / (b.tick - a.tick || 1), 0, 1);
    return this;
  }
  /** Puts something where it is now, its numbers starting from the `o`th. Gives how far between the two that is. */
  glide(q: Pose, o: number): number {
    const { from: f, to: g } = this;
    const went = Math.abs(g[o + 1] - f[o + 1]) + Math.abs(g[o + 2] - f[o + 2]) + Math.abs(g[o + 3] - f[o + 3]);
    const share = went < PUT ? this.share : 0;
    q.x = lerp(f[o + 1], g[o + 1], share);
    q.y = lerp(f[o + 2], g[o + 2], share);
    q.z = lerp(f[o + 3], g[o + 3], share);
    q.yaw = f[o + 4] + angle(g[o + 4] - f[o + 4]) * share;
    q.pitch = lerp(f[o + 5], g[o + 5], share);
    return share;
  }
}
