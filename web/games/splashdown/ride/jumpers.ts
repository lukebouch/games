// Whoever is on the way down as a browser draws them, their canopies, and those lying where people landed.
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { angle, clamp, lerp } from '../../../kit/math.ts';
import { canopy, heap, hung, lying, type Cloth, type Heap, type Shape } from '../chute.ts';
import { heightOver } from '../drop.ts';
import type { Mine, Spot, Stage } from '../parts.ts';
import { AIR, type Chute, type View } from '../protocol.ts';
import type { Aloft, Hang } from '../screen/given.ts';
import { PIECE, crumple, engines, rush, unfurl } from '../sounds.ts';

/** Seconds that how to fly stays up once a canopy is open, and how low it says to nose up, in metres. */
const TAUGHT = 9;
const FLARE = 16;
/**
 * How far up over the jumper the camera looks from, and how far back: just out of the plane, then under a full canopy.
 */
const CLOSE = { up: 0.5, back: 4.5 };
const WIDE = { up: 2.6, back: 10.5 };
/** Someone in the air as drawn: eased from one view to the next. */
type Flyer = Shape & { seen: number };
const EASED = ['open', 'nose', 'bank', 'left', 'right'] as const;

export class Jumpers {
  private readonly stage: Stage;
  /** What someone's canopy is sewn from. */
  private readonly cloth: (id: number) => Cloth | undefined;
  /** Seconds of frames so far. */
  private time = 0;
  private readonly flyers = new Map<number, Flyer>();
  private readonly heaps = new Map<number, Heap & { at: number }>();
  /** How far round your canopy has taken you. */
  private round = 0;
  /** When the next piece of each noise that goes on is due, and when your canopy opened. */
  private hum = 0;
  private blow = 0;
  private openedAt = 0;
  constructor(stage: Stage, cloth: (id: number) => Cloth | undefined) {
    this.stage = stage;
    this.cloth = cloth;
  }

  frame(dt: number, v: View, me: Mine | null) {
    const { myId } = this.stage;
    this.time += dt;
    for (let i = 0; i < v.air.length; i += AIR) {
      const [id, open, head, nose, bank, left, right] = v.air.slice(i, i + AIR);
      if (id !== myId || !me) this.ease(id, { open, head, nose, bank, left, right }, 1 - Math.exp(-dt * 11));
    }
    if (me?.air) {
      const was = this.flyers.get(myId)?.head;
      const { head } = this.ease(myId, me.air, 1 - Math.exp(-dt * 28));
      if (was !== undefined) this.round += angle(head - was);
    }
    for (const c of v.chutes) {
      if (c.by !== myId || !me?.laid) this.lay(c);
    }
    // Yours is down as soon as you are, without waiting for word of it.
    if (me?.laid) this.lay({ by: myId, p: [me.laid[0], me.laid[1], me.laid[2]], yaw: me.laid[3] });
    for (const [id, f] of this.flyers) {
      if (f.seen < this.time - 0.5) this.flyers.delete(id);
    }
    this.noises(dt, v.phase === 'over' ? null : me);
  }
  /** Eases how someone is drawn toward how they are, `k` of the way. */
  private ease(id: number, a: Shape, k: number) {
    let f = this.flyers.get(id);
    if (!f) this.flyers.set(id, (f = { ...a, seen: this.time }));
    f.seen = this.time;
    f.head = angle(f.head + angle(a.head - f.head) * k);
    for (const n of EASED) f[n] += (a[n] - f[n]) * k;
    return f;
  }
  /** Down where they landed. It falls if they were seen coming down, and otherwise has been there a while. */
  private lay(c: Chute) {
    const w = this.stage.world();
    const had = this.heaps.get(c.by);
    if (!w || (had && Math.hypot(had.x - c.p[0], had.z - c.p[2]) < 0.5)) return;
    const from = this.flyers.get(c.by);
    this.heaps.set(c.by, {
      ...heap(w, c, from ? { ...from } : null),
      at: from && !still() ? this.time : -Infinity,
    });
    if (c.by === this.stage.myId && from) this.stage.tell(crumple, 0, 0.8);
  }
  /** What you hear of the plane, the wind and your own canopy. */
  private noises(dt: number, m: Mine | null) {
    const { tell } = this.stage;
    this.hum -= dt;
    this.blow -= dt;
    if (m?.aboard && this.hum <= 0) {
      this.hum = PIECE / 2;
      tell(engines, 0, 0.5);
    }
    if (m?.air && this.blow <= 0) {
      this.blow = PIECE / 2;
      tell(rush(Math.hypot(m.vx, m.vy, m.vz)), clamp(m.air.bank * 0.4, -0.4, 0.4), 0.8);
    }
    if (m?.air?.open && !this.openedAt) {
      this.openedAt = this.time;
      tell(unfurl);
    } else if (!m?.air) this.openedAt = 0;
  }

  /** How someone in the air is held, or null if they aren't: flat on their front, arms out, until the canopy pulls them upright. */
  hang(id: number): Hang | null {
    const f = this.flyers.get(id);
    if (!f || f.seen < this.time) return null;
    const flat = 1 - clamp(f.open * 2.2, 0, 1);
    const reach = (s: -1 | 1, pulled: number) =>
      [s * lerp(0.36, 0.72, flat), lerp(1.12 - 0.72 * pulled, 0.72, flat), lerp(-0.12, -0.2, flat)] as const;
    return {
      yaw: f.head,
      pitch: f.nose - 1.35 * flat,
      roll: f.bank,
      hands: [reach(-1, f.left), reach(1, f.right)],
    };
  }
  /** The camera while you are, or null. */
  air(): Aloft | null {
    const f = this.flyers.get(this.stage.myId);
    if (!this.stage.me()?.air || !f) return null;
    return {
      yaw: this.round,
      roll: f.bank,
      up: lerp(CLOSE.up, WIDE.up, f.open),
      back: lerp(CLOSE.back, WIDE.back, f.open),
    };
  }
  draw(now: number, at: (id: number) => Spot | undefined) {
    const { field, colour } = this.stage;
    const r = field.things.rig;
    for (const [id, f] of this.flyers) {
      if (f.seen < this.time) continue;
      const p = at(id);
      if (p && field.inView(p.x, p.y + 4, p.z, 7))
        canopy(hung(r, p.x, p.y + 1.25, p.z, f), f, colour(id), still() ? 0 : now, this.cloth(id));
    }
    for (const [id, q] of this.heaps) {
      if (field.inView(q.x, q.y + 2, q.z, 9)) lying(r, q, colour(id), this.time - q.at, this.cloth(id));
    }
  }
  /** What to say to you while you are in the air. */
  ask(m: Mine): string | null {
    const w = this.stage.world();
    if (w && m.vy < 0 && heightOver(w, m, FLARE) < FLARE)
      return `${forDevice({ keys: 'Hold S', pad: 'Pull the left stick back', touch: 'Drag back on the left' })} to land softly`;
    if (this.time - this.openedAt >= TAUGHT) return null;
    return forDevice({
      keys: 'A and D steer · W dives · S slows',
      pad: 'Left stick steers · Push to dive · Pull to slow',
      touch: 'Drag on the left to steer · Up dives · Down slows',
    });
  }
}
