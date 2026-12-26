// The plane as a browser draws it, and whoever walks about in its hold on the way over.
import type { Solid } from '../../../engine/behind.ts';
import { TICK } from '../../../shared/protocol.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { fromHold, headingOf, planeAt, rampAt, secondsOf } from '../flight.ts';
import { around } from '../hold.ts';
import { plane } from '../models.ts';
import type { Mine, Seat, Stage } from '../parts.ts';
import { ABOARD, type View } from '../protocol.ts';

/** Seconds it goes on past the far shore before it is gone. */
const GONE = 9;
/** Someone in it as drawn: where they are in its hold, and how fast they go about in it. */
type Rider = { x: number; y: number; z: number; vx: number; vz: number; seen: number };

export class Plane {
  /** Seconds since it set off. */
  private t = 0;
  /** Seconds of frames so far. */
  private time = 0;
  private readonly riders = new Map<number, Rider>();

  /** `tick` is the one others are drawn at, and `part` how far into this tick this frame is. */
  frame(dt: number, v: View, me: Mine | null, tick: number, part: number) {
    this.time += dt;
    const { t } = this;
    const aboard = v.phase === 'ready' ? undefined : me?.aboard;
    const to = secondsIn(v, aboard, tick, part);
    // Easing between them, it never jumps.
    this.t = Math.abs(to - t) > 1 ? to : t + dt + (to - t - dt) * (aboard ? 1 : Math.min(1, dt * 3));
    const all = v.aboard;
    for (let i = 0; i < all.length; i += ABOARD) this.walk(all[i], all[i + 1], all[i + 2], all[i + 3], dt);
    for (const [id, q] of this.riders) {
      if (q.seen < this.time - 0.5) this.riders.delete(id);
    }
  }
  /** Whoever is walking about is eased from one view to the next in its hold, as it takes them all along at once. */
  private walk(id: number, x: number, y: number, z: number, dt: number) {
    const q = this.riders.get(id);
    const k = 1 - Math.exp(-dt * 14);
    if (!q) {
      this.riders.set(id, { x, y, z, vx: 0, vz: 0, seen: this.time });
      return;
    }
    const dx = (x - q.x) * k;
    const dz = (z - q.z) * k;
    q.x += dx;
    q.y += (y - q.y) * k;
    q.z += dz;
    q.seen = this.time;
    if (dt) {
      q.vx = dx / dt;
      q.vz = dz / dt;
    }
  }
  /** Where someone in it is, or null. */
  seat(id: number, { flight }: View): Seat | null {
    const q = this.riders.get(id);
    if (!q || q.seen < this.time) return null;
    const h = headingOf(flight);
    const s = Math.sin(h);
    const c = Math.cos(h);
    return { ...fromHold(flight, this.t, q.x, q.y, q.z), vx: q.vx * c + q.vz * s, vz: -q.vx * s + q.vz * c };
  }
  around({ flight }: View): Solid {
    return around(flight, this.t);
  }
  draw(field: Stage['field'], { flight }: View, now: number) {
    const { t } = this;
    if (t >= secondsOf(flight) + GONE) return;
    const p = planeAt(flight, t);
    if (!field.inView(p.x, p.y + 3, p.z, 32)) return;
    const r = field.things.rig.reset().move(p.x, p.y, p.z).ry(headingOf(flight));
    plane(r, still() ? 0.02 : now, rampAt(t));
  }
}
/**
 * How far into its flight it is to be drawn: in the countdown it is on its way in. Aboard, it goes by your own
 * controls, and otherwise by the moment everyone else is drawn at.
 */
function secondsIn(v: View, aboard: Mine['aboard'], tick: number, part: number) {
  if (v.phase === 'ready') return -v.left;
  return aboard ? (aboard.t - 1 + part) * TICK : Math.max(0, v.aloft - (v.tick - tick)) * TICK;
}
