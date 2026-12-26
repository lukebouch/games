// What floats behind swimmers or falls off them: foam and drips.
import { clamp } from '../../../kit/math.ts';
import type { Field } from '../../../engine/scene.ts';

type Fleck = {
  kind: 'foam' | 'drip';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** How big it is, in metres, and how long it lasts, in seconds. */ s: number;
  life: number;
  /** How high the water is that a drip is lost in. */ top?: number;
};
/** All there ever are at once, the oldest used again first. */
const MOST = 200;
/** How quickly drips fall, in metres a second, a second. */
const FALL = 11;
/** Foam is as bright as the light in it. */
const WHITE = [0.24, 0.26, 0.3, 0.8] as const;

export class Flecks {
  private readonly field: Field;
  /** Each with how many seconds it has been there. */
  private readonly all: { f: Fleck; at: number }[] = [];
  private next = 0;

  constructor(field: Field) {
    this.field = field;
  }

  add(f: Fleck) {
    this.all[this.next] = { f, at: 0 };
    this.next = (this.next + 1) % MOST;
  }

  draw(dt: number) {
    this.field.things.light = WHITE;
    for (const q of this.all) {
      if (q.at < q.f.life) this.drawOne(q, dt);
    }
  }
  private drawOne(q: { f: Fleck; at: number }, dt: number) {
    const { f } = q;
    const { field } = this;
    const c = field.cam.position;
    q.at += dt;
    if (f.kind === 'drip') f.vy -= FALL * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.z += f.vz * dt;
    if (f.kind === 'drip' && f.vy < 0 && f.y < (f.top ?? 0)) {
      q.at = f.life;
      return;
    }
    if (!field.inView(f.x, f.y, f.z, 0.3)) return;
    // None right in front of anyone's eyes.
    const near = clamp((Math.hypot(f.x - c.x, f.y - c.y, f.z - c.z) - 0.4) / 0.8, 0, 1);
    if (!near) return;
    const r = field.things.rig.reset().move(f.x, f.y, f.z);
    if (f.kind === 'drip') {
      r.box(f.s * near, f.s * 1.5 * near, f.s * near, '#d6faff');
      return;
    }
    const u = q.at / f.life;
    const s = near * f.s * (1 + u * 1.6) * Math.min(1, (1 - u) * 2.4);
    r.ry(f.s * 60).box(s, 0.025, s * 0.7, '#f4fdff');
  }
}
