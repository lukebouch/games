// What hops out of a chest as it opens, as a browser draws it: up in a curve and down where it will lie, growing as it
// comes.
import { still } from '../../../kit/canvas/motion.ts';
import { clamp, lerp } from '../../../kit/math.ts';
import { KINDS, type Kind } from '../gear.ts';
import type { Later } from '../later.ts';
import { floating, find } from '../models.ts';
import type { Stage } from '../parts.ts';
import { timesOf, type Box } from './box.ts';
import { HOP } from './hoard.ts';
import { WARM } from './shine.ts';
import { hop, land } from './sounds.ts';

/** Seconds from one hopping out to the next, and that each is in the air. */
const EACH = 0.12;
const FLIGHT = 0.6;
/** `n` is which of those out of its chest it is. */
type Out = { from: Box; kind: Kind; n: number; x: number; y: number; z: number; down: boolean };

export class Hops {
  private readonly stage: Stage;
  private readonly later: Later;
  private out: Out[] = [];
  private told = '';
  constructor(stage: Stage, later: Later) {
    this.stage = stage;
    this.later = later;
  }
  get none() {
    return !this.out.length;
  }
  clear() {
    this.out = [];
    this.told = '';
  }
  view(hops: readonly number[], boxes: readonly Box[]) {
    const { stage, later } = this;
    const now = hops.join();
    if (now === this.told) return;
    this.told = now;
    const was = this.out;
    this.out = [];
    for (let i = 0, n = 0; i < hops.length; i += HOP, n++) {
      const [c, kind, x, y, z] = hops.slice(i, i + HOP);
      const from = boxes[c];
      if (!i || hops[i - HOP] !== c) n = 0;
      const old = was.find(o => o.from === from && o.n === n);
      this.out.push(old ?? { from, kind: KINDS[kind - 1], n, x, y, z, down: false });
      if (!old && later.time - from.open < 0.3) {
        const nth = n;
        later.after(timesOf(from).out + n * EACH, () => stage.sound(hop(nth), from.x, from.y + 0.6, from.z, 0.8));
      }
    }
  }
  draw(now: number) {
    for (const o of this.out) this.one(o, now);
  }
  private one(o: Out, now: number) {
    const c = o.from;
    const r = this.stage.field.things.rig;
    const u = still() ? 1 : clamp((this.later.time - c.open - timesOf(c).out - o.n * EACH) / FLIGHT, 0, 1);
    if (!u) return;
    if (u >= 1) {
      if (!o.down) this.lands(o);
      find(r.reset().move(o.x, o.y, o.z), o.kind, now);
      return;
    }
    const k = 0.35 + 0.65 * u;
    const peak = c.under ? 0.7 : 1.5;
    const y = lerp(c.y + 0.35, o.y + 0.95 * k, u) + peak * 4 * u * (1 - u);
    r.reset()
      .move(lerp(c.x, o.x, u), y - 0.95 * k, lerp(c.z, o.z, u))
      .ry(c.under ? 0 : (1 - u) * 7)
      .scale(k);
    floating(r, o.kind, now);
  }
  private lands(o: Out) {
    o.down = true;
    this.stage.sound(land, o.x, o.y, o.z, 0.8);
    if (!o.from.under) this.stage.burst([o.x, o.y + 0.1, o.z], [0, 1, 0], WARM, 7, 0.9, false);
  }
}
